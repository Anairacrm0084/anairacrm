import { NextResponse } from "next/server"
import crypto from "node:crypto"
import { db, open } from "../../../../../lib/server/provider"
import { requireTenant } from "../../../../../lib/server/auth"

export const runtime = "nodejs"

const digest = value => crypto.createHash("sha256").update(String(value || "")).digest()

function equalSecret(a, b) {
  const left = digest(a)
  const right = digest(b)
  return crypto.timingSafeEqual(left, right)
}

async function connectionForRequest(req, tenantId) {
  const key = String(req.headers.get("x-anaira-crm-key") || "").trim()
  const s = db()
  if (key) {
    const { data: rows, error } = await s.from("anaira_restaurant_connections")
      .select("id,tenant_id,restaurant_id,restaurant_api_base_url,restaurant_api_key,crm_callback_key,status,last_sync_at,last_event_at,last_event_status,last_error")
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
    .select("id,tenant_id,restaurant_id,restaurant_api_base_url,restaurant_api_key,crm_callback_key,status,last_sync_at,last_event_at,last_event_status,last_error")
    .eq("tenant_id", tenantId)
    .maybeSingle()
  if (error) throw error
  return { s, connection, tenantId }
}

export async function GET(req) {
  const started = Date.now()
  try {
    const tenantId = new URL(req.url).searchParams.get("tenantId")
    const { s, connection, tenantId: resolvedTenantId } = await connectionForRequest(req, tenantId)
    if (!connection) {
      return NextResponse.json({ ok: true, status: "disconnected", latency_ms: Date.now() - started })
    }

    let remote = { reachable: false }
    try {
      const response = await fetch(
        `${String(connection.restaurant_api_base_url).replace(/\/+$/, "")}/api/integrations/anaira-crm/bridge`,
        {
          headers: { "x-anaira-restaurant-key": open(connection.restaurant_api_key) },
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        }
      )
      remote = { reachable: response.ok, http_status: response.status }
    } catch (error) {
      remote = { reachable: false, error: error?.message || "Restaurant SaaS endpoint unavailable" }
    }

    const status = connection.status === "connected" && remote.reachable
      ? "healthy"
      : connection.status === "connected" ? "degraded" : "failed"
    await s.from("anaira_integration_health_checks").insert({
      tenant_id: resolvedTenantId,
      connection_id: connection.id,
      status,
      latency_ms: Date.now() - started,
      error: remote.error || null,
      metadata: remote,
    })
    return NextResponse.json({
      ok: status === "healthy",
      status,
      latency_ms: Date.now() - started,
      remote,
      last_sync_at: connection.last_sync_at,
      last_event_at: connection.last_event_at,
      last_event_status: connection.last_event_status,
      last_error: connection.last_error,
    })
  } catch (error) {
    return NextResponse.json({
      ok: false,
      status: "failed",
      latency_ms: Date.now() - started,
      error: error?.message || "Restaurant integration health check failed",
    }, { status: /tenant access/i.test(String(error?.message || "")) ? 403 : /integration key/i.test(String(error?.message || "")) ? 401 : 400 })
  }
}
