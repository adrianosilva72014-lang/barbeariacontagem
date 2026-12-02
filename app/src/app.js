/* ANDERSON CLARKSON CONCEPT — roteador, sessão, shell administrativo */
const LOGO = 'assets/logo-t-640.webp';         // logo original, fundo transparente (tema escuro)
const LOGO_LIGHT = 'assets/logo-light-640.webp'; // mesma logo, versão para fundo claro
const logoSrc = () => (document.documentElement.dataset.theme === 'light' ? LOGO_LIGHT : LOGO);
const brandLogo = (cls = 'logo', style = '', alt = 'Anderson Clarkson Concept') => `<img class="${cls}" data-brand src="${logoSrc()}" alt="${alt}" style="${style}" decoding="async">`;
/* tema sol/lua */
const Theme = {
  get: () => { try { return localStorage.getItem('ac.theme') || 'dark'; } catch { return 'dark'; } },
  apply(t) { document.documentElement.dataset.theme = t; document.querySelectorAll('img[data-brand]').forEach((i) => (i.src = logoSrc())); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#F6F3EC' : '#080808'; },
  toggle() { const t = Theme.get() === 'light' ? 'dark' : 'light'; try { localStorage.setItem('ac.theme', t); } catch {} document.documentElement.classList.add('theming'); Theme.apply(t); setTimeout(() => document.documentElement.classList.remove('theming'), 400); },
};
Theme.apply(Theme.get());
const themeBtn = (cls = '') => `<button class="btn icon-btn theme-btn ${cls}" data-theme-toggle title="Tema claro / escuro" aria-label="Alternar tema claro ou escuro">${icon('sun', 'sun')}${icon('moon', 'moon')}</button>`;
document.addEventListener('click', (e) => { if (e.target.closest('[data-theme-toggle]')) Theme.toggle(); });
const S = { me: null, role: null, settings: null, pros: [], services: [], proServ: [], hours: [], loaded: false };
const can = {
  finance: () => ['admin', 'manager', 'receptionist'].includes(S.role),
  manage: () => ['admin', 'manager'].includes(S.role),
  access: () => S.role === 'admin',
  marketing: () => ['admin', 'manager', 'receptionist'].includes(S.role),
  reports: () => ['admin', 'manager'].includes(S.role),
  editAppt: (a) => ['admin', 'manager', 'receptionist'].includes(S.role) || (S.role === 'professional' && a?.professional_id === S.me?.staff?.professional_id),
};
async function loadBase(force = false) {
  if (S.loaded && !force) return;
  const [settings, pros, services, proServ, hours] = await Promise.all([
    db.one('ac_settings', 'select=*'),
    db.get('ac_professionals', 'select=*&order=sort,name'),
    db.get('ac_services', 'select=*&order=category.nullslast,sort,name'),
    db.get('ac_professional_services', 'select=*'),
    db.get('ac_working_hours', 'select=*&order=weekday,start_time'),
  ]);
  Object.assign(S, { settings, pros, services, proServ, hours, loaded: true });
}
const proById = (id) => S.pros.find((p) => p.id === id);
const svcById = (id) => S.services.find((s) => s.id === id);
const activePros = () => S.pros.filter((p) => p.active);
const prosForService = (sid) => activePros().filter((p) => S.proServ.some((x) => x.service_id === sid && x.professional_id === p.id));

/* ---------------- Roteador ---------------- */
const ROUTES = {};
const route = (path, fn, opts = {}) => (ROUTES[path] = { fn, ...opts });
function go(path) { if (location.hash !== '#' + path) location.hash = path; else render(); }
function parseHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, q = ''] = h.split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(q)) };
}
let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  $$('.overlay').forEach((o) => o.remove()); document.body.style.overflow = '';
  const { parts, query } = parseHash();
  // links de e-mail do Supabase (recuperação/confirmação) chegam como #access_token=...
  if (location.hash.includes('access_token=')) {
    const p = new URLSearchParams(location.hash.slice(1));
    Auth.store({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600 });
    history.replaceState(null, '', location.pathname + (p.get('type') === 'recovery' ? '#/nova-senha' : '#/inicio'));
    return render();
  }
  const key = '/' + (parts[0] || '');
  const r = ROUTES[key];
  if (!r || key === '/') return go(Auth.session ? '/inicio' : '/agendar');
  if (r.public) { document.title = (r.title || 'Agendar') + ' · Anderson Clarkson Concept'; return r.fn({ parts, query, seq }); }
  if (!Auth.session) return go('/login');
  try {
    if (!S.me) {
      S.me = await db.rpc('ac_me');
      S.role = S.me?.staff?.active ? S.me.staff.role : null;
    }
    if (!S.role) return renderNoAccess();
    await loadBase();
  } catch (e) { return renderFatal(e); }
  if (r.need && !r.need()) { toast('Seu perfil não tem acesso a esta área.', 'err'); return go('/agenda'); }
  if (seq !== renderSeq) return;
  shell(key);
  document.title = (r.title || '') + ' · Anderson Clarkson Concept';
  const main = $('#main'); main.innerHTML = `<div class="page-enter" id="page">${skeleton(4, 80)}</div>`;
  try { await r.fn({ parts, query, el: $('#page'), seq }); } catch (e) { if (seq === renderSeq) $('#page').innerHTML = `<div class="card">${emptyState('ban', 'Não foi possível carregar', e.message, `<button class="btn" onclick="render()">${icon('refresh')} Tentar novamente</button>`)}</div>`; console.error(e); }
  window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', render);

/* ---------------- Shell (sidebar desktop + barra inferior mobile) ---------------- */
const NAV = [
  { k: '/inicio', l: 'Início', i: 'home', sec: 'Principal' },
  { k: '/agenda', l: 'Agendamentos', i: 'calendar', bottom: 1 },
  { k: '/clientes', l: 'Clientes', i: 'users', bottom: 2 },
  { k: '/vendas', l: 'Vendas', i: 'receipt', bottom: 3, need: () => can.finance() },
  { k: '/marketing', l: 'Marketing', i: 'megaphone', bottom: 4, need: () => can.marketing() },
  { k: '/perfil', l: 'Perfil', i: 'store', bottom: 5 },
  { k: '/relatorios', l: 'Relatórios', i: 'chart', sec: 'Gestão', need: () => can.reports() },
  { k: '/equipe', l: 'Equipe e serviços', i: 'team' },
  { k: '/config', l: 'Configurações', i: 'settings', need: () => can.manage() },
];
function shell(active) {
  let app = $('#app-shell');
  const visible = NAV.filter((n) => !n.need || n.need());
  let bottom = visible.filter((n) => n.bottom).sort((a, b) => a.bottom - b.bottom);
  if (bottom.length < 5) bottom = [visible.find((n) => n.k === '/inicio'), ...bottom].slice(0, 5);
  const sig = S.role + bottom.length;
  if (!app || app.dataset.sig !== sig) {
    document.body.innerHTML = `<div class="app" id="app-shell" data-sig="${sig}">
      <aside class="sidebar"><a class="logo" href="#/inicio">${brandLogo('')}</a>
        <nav>${visible.map((n) => `${n.sec ? `<div class="sec">${n.sec}</div>` : ''}<a href="#${n.k}" data-k="${n.k}">${icon(n.i)}<span>${n.l}</span></a>`).join('')}</nav>
        <div class="me">${avatar(S.me?.staff?.full_name || S.me?.email)}<div class="grow"><div class="small" style="font-weight:700;overflow:hidden;text-overflow:ellipsis">${esc(S.me?.staff?.full_name || S.me?.email)}</div><div class="xs muted">${ROLES[S.role]}</div></div>
          ${themeBtn('sm ghost')}<button class="btn icon-btn sm ghost" data-logout title="Sair">${icon('logout')}</button></div>
      </aside>
      <main class="main" id="main"></main>
      <nav class="bottom-nav" aria-label="Navegação principal"><span class="ind"></span>${bottom.map((n) => `<a href="#${n.k}" data-k="${n.k}">${icon(n.i)}<span>${n.l}</span></a>`).join('')}</nav>
    </div>`;
    $('[data-logout]').onclick = logout;
  }
  $$('[data-k]').forEach((a) => a.classList.toggle('on', a.dataset.k === active));
  const items = $$('.bottom-nav a'); const idx = items.findIndex((a) => a.dataset.k === active); const ind = $('.bottom-nav .ind');
  if (ind) { ind.style.width = `calc((100% - 14px) / ${items.length})`; ind.style.opacity = idx < 0 ? 0 : 1; ind.style.transform = `translateX(${Math.max(0, idx) * 100}%)`; }
}
function topbar(title, { eyebrow = '', actions = '' } = {}) {
  return `<header class="topbar"><div class="title">${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h1>${esc(title)}</h1></div><div class="actions">${actions}</div></header>`;
}
async function logout() { if (!(await confirmDlg('Sair da conta', 'Deseja encerrar a sessão neste aparelho?', { ok: 'Sair' }))) return; await Auth.signOut(); Object.assign(S, { me: null, role: null, loaded: false }); go('/login'); }

function renderFatal(e) {
  document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card">${emptyState('ban', 'Falha ao conectar', e.message, `<button class="btn gold" onclick="location.reload()">Recarregar</button>`)}</div></div>`;
}
function renderNoAccess() {
  const needs = S.me?.needs_owner;
  document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card page-enter">
    ${brandLogo()}
    ${needs ? `<h2 class="serif" style="font-size:26px;text-align:center">Ativar administrador</h2>
      <p class="muted small" style="text-align:center">Informe o código de ativação entregue na implantação para tornar esta conta (${esc(S.me?.email)}) a administradora do sistema.</p>
      <form id="claim"><div class="field"><label>Código de ativação</label><input class="input" name="code" required autocomplete="one-time-code" style="text-transform:uppercase;letter-spacing:.2em;text-align:center"></div>
      <button class="btn gold block lg">Ativar</button></form>`
      : `<h2 class="serif" style="font-size:26px;text-align:center">Aguardando liberação</h2>
      <p class="muted small" style="text-align:center">Sua conta (${esc(S.me?.email)}) foi criada. Peça ao administrador para liberar seu acesso em <b>Equipe → Acessos</b>.</p>`}
    <button class="btn ghost block" style="margin-top:10px" data-out>${icon('logout')} Sair</button></div></div>`;
  $('[data-out]').onclick = async () => { await Auth.signOut(); S.me = null; go('/login'); };
  const f = $('#claim'); if (f) f.onsubmit = (e) => { e.preventDefault(); busy(f.querySelector('button'), async () => { await db.rpc('ac_claim_owner', { p_code: f.code.value }); toast('Administrador ativado!'); S.me = null; render(); }); };
}

/* ---------------- Login / cadastro ---------------- */
route('/login', () => {
  if (Auth.session) return go('/inicio');
  let mode = 'in';
  const draw = () => {
    document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card page-enter">
      <div style="position:absolute;right:14px;top:14px">${themeBtn('sm')}</div>${brandLogo()}
      <p class="eyebrow" style="text-align:center;margin:0 0 18px">Área do salão</p>
      <div class="seg" style="display:flex;margin-bottom:18px"><button class="grow ${mode === 'in' ? 'on' : ''}" data-m="in">Entrar</button><button class="grow ${mode === 'up' ? 'on' : ''}" data-m="up">Criar conta</button></div>
      <form id="af">
        ${mode === 'up' ? '<div class="field"><label>Nome</label><input class="input" name="name" required autocomplete="name"></div>' : ''}
        <div class="field"><label>E-mail</label><input class="input" type="email" name="email" required autocomplete="email" inputmode="email"></div>
        <div class="field"><label>Senha</label><input class="input" type="password" name="password" required minlength="6" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"></div>
        <button class="btn gold block lg">${mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
      </form>
      ${mode === 'in' ? '<button class="btn ghost block sm" style="margin-top:10px" data-forgot>Esqueci minha senha</button>' : '<p class="xs muted" style="text-align:center;margin-top:12px">Após criar a conta, o administrador libera o seu acesso.</p>'}
      <div class="divider"></div><a class="btn block" href="#/agendar">${icon('calendar')} Ir para a página de agendamento</a>
    </div></div>`;
    $$('[data-m]').forEach((b) => (b.onclick = () => { mode = b.dataset.m; draw(); }));
    const f = $('#af');
    f.onsubmit = (e) => { e.preventDefault(); const d = formData(f); busy(f.querySelector('button'), async () => {
      if (mode === 'in') { await Auth.signIn(d.email, d.password); S.me = null; go('/inicio'); }
      else { const r = await Auth.signUp(d.email, d.password, d.name); if (r.session) { S.me = null; go('/inicio'); } else { toast('Conta criada! Confirme pelo link enviado ao seu e-mail.', 'ok', 7000); mode = 'in'; draw(); } }
    }); };
    const fg = $('[data-forgot]'); if (fg) fg.onclick = async () => { const em = await promptDlg('Recuperar senha', 'E-mail da conta', { type: 'email', ok: 'Enviar link' }); if (!em) return; try { await Auth.recover(em); toast('Se o e-mail existir, enviamos um link de recuperação.', 'ok', 6000); } catch (e) { fail(e); } };
  };
  draw();
}, { public: true, title: 'Entrar' });
route('/nova-senha', () => {
  document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card page-enter">${brandLogo()}
    <h2 class="serif" style="font-size:26px;text-align:center;margin-bottom:14px">Nova senha</h2>
    <form id="np"><div class="field"><label>Nova senha</label><input class="input" type="password" name="p" minlength="6" required autocomplete="new-password"></div><button class="btn gold block lg">Salvar</button></form></div></div>`;
  const f = $('#np'); f.onsubmit = (e) => { e.preventDefault(); busy(f.querySelector('button'), async () => { await Auth.updatePassword(f.p.value); toast('Senha alterada!'); go('/inicio'); }); };
}, { public: true, title: 'Nova senha' });

/* boot */
function boot() {
  if (!SB_URL || !SB_KEY) { document.body.innerHTML = '<div class="auth-wrap"><div class="card auth-card">Configuração ausente: defina supabaseUrl e supabaseAnonKey em config.js</div></div>'; return; }
  Auth.load();
  // query string amigável: ?agendar → página pública
  if (location.search.includes('agendar') && !location.hash) location.hash = '/agendar';
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && CFG.sw !== false) navigator.serviceWorker.register('sw.js').catch(() => {});
}
