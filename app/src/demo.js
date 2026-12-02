/* MODO DEMONSTRAÇÃO — backend simulado em memória (somente para apresentação). Dados fictícios. */
(() => {
  const BASE = 'https://demo.local';
  window.AC_CONFIG = { supabaseUrl: BASE, supabaseAnonKey: 'demo', sw: false, demo: true };
  const pad = (n) => String(n).padStart(2, '0');
  const sp = (d) => new Date(d.getTime() - 3 * 3600e3);
  const today = (() => { const s = sp(new Date()); return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`; })();
  const addD = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const ts = (d, hm) => new Date(`${d}T${hm}:00-03:00`).toISOString();
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2));
  const now = () => new Date().toISOString();
  const P1 = id(), P2 = id(), S1 = id(), S2 = id(), S3 = id(), S4 = id();
  const T = {
    ac_settings: [{ id: 1, business_name: 'Anderson Clarkson Concept', tagline: 'Hair Concept', description: 'Demonstração do sistema. Textos e valores fictícios.', address: 'Endereço de exemplo, 100', city: 'Cidade – UF', phone: '31900000000', whatsapp: '31900000000', instagram: '@andersonclarkson', business_hours: { 2: '09:00–19:00', 3: '09:00–19:00', 4: '09:00–19:00', 5: '09:00–19:00', 6: '09:00–17:00' }, slot_interval_min: 15, booking_lead_min: 60, booking_window_days: 60, online_booking_enabled: true, auto_confirm: false, timezone: 'America/Sao_Paulo', monthly_goal: 30000, payment_methods: ['pix', 'dinheiro', 'credito', 'debito', 'outros'], msg_templates: {}, vip_threshold: 1000, inactive_days: 60 }],
    ac_professionals: [{ id: P1, name: 'Anderson Clarkson', color: '#C5A46D', commission_pct: 0, active: true, online_booking: true, sort: 0, specialties: 'Mechas e loiros', photo_url: null }, { id: P2, name: 'Priscila', color: '#8FA3B8', commission_pct: 40, active: true, online_booking: true, sort: 1, specialties: 'Escova e tratamentos', photo_url: null }],
    ac_services: [
      { id: S1, name: 'Mechas grande abaixo do ombro', category: 'Mechas', duration_min: 330, price: 0, price_mode: 'consult', active: true, online_booking: true, sort: 0 },
      { id: S2, name: 'Corte feminino (exemplo)', category: 'Cortes', duration_min: 60, price: 150, price_mode: 'fixed', active: true, online_booking: true, sort: 0 },
      { id: S3, name: 'Escova modelada (exemplo)', category: 'Finalização', duration_min: 45, price: 90, price_mode: 'fixed', active: true, online_booking: true, sort: 0 },
      { id: S4, name: 'Hidratação (exemplo)', category: 'Tratamentos', duration_min: 60, price: 120, price_mode: 'from', active: true, online_booking: true, sort: 0 }],
    ac_professional_services: [[P1, S1], [P1, S2], [P2, S2], [P2, S3], [P2, S4]].map(([a, b]) => ({ professional_id: a, service_id: b })),
    ac_working_hours: [], ac_time_off: [], ac_clients: [], ac_appointments: [], ac_products: [{ id: id(), name: 'Shampoo profissional (exemplo)', price: 89.9, cost: 40, stock: 12, active: true, sku: null }],
    ac_sales: [], ac_sale_items: [], ac_payments: [], ac_commissions: [], ac_expenses: [], ac_cash_closings: [], ac_campaigns: [], ac_messages: [], ac_reviews: [], ac_portfolio: [], ac_audit_log: [],
    ac_staff: [{ user_id: 'demo-user', email: 'demo@acconcept.com', full_name: 'Anderson Clarkson', role: 'admin', professional_id: P1, active: true, created_at: now() }],
  };
  [P1, P2].forEach((p) => [2, 3, 4, 5].forEach((d) => T.ac_working_hours.push({ id: id(), professional_id: p, weekday: d, start_time: '09:00:00', end_time: '19:00:00' })));
  [P1, P2].forEach((p) => T.ac_working_hours.push({ id: id(), professional_id: p, weekday: 6, start_time: '09:00:00', end_time: '17:00:00' }));
  const names = ['Cliente Exemplo Ana', 'Cliente Exemplo Bia', 'Cliente Exemplo Carla', 'Cliente Exemplo Dani', 'Cliente Exemplo Elis', 'Cliente Exemplo Fê', 'Cliente Exemplo Gabi', 'Cliente Exemplo Helô'];
  names.forEach((n, i) => T.ac_clients.push({ id: id(), full_name: n, phone: '3190000000' + i, whatsapp: '3190000000' + i, email: null, birthdate: `199${i}-${today.slice(5, 7)}-${pad(10 + i)}`, marketing_consent: i % 3 !== 0, tags: [], source: i < 3 ? 'online' : 'manual', created_at: new Date(Date.now() - (i * 9 + 2) * 864e5).toISOString(), first_visit: null }));
  const mk = (ci, pi, si, d, hm, status, src = 'admin') => { const c = T.ac_clients[ci], s = T.ac_services[si], p = [P1, P2][pi]; const st = ts(d, hm); T.ac_appointments.push({ id: id(), client_id: c.id, client_name: c.full_name, client_phone: c.phone, professional_id: p, service_id: s.id, service_name: s.name, starts_at: st, ends_at: new Date(new Date(st).getTime() + s.duration_min * 6e4).toISOString(), price: s.price, status, source: src, notes: null, public_token: id(), created_at: now() }); };
  // agenda de exemplo (semana atual e passado recente)
  for (let k = -20; k <= 6; k++) { const d = addD(today, k); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w < 2) continue;
    const past = k < 0;
    mk((k + 40) % 8, 0, k % 4 === 0 ? 0 : 1, d, k % 4 === 0 ? '09:00' : '15:00', past ? 'completed' : k === 0 ? 'confirmed' : 'confirmed');
    mk((k + 43) % 8, 1, 2 + (Math.abs(k) % 2), d, '10:00', past ? (k % 7 === 0 ? 'no_show' : 'completed') : 'requested', k > 0 ? 'online' : 'admin');
    mk((k + 45) % 8, 1, 1, d, '14:30', past ? 'completed' : 'confirmed'); }
  // vendas dos concluídos
  T.ac_appointments.filter((a) => a.status === 'completed').forEach((a, i) => { const price = a.price || 480; const sid = id(); const created = a.ends_at; T.ac_sales.push({ id: sid, number: i + 1, client_id: a.client_id, appointment_id: a.id, subtotal: price, discount: 0, total: price, paid: price, status: 'paid', created_at: created });
    const it = { id: id(), sale_id: sid, kind: 'service', service_id: a.service_id, professional_id: a.professional_id, description: a.service_name, qty: 1, unit_price: price, total: price }; T.ac_sale_items.push(it);
    T.ac_payments.push({ id: id(), sale_id: sid, method: ['pix', 'credito', 'dinheiro', 'debito'][i % 4], amount: price, paid_at: created });
    const pct = T.ac_professionals.find((p) => p.id === a.professional_id).commission_pct; if (pct) T.ac_commissions.push({ id: id(), sale_item_id: it.id, professional_id: a.professional_id, pct, amount: Math.round(price * pct) / 100, status: 'open', created_at: created }); });
  T.ac_reviews.push({ id: id(), appointment_id: null, author_name: 'Cliente Exemplo Ana', professional_id: P1, rating: 5, comment: 'Avaliação de exemplo para demonstração.', published: true, created_at: now() });
  T.ac_expenses.push({ id: id(), description: 'Produtos (exemplo)', category: 'Produtos', amount: 650, method: 'pix', expense_date: addD(today, -3), created_at: now() });

  /* ---------- motor de consulta estilo PostgREST ---------- */
  const view = () => T.ac_clients.map((c) => { const ap = T.ac_appointments.filter((a) => a.client_id === c.id); const done = ap.filter((a) => a.status === 'completed');
    return { ...c, visits: done.length, cancellations: ap.filter((a) => ['cancelled', 'no_show'].includes(a.status)).length, last_visit: done.map((a) => a.starts_at).sort().pop() || null,
      next_visit: ap.filter((a) => a.starts_at > now() && ['requested', 'confirmed'].includes(a.status)).map((a) => a.starts_at).sort()[0] || null,
      total_spent: T.ac_sales.filter((s) => s.client_id === c.id && s.status !== 'void').reduce((x, s) => x + +s.total, 0) }; });
  const rows = (t) => (t === 'ac_client_overview' ? view() : T[t] || []);
  const cmp = (a, b) => { if (a == null) return null; const na = +a, nb = +b; if (!isNaN(na) && !isNaN(nb) && String(b).trim() !== '' && !/^\d{4}-/.test(String(b))) return na - nb; const da = Date.parse(a), dbb = Date.parse(b); if (/^\d{4}-/.test(String(b)) && !isNaN(da) && !isNaN(dbb)) return da - dbb; return String(a).localeCompare(String(b)); };
  const test = (val, expr) => {
    const neg = expr.startsWith('not.'); if (neg) expr = expr.slice(4);
    const [op, ...rest] = expr.split('.'); const arg = decodeURIComponent(rest.join('.'));
    let r;
    if (op === 'eq') r = String(val) === arg; else if (op === 'neq') r = String(val) !== arg;
    else if (op === 'gt') r = cmp(val, arg) > 0; else if (op === 'gte') r = cmp(val, arg) >= 0; else if (op === 'lt') r = cmp(val, arg) < 0; else if (op === 'lte') r = cmp(val, arg) <= 0;
    else if (op === 'is') r = arg === 'null' ? val == null : arg === 'true' ? val === true : val === false;
    else if (op === 'in') r = arg.replace(/^\(|\)$/g, '').split(',').includes(String(val));
    else if (op === 'ilike' || op === 'like') { const q = arg.replace(/\*/g, '').toLowerCase(); r = String(val ?? '').toLowerCase().includes(q); }
    else if (op === 'cs') { const q = arg.replace(/[{}]/g, ''); r = (val || []).includes(q); }
    else r = true;
    return neg ? !r : r;
  };
  const getPath = (o, k) => k.split('.').reduce((x, p) => (x == null ? x : Array.isArray(x) ? x[0]?.[p] : x[p]), o);
  const EMB = {
    ac_clients: (r) => T.ac_clients.find((c) => c.id === r.client_id) || null,
    ac_sale_items: (r) => T.ac_sale_items.filter((i) => i.sale_id === r.id).map((i) => (r.__depth ? i : i)),
    ac_payments: (r) => T.ac_payments.filter((p) => p.sale_id === r.id),
    ac_sales: (r) => { const s = T.ac_sales.find((x) => x.id === r.sale_id); return s ? { ...s } : null; },
  };
  function embed(t, list, select) {
    const m = [...select.matchAll(/(ac_\w+)(!inner)?\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)];
    return list.map((r) => { const o = { ...r }; m.forEach(([, rel, , inner]) => { let v = EMB[rel] ? EMB[rel](r) : null;
      if (rel === 'ac_sale_items' && t === 'ac_commissions') v = (() => { const it = T.ac_sale_items.find((i) => i.id === r.sale_item_id); return it ? { ...it, ac_sales: T.ac_sales.find((s) => s.id === it.sale_id) } : null; })();
      if (rel === 'ac_sales' && /ac_sales\(/.test(inner) === false && t === 'ac_sale_items') v = T.ac_sales.find((s) => s.id === r.sale_id) || null;
      o[rel] = v; }); return o; });
  }
  function query(t, qs) {
    const p = new URLSearchParams(qs); let list = rows(t).map((r) => ({ ...r }));
    list = embed(t, list, p.get('select') || '*');
    for (const [k, v] of p.entries()) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k)) continue;
      if (k === 'or') { const parts = v.replace(/^\(|\)$/g, '').split(/,(?![^(]*\))/); list = list.filter((r) => parts.some((pt) => { const [c, ...e] = pt.split('.'); return test(getPath(r, c), e.join('.')); })); continue; }
      list = list.filter((r) => test(getPath(r, k), v));
    }
    const ord = p.get('order'); if (ord) { const keys = ord.split(',').map((o) => o.split('.')); list.sort((a, b) => { for (const [k, dir, nl] of keys) { const x = a[k], y = b[k]; if (x === y) continue; if (x == null) return nl === 'nullslast' ? 1 : -1; if (y == null) return nl === 'nullslast' ? -1 : 1; const c = x > y ? 1 : -1; return dir === 'desc' ? -c : c; } return 0; }); }
    const total = list.length; const off = +p.get('offset') || 0; const lim = p.get('limit') ? +p.get('limit') : 1e9;
    return { list: list.slice(off, off + lim), total };
  }
  const minutes = (iso) => { const s = sp(new Date(iso)); return s.getUTCHours() * 60 + s.getUTCMinutes(); };
  const overlap = (a1, a2, b1, b2) => new Date(a1) < new Date(b2) && new Date(b1) < new Date(a2);
  function slots(sid, pid, date, isPublic = true) {
    const st = T.ac_settings[0], svc = T.ac_services.find((s) => s.id === sid); if (!svc) return [];
    const out = []; const dw = new Date(date + 'T12:00:00Z').getUTCDay(); const min = Date.now() + st.booking_lead_min * 6e4;
    T.ac_professionals.filter((p) => p.active && (!pid || p.id === pid) && T.ac_professional_services.some((x) => x.professional_id === p.id && x.service_id === sid)).forEach((p) => {
      T.ac_working_hours.filter((h) => h.professional_id === p.id && h.weekday === dw).forEach((h) => { let t = new Date(ts(date, h.start_time.slice(0, 5))).getTime(); const end = new Date(ts(date, h.end_time.slice(0, 5))).getTime();
        while (t + svc.duration_min * 6e4 <= end) { const s = new Date(t).toISOString(), e = new Date(t + svc.duration_min * 6e4).toISOString();
          if ((!isPublic || t >= min) && !T.ac_appointments.some((a) => a.professional_id === p.id && !['cancelled', 'no_show'].includes(a.status) && overlap(s, e, a.starts_at, a.ends_at)) && !T.ac_time_off.some((o) => (!o.professional_id || o.professional_id === p.id) && overlap(s, e, o.starts_at, o.ends_at))) out.push({ professional_id: p.id, starts_at: s, ends_at: e });
          t += st.slot_interval_min * 6e4; } }); });
    return out;
  }
  const conflict = (a, ignore) => T.ac_appointments.some((x) => x.id !== ignore && x.professional_id === a.professional_id && !['cancelled', 'no_show'].includes(x.status) && !['cancelled', 'no_show'].includes(a.status) && overlap(a.starts_at, a.ends_at, x.starts_at, x.ends_at));
  const err = (message, code = 'P0001', status = 400) => ({ status, body: { message, code } });
  function snapshot(a) { const c = T.ac_clients.find((x) => x.id === a.client_id); if (c) { a.client_name = c.full_name; a.client_phone = c.phone; } const s = T.ac_services.find((x) => x.id === a.service_id); if (s) a.service_name = s.name; return a; }
  function dashboard(from, to) {
    const f = new Date(ts(from, '00:00')), tt = new Date(ts(addD(to, 1), '00:00')); const inR = (x) => new Date(x) >= f && new Date(x) < tt;
    const ap = T.ac_appointments.filter((a) => inR(a.starts_at)); const sales = T.ac_sales.filter((s) => s.status !== 'void' && inR(s.created_at));
    const days = []; for (let d = from; d <= to; d = addD(d, 1)) days.push(d);
    const work = days.reduce((x, d) => x + T.ac_working_hours.filter((h) => h.weekday === new Date(d + 'T12:00:00Z').getUTCDay()).reduce((y, h) => y + (parseInt(h.end_time) - parseInt(h.start_time)) * 60, 0), 0);
    const tm = new Date(ts(today.slice(0, 8) + '01', '00:00')), td = new Date(ts(today, '00:00'));
    const rev = (arr) => arr.reduce((x, s) => x + +s.total, 0); const top = {}; ap.filter((a) => !['cancelled', 'no_show'].includes(a.status)).forEach((a) => { top[a.service_name] = (top[a.service_name] || 0) + 1; });
    const pm = {}; T.ac_payments.filter((p) => inR(p.paid_at)).forEach((p) => (pm[p.method] = (pm[p.method] || 0) + +p.amount));
    return { finance_visible: true, revenue: rev(sales), received: Object.values(pm).reduce((a, b) => a + b, 0), pending: T.ac_sales.filter((s) => ['pending', 'partial'].includes(s.status)).reduce((x, s) => x + s.total - s.paid, 0), sales_count: sales.length, avg_ticket: sales.length ? rev(sales) / sales.length : 0,
      revenue_today: rev(T.ac_sales.filter((s) => s.status !== 'void' && new Date(s.created_at) >= td)), revenue_month: rev(T.ac_sales.filter((s) => s.status !== 'void' && new Date(s.created_at) >= tm)), monthly_goal: T.ac_settings[0].monthly_goal,
      expenses: T.ac_expenses.filter((e) => e.expense_date >= from && e.expense_date <= to).reduce((x, e) => x + +e.amount, 0),
      appointments: ap.filter((a) => a.status !== 'cancelled').length, completed: ap.filter((a) => a.status === 'completed').length, cancelled: ap.filter((a) => a.status === 'cancelled').length, no_show: ap.filter((a) => a.status === 'no_show').length, online: ap.filter((a) => a.source === 'online').length,
      booked_minutes: ap.filter((a) => !['cancelled', 'no_show'].includes(a.status)).reduce((x, a) => x + (new Date(a.ends_at) - new Date(a.starts_at)) / 6e4, 0), work_minutes: work,
      new_clients: T.ac_clients.filter((c) => inR(c.created_at)).length, recurring_clients: new Set(ap.filter((a) => T.ac_appointments.some((b) => b.client_id === a.client_id && new Date(b.starts_at) < f && b.status === 'completed')).map((a) => a.client_id)).size, returning_in_period: new Set(ap.map((a) => a.client_id)).size,
      top_services: Object.entries(top).sort((a, b) => b[1] - a[1]).map(([name, qty]) => ({ name, qty, amount: 0 })),
      by_professional: T.ac_professionals.map((p) => ({ id: p.id, name: p.name, color: p.color, commission_pct: p.commission_pct, appointments: ap.filter((a) => a.professional_id === p.id && !['cancelled', 'no_show'].includes(a.status)).length, revenue: T.ac_sale_items.filter((i) => i.professional_id === p.id && sales.some((s) => s.id === i.sale_id)).reduce((x, i) => x + +i.total, 0), commission: T.ac_commissions.filter((c) => c.professional_id === p.id && inR(c.created_at)).reduce((x, c) => x + +c.amount, 0) })),
      daily: days.map((d) => ({ day: d, revenue: rev(sales.filter((s) => new Date(s.created_at) >= new Date(ts(d, '00:00')) && new Date(s.created_at) < new Date(ts(addD(d, 1), '00:00')))), appointments: ap.filter((a) => a.starts_at >= ts(d, '00:00') && a.starts_at < ts(addD(d, 1), '00:00') && !['cancelled', 'no_show'].includes(a.status)).length })),
      payments_by_method: pm };
  }
  const refresh = (sid) => { const s = T.ac_sales.find((x) => x.id === sid); s.paid = T.ac_payments.filter((p) => p.sale_id === sid).reduce((x, p) => x + +p.amount, 0); s.status = s.status === 'void' ? 'void' : s.paid >= s.total ? 'paid' : s.paid > 0 ? 'partial' : 'pending'; };
  const RPC = {
    ac_me: () => ({ user_id: 'demo-user', email: 'demo@acconcept.com', staff: T.ac_staff[0], needs_owner: false }),
    ac_public_profile: () => { const st = T.ac_settings[0]; const rv = T.ac_reviews.filter((r) => r.published); return { business: { ...st, name: st.business_name }, services: T.ac_services.filter((s) => s.active && s.online_booking).map((s) => ({ ...s, professionals: T.ac_professional_services.filter((x) => x.service_id === s.id).map((x) => x.professional_id) })), professionals: T.ac_professionals.filter((p) => p.active && p.online_booking), portfolio: T.ac_portfolio, reviews: rv.map((r) => ({ rating: r.rating, comment: r.comment, reply: r.reply, author: (r.author_name || 'Cliente').split(' ')[0], date: r.created_at })), rating: { avg: rv.length ? rv.reduce((a, r) => a + r.rating, 0) / rv.length : null, count: rv.length } }; },
    ac_available_slots: (a) => slots(a.p_service, a.p_professional, a.p_date, false && 0 || !document.querySelector('#app-shell')),
    ac_available_days: (a) => Array.from({ length: Math.min(a.p_days || 31, 62) }, (_, i) => { const d = addD(a.p_from, i); return { day: d, slots: slots(a.p_service, a.p_professional, d).length }; }),
    ac_public_book: (a) => { const sl = slots(a.p_service, a.p_professional, (sp(new Date(a.p_starts_at)).toISOString().slice(0, 10))).find((s) => s.starts_at === new Date(a.p_starts_at).toISOString()); if (!sl) return err('Este horário não está mais disponível. Escolha outro.');
      const ph = String(a.p_phone).replace(/\D/g, ''); let c = T.ac_clients.find((x) => x.phone === ph); if (!c) { c = { id: id(), full_name: a.p_name, phone: ph, whatsapp: ph, email: a.p_email, marketing_consent: !!a.p_consent, tags: [], source: 'online', created_at: now() }; T.ac_clients.push(c); }
      const svc = T.ac_services.find((s) => s.id === a.p_service); const ap = snapshot({ id: id(), client_id: c.id, professional_id: sl.professional_id, service_id: svc.id, starts_at: sl.starts_at, ends_at: sl.ends_at, price: svc.price, status: 'requested', source: 'online', notes: a.p_notes, public_token: id(), created_at: now() }); T.ac_appointments.push(ap);
      return { token: ap.public_token, status: ap.status, starts_at: ap.starts_at, ends_at: ap.ends_at, service: svc.name }; },
    ac_public_appointment: (a) => { const x = T.ac_appointments.find((y) => y.public_token === a.p_token); if (!x) return null; return { status: x.status, starts_at: x.starts_at, ends_at: x.ends_at, service: x.service_name, price: x.price, professional: T.ac_professionals.find((p) => p.id === x.professional_id)?.name, client: (x.client_name || '').split(' ')[0], can_cancel: ['requested', 'confirmed'].includes(x.status) && new Date(x.starts_at) > Date.now() + 72e5, can_review: x.status === 'completed' && !T.ac_reviews.some((r) => r.appointment_id === x.id), business: T.ac_settings[0].business_name, address: T.ac_settings[0].address }; },
    ac_public_cancel: (a) => { const x = T.ac_appointments.find((y) => y.public_token === a.p_token); x.status = 'cancelled'; x.cancel_reason = 'Cancelado pelo cliente (online)'; return { ok: true }; },
    ac_submit_review: (a) => { const x = T.ac_appointments.find((y) => y.public_token === a.p_token); T.ac_reviews.unshift({ id: id(), appointment_id: x.id, author_name: x.client_name, professional_id: x.professional_id, rating: a.p_rating, comment: a.p_comment, published: true, created_at: now() }); return { ok: true }; },
    ac_dashboard: (a) => dashboard(a.p_from, a.p_to),
    ac_create_sale: ({ p }) => { const sub = p.items.reduce((x, i) => x + i.qty * i.unit_price, 0); const total = sub - (+p.discount || 0); const sid = id(); const number = T.ac_sales.length + 1;
      T.ac_sales.push({ id: sid, number, client_id: p.client_id, appointment_id: p.appointment_id, subtotal: sub, discount: +p.discount || 0, total, paid: 0, status: 'pending', notes: p.notes, created_at: now() });
      p.items.forEach((i) => { const desc = i.kind === 'service' ? T.ac_services.find((s) => s.id === i.service_id)?.name : T.ac_products.find((s) => s.id === i.product_id)?.name; const it = { id: id(), sale_id: sid, ...i, description: desc, total: i.qty * i.unit_price }; T.ac_sale_items.push(it); const pr = T.ac_professionals.find((x) => x.id === i.professional_id); if (pr?.commission_pct) T.ac_commissions.push({ id: id(), sale_item_id: it.id, professional_id: pr.id, pct: pr.commission_pct, amount: Math.round(it.total * (sub ? total / sub : 0) * pr.commission_pct) / 100, status: 'open', created_at: now() }); });
      p.payments.forEach((x) => T.ac_payments.push({ id: id(), sale_id: sid, method: x.method, amount: x.amount, notes: x.notes, paid_at: now() })); refresh(sid);
      if (p.appointment_id) { const a = T.ac_appointments.find((y) => y.id === p.appointment_id); if (a) a.status = 'completed'; }
      return { id: sid, number, total }; },
    ac_add_payment: (a) => { T.ac_payments.push({ id: id(), sale_id: a.p_sale, method: a.p_method, amount: a.p_amount, paid_at: now() }); refresh(a.p_sale); return { ok: true }; },
    ac_void_sale: (a) => { const s = T.ac_sales.find((x) => x.id === a.p_sale); s.status = 'void'; s.void_reason = a.p_reason; s.voided_at = now(); return { ok: true }; },
    ac_set_staff: (a) => { T.ac_staff.push({ user_id: id(), email: a.p_email, full_name: a.p_name, role: a.p_role, professional_id: a.p_professional_id, active: a.p_active, created_at: now() }); return { ok: true }; },
    ac_claim_owner: () => ({ ok: true }),
  };
  async function handle(method, url, body, headers) {
    const u = new URL(url); const path = u.pathname; const qs = u.search.slice(1);
    if (path.startsWith('/auth/v1/')) return { status: 200, body: { access_token: 'demo', refresh_token: 'demo', expires_in: 86400, user: { id: 'demo-user' } } };
    if (path.startsWith('/storage/v1/object/')) return { status: 200, body: { Key: path } };
    let m = path.match(/^\/rest\/v1\/rpc\/(\w+)/);
    if (m) { const r = RPC[m[1]] ? RPC[m[1]](body || {}) : []; return r && r.status && r.body ? r : { status: 200, body: r }; }
    m = path.match(/^\/rest\/v1\/(\w+)/); if (!m) return { status: 404, body: {} };
    const t = m[1];
    if (method === 'GET') { const { list, total } = query(t, qs); return { status: 200, body: list, headers: { 'content-range': `0-${list.length}/${total}` } }; }
    if (method === 'POST') { const arr = (Array.isArray(body) ? body : [body]).map((r) => ({ id: id(), created_at: now(), ...r })); for (const r of arr) { if (t === 'ac_appointments') { snapshot(r); r.public_token = id(); r.status ||= 'confirmed'; if (conflict(r)) return err('conflicting key value violates exclusion constraint "ac_no_overlap"', '23P01', 409); } if (t === 'ac_clients') { r.phone = r.phone ? String(r.phone).replace(/\D/g, '') : null; r.tags ||= []; } T[t].push(r); } return { status: 201, body: arr }; }
    if (method === 'PATCH') { const { list } = query(t, qs); const out = []; for (const r of list) { const orig = T[t].find((x) => (x.id ?? x.user_id) === (r.id ?? r.user_id)); const next = { ...orig, ...body }; if (t === 'ac_appointments') { snapshot(next); if (conflict(next, orig.id)) return err('conflicting key value violates exclusion constraint "ac_no_overlap"', '23P01', 409); } Object.assign(orig, next); out.push(orig); } return { status: 200, body: out }; }
    if (method === 'DELETE') { const { list } = query(t, qs); const ids = new Set(list.map((r) => r.id ?? r.user_id + r.service_id)); T[t] = T[t].filter((r) => !list.some((x) => x === r || (x.id && x.id === r.id) || (x.professional_id === r.professional_id && x.service_id === r.service_id && !x.id))); return { status: 204, body: null }; }
    return { status: 405, body: {} };
  }
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.startsWith(BASE)) return realFetch(input, init);
    let body = init.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch {} }
    const r = await handle((init.method || 'GET').toUpperCase(), url, body, init.headers || {});
    await new Promise((res) => setTimeout(res, 120));
    return new Response(r.body == null ? '' : JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json', ...(r.headers || {}) } });
  };
  // storage em demo: usa blob local para pré-visualizar imagens
  window.AC_DEMO_UPLOAD = (file) => URL.createObjectURL(file);
  // faixa de demonstração
  document.addEventListener('DOMContentLoaded', () => {});
  const tag = () => { if (document.getElementById('demo-tag')) return; const d = document.createElement('div'); d.id = 'demo-tag'; d.textContent = 'DEMONSTRAÇÃO · dados fictícios'; d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(98px + env(safe-area-inset-bottom,0px));white-space:nowrap;z-index:300;opacity:.9;font:600 9.5px/1 -apple-system,Inter,sans-serif;letter-spacing:.14em;padding:6px 10px;border-radius:99px;background:rgba(197,164,109,.92);color:#140f07;pointer-events:none'; document.body.appendChild(d); };
  new MutationObserver(tag).observe(document.documentElement, { childList: true, subtree: true });
  try { localStorage.setItem('ac.session', JSON.stringify({ access_token: 'demo', refresh_token: 'demo', expires_at: Date.now() / 1000 + 864000 })); } catch {}
})();
