import { NextResponse } from "next/server"
import crypto from "node:crypto"
import { db, open } from "../../../../../lib/server/provider"
import { requireTenant } from "../../../../../lib/server/auth"

export const runtime = "nodejs"

const digest = value => crypto.createHash("sha256").update(String(value || "")).digest()
const equalSecret = (a, b) => crypto.timingSafeEqual(digest(a), digest(b))

async function connectionForRequest(req, tenantId) {
  const key = String(req.headers.get("x-anaira-crm-key") || "").trim()
  const s = db()
  if (key) {
    const { data: rows, error } = await s.from("anaira_restaurant_connections")
      .select("id,tenant_id,restaurant_id,restaurant_api_base_url,restaurant_api_key,crm_callback_key,status")
      .eq("status", "connected")
      .limit(500)
    if (error) throw error
    let match = null
    for (const row of rows || []) {
      try {
        const stored = row.crm_callback_key ? open(row.crm_callback_key) : open(row.restaurant_api_key)
        if (stored && equalSecret(stored, key)) { match = row; break }
      } catch {}
    }
    if (!match) throw new Error("Invalid CRM integration key")
    if (tenantId && match.tenant_id !== tenantId) throw new Error("Tenant access denied")
    return { s, connection: match, tenantId: match.tenant_id }
  }

  await requireTenant(req, tenantId)
  const { data: connection, error } = await s.from("anaira_restaurant_connections")
    .select("id,tenant_id,restaurant_id,restaurant_api_base_url,restaurant_api_key,crm_callback_key,status")
    .eq("tenant_id", tenantId)
    .eq("status", "connected")
    .maybeSingle()
  if (error) throw error
  return { s, connection, tenantId }
}

function contactKey(customer) {
  const phone = String(customer?.phone || "").replace(/[^0-9]/g, "")
  if (phone.length >= 8) return `phone:${phone}`
  const email = String(customer?.email || "").trim().toLowerCase()
  if (email) return `email:${email}`
  return null
}

export async function POST(req) {
  let runId = null
  let tenantId = null
  let s = null
  try {
    const body = await req.json().catch(() => ({}))
    tenantId = String(body.tenantId || "")
    const access = await connectionForRequest(req, tenantId)
    s = access.s
    tenantId = access.tenantId
    const connection = access.connection
    if (!connection) throw new Error("Restaurant connection is not active")

    const started = new Date()
    const { data: run, error: runError } = await s.from("anaira_restaurant_reconciliation")
      .insert({
        tenant_id: tenantId,
        connection_id: connection.id,
        scope: "customer_360",
        status: "running",
        started_at: started.toISOString(),
      })
      .select("id")
      .single()
    if (runError) throw runError
    runId = run.id

    const bridgeUrl = `${String(connection.restaurant_api_base_url).replace(/\/+$/, "")}/api/integrations/anaira-crm/bridge`
    const response = await fetch(bridgeUrl, {
      headers: { "x-anaira-restaurant-key": open(connection.restaurant_api_key) },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    })
    const remote = await response.json().catch(() => ({}))
    if (!response.ok || !remote.ok) throw new Error(remote.error || `Restaurant SaaS bridge HTTP ${response.status}`)

    const snapshot = remote.data || {}
    if (snapshot.customer_sync_enabled === false) throw new Error("Customer 360 sync is disabled in Restaurant SaaS integration settings")
    const sourceCustomers = Array.isArray(snapshot.customers) ? snapshot.customers : []
    const { data: visits, error: visitsError } = await s.from("crm_restaurant_visits")
      .select("customer_id")
      .eq("tenant_id", tenantId)
      .not("customer_id", "is", null)
      .limit(20000)
    if (visitsError) throw visitsError
    const customerIds = [...new Set((visits || []).map(row => row.customer_id).filter(Boolean))]
    let crmCustomers = []
    if (customerIds.length) {
      const { data, error } = await s.from("crm_customers")
        .select("id,full_name,phone,email")
        .eq("tenant_id", tenantId)
        .in("id", customerIds)
        .limit(20000)
      if (error) throw error
      crmCustomers = data || []
    }

    const sourceMap = new Map()
    for (const customer of sourceCustomers) {
      const key = contactKey(customer)
      if (key) sourceMap.set(key, customer)
    }
    const destinationMap = new Map()
    for (const customer of crmCustomers) {
      const key = contactKey(customer)
      if (key) destinationMap.set(key, customer)
    }

    const mismatches = []
    for (const [key, customer] of sourceMap) {
      if (!destinationMap.has(key)) mismatches.push({
        type: "missing_in_crm",
        source_customer_id: customer.id || null,
        contact_key: key,
      })
    }
    for (const [key, customer] of destinationMap) {
      if (!sourceMap.has(key)) mismatches.push({
        type: "missing_in_restaurant_saas",
        crm_customer_id: customer.id,
        contact_key: key,
      })
    }

    const mismatchCount = mismatches.length
    const status = mismatchCount ? "mismatch" : "matched"
    const sourceCount = sourceMap.size
    const destinationCount = destinationMap.size
    const { error: updateError } = await s.from("anaira_restaurant_reconciliation")
      .update({
        status,
        source_count: sourceCount,
        destination_count: destinationCount,
        mismatch_count: mismatchCount,
        mismatches: mismatches.slice(0, 100),
        completed_at: new Date().toISOString(),
        error: null,
      })
      .eq("id", runId)
      .eq("tenant_id", tenantId)
    if (updateError) throw updateError

    await s.from("anaira_restaurant_connections")
      .update({
        last_reconciliation_at: new Date().toISOString(),
        last_reconciliation_status: status,
        last_sync_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", connection.id)
      .eq("tenant_id", tenantId)

    return NextResponse.json({
      ok: true,
      status,
      source_count: sourceCount,
      destination_count: destinationCount,
      mismatch_count: mismatchCount,
      mismatches: mismatches.slice(0, 100),
    })
  } catch (error) {
    const message = String(error?.message || "Customer 360 reconciliation failed").slice(0, 1000)
    if (runId && s && tenantId) {
      await s.from("anaira_restaurant_reconciliation")
        .update({ status: "failed", error: message, completed_at: new Date().toISOString() })
        .eq("id", runId).eq("tenant_id", tenantId)
    }
    return NextResponse.json({ ok: false, error: message }, {
      status: /tenant access/i.test(message) ? 403 : /integration key/i.test(message) ? 401 : 400,
    })
  }
}
