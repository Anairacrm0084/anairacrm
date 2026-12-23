'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabase';

const STAY_TYPES = [
  { key: 'homestay', label: 'Homestays', singular: 'Homestay' },
  { key: 'guest_house', label: 'Guest Houses', singular: 'Guest House' },
  { key: 'cottage', label: 'Cottages', singular: 'Cottage' },
];
const TABS = ['Overview', 'Property', 'Accommodation', 'Rate Plans', 'Inventory', 'Reservations', 'Policies'];
const dateInIndia = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const addDays = (value, amount) => { const d = new Date(`${value}T12:00:00+05:30`); d.setDate(d.getDate() + amount); return dateInIndia(d); };
const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const blankProperty = () => ({ name: '', short_name: '', description: '', destination: '', city: '', state: 'Himachal Pradesh', country: 'India', address: '', latitude: '', longitude: '', logo_url: '', cover_image_url: '', check_in_time: '12:00', check_out_time: '11:00', cancellation_policy: '', child_policy: '', pet_policy: '', active: true, marketplace_visible: true });
const blankUnit = () => ({ name: '', code: '', description: '', max_guests: 2, max_adults: 2, max_children: 0, unit_count: 1, base_rate: 0, image_urls: [], amenities: [], active: true });
const blankRate = () => ({ name: '', code: '', unit_type_id: '', pricing_mode: 'per_unit', rate: 0, weekend_rate: '', seasonal_multiplier: 1, refundable: true, deposit_percent: 0, cancellation_policy: '', min_stay: 1, max_stay: '', active: true });
const Field = ({ label, children, wide = false, hint }) => <label className={`se-field${wide ? ' se-wide' : ''}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;

export default function AlternativeStayEngine() {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [restaurantId, setRestaurantId] = useState('');
  const [stayType, setStayType] = useState('homestay');
  const [tab, setTab] = useState('Overview');
  const [property, setProperty] = useState(blankProperty);
  const [units, setUnits] = useState([]);
  const [rates, setRates] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [unitForm, setUnitForm] = useState(blankUnit);
  const [rateForm, setRateForm] = useState(blankRate);
  const [editingUnit, setEditingUnit] = useState(null);
  const [editingRate, setEditingRate] = useState(null);
  const [inventoryForm, setInventoryForm] = useState({ unit_type_id: '', from: addDays(dateInIndia(), 1), to: addDays(dateInIndia(), 31), total_units: 1 });
  const [reservationQuery, setReservationQuery] = useState('');
  const [reservationStatus, setReservationStatus] = useState('all');
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'cash', reference: '', proofUrl: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isSuperAdmin = profile?.is_super_admin === true || profile?.role === 'super_admin';
  const selectedType = STAY_TYPES.find(x => x.key === stayType) || STAY_TYPES[0];
  const notify = (text) => { setMessage(text); setError(''); };
  const fail = (text) => { setError(text || 'Something went wrong. Please try again.'); setMessage(''); };

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!supabase) { if (alive) { setSession(null); fail('Supabase client is not configured.'); } return; }
      const { data, error: authError } = await supabase.auth.getSession();
      if (!alive) return;
      if (authError) { setSession(null); fail(authError.message); return; }
      setSession(data.session || null);
      if (!data.session) return;
      const { data: p, error: pError } = await supabase.from('anaira_my_profile').select('restaurant_id,is_super_admin,role').eq('id', data.session.user.id).maybeSingle();
      if (!alive) return;
      if (pError) { fail(pError.message); setProfile({}); return; }
      setProfile(p || {});
      if (p?.is_super_admin || p?.role === 'super_admin') {
        const { data: rows, error: accountError } = await supabase.from('restaurants').select('id,name,status').order('name');
        if (!alive) return;
        if (accountError) fail(accountError.message);
        setAccounts(rows || []);
      } else if (p?.restaurant_id) setRestaurantId(p.restaurant_id);
      else fail('This account is not linked to a business/property. Ask the Business Admin to assign it.');
    })();
    return () => { alive = false; };
  }, []);

  const load = useCallback(async () => {
    if (!restaurantId) { setProperty(blankProperty()); setUnits([]); setRates([]); setInventory([]); setReservations([]); return; }
    setLoading(true); setError('');
    try {
      const { data: p, error: pError } = await supabase.from('anaira_stay_properties').select('*').eq('restaurant_id', restaurantId).eq('stay_type', stayType).maybeSingle();
      if (pError) throw pError;
      setProperty(p ? { ...blankProperty(), ...p } : blankProperty());
      if (!p) { setUnits([]); setRates([]); setInventory([]); setReservations([]); setLoading(false); return; }
      const [u, i, b] = await Promise.all([
        supabase.from('anaira_stay_unit_types').select('*').eq('restaurant_id', restaurantId).eq('property_id', p.id).order('name'),
        supabase.from('anaira_stay_inventory').select('*').eq('restaurant_id', restaurantId).order('stay_date').limit(2500),
        supabase.from('anaira_stay_reservations').select('*').eq('restaurant_id', restaurantId).eq('property_id', p.id).eq('stay_type', stayType).order('created_at', { ascending: false }).limit(500),
      ]);
      if (u.error) throw u.error;
      if (i.error) throw i.error;
      if (b.error) throw b.error;
      const unitRows = u.data || [];
      setUnits(unitRows);
      const unitIds = unitRows.map(x => x.id);
      if (unitIds.length) {
        const { data: r, error: rError } = await supabase.from('anaira_stay_rate_plans').select('*').eq('restaurant_id', restaurantId).in('unit_type_id', unitIds).order('rate');
        if (rError) throw rError;
        setRates(r || []);
        setInventory((i.data || []).filter(x => unitIds.includes(x.unit_type_id)));
      } else { setRates([]); setInventory([]); }
      setReservations(b.data || []);
    } catch (e) { fail(e.message); }
    finally { setLoading(false); }
  }, [restaurantId, stayType]);

  useEffect(() => { if (session && restaurantId) load(); }, [session, restaurantId, stayType, load]);
  useEffect(() => { if (isSuperAdmin && !restaurantId) { setProperty(blankProperty()); setUnits([]); setRates([]); setInventory([]); setReservations([]); } }, [isSuperAdmin, restaurantId]);

  async function saveProperty(e) {
    e.preventDefault(); if (!restaurantId) return fail('Select a business account first.');
    if (!property.name.trim()) return fail('Property name is required.');
    setBusy(true);
    const payload = { ...property, restaurant_id: restaurantId, stay_type: stayType, latitude: property.latitude === '' ? null : Number(property.latitude), longitude: property.longitude === '' ? null : Number(property.longitude) };
    const { error: saveError } = await supabase.from('anaira_stay_properties').upsert(payload, { onConflict: 'restaurant_id,stay_type' });
    setBusy(false);
    if (saveError) return fail(saveError.message);
    notify('Property profile saved successfully.'); await load();
  }

  async function saveUnit(e) {
    e.preventDefault(); if (!property.id) return fail('Save the property profile before adding accommodation types.');
    if (Number(unitForm.max_adults) + Number(unitForm.max_children) < 1) return fail('Guest capacity must be at least one.');
    setBusy(true);
    const payload = { ...unitForm, restaurant_id: restaurantId, property_id: property.id, max_guests: Number(unitForm.max_guests), max_adults: Number(unitForm.max_adults), max_children: Number(unitForm.max_children), unit_count: Number(unitForm.unit_count), base_rate: Number(unitForm.base_rate), image_urls: Array.isArray(unitForm.image_urls) ? unitForm.image_urls : [], amenities: Array.isArray(unitForm.amenities) ? unitForm.amenities : [] };
    const query = editingUnit ? supabase.from('anaira_stay_unit_types').update(payload).eq('id', editingUnit).eq('restaurant_id', restaurantId) : supabase.from('anaira_stay_unit_types').insert(payload);
    const { error: saveError } = await query; setBusy(false);
    if (saveError) return fail(saveError.message);
    setUnitForm(blankUnit()); setEditingUnit(null); notify(editingUnit ? 'Accommodation type updated.' : 'Accommodation type created.'); await load();
  }

  async function saveRate(e) {
    e.preventDefault(); if (!units.some(x => x.id === rateForm.unit_type_id)) return fail('Select an accommodation type from this property.');
    setBusy(true);
    const payload = { ...rateForm, restaurant_id: restaurantId, rate: Number(rateForm.rate), weekend_rate: rateForm.weekend_rate === '' ? null : Number(rateForm.weekend_rate), seasonal_multiplier: Number(rateForm.seasonal_multiplier), deposit_percent: Number(rateForm.deposit_percent), min_stay: Number(rateForm.min_stay), max_stay: rateForm.max_stay === '' ? null : Number(rateForm.max_stay) };
    const query = editingRate ? supabase.from('anaira_stay_rate_plans').update(payload).eq('id', editingRate).eq('restaurant_id', restaurantId) : supabase.from('anaira_stay_rate_plans').insert(payload);
    const { error: saveError } = await query; setBusy(false);
    if (saveError) return fail(saveError.message);
    setRateForm(blankRate()); setEditingRate(null); notify(editingRate ? 'Rate plan updated.' : 'Rate plan created.'); await load();
  }

  async function removeRecord(table, row, label) {
    if (!window.confirm(`Delete this ${label}? This cannot be undone.`)) return;
    setBusy(true); const { error: deleteError } = await supabase.from(table).delete().eq('id', row.id).eq('restaurant_id', restaurantId); setBusy(false);
    if (deleteError) return fail(deleteError.message);
    notify(`${label} deleted.`); await load();
  }

  async function generateInventory(e) {
    e.preventDefault();
    if (!units.some(x => x.id === inventoryForm.unit_type_id)) return fail('Select an accommodation type from this property.');
    if (!inventoryForm.from || !inventoryForm.to || inventoryForm.to <= inventoryForm.from) return fail('The end date must be after the start date.');
    const total = Number(inventoryForm.total_units);
    if (!Number.isInteger(total) || total < 0) return fail('Total units must be a non-negative whole number.');
    const rows = []; let cursor = inventoryForm.from; let guard = 0;
    while (cursor < inventoryForm.to && guard < 740) { rows.push({ restaurant_id: restaurantId, unit_type_id: inventoryForm.unit_type_id, stay_date: cursor, total_units: total }); cursor = addDays(cursor, 1); guard += 1; }
    if (!rows.length || cursor < inventoryForm.to) return fail('Choose a valid date range of up to 2 years.');
    setBusy(true);
    const { data: existing, error: readError } = await supabase.from('anaira_stay_inventory').select('stay_date,sold_units,held_units,blocked_units,closed').eq('restaurant_id', restaurantId).eq('unit_type_id', inventoryForm.unit_type_id).gte('stay_date', inventoryForm.from).lt('stay_date', inventoryForm.to);
    if (readError) { setBusy(false); return fail(readError.message); }
    const existingByDate = new Map((existing || []).map(x => [x.stay_date, x]));
    const safeRows = rows.map(row => { const old = existingByDate.get(row.stay_date); return old ? { ...row, sold_units: old.sold_units, held_units: old.held_units, blocked_units: old.blocked_units, closed: old.closed } : row; });
    const { error: saveError } = await supabase.from('anaira_stay_inventory').upsert(safeRows, { onConflict: 'unit_type_id,stay_date' }); setBusy(false);
    if (saveError) return fail(saveError.message);
    notify(`${rows.length} inventory dates generated. Existing sold, held, blocked and closed values were preserved.`); await load();
  }

  async function updateInventory(row, field, value) {
    if (field !== 'closed') { const n = Number(value); if (!Number.isInteger(n) || n < 0) return fail('Inventory must be a non-negative whole number.'); if (n < Number(row.sold_units || 0) + Number(row.held_units || 0) + Number(row.blocked_units || 0)) return fail('Total inventory cannot be lower than sold + held + blocked units.'); }
    setBusy(true); const { error: updateError } = await supabase.from('anaira_stay_inventory').update({ [field]: field === 'closed' ? !row.closed : Number(value) }).eq('id', row.id).eq('restaurant_id', restaurantId); setBusy(false);
    if (updateError) return fail(updateError.message);
    notify('Inventory updated.'); await load();
  }

  async function runReservationAction(row, action) {
    if (!row?.id || !restaurantId) return;
    const prompt = action === 'approve' ? 'Approve this stay reservation and commit its held inventory?' : action === 'reject' ? 'Reject this booking and release its temporary inventory hold?' : 'Verify the submitted payment as fully paid?';
    if (!window.confirm(prompt)) return;
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc('anaira_admin_manage_stay_reservation', {
      p_reservation_id: row.id,
      p_action: action,
      p_payment_method: row.payment_method || 'pay_at_stay',
      p_payment_reference: row.payment_reference || null,
      p_payment_verified: false,
      p_notes: `Managed from Anaira Stays Booking Engine (${action})`,
    });
    setBusy(false);
    if (rpcError) return fail(rpcError.message);
    if (data?.ok === false) return fail(data.message || `Unable to ${action} reservation.`);
    notify(action === 'approve' ? 'Reservation approved. Inventory committed and HMS record linked.' : action === 'reject' ? 'Reservation rejected and temporary inventory hold released.' : 'Payment verified.');
    await load();
  }

  async function saveReservationPayment(e) {
    e.preventDefault();
    if (!paymentTarget) return;
    const amount = Number(paymentForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return fail('Enter a payment amount greater than zero.');
    setBusy(true);
    const { data, error: rpcError } = await supabase.rpc('anaira_admin_record_stay_payment', {
      p_reservation_id: paymentTarget.id,
      p_amount: amount,
      p_method: paymentForm.method,
      p_reference: paymentForm.reference || null,
      p_proof_url: paymentForm.proofUrl || null,
      p_notes: paymentForm.notes || 'Payment recorded from Anaira Stays Booking Engine',
    });
    setBusy(false);
    if (rpcError) return fail(rpcError.message);
    setPaymentTarget(null);
    setPaymentForm({ amount: '', method: 'cash', reference: '', proofUrl: '', notes: '' });
    notify(`Payment recorded. Outstanding balance: ${money(data?.balance_amount ?? 0)}.`);
    await load();
  }

  const filteredReservations = useMemo(() => reservations.filter(r => {
    const query = reservationQuery.trim().toLowerCase();
    const matchesQuery = !query || [r.reservation_code, r.guest_name, r.guest_phone, r.guest_email].some(v => String(v || '').toLowerCase().includes(query));
    return matchesQuery && (reservationStatus === 'all' || String(r.status || '').toLowerCase() === reservationStatus);
  }), [reservations, reservationQuery, reservationStatus]);
  const metrics = useMemo(() => {
    const confirmedReservations = reservations.filter(x => String(x.status || '').trim().toLowerCase() === 'confirmed');
    return {
      bookings: reservations.length,
      confirmed: confirmedReservations.length,
      pending: reservations.filter(x => ['payment_pending', 'pending'].includes(String(x.status || '').trim().toLowerCase())).length,
      // Gross booking value represents confirmed reservations only. Cancelled,
      // rejected, expired and awaiting-payment records remain in Reservations
      // but must never inflate confirmed booking value.
      revenue: confirmedReservations.reduce((sum, x) => sum + Number(x.total_amount || 0), 0),
      paid: confirmedReservations.reduce((sum, x) => sum + Number(x.paid_amount || 0), 0),
      available: inventory.reduce((sum, x) => sum + Math.max(0, Number(x.total_units || 0) - Number(x.sold_units || 0) - Number(x.held_units || 0) - Number(x.blocked_units || 0)), 0),
    };
  }, [reservations, inventory]);

  if (session === undefined) return <main className="se-page"><div className="se-loading">Connecting to Anaira…</div></main>;
  if (session === null) return <main className="se-page"><div className="se-login"><div className="se-mark">A</div><h1>Sign in to Anaira</h1><p>Access the Stays Booking Engine with your authorized business account.</p><a href="/login">Open CRM Login</a></div></main>;

  return <main className="se-page">
    <div className="se-shell">
      <header className="se-hero">
        <div><div className="se-eyebrow">ANAIRA · HOSPITALITY COMMERCE</div><h1>Stays Booking Engine</h1><p>Manage homestays, guest houses and cottages from one property-aware booking workspace.</p></div>
        <div className="se-hero-actions">{isSuperAdmin && <Field label="Business account"><select value={restaurantId} onChange={e => setRestaurantId(e.target.value)}><option value="">Select business</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}<button className="se-btn se-btn-light" onClick={load} disabled={loading || !restaurantId}>↻ Refresh data</button></div>
      </header>

      <div className="se-type-switch">{STAY_TYPES.map(t => <button key={t.key} className={stayType === t.key ? 'active' : ''} onClick={() => { setStayType(t.key); setTab('Overview'); setUnitForm(blankUnit()); setRateForm(blankRate()); setEditingUnit(null); setEditingRate(null); }}>{t.label}<small>{t.singular}</small></button>)}</div>
      <nav className="se-nav">{TABS.map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
      {message && <div className="se-alert success">{message}<button onClick={() => setMessage('')}>×</button></div>}
      {error && <div className="se-alert danger">{error}<button onClick={() => setError('')}>×</button></div>}
      {!restaurantId && isSuperAdmin && <div className="se-empty"><b>Select a business account</b><span>Super Admin access does not automatically select a tenant. Choose the business whose stays you want to manage.</span></div>}
      {restaurantId && !property.id && <div className="se-alert info">No {selectedType.singular.toLowerCase()} profile exists for this business yet. Start in <button className="se-inline" onClick={() => setTab('Property')}>Property Setup</button>.</div>}

      {tab === 'Overview' && <>
        <div className="se-property-banner"><div className="se-cover" style={property.cover_image_url ? { backgroundImage: `linear-gradient(90deg,rgba(10,35,26,.86),rgba(10,35,26,.18)),url("${property.cover_image_url}")` } : {}}><div className="se-cover-copy"><span>{selectedType.singular.toUpperCase()} · PROPERTY OVERVIEW</span><h2>{property.name || 'Your stay property'}</h2><p>{[property.destination, property.city, property.state].filter(Boolean).join(' · ') || 'Complete your property profile to publish your stay.'}</p></div><span className={`se-status ${property.active ? 'on' : 'off'}`}>{property.active ? 'Property active' : 'Property inactive'}</span></div></div>
        <div className="se-kpis"><div><span>Accommodation types</span><b>{units.length}</b><small>Configured categories</small></div><div><span>Rate plans</span><b>{rates.length}</b><small>Active and inactive plans</small></div><div><span>Reservations</span><b>{metrics.bookings}</b><small>{metrics.confirmed} confirmed</small></div><div><span>Gross booking value</span><b>{money(metrics.revenue)}</b><small>{money(metrics.paid)} recorded as paid</small></div></div>
        <div className="se-two-col"><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">OPERATIONS</span><h3>Booking health</h3></div><span className="se-live-dot">Live data</span></div><div className="se-health-row"><span>Pending / payment review</span><b>{metrics.pending}</b></div><div className="se-health-row"><span>Confirmed reservations</span><b>{metrics.confirmed}</b></div><div className="se-health-row"><span>Inventory units available across loaded dates</span><b>{metrics.available}</b></div><div className="se-health-row"><span>Marketplace visibility</span><b>{property.marketplace_visible ? 'Visible' : 'Hidden'}</b></div></section><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">QUICK ACTIONS</span><h3>Manage your stay</h3></div></div><div className="se-quick-grid"><button onClick={() => setTab('Property')}>＋<span>Property profile</span></button><button onClick={() => setTab('Accommodation')}>▦<span>Accommodation types</span></button><button onClick={() => setTab('Rate Plans')}>₹<span>Rate plans</span></button><button onClick={() => setTab('Inventory')}>▤<span>Availability calendar</span></button><button onClick={() => setTab('Reservations')}>▣<span>Reservations</span></button><button onClick={() => setTab('Policies')}>⚙<span>Booking policies</span></button></div></section></div>
        <section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">LATEST ACTIVITY</span><h3>Recent reservations</h3></div><button className="se-btn" onClick={() => setTab('Reservations')}>View all →</button></div><ReservationTable rows={reservations.slice(0, 6)} /></section>
      </>}

      {tab === 'Property' && <section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">PROPERTY MASTER</span><h2>Property profile</h2><p>Identity, location, media, operating hours and publishing controls.</p></div><span className="se-step">01 / PROPERTY</span></div><form className="se-form" onSubmit={saveProperty}>
        <Field label="Property name"><input required value={property.name || ''} onChange={e => setProperty({ ...property, name: e.target.value })} placeholder="e.g. Mountain View Homestay" /></Field><Field label="Short name"><input value={property.short_name || ''} onChange={e => setProperty({ ...property, short_name: e.target.value })} /></Field><Field label="Destination"><input value={property.destination || ''} onChange={e => setProperty({ ...property, destination: e.target.value })} placeholder="e.g. Manali" /></Field><Field label="City"><input value={property.city || ''} onChange={e => setProperty({ ...property, city: e.target.value })} /></Field><Field label="State"><input value={property.state || ''} onChange={e => setProperty({ ...property, state: e.target.value })} /></Field><Field label="Country"><input value={property.country || 'India'} onChange={e => setProperty({ ...property, country: e.target.value })} /></Field><Field label="Full address" wide><input value={property.address || ''} onChange={e => setProperty({ ...property, address: e.target.value })} /></Field><Field label="Latitude"><input type="number" step="any" value={property.latitude ?? ''} onChange={e => setProperty({ ...property, latitude: e.target.value })} /></Field><Field label="Longitude"><input type="number" step="any" value={property.longitude ?? ''} onChange={e => setProperty({ ...property, longitude: e.target.value })} /></Field><Field label="Logo image URL"><input type="url" value={property.logo_url || ''} onChange={e => setProperty({ ...property, logo_url: e.target.value })} /></Field><Field label="Cover image URL"><input type="url" value={property.cover_image_url || ''} onChange={e => setProperty({ ...property, cover_image_url: e.target.value })} /></Field><Field label="Check-in time"><input type="time" value={property.check_in_time || '12:00'} onChange={e => setProperty({ ...property, check_in_time: e.target.value })} /></Field><Field label="Check-out time"><input type="time" value={property.check_out_time || '11:00'} onChange={e => setProperty({ ...property, check_out_time: e.target.value })} /></Field><Field label="Property description" wide><textarea rows="4" value={property.description || ''} onChange={e => setProperty({ ...property, description: e.target.value })} /></Field><Field label="Cancellation policy" wide><textarea rows="3" value={property.cancellation_policy || ''} onChange={e => setProperty({ ...property, cancellation_policy: e.target.value })} /></Field><Field label="Child policy" wide><textarea rows="2" value={property.child_policy || ''} onChange={e => setProperty({ ...property, child_policy: e.target.value })} /></Field><Field label="Pet policy" wide><textarea rows="2" value={property.pet_policy || ''} onChange={e => setProperty({ ...property, pet_policy: e.target.value })} /></Field><label className="se-check"><input type="checkbox" checked={!!property.active} onChange={e => setProperty({ ...property, active: e.target.checked })} /> Property active</label><label className="se-check"><input type="checkbox" checked={!!property.marketplace_visible} onChange={e => setProperty({ ...property, marketplace_visible: e.target.checked })} /> Visible on Anaira Marketplace</label><div className="se-form-actions"><button type="button" className="se-btn" onClick={load}>Discard changes</button><button className="se-btn se-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save property profile'}</button></div>
      </form></section>}

      {tab === 'Accommodation' && <div className="se-two-col se-align-start"><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">INVENTORY CATALOG</span><h2>{editingUnit ? 'Edit accommodation type' : 'Add accommodation type'}</h2><p>Define sellable categories, capacity, quantity and guest-facing details.</p></div></div><form className="se-form" onSubmit={saveUnit}><Field label="Accommodation name"><input required value={unitForm.name} onChange={e => setUnitForm({ ...unitForm, name: e.target.value })} placeholder="Private Room / Entire Cottage" /></Field><Field label="Code"><input value={unitForm.code || ''} onChange={e => setUnitForm({ ...unitForm, code: e.target.value })} placeholder="PRV-01" /></Field><Field label="Maximum guests"><input type="number" min="1" value={unitForm.max_guests} onChange={e => setUnitForm({ ...unitForm, max_guests: e.target.value })} /></Field><Field label="Maximum adults"><input type="number" min="1" value={unitForm.max_adults} onChange={e => setUnitForm({ ...unitForm, max_adults: e.target.value })} /></Field><Field label="Maximum children"><input type="number" min="0" value={unitForm.max_children} onChange={e => setUnitForm({ ...unitForm, max_children: e.target.value })} /></Field><Field label="Number of units"><input type="number" min="0" value={unitForm.unit_count} onChange={e => setUnitForm({ ...unitForm, unit_count: e.target.value })} /></Field><Field label="Base rate (₹)"><input type="number" min="0" step="0.01" value={unitForm.base_rate} onChange={e => setUnitForm({ ...unitForm, base_rate: e.target.value })} /></Field><Field label="Amenities (comma separated)" hint="Example: Wi-Fi, Mountain View, Parking"><input value={(unitForm.amenities || []).join(', ')} onChange={e => setUnitForm({ ...unitForm, amenities: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></Field><Field label="Image URLs (one per line)" wide><textarea rows="3" value={(unitForm.image_urls || []).join('\n')} onChange={e => setUnitForm({ ...unitForm, image_urls: e.target.value.split('\n').map(x => x.trim()).filter(Boolean) })} /></Field><Field label="Description" wide><textarea rows="3" value={unitForm.description || ''} onChange={e => setUnitForm({ ...unitForm, description: e.target.value })} /></Field><label className="se-check"><input type="checkbox" checked={!!unitForm.active} onChange={e => setUnitForm({ ...unitForm, active: e.target.checked })} /> Available for booking</label><div className="se-form-actions"><button type="button" className="se-btn" onClick={() => { setUnitForm(blankUnit()); setEditingUnit(null); }}>Clear</button><button className="se-btn se-btn-primary" disabled={busy || !property.id}>{busy ? 'Saving…' : editingUnit ? 'Update type' : 'Add accommodation'}</button></div></form></section><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">SELLABLE CATEGORIES</span><h3>Accommodation catalog <small>{units.length}</small></h3></div></div>{units.length ? <div className="se-record-list">{units.map(u => <article key={u.id}><div><b>{u.name}</b><small>{u.code || 'No code'} · {u.max_guests} guests · {u.unit_count} units</small><p>{money(u.base_rate)} base rate · {(u.amenities || []).slice(0, 3).join(' · ')}</p><span className={`se-pill ${u.active ? 'good' : 'muted'}`}>{u.active ? 'Active' : 'Inactive'}</span></div><div className="se-row-actions"><button onClick={() => { setUnitForm({ ...blankUnit(), ...u }); setEditingUnit(u.id); }}>Edit</button><button className="danger-text" onClick={() => removeRecord('anaira_stay_unit_types', u, 'accommodation type')}>Delete</button></div></article>)}</div> : <Empty text="No accommodation types added yet." />}</section></div>}

      {tab === 'Rate Plans' && <div className="se-two-col se-align-start"><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">PRICING & RESTRICTIONS</span><h2>{editingRate ? 'Edit rate plan' : 'Create rate plan'}</h2><p>Set weekday, weekend and seasonal pricing rules.</p></div></div><form className="se-form" onSubmit={saveRate}><Field label="Rate plan name"><input required value={rateForm.name} onChange={e => setRateForm({ ...rateForm, name: e.target.value })} placeholder="Standard Flexible" /></Field><Field label="Rate code"><input value={rateForm.code || ''} onChange={e => setRateForm({ ...rateForm, code: e.target.value })} /></Field><Field label="Accommodation type"><select required value={rateForm.unit_type_id} onChange={e => setRateForm({ ...rateForm, unit_type_id: e.target.value })}><option value="">Select type</option>{units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field><Field label="Pricing mode"><select value={rateForm.pricing_mode} onChange={e => setRateForm({ ...rateForm, pricing_mode: e.target.value })}><option value="per_unit">Per unit / night</option><option value="per_person">Per person / night</option></select></Field><Field label="Base rate (₹)"><input type="number" min="0" step="0.01" value={rateForm.rate} onChange={e => setRateForm({ ...rateForm, rate: e.target.value })} /></Field><Field label="Weekend rate (₹)"><input type="number" min="0" step="0.01" value={rateForm.weekend_rate ?? ''} onChange={e => setRateForm({ ...rateForm, weekend_rate: e.target.value })} /></Field><Field label="Season multiplier"><input type="number" min="0.01" step="0.01" value={rateForm.seasonal_multiplier} onChange={e => setRateForm({ ...rateForm, seasonal_multiplier: e.target.value })} /></Field><Field label="Deposit (%)"><input type="number" min="0" max="100" step="0.01" value={rateForm.deposit_percent} onChange={e => setRateForm({ ...rateForm, deposit_percent: e.target.value })} /></Field><Field label="Minimum stay (nights)"><input type="number" min="1" value={rateForm.min_stay} onChange={e => setRateForm({ ...rateForm, min_stay: e.target.value })} /></Field><Field label="Maximum stay (nights)"><input type="number" min="1" value={rateForm.max_stay ?? ''} onChange={e => setRateForm({ ...rateForm, max_stay: e.target.value })} /></Field><Field label="Cancellation terms" wide><textarea rows="3" value={rateForm.cancellation_policy || ''} onChange={e => setRateForm({ ...rateForm, cancellation_policy: e.target.value })} /></Field><label className="se-check"><input type="checkbox" checked={!!rateForm.refundable} onChange={e => setRateForm({ ...rateForm, refundable: e.target.checked })} /> Refundable rate</label><label className="se-check"><input type="checkbox" checked={!!rateForm.active} onChange={e => setRateForm({ ...rateForm, active: e.target.checked })} /> Publish this rate plan</label><div className="se-form-actions"><button type="button" className="se-btn" onClick={() => { setRateForm(blankRate()); setEditingRate(null); }}>Clear</button><button className="se-btn se-btn-primary" disabled={busy || !units.length}>{busy ? 'Saving…' : editingRate ? 'Update rate plan' : 'Create rate plan'}</button></div></form></section><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">PRICE BOOK</span><h3>Configured rate plans <small>{rates.length}</small></h3></div></div>{rates.length ? <div className="se-record-list">{rates.map(r => <article key={r.id}><div><b>{r.name}</b><small>{units.find(u => u.id === r.unit_type_id)?.name || 'Accommodation'} · {r.code || 'No code'}</small><p>{money(r.rate)} base · {r.weekend_rate == null ? 'No weekend override' : `${money(r.weekend_rate)} weekend`} · {r.pricing_mode.replace('_', ' ')}</p><span className={`se-pill ${r.active ? 'good' : 'muted'}`}>{r.active ? 'Active' : 'Inactive'} · min {r.min_stay} night(s)</span></div><div className="se-row-actions"><button onClick={() => { setRateForm({ ...blankRate(), ...r }); setEditingRate(r.id); }}>Edit</button><button className="danger-text" onClick={() => removeRecord('anaira_stay_rate_plans', r, 'rate plan')}>Delete</button></div></article>)}</div> : <Empty text="No rate plans created yet." />}</section></div>}

      {tab === 'Inventory' && <><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">DATE-WISE AVAILABILITY</span><h2>Inventory control</h2><p>Generate date-wise stock. Sold, held and blocked counters remain protected.</p></div></div><form className="se-form se-inventory-form" onSubmit={generateInventory}><Field label="Accommodation type"><select required value={inventoryForm.unit_type_id} onChange={e => setInventoryForm({ ...inventoryForm, unit_type_id: e.target.value })}><option value="">Select type</option>{units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></Field><Field label="Start date"><input type="date" required min={dateInIndia()} value={inventoryForm.from} onChange={e => setInventoryForm({ ...inventoryForm, from: e.target.value })} /></Field><Field label="End date (exclusive)"><input type="date" required min={inventoryForm.from} value={inventoryForm.to} onChange={e => setInventoryForm({ ...inventoryForm, to: e.target.value })} /></Field><Field label="Total units per day"><input type="number" min="0" required value={inventoryForm.total_units} onChange={e => setInventoryForm({ ...inventoryForm, total_units: e.target.value })} /></Field><div className="se-form-actions"><button className="se-btn se-btn-primary" disabled={busy || !units.length}>{busy ? 'Generating…' : 'Generate / update inventory'}</button></div></form></section><section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">INVENTORY LEDGER</span><h3>Daily availability <small>{inventory.length} dates</small></h3></div></div><div className="se-table-wrap"><table className="se-table"><thead><tr><th>Date</th><th>Accommodation</th><th>Total</th><th>Sold</th><th>Held</th><th>Blocked</th><th>Available</th><th>Controls</th></tr></thead><tbody>{inventory.slice(0, 250).map(row => { const available = Math.max(0, Number(row.total_units || 0) - Number(row.sold_units || 0) - Number(row.held_units || 0) - Number(row.blocked_units || 0)); return <tr key={row.id}><td>{row.stay_date}</td><td>{units.find(u => u.id === row.unit_type_id)?.name || '—'}</td><td><input className="se-number" type="number" min={Number(row.sold_units || 0) + Number(row.held_units || 0) + Number(row.blocked_units || 0)} defaultValue={row.total_units} onBlur={e => { if (Number(e.target.value) !== Number(row.total_units)) updateInventory(row, 'total_units', e.target.value); }} /></td><td>{row.sold_units}</td><td>{row.held_units}</td><td>{row.blocked_units}</td><td><b className={available > 0 && !row.closed ? 'se-available' : 'se-unavailable'}>{row.closed ? 'Closed' : available}</b></td><td><button className="se-table-action" disabled={busy} onClick={() => updateInventory(row, 'closed')}>{row.closed ? 'Reopen' : 'Close date'}</button></td></tr>; })}</tbody></table>{!inventory.length && <Empty text="No inventory dates found. Generate inventory to open availability." />}</div></section></>}

      {tab === 'Reservations' && <section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">BOOKING MANAGEMENT</span><h2>Reservations</h2><p>Review booking source, guest details, stay dates and payment position.</p></div><button className="se-btn" onClick={load} disabled={loading}>↻ Refresh</button></div><div className="se-filter-row"><input value={reservationQuery} onChange={e => setReservationQuery(e.target.value)} placeholder="Search booking ID, guest, phone or email…" /><select value={reservationStatus} onChange={e => setReservationStatus(e.target.value)}><option value="all">All statuses</option>{['payment_pending', 'confirmed', 'cancelled', 'expired', 'rejected'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></div><div className="se-table-wrap"><table className="se-table"><thead><tr><th>Booking</th><th>Guest</th><th>Stay dates</th><th>Guests</th><th>Amount / balance</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filteredReservations.map(r => <tr key={r.id}><td><b>{r.reservation_code || '—'}</b><small>{r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : ''}</small></td><td>{r.guest_name || '—'}<small>{r.guest_phone || r.guest_email || ''}</small></td><td>{r.check_in || '—'}<small>to {r.check_out || '—'}</small></td><td>{Number(r.adults || 0) + Number(r.children || 0)}<small>{r.adults || 0} adults · {r.children || 0} children</small></td><td><b>{money(r.total_amount)}</b><small>Paid {money(r.paid_amount)} · Due {money(r.balance_amount)}</small></td><td>{['cancelled', 'rejected', 'expired'].includes(String(r.status || '').toLowerCase()) ? 'Not due' : String(r.payment_status || 'pending').replace('_', ' ')}<small>{['cancelled', 'rejected', 'expired'].includes(String(r.status || '').toLowerCase()) ? 'Booking closed' : (r.payment_method || 'Method not set')}</small></td><td><span className={`se-pill ${r.status === 'confirmed' ? 'good' : ['cancelled', 'expired', 'rejected'].includes(r.status) ? 'muted' : 'warn'}`}>{String(r.status || 'unknown').replace('_', ' ')}</span></td><td><div className="se-row-actions se-booking-actions">{r.status === 'payment_pending' && <><button disabled={busy} onClick={() => runReservationAction(r, 'approve')}>Approve</button><button className="danger-text" disabled={busy} onClick={() => runReservationAction(r, 'reject')}>Reject</button></>}{r.status === 'confirmed' && Number(r.balance_amount || 0) > 0 && <button disabled={busy} onClick={() => { setPaymentTarget(r); setPaymentForm({ amount: String(r.balance_amount || ''), method: 'cash', reference: '', proofUrl: '', notes: '' }); }}>Collect payment</button>}{r.status === 'confirmed' && r.payment_status !== 'paid' && r.hms_reservation_id && <button disabled={busy} onClick={() => runReservationAction(r, 'verify_payment')}>Verify full payment</button>}</div></td></tr>)}</tbody></table>{!filteredReservations.length && <Empty text="No reservations match this view." />}</div><p className="se-footnote">Approve / reject and payment posting use the secured Supabase RPC workflow. Confirmed-booking cancellation and refunds are intentionally not exposed until a matching inventory-safe cancellation/refund RPC is available.</p>{paymentTarget && <div className="se-modal-backdrop"><form className="se-modal" onSubmit={saveReservationPayment}><div className="se-card-head"><div><span className="se-eyebrow">PAYMENT COLLECTION</span><h3>{paymentTarget.reservation_code}</h3><p>{paymentTarget.guest_name} · Outstanding {money(paymentTarget.balance_amount)}</p></div><button type="button" className="se-modal-close" onClick={() => setPaymentTarget(null)}>×</button></div><div className="se-form"><Field label="Amount (₹)"><input required type="number" min="0.01" max={paymentTarget.balance_amount} step="0.01" value={paymentForm.amount} onChange={e => setPaymentForm({ ...paymentForm, amount: e.target.value })} /></Field><Field label="Payment method"><select value={paymentForm.method} onChange={e => setPaymentForm({ ...paymentForm, method: e.target.value })}>{['cash','card','upi','bank_transfer','qr_upi','pay_at_stay','pay_at_hotel'].map(x => <option key={x} value={x}>{x.replaceAll('_', ' ')}</option>)}</select></Field><Field label="Reference / UTR"><input value={paymentForm.reference} onChange={e => setPaymentForm({ ...paymentForm, reference: e.target.value })} /></Field><Field label="Payment proof URL"><input type="url" value={paymentForm.proofUrl} onChange={e => setPaymentForm({ ...paymentForm, proofUrl: e.target.value })} /></Field><Field label="Notes" wide><textarea rows="2" value={paymentForm.notes} onChange={e => setPaymentForm({ ...paymentForm, notes: e.target.value })} /></Field></div><div className="se-form-actions"><button type="button" className="se-btn" onClick={() => setPaymentTarget(null)}>Cancel</button><button className="se-btn se-btn-primary" disabled={busy}>{busy ? 'Recording…' : 'Record payment'}</button></div></form></div>}</section>}

      {tab === 'Policies' && <section className="se-card"><div className="se-card-head"><div><span className="se-eyebrow">BOOKING RULES</span><h2>Policy configuration</h2><p>Property-wide guest policies are edited in the Property Profile. Rate-specific rules are configured under Rate Plans.</p></div></div><div className="se-policy-grid"><article><b>Cancellation policy</b><p>{property.cancellation_policy || 'Not configured yet.'}</p><button onClick={() => setTab('Property')}>Edit property policy →</button></article><article><b>Child policy</b><p>{property.child_policy || 'Not configured yet.'}</p><button onClick={() => setTab('Property')}>Edit child policy →</button></article><article><b>Pet policy</b><p>{property.pet_policy || 'Not configured yet.'}</p><button onClick={() => setTab('Property')}>Edit pet policy →</button></article><article><b>Stay restrictions</b><p>{rates.length ? `${rates.length} rate plan(s) configured with minimum/maximum stay and refundable rules.` : 'Create a rate plan to configure minimum stay, maximum stay and refundability.'}</p><button onClick={() => setTab('Rate Plans')}>Manage rate rules →</button></article><article><b>Inventory hold</b><p>Public booking workflow uses a 15-minute temporary inventory hold before final confirmation.</p><span className="se-pill good">Server-side workflow</span></article><article><b>Guest verification & payment proof</b><p>Guest verification and payment proof are handled by the public booking workflow; do not mark a reservation paid from this configuration screen.</p><span className="se-pill good">Protected workflow</span></article></div></section>}

      <footer className="se-footer"><span>ANAIRA STAYS · PROPERTY-SCOPED OPERATIONS</span><span>All dates follow India Standard Time (IST)</span></footer>
    </div>
    <style jsx global>{STYLES}</style>
  </main>;
}

function Empty({ text }) { return <div className="se-empty"><b>Nothing to show yet</b><span>{text}</span></div>; }
function ReservationTable({ rows, detailed = false }) {
  if (!rows.length) return <Empty text="No reservations match this view." />;
  return <div className="se-table-wrap"><table className="se-table"><thead><tr><th>Booking</th><th>Guest</th><th>Stay dates</th>{detailed && <><th>Guests</th><th>Source</th></>}<th>Amount</th><th>Payment</th><th>Status</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td><b>{r.reservation_code || '—'}</b><small>{r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : ''}</small></td><td>{r.guest_name || '—'}<small>{r.guest_phone || r.guest_email || ''}</small></td><td>{r.check_in || '—'}<small>to {r.check_out || '—'}</small></td>{detailed && <><td>{Number(r.adults || 0) + Number(r.children || 0)}<small>{r.adults || 0} adults · {r.children || 0} children</small></td><td>{String(r.source || 'Direct').replace(/[_-]/g, ' ')}</td></>}<td><b>{money(r.total_amount)}</b><small>Paid {money(r.paid_amount)} · Due {money(r.balance_amount)}</small></td><td>{['cancelled', 'rejected', 'expired'].includes(String(r.status || '').toLowerCase()) ? 'Not due' : String(r.payment_status || 'pending').replace('_', ' ')}<small>{['cancelled', 'rejected', 'expired'].includes(String(r.status || '').toLowerCase()) ? 'Booking closed' : (r.payment_method || 'Method not set')}</small></td><td><span className={`se-pill ${r.status === 'confirmed' ? 'good' : ['cancelled', 'expired', 'rejected'].includes(r.status) ? 'muted' : 'warn'}`}>{String(r.status || 'unknown').replace('_', ' ')}</span></td></tr>)}</tbody></table></div>;
}

const STYLES = `
.se-page{min-height:100vh;background:#f3f5f1;color:#183b2e;padding:28px 24px 18px;font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif}.se-shell{max-width:1440px;margin:0 auto}.se-hero{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;padding:28px 30px;border-radius:22px;background:linear-gradient(118deg,#102f25 0%,#1d4938 62%,#315e48 100%);color:#fff;box-shadow:0 18px 45px rgba(18,54,39,.14)}.se-eyebrow{display:block;font-size:10px;font-weight:850;letter-spacing:.16em;color:#a98b4d}.se-hero h1{font-family:Georgia,serif;font-size:clamp(30px,4vw,46px);font-weight:600;letter-spacing:-.035em;margin:9px 0}.se-hero p{margin:0;color:#d0ddd5;font-size:13px;max-width:650px}.se-hero-actions{display:flex;align-items:flex-end;gap:10px}.se-hero-actions .se-field{min-width:210px;color:#fff}.se-hero-actions select{background:#fff;color:#183b2e}.se-btn{border:1px solid #d7dfd8;background:#fff;color:#244536;border-radius:9px;padding:10px 14px;font-weight:750;font-size:12px;cursor:pointer}.se-btn:disabled{opacity:.55;cursor:not-allowed}.se-btn-light{background:#ffffff14;border-color:#ffffff45;color:#fff}.se-btn-primary{background:#173c2d;color:#fff;border-color:#173c2d}.se-type-switch{display:flex;gap:10px;margin:18px 0 12px}.se-type-switch button{min-width:150px;text-align:left;background:#fff;border:1px solid #e0e6de;border-radius:13px;padding:12px 16px;color:#375647;font-weight:800;cursor:pointer}.se-type-switch button small{display:block;font-size:10px;color:#849188;font-weight:600;margin-top:3px}.se-type-switch button.active{border-color:#214d38;background:#eaf1e9;box-shadow:inset 0 0 0 1px #214d38;color:#173c2d}.se-nav{display:flex;gap:4px;overflow:auto;border-bottom:1px solid #dce4dc;margin-bottom:18px;scrollbar-width:thin}.se-nav button{white-space:nowrap;border:0;background:transparent;padding:13px 15px;color:#728077;font-weight:750;font-size:12px;border-bottom:3px solid transparent;cursor:pointer}.se-nav button.active{color:#17432f;border-bottom-color:#b48d43}.se-alert{display:flex;align-items:center;justify-content:space-between;gap:12px;border-radius:10px;padding:12px 15px;margin:12px 0;font-size:12px}.se-alert button{border:0;background:transparent;font-size:18px;cursor:pointer;color:inherit}.se-alert.success{background:#e8f4e9;color:#245c39}.se-alert.danger{background:#fff0ed;color:#963e32}.se-alert.info{background:#edf3f7;color:#385c72}.se-inline{border:0;background:transparent;color:#174a34;font-weight:800;text-decoration:underline;cursor:pointer}.se-property-banner{margin-bottom:14px}.se-cover{min-height:190px;border-radius:18px;padding:24px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;background:linear-gradient(115deg,#173d2e,#476a4e);background-size:cover;background-position:center;color:#fff;overflow:hidden}.se-cover-copy span{font-size:9px;letter-spacing:.17em;font-weight:850;color:#dfc58c}.se-cover h2{font:600 clamp(25px,3vw,36px) Georgia,serif;margin:8px 0}.se-cover p{font-size:12px;color:#e0e9e2;margin:0}.se-status{font-size:10px;font-weight:800;border-radius:99px;padding:7px 10px;background:#ffffff20;border:1px solid #ffffff55;white-space:nowrap}.se-status.off{background:#8a433e}.se-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}.se-kpis>div{background:#fff;border:1px solid #e2e8e1;border-radius:14px;padding:17px 18px;box-shadow:0 5px 18px #193c2d08}.se-kpis span,.se-kpis small{display:block;color:#77847a;font-size:10px;font-weight:700}.se-kpis b{display:block;font:600 27px Georgia,serif;margin:8px 0 4px;color:#183e2e}.se-two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px}.se-align-start{align-items:start}.se-card{background:#fff;border:1px solid #e1e7df;border-radius:16px;padding:20px;margin-bottom:14px;box-shadow:0 6px 20px #193c2d07;min-width:0}.se-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:17px}.se-card-head h2,.se-card-head h3{font:600 23px Georgia,serif;margin:5px 0;color:#1b3e2e}.se-card-head h3{font-size:20px}.se-card-head p{font-size:11px;color:#7b887e;margin:4px 0}.se-card-head small{font:700 11px Inter,system-ui;color:#87948a}.se-live-dot{font-size:10px;color:#477d55;font-weight:800}.se-health-row{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #edf0ec;font-size:11px;color:#66746a}.se-health-row b{color:#214634}.se-quick-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}.se-quick-grid button{display:flex;flex-direction:column;gap:8px;align-items:flex-start;border:1px solid #e5ebe3;border-radius:11px;background:#f9fbf8;padding:13px;color:#a17b36;font-size:20px;cursor:pointer}.se-quick-grid button span{font-size:10px;font-weight:750;color:#365644;text-align:left}.se-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.se-field{display:flex;flex-direction:column;gap:6px;min-width:0;font-size:10px;font-weight:800;color:#52665a}.se-field input,.se-field select,.se-field textarea,.se-filter-row input,.se-filter-row select{width:100%;box-sizing:border-box;border:1px solid #dce4dc;border-radius:8px;background:#fff;color:#1d3d2e;padding:10px 11px;font:500 12px Inter,system-ui;outline:none}.se-field input:focus,.se-field select:focus,.se-field textarea:focus,.se-filter-row input:focus{border-color:#56846a;box-shadow:0 0 0 3px #56846a18}.se-field small{font-size:9px;color:#89958b;font-weight:500}.se-wide{grid-column:1/-1}.se-check{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:700;color:#4d6556}.se-check input{accent-color:#1e5138}.se-form-actions{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;padding-top:7px}.se-step{font-size:9px;font-weight:850;letter-spacing:.12em;color:#a17d3c}.se-record-list{display:grid;gap:0}.se-record-list article{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid #edf0ec}.se-record-list article:last-child{border-bottom:0}.se-record-list b{display:block;font-size:12px;color:#244532}.se-record-list small,.se-record-list p{display:block;font-size:10px;color:#829087;margin:5px 0}.se-row-actions{display:flex;align-items:flex-start;gap:6px;flex-shrink:0}.se-row-actions button,.se-policy-grid button{border:1px solid #dfe7df;border-radius:7px;background:#fff;padding:7px 9px;font-size:10px;font-weight:750;color:#365b45;cursor:pointer}.se-row-actions .danger-text{color:#a2473c}.se-pill{display:inline-flex;border-radius:99px;padding:5px 8px;font-size:9px;font-weight:800;text-transform:capitalize}.se-pill.good{background:#e8f4e9;color:#2d7043}.se-pill.warn{background:#fff3df;color:#92651c}.se-pill.muted{background:#eef1ed;color:#7c887e}.se-inventory-form{grid-template-columns:repeat(4,minmax(0,1fr));align-items:end}.se-inventory-form .se-form-actions{grid-column:1/-1}.se-table-wrap{width:100%;overflow:auto}.se-table{border-collapse:collapse;width:100%;min-width:760px;text-align:left}.se-table th{background:#f5f7f4;color:#78867c;font-size:9px;letter-spacing:.08em;text-transform:uppercase;padding:11px 10px;white-space:nowrap}.se-table td{padding:12px 10px;border-bottom:1px solid #edf0ec;font-size:10px;color:#425a4a;vertical-align:middle}.se-table td b{color:#254634}.se-table td small{display:block;color:#89958b;font-size:9px;margin-top:4px}.se-number{width:64px;border:1px solid #dfe6de;border-radius:6px;padding:6px;font-size:11px}.se-table-action{border:1px solid #dce5dc;background:#fff;border-radius:7px;padding:6px 8px;font-size:9px;font-weight:750;color:#3a6048;cursor:pointer}.se-available{color:#2c7945}.se-unavailable{color:#a14d3d}.se-filter-row{display:flex;gap:10px;margin-bottom:14px}.se-filter-row input{max-width:440px}.se-filter-row select{max-width:190px}.se-footnote{font-size:10px;color:#8a7760;line-height:1.5;margin:12px 0 0}.se-policy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.se-policy-grid article{border:1px solid #e7ece5;border-radius:12px;padding:15px}.se-policy-grid b{font-size:12px;color:#2d4e3a}.se-policy-grid p{font-size:11px;line-height:1.55;color:#7a887d;min-height:34px}.se-empty{display:flex;flex-direction:column;gap:5px;padding:25px;border:1px dashed #d7e0d6;border-radius:12px;text-align:center;color:#7c897f;font-size:11px}.se-empty b{color:#365743;font-size:12px}.se-login,.se-loading{max-width:420px;margin:12vh auto;background:#fff;padding:32px;border:1px solid #e1e7df;border-radius:18px;text-align:center}.se-mark{width:44px;height:44px;border-radius:13px;background:#173d2e;color:#e0c27e;display:grid;place-items:center;margin:0 auto;font:600 25px Georgia}.se-login h1{font:600 27px Georgia}.se-login p{font-size:12px;color:#78867c}.se-login a{display:inline-block;background:#173d2e;color:#fff;text-decoration:none;padding:10px 15px;border-radius:8px;font-size:12px;font-weight:800}.se-footer{display:flex;justify-content:space-between;gap:12px;padding:18px 2px;color:#87938a;font-size:9px;letter-spacing:.08em}.se-booking-actions{flex-wrap:wrap;min-width:140px}.se-modal-backdrop{position:fixed;inset:0;z-index:1000;background:#0b201bb8;display:grid;place-items:center;padding:16px}.se-modal{width:min(620px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:16px;padding:22px;box-shadow:0 25px 80px #0004}.se-modal-close{border:0;background:#f2f5f1;border-radius:50%;width:30px;height:30px;font-size:20px;cursor:pointer}.se-page button{transition:background .15s,border-color .15s}.se-page button:hover:not(:disabled){filter:brightness(.97)}
@media(max-width:900px){.se-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.se-two-col{grid-template-columns:1fr}.se-inventory-form{grid-template-columns:repeat(2,minmax(0,1fr))}.se-hero{align-items:flex-start;flex-direction:column}.se-hero-actions{width:100%;justify-content:space-between}}
@media(max-width:600px){.se-page{padding:12px}.se-hero{padding:20px;border-radius:16px}.se-hero-actions{align-items:stretch;flex-direction:column}.se-hero-actions .se-field{min-width:0}.se-type-switch{overflow:auto}.se-type-switch button{min-width:130px}.se-form,.se-inventory-form,.se-policy-grid{grid-template-columns:1fr}.se-wide,.se-form-actions,.se-inventory-form .se-form-actions{grid-column:1}.se-kpis{gap:8px}.se-kpis>div{padding:13px}.se-kpis b{font-size:23px}.se-card{padding:15px}.se-filter-row{flex-direction:column}.se-filter-row input,.se-filter-row select{max-width:none}.se-footer{flex-direction:column}.se-cover{min-height:170px;padding:17px;align-items:flex-start;flex-direction:column}.se-quick-grid{grid-template-columns:repeat(2,1fr)}}
`;
