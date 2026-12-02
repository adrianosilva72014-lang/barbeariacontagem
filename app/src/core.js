/* ANDERSON CLARKSON CONCEPT — núcleo: config, API Supabase, utilidades, UI base */
'use strict';
const CFG = window.AC_CONFIG || {};
const SB_URL = CFG.supabaseUrl;
const SB_KEY = CFG.supabaseAnonKey; // chave pública (anon) — segura no frontend; a proteção real é o RLS
const TZ = 'America/Sao_Paulo';
const TZ_OFFSET = '-03:00'; // Brasília não tem horário de verão desde 2019

/* ---------------- utilidades ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (n, d = 0) => (Number(n) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (n) => `${num(n * 100, 0)}%`;
const digits = (s) => String(s || '').replace(/\D/g, '');
const fmtPhone = (s) => {
  const d = digits(s).replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return s || '';
};
const waNumber = (s) => { const d = digits(s); return d.length <= 11 ? '55' + d : d; };
const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text || '')}`;
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const uid = () => Math.random().toString(36).slice(2, 10);
const safeQ = (q) => String(q || '').replace(/[,()*:%\\]/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* datas — tudo exibido no fuso de Brasília */
const pad = (n) => String(n).padStart(2, '0');
const spDate = (d) => new Date(new Date(d).getTime() - 3 * 3600e3); // getUTC* = partes em Brasília
const todayISO = () => { const s = spDate(Date.now()); return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`; };
const isoDateOf = (ts) => { const s = spDate(ts); return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`; };
const timeOf = (ts) => { const s = spDate(ts); return `${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}`; };
const minutesOf = (ts) => { const s = spDate(ts); return s.getUTCHours() * 60 + s.getUTCMinutes(); };
const toTs = (dateISO, hhmm) => `${dateISO}T${hhmm.length === 5 ? hhmm + ':00' : hhmm}${TZ_OFFSET}`;
const addDays = (dateISO, n) => { const d = new Date(dateISO + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (dateISO) => new Date(dateISO + 'T12:00:00Z').getUTCDay();
const startOfWeek = (dateISO) => addDays(dateISO, -dow(dateISO));
const startOfMonth = (dateISO) => dateISO.slice(0, 8) + '01';
const endOfMonth = (dateISO) => { const d = new Date(dateISO.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WDL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MOL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const fmtDate = (iso, o = {}) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return o.long ? `${WDL[dow(iso.slice(0, 10))]}, ${d} de ${MOL[m - 1].toLowerCase()}` : `${pad(d)}/${pad(m)}${o.year ? '/' + y : ''}`; };
const fmtDT = (ts) => `${fmtDate(isoDateOf(ts))} ${timeOf(ts)}`;
const hm = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? pad(m) : ''}` : `${m}min`; };
const minToHHMM = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const hhmmToMin = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const age = (birth) => { if (!birth) return null; const t = todayISO(); let a = +t.slice(0, 4) - +birth.slice(0, 4); if (t.slice(5) < birth.slice(5, 10)) a--; return a; };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);

const STATUS = {
  requested: 'Solicitado', confirmed: 'Confirmado', in_service: 'Em atendimento',
  completed: 'Concluído', cancelled: 'Cancelado', no_show: 'Não compareceu',
};
const SALE_STATUS = { paid: 'Pago', partial: 'Parcial', pending: 'Pendente', void: 'Estornado' };
const PAY = { pix: 'Pix', dinheiro: 'Dinheiro', credito: 'Cartão de crédito', debito: 'Cartão de débito', outros: 'Outros' };
const ROLES = { admin: 'Administrador', manager: 'Gerente', professional: 'Profissional', receptionist: 'Recepcionista' };
const pill = (st, map = STATUS) => `<span class="pill st-${st}">${esc(map[st] || st)}</span>`;
const priceLabel = (s) => s.price_mode === 'consult' ? 'Sob consulta' : (s.price_mode === 'from' ? 'a partir de ' : '') + brl(s.price);

/* ---------------- ícones (traço fino, minimalistas) ---------------- */
const IC = {
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 5.2a3.3 3.3 0 0 1 0 6.6M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  megaphone: '<path d="M3.5 10v4a1 1 0 0 0 1 1H7l7 4.5v-15L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M17.5 9a4 4 0 0 1 0 6M7 15l1.5 5"/>',
  store: '<path d="M4 9.5V20h16V9.5"/><path d="M3 9.5 5 4h14l2 5.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  phone: '<path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z"/>',
  chat: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.5L3.5 20.5l1.4-4.6A8.4 8.4 0 1 1 20.5 11.6z"/><path d="M9 10h6M9 13.5h4"/>',
  share: '<path d="M12 3.5v12M7.5 8 12 3.5 16.5 8"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 2.5-2.5L20 19"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" fill="currentColor" stroke="none"/>',
  starO: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z"/>',
  team: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20.5c.7-3.7 3.6-5.8 7-5.8s6.3 2.1 7 5.8"/>',
  logout: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  scissors: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.6 8 20 18M8.6 16 20 6"/>',
  gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5V20h14v-7.5M12 8.5V20M12 8.5S10.5 4 8 4a2.2 2.2 0 0 0 0 4.5zM12 8.5S13.5 4 16 4a2.2 2.2 0 0 1 0 4.5z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4"/><rect x="4" y="9" width="16" height="11" rx="2.5"/><circle cx="16" cy="14.5" r="1.2"/>',
  trend: '<path d="m3.5 16.5 6-6 4 4 7-7"/><path d="M15 7.5h5.5V13"/>',
  sparkle: '<path d="M12 3.5 13.8 10 20.5 12l-6.7 2L12 20.5 10.2 14 3.5 12l6.7-2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  insta: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor"/>',
  crown: '<path d="m3.5 8 4.5 4 4-7 4 7 4.5-4-2 10.5h-13z"/>',
  package: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  google: '<path d="M20.5 12.2c0-.6-.1-1.2-.2-1.7H12v3.3h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.6-3.9 2.6-6.5z"/><path d="M12 21c2.4 0 4.5-.8 5.9-2.2L15 16.6c-.8.5-1.8.9-3 .9-2.3 0-4.3-1.6-5-3.7H4v2.3A9 9 0 0 0 12 21z"/><path d="M7 13.8a5.4 5.4 0 0 1 0-3.6V7.9H4a9 9 0 0 0 0 8.2z"/><path d="M12 6.5c1.3 0 2.5.5 3.4 1.3L18 5.3A9 9 0 0 0 4 7.9l3 2.3c.7-2.1 2.7-3.7 5-3.7z"/>',
};
const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const stars = (n) => `<span class="stars">${[1, 2, 3, 4, 5].map((i) => icon(i <= Math.round(n) ? 'star' : 'starO')).join('')}</span>`;

/* ---------------- Supabase (REST/Auth/Storage via fetch) ---------------- */
const Auth = {
  KEY: 'ac.session',
  session: null,
  load() { try { this.session = JSON.parse(localStorage.getItem(this.KEY)); } catch { this.session = null; } return this.session; },
  save(s) { this.session = s; try { s ? localStorage.setItem(this.KEY, JSON.stringify(s)) : localStorage.removeItem(this.KEY); } catch {} },
  async call(path, body, method = 'POST', token) {
    const r = await fetch(`${SB_URL}/auth/v1/${path}`, {
      method, headers: { apikey: SB_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(authMsg(j));
    return j;
  },
  store(j) { if (!j.access_token) return null; const s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user }; this.save(s); return s; },
  async signIn(email, password) { return this.store(await this.call('token?grant_type=password', { email, password })); },
  async signUp(email, password, name) {
    const j = await this.call(`signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email, password, data: { full_name: name } });
    return { session: this.store(j), user: j.user || j };
  },
  async recover(email) { return this.call('recover', { email, redirect_to: location.origin + location.pathname }); },
  async updatePassword(password) { await ensureFresh(); return this.call('user', { password }, 'PUT', this.session?.access_token); },
  async refresh() {
    if (!this.session?.refresh_token) return null;
    try { return this.store(await this.call('token?grant_type=refresh_token', { refresh_token: this.session.refresh_token })); }
    catch { this.save(null); return null; }
  },
  async signOut() { try { await this.call('logout', null, 'POST', this.session?.access_token); } catch {} this.save(null); },
};
function authMsg(j) {
  const m = (j.msg || j.error_description || j.message || j.error || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  if (m.includes('already registered') || m.includes('already exists')) return 'Este e-mail já possui conta. Faça login.';
  if (m.includes('password should be')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('rate limit')) return 'Muitas tentativas. Aguarde alguns minutos.';
  return j.msg || j.error_description || j.message || 'Não foi possível concluir. Tente novamente.';
}
let refreshing = null;
async function ensureFresh() {
  const s = Auth.session;
  if (s && s.expires_at - 60 < Date.now() / 1000) { refreshing ||= Auth.refresh().finally(() => (refreshing = null)); await refreshing; }
}
function dbMsg(j, status) {
  const m = j?.message || '';
  if (/ac_no_overlap|exclusion/i.test(m) || j?.code === '23P01') return 'Conflito de horário: este profissional já tem um atendimento nesse período.';
  if (j?.code === '23505') return 'Registro duplicado (ex.: telefone já cadastrado).';
  if (j?.code === '42501' || status === 403) return m && !/permission denied|row-level/i.test(m) ? m : 'Você não tem permissão para esta ação.';
  if (j?.code === '23503') return 'Este registro está vinculado a outros dados e não pode ser removido.';
  if (j?.code === '23514') return 'Valor inválido em algum campo.';
  if (status === 401) return 'Sessão expirada. Entre novamente.';
  return m || 'Erro inesperado. Tente novamente.';
}
async function api(path, { method = 'GET', body, headers = {}, raw } = {}) {
  await ensureFresh();
  const token = Auth.session?.access_token || SB_KEY;
  let r;
  try {
    r = await fetch(`${SB_URL}${path}`, {
      method,
      headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, ...(raw ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) { throw new Error('Sem conexão com o servidor. Verifique sua internet.'); }
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { j = txt; }
  if (!r.ok) {
    if (r.status === 401 && Auth.session) { Auth.save(null); setTimeout(() => go('/login'), 50); }
    const err = new Error(dbMsg(j, r.status)); err.status = r.status; err.detail = j; throw err;
  }
  return j;
}
const db = {
  get: (table, qs = '') => api(`/rest/v1/${table}?${qs}`),
  one: async (table, qs = '') => (await api(`/rest/v1/${table}?${qs}&limit=1`))[0] || null,
  count: async (table, qs = '') => {
    await ensureFresh();
    const r = await fetch(`${SB_URL}/rest/v1/${table}?select=id&limit=1&${qs}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${Auth.session?.access_token || SB_KEY}`, Prefer: 'count=exact' } });
    return +(r.headers.get('content-range') || '/0').split('/')[1] || 0;
  },
  insert: (table, rows) => api(`/rest/v1/${table}`, { method: 'POST', body: rows, headers: { Prefer: 'return=representation' } }),
  upsert: (table, rows, onConflict) => api(`/rest/v1/${table}${onConflict ? '?on_conflict=' + onConflict : ''}`, { method: 'POST', body: rows, headers: { Prefer: 'return=representation,resolution=merge-duplicates' } }),
  update: (table, filter, patch) => api(`/rest/v1/${table}?${filter}`, { method: 'PATCH', body: patch, headers: { Prefer: 'return=representation' } }),
  del: (table, filter) => api(`/rest/v1/${table}?${filter}`, { method: 'DELETE' }),
  rpc: (fn, args = {}) => api(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args }),
};
const enc = encodeURIComponent;
const storage = {
  publicUrl: (path) => `${SB_URL}/storage/v1/object/public/ac-media/${path}`,
  async upload(file, folder = 'misc') {
    if (window.AC_DEMO_UPLOAD) return window.AC_DEMO_UPLOAD(file);
    const blob = await compressImage(file);
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const path = `${folder}/${Date.now()}-${uid()}.${ext}`;
    await api(`/storage/v1/object/ac-media/${path}`, { method: 'POST', body: blob, raw: true, headers: { 'Content-Type': blob.type, 'x-upsert': 'true', 'cache-control': '31536000' } });
    return storage.publicUrl(path);
  },
};
async function compressImage(file, max = 1800) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const out = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86));
  return out && out.size < file.size ? out : file;
}

/* ---------------- UI base ---------------- */
function toast(msg, type = 'ok', ms = 3200) {
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = `toast ${type}`; t.setAttribute('role', 'status');
  t.innerHTML = `${icon(type === 'err' ? 'x' : 'check')}<span>${esc(msg)}</span>`;
  box.appendChild(t); if (navigator.vibrate && type === 'err') navigator.vibrate(30);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}
const fail = (e) => { console.error(e); toast(e?.message || String(e), 'err', 4800); };

/* Sheet (bottom sheet no celular / modal no desktop) */
function sheet({ title, body = '', foot = '', wide = false, onClose } = {}) {
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="grab"></div>
    <div class="sheet-h"><h2>${esc(title)}</h2><button class="btn icon-btn sm" data-x aria-label="Fechar">${icon('x')}</button></div>
    <div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { if (!ov.isConnected) return; ov.classList.add('closing'); setTimeout(() => { ov.remove(); if (!$('.overlay')) document.body.style.overflow = ''; }, 230); onClose?.(); };
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-x]')) close(); });
  const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
  // arrastar para fechar (mobile)
  const sh = $('.sheet', ov), grab = $('.grab', ov); let y0 = null;
  grab.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  grab.addEventListener('touchmove', (e) => { if (y0 == null) return; const dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  grab.addEventListener('touchend', (e) => { const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy > 110) close(); else sh.style.transform = ''; });
  return { el: ov, root: sh, body: $('.sheet-b', ov), close, $: (s) => $(s, ov), $$: (s) => $$(s, ov) };
}
function confirmDlg(title, text, { ok = 'Confirmar', danger = false } = {}) {
  return new Promise((res) => {
    let done = false;
    const s = sheet({ title, body: `<p class="muted" style="margin:0 0 6px">${esc(text)}</p>`,
      foot: `<button class="btn" data-no>Voltar</button><button class="btn ${danger ? 'danger' : 'gold'}" data-ok>${esc(ok)}</button>`,
      onClose: () => { if (!done) res(false); } });
    s.$('[data-no]').onclick = () => { done = true; res(false); s.close(); };
    s.$('[data-ok]').onclick = () => { done = true; res(true); s.close(); };
  });
}
function promptDlg(title, label, { value = '', ok = 'Salvar', required = true, type = 'text' } = {}) {
  return new Promise((res) => {
    let done = false;
    const s = sheet({ title, body: `<div class="field"><label>${esc(label)}</label><input class="input" type="${type}" value="${esc(value)}" data-v></div>`,
      foot: `<button class="btn" data-no>Cancelar</button><button class="btn gold" data-ok>${esc(ok)}</button>`, onClose: () => { if (!done) res(null); } });
    const inp = s.$('[data-v]'); setTimeout(() => inp.focus(), 300);
    const submit = () => { if (required && !inp.value.trim()) return inp.focus(); done = true; res(inp.value.trim()); s.close(); };
    s.$('[data-ok]').onclick = submit; inp.onkeydown = (e) => e.key === 'Enter' && submit();
    s.$('[data-no]').onclick = () => { done = true; res(null); s.close(); };
  });
}
/* botão com estado de carregamento — impede duplo clique */
async function busy(btn, fn) {
  if (!btn || btn.dataset.busy) return; btn.dataset.busy = 1; const html = btn.innerHTML; btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="width:18px;height:18px"></span>';
  try { return await fn(); } catch (e) { fail(e); } finally { btn.disabled = false; btn.innerHTML = html; delete btn.dataset.busy; }
}
/* microinteração: brilho ao tocar */
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.btn'); if (!b) return;
  const r = b.getBoundingClientRect(); b.style.setProperty('--x', `${e.clientX - r.left}px`); b.style.setProperty('--y', `${e.clientY - r.top}px`);
  b.classList.remove('rip'); void b.offsetWidth; b.classList.add('rip');
}, { passive: true });

const formData = (form) => { const o = {}; new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; }); $$('input[type=checkbox]', form).forEach((c) => { if (c.name) o[c.name] = c.checked; }); return o; };
const emptyState = (ic, title, text, action = '') => `<div class="empty"><div class="ic">${icon(ic)}</div><h3>${esc(title)}</h3><p class="small" style="margin:0 0 14px">${esc(text)}</p>${action}</div>`;
const skeleton = (n = 3, h = 64) => Array.from({ length: n }, () => `<div class="sk" style="height:${h}px;margin-bottom:10px"></div>`).join('');
const avatar = (name, url, cls = '') => `<div class="avatar ${cls}">${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : esc(initials(name))}</div>`;

async function share(text, url) {
  if (navigator.share) { try { await navigator.share({ title: 'Anderson Clarkson Concept', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copy(url || text);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('Copiado!'); }
  catch { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); toast('Copiado!'); }
}
function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
const publicBookingUrl = () => (CFG.publicUrl || (location.origin + location.pathname)).replace(/#.*$/, '') + '#/agendar';

/* ---------------- Gráficos SVG leves ---------------- */
function barChart(data, { h = 180, key = 'v', label = 'l', fmt = (v) => v } = {}) {
  if (!data.length) return '';
  const max = Math.max(1, ...data.map((d) => d[key])); const w = 640, bw = w / data.length;
  const showEvery = Math.ceil(data.length / 10);
  return `<div class="chart"><svg viewBox="0 0 ${w} ${h + 26}" role="img"><defs><linearGradient id="gb" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#E3CB9C"/><stop offset="1" stop-color="#9C7C46" stop-opacity=".55"/></linearGradient></defs>
    ${[0.25, 0.5, 0.75, 1].map((g) => `<line x1="0" x2="${w}" y1="${h - h * g}" y2="${h - h * g}" stroke="rgba(255,255,255,.06)"/>`).join('')}
    ${data.map((d, i) => { const bh = Math.max(d[key] ? 3 : 0, (d[key] / max) * (h - 10)); return `<g><rect x="${i * bw + bw * 0.18}" y="${h - bh}" width="${bw * 0.64}" height="${bh}" rx="${Math.min(6, bw * 0.3)}" fill="url(#gb)"><title>${esc(d[label])}: ${esc(fmt(d[key]))}</title><animate attributeName="height" from="0" to="${bh}" dur=".7s" fill="freeze"/><animate attributeName="y" from="${h}" to="${h - bh}" dur=".7s" fill="freeze"/></rect>${i % showEvery === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 18}" text-anchor="middle" font-size="11" fill="rgba(255,255,255,.45)">${esc(d[label])}</text>` : ''}</g>`; }).join('')}
  </svg></div>`;
}
function donut(parts, { size = 150 } = {}) {
  const total = parts.reduce((a, p) => a + p.v, 0) || 1; const r = 54, c = 2 * Math.PI * r; let off = 0;
  const pal = ['#C5A46D', '#E3CB9C', '#8FA3B8', '#7CC6A0', '#A7A7A7', '#C08BD8'];
  return `<div class="row" style="gap:18px;align-items:center"><svg viewBox="0 0 140 140" width="${size}" height="${size}" style="flex:none">
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="16"/>
    ${parts.map((p, i) => { const len = (p.v / total) * c; const s = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${pal[i % pal.length]}" stroke-width="16" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)" stroke-linecap="butt"/>`; off += len; return s; }).join('')}
  </svg><div class="stack" style="gap:8px">${parts.map((p, i) => `<div class="row small"><i style="width:10px;height:10px;border-radius:3px;background:${pal[i % pal.length]}"></i><span class="grow">${esc(p.l)}</span><b class="num">${esc(p.f || num(p.v))}</b></div>`).join('')}</div></div>`;
}
