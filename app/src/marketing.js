/* ANDERSON CLARKSON CONCEPT — Marketing e relacionamento (envio manual via WhatsApp, com consentimento) */
route('/marketing', async ({ el, parts }) => {
  const sub = parts[1];
  if (sub) { const fn = ({ aniversariantes: mkBirthdays, recuperacao: mkReactivation, pos: mkPostService, campanhas: mkCampaigns, flyers: mkFlyers, promocao: mkFlyers, importar: mkImport })[sub]; return fn ? fn(el) : go('/marketing'); }
  const t = todayISO(), m = t.slice(5, 7);
  const [bdays, inactive, post, camps, total, consent] = await Promise.all([
    db.get('ac_clients', 'select=birthdate&birthdate=not.is.null&limit=5000').then((l) => l.filter((c) => c.birthdate.slice(5, 7) === m).length),
    db.count('ac_client_overview', `last_visit=lt.${enc(toTs(addDays(t, -(+S.settings?.inactive_days || 60)), '00:00'))}&next_visit=is.null`),
    db.count('ac_appointments', `status=eq.completed&starts_at=gte.${enc(toTs(addDays(t, -7), '00:00'))}`),
    db.get('ac_campaigns', 'select=id,name,status,created_at&order=created_at.desc&limit=1'),
    db.count('ac_clients'), db.count('ac_clients', 'marketing_consent=is.true'),
  ]);
  const card = (href, color, ic, status, title, desc, stats) => `<a class="card tap" href="${href}" style="display:block"><div class="row" style="align-items:flex-start;gap:14px"><div class="grow"><div class="xs" style="color:${color};font-weight:600;display:flex;align-items:center;gap:6px"><i style="width:7px;height:7px;border-radius:50%;background:${color}"></i>${status}</div><h3 style="font-size:18px;margin:6px 0 4px">${title}</h3><p class="small muted" style="margin:0">${desc}</p></div><div class="avatar" style="width:54px;height:54px;color:${color};border-color:${color}55;background:${color}1a">${icon(ic)}</div></div>${stats ? `<div class="divider"></div><div class="row" style="gap:22px">${stats}</div>` : ''}</a>`;
  const stat = (k, v) => `<div><div class="xs faint" style="letter-spacing:.08em;text-transform:uppercase">${k}</div><div style="font-size:20px;font-weight:700" class="num">${v}</div></div>`;
  el.innerHTML = topbar('Marketing', { actions: `<button class="btn" data-share>${icon('share')}<span class="hide-sm">Link de agendamento</span></button>` }) + `
    <div class="notice info" style="margin-bottom:14px">Mensagens são abertas no seu WhatsApp para envio individual, somente para clientes com consentimento registrado (LGPD). Disparos automáticos exigem a API oficial do WhatsApp Business — veja Configurações.</div>
    <div class="cols eq stagger">
      ${card('#/marketing/flyers', '#C5A46D', 'sparkle', 'Novo', 'Gerador de promoções e folders', 'Digite a promoção ou o aviso e receba as artes prontas com a logo, para Instagram e WhatsApp.', '')}
      ${card('#/marketing/importar', '#E3B86A', 'users', `${total - consent} sem consentimento`, 'Importar e convidar clientes', 'Importe sua lista (CSV) e convide clientes para agendar online.', stat('Clientes', total) + stat('Com consentimento', consent))}
      ${card('#/marketing/aniversariantes', '#C5A46D', 'gift', `${bdays} este mês`, 'Aniversariantes', 'Mensagens personalizadas de aniversário pelo WhatsApp.', stat('No mês', bdays))}
      ${card('#/marketing/recuperacao', '#E07A7A', 'refresh', `${inactive} inativos`, 'Recuperação de clientes', `Clientes sem visita há mais de ${S.settings?.inactive_days || 60} dias e sem agendamento futuro.`, stat('Inativos', inactive))}
      ${card('#/marketing/pos', '#7CC6A0', 'star', `${post} atendimentos (7 dias)`, 'Pós-atendimento', 'Agradecimento, pedido de avaliação e convite para novo agendamento.', stat('Últimos 7 dias', post))}
      ${card('#/marketing/campanhas', '#8FB4E0', 'send', camps[0] ? `Última: ${esc(camps[0].name)}` : 'Nenhuma campanha', 'Campanhas', 'Crie campanhas segmentadas e acompanhe os resultados.', '')}
    </div>`;
  $('[data-share]', el).onclick = () => share('Agende seu horário no Anderson Clarkson Concept ✨', publicBookingUrl());
}, { title: 'Marketing', need: () => can.marketing() });

const backBar = (title, sub = '') => `<header class="topbar"><div class="row"><a class="btn icon-btn" href="#/marketing" aria-label="Voltar">${icon('left')}</a><div class="title"><span class="eyebrow">Marketing</span><h1>${esc(title)}</h1></div></div><div class="actions">${sub}</div></header>`;
async function logMsg(client_id, kind, body, campaign_id = null) { try { await db.insert('ac_messages', { client_id, kind, body, campaign_id, status: 'sent' }); } catch (e) { console.warn(e); } }

function recipientList(el, list, kind, tplKey, { campaign_id = null, extra = () => '', ctx = (c) => c } = {}) {
  const box = $('#rl', el);
  const editor = $('#msg', el);
  if (!list.length) { box.innerHTML = emptyState('users', 'Ninguém nesta lista', 'Quando houver clientes nesta condição, eles aparecerão aqui.'); return; }
  box.innerHTML = `<div class="list">${list.map((c) => `<div class="li" style="cursor:default" data-c="${c.id}">${avatar(c.full_name || c.client_name)}<div class="grow"><div class="t">${esc(c.full_name || c.client_name)}</div><div class="s">${esc(fmtPhone(c.phone || c.client_phone))}${extra(c)}</div></div>
    ${(c.phone || c.client_phone) ? `<a class="btn sm" target="_blank" rel="noopener" data-send="${c.id}">${icon('chat')} Enviar</a>` : '<span class="xs muted">sem telefone</span>'}</div>`).join('')}</div>`;
  $$('[data-send]', box).forEach((a) => {
    const c = list.find((x) => x.id === a.dataset.send);
    const upd = () => (a.href = waLink(c.phone || c.client_phone, tplFill(editor.value, ctx(c))));
    upd(); editor.addEventListener('input', upd);
    a.addEventListener('click', () => { logMsg(c.client_id || c.id, kind, tplFill(editor.value, ctx(c)), campaign_id); a.innerHTML = `${icon('check')} Enviado`; a.classList.add('ghost'); });
  });
}
const msgEditor = (key, note = '') => `<div class="card" style="margin-bottom:14px"><div class="row between"><h3>Mensagem</h3>${can.manage() ? `<button class="btn xs" data-savetpl="${key}">Salvar como padrão</button>` : ''}</div><textarea class="input" id="msg" style="margin-top:10px;min-height:110px">${esc(tpl(key))}</textarea><div class="xs muted" style="margin-top:6px">Variáveis: {primeiro_nome} {nome} {servico} {profissional} {data} {hora} {link_agendamento} {link_avaliacao}${note}</div></div>`;
function bindSaveTpl(el) { const b = $('[data-savetpl]', el); if (b) b.onclick = () => busy(b, async () => { const k = b.dataset.savetpl; const t = { ...(S.settings.msg_templates || {}), [k]: $('#msg', el).value }; await db.update('ac_settings', 'id=eq.1', { msg_templates: t }); S.settings.msg_templates = t; toast('Modelo salvo'); }); }

async function mkBirthdays(el) {
  const t = todayISO(); let scope = 'mes';
  const all = await db.get('ac_clients', 'select=id,full_name,phone,whatsapp,birthdate,marketing_consent&birthdate=not.is.null&order=full_name&limit=5000');
  const draw = () => {
    const list = all.filter((c) => scope === 'hoje' ? c.birthdate.slice(5) === t.slice(5) : scope === 'semana' ? (() => { for (let i = 0; i < 7; i++) if (addDays(t, i).slice(5) === c.birthdate.slice(5)) return true; return false; })() : c.birthdate.slice(5, 7) === t.slice(5, 7)).sort((a, b) => a.birthdate.slice(5).localeCompare(b.birthdate.slice(5)));
    const ok = list.filter((c) => c.marketing_consent);
    el.innerHTML = backBar('Aniversariantes') + `<div class="seg" style="margin-bottom:14px">${[['hoje', 'Hoje'], ['semana', 'Próximos 7 dias'], ['mes', 'Este mês']].map(([k, l]) => `<button data-s="${k}" class="${scope === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${msgEditor('birthday')}${list.length > ok.length ? `<p class="xs muted">${list.length - ok.length} aniversariante(s) sem consentimento de marketing não aparecem na lista.</p>` : ''}<div class="card" style="padding:6px 12px" id="rl"></div>`;
    $$('[data-s]', el).forEach((b) => (b.onclick = () => { scope = b.dataset.s; draw(); }));
    recipientList(el, ok, 'birthday', 'birthday', { extra: (c) => ` · 🎂 ${fmtDate(c.birthdate)}` }); bindSaveTpl(el);
  };
  draw();
}

async function mkReactivation(el) {
  let days = +S.settings?.inactive_days || 60;
  const draw = async () => {
    el.innerHTML = backBar('Recuperação de clientes') + `<div class="row wrap" style="margin-bottom:14px;gap:8px"><span class="small muted">Sem visita há mais de</span><select class="input" data-d style="width:auto;min-height:38px">${[30, 45, 60, 90, 120, 180, 365].map((n) => `<option ${n === days ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="small muted">dias</span><button class="btn sm" data-camp style="margin-left:auto">${icon('send')} Salvar como campanha</button></div>${msgEditor('reactivation')}<div class="card" style="padding:6px 12px" id="rl">${skeleton(4, 56)}</div>`;
    $('[data-d]', el).onchange = (e) => { days = +e.target.value; draw(); };
    bindSaveTpl(el);
    const list = await db.get('ac_client_overview', `select=*&marketing_consent=is.true&last_visit=lt.${enc(toTs(addDays(todayISO(), -days), '00:00'))}&next_visit=is.null&order=last_visit&limit=500`);
    recipientList(el, list, 'reactivation', 'reactivation', { extra: (c) => ` · última visita há ${daysBetween(isoDateOf(c.last_visit), todayISO())} dias` });
    $('[data-camp]', el).onclick = (e) => busy(e.currentTarget, async () => { const [c] = await db.insert('ac_campaigns', { name: `Reativação ${days}+ dias · ${fmtDate(todayISO())}`, kind: 'reactivation', segment: { type: 'inactive', days }, message: $('#msg', el).value, status: 'active' }); toast('Campanha criada'); go('/marketing/campanhas?id=' + c.id); });
  };
  draw();
}

async function mkPostService(el) {
  let key = 'thanks';
  const list = await db.get('ac_appointments', `select=*&status=eq.completed&starts_at=gte.${enc(toTs(addDays(todayISO(), -7), '00:00'))}&order=starts_at.desc&limit=300`);
  const draw = () => {
    el.innerHTML = backBar('Pós-atendimento') + `<div class="seg" style="margin-bottom:14px">${[['thanks', 'Agradecimento'], ['review', 'Pedir avaliação'], ['rebook', 'Novo agendamento']].map(([k, l]) => `<button data-k="${k}" class="${key === k ? 'on' : ''}">${l}</button>`).join('')}</div>${msgEditor(key, key === 'review' ? ' — o link de avaliação é único por atendimento e só aceita atendimentos concluídos.' : '')}<div class="card" style="padding:6px 12px" id="rl"></div>`;
    $$('[data-k]', el).forEach((b) => (b.onclick = () => { key = b.dataset.k; draw(); }));
    recipientList(el, list.map((a) => ({ ...a, full_name: a.client_name, phone: a.client_phone })), 'post_' + key, key, { extra: (a) => ` · ${esc(a.service_name)} em ${fmtDate(isoDateOf(a.starts_at))}` }); bindSaveTpl(el);
  };
  draw();
}

const SEGMENTS = { all: 'Todos com consentimento', vip: 'Clientes VIP', recurring: 'Recorrentes (2+ visitas)', new: 'Novos (últimos 30 dias)', inactive: 'Inativos', birthday: 'Aniversariantes do mês', tag: 'Por etiqueta' };
async function segmentClients(seg) {
  const t = todayISO(); let qs = 'select=*&marketing_consent=is.true&order=full_name&limit=2000';
  if (seg.type === 'vip') qs += `&total_spent=gte.${+S.settings?.vip_threshold || 1000}`;
  if (seg.type === 'recurring') qs += '&visits=gte.2';
  if (seg.type === 'new') qs += `&created_at=gte.${enc(toTs(addDays(t, -30), '00:00'))}`;
  if (seg.type === 'inactive') qs += `&last_visit=lt.${enc(toTs(addDays(t, -(seg.days || 60)), '00:00'))}&next_visit=is.null`;
  if (seg.type === 'tag' && seg.tag) qs += `&tags=cs.${enc('{' + seg.tag + '}')}`;
  let list = await db.get('ac_client_overview', qs);
  if (seg.type === 'birthday') list = list.filter((c) => c.birthdate && c.birthdate.slice(5, 7) === t.slice(5, 7));
  return list;
}
async function mkCampaigns(el) {
  const q = parseHash().query;
  if (q.id) return campaignDetail(el, q.id);
  const list = await db.get('ac_campaigns', 'select=*&order=created_at.desc');
  el.innerHTML = backBar('Campanhas', `<button class="btn gold" data-new>${icon('plus')} Nova</button>`) + `<div class="card" style="padding:6px 12px">${list.length ? `<div class="list">${list.map((c) => `<a class="li" href="#/marketing/campanhas?id=${c.id}"><div class="avatar" style="width:38px;height:38px">${icon('send')}</div><div class="grow"><div class="t">${esc(c.name)}</div><div class="s">${fmtDate(isoDateOf(c.created_at), { year: true })} · ${esc(SEGMENTS[c.segment?.type] || c.kind)}</div></div><span class="pill" style="color:${c.status === 'done' ? 'var(--ok)' : c.status === 'active' ? 'var(--gold)' : 'var(--gray)'}">${{ draft: 'Rascunho', active: 'Ativa', done: 'Concluída' }[c.status]}</span></a>`).join('')}</div>` : emptyState('send', 'Nenhuma campanha', 'Crie campanhas segmentadas para promoções, novidades e reativação.')}</div>`;
  $('[data-new]', el).onclick = () => {
    const s = sheet({ title: 'Nova campanha', body: `<form id="cpf"><div class="field"><label>Nome</label><input class="input" name="name" required placeholder="Ex.: Promoção de mechas — dezembro"></div>
      <div class="field"><label>Público</label><select class="input" name="type">${Object.entries(SEGMENTS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <div class="field hide" data-tag><label>Etiqueta</label><input class="input" name="tag"></div><div class="field hide" data-days><label>Dias sem visita</label><input class="input" type="number" name="days" value="${S.settings?.inactive_days || 60}"></div>
      <div class="field"><label>Mensagem</label><textarea class="input" name="message" required style="min-height:120px">Olá, {primeiro_nome}! </textarea><div class="xs muted">Use {primeiro_nome} e {link_agendamento}.</div></div><div class="xs muted" data-count></div></form>`, foot: `<button class="btn gold" data-ok>Criar campanha</button>` });
    const f = s.$('#cpf'); const upd = debounce(async () => { s.$('[data-tag]').classList.toggle('hide', f.type.value !== 'tag'); s.$('[data-days]').classList.toggle('hide', f.type.value !== 'inactive'); const l = await segmentClients({ type: f.type.value, tag: f.tag.value, days: +f.days.value }).catch(() => []); s.$('[data-count]').textContent = `${l.length} cliente(s) com consentimento neste público.`; }, 300);
    f.type.onchange = upd; f.tag.oninput = upd; f.days.oninput = upd; upd();
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { const d = formData(f); if (!d.name || !d.message) throw new Error('Preencha nome e mensagem.'); const [c] = await db.insert('ac_campaigns', { name: d.name, kind: d.type === 'inactive' ? 'reactivation' : d.type === 'birthday' ? 'birthday' : 'custom', segment: { type: d.type, tag: d.tag || null, days: +d.days || null }, message: d.message, status: 'active' }); s.close(); go('/marketing/campanhas?id=' + c.id); });
  };
}
async function campaignDetail(el, id) {
  const c = await db.one('ac_campaigns', `select=*&id=eq.${id}`); if (!c) return go('/marketing/campanhas');
  const [list, msgs] = await Promise.all([segmentClients(c.segment || { type: 'all' }), db.get('ac_messages', `select=client_id,created_at&campaign_id=eq.${id}`)]);
  const sentIds = new Set(msgs.map((m) => m.client_id));
  const conv = sentIds.size ? await db.count('ac_appointments', `client_id=in.(${[...sentIds].join(',')})&created_at=gte.${enc(c.created_at)}&status=not.in.(cancelled)`) : 0;
  el.innerHTML = `<header class="topbar"><div class="row"><a class="btn icon-btn" href="#/marketing/campanhas">${icon('left')}</a><div class="title"><span class="eyebrow">${esc(SEGMENTS[c.segment?.type] || 'Campanha')}</span><h1>${esc(c.name)}</h1></div></div><div class="actions">${c.status !== 'done' ? `<button class="btn sm" data-done>${icon('check')} Concluir</button>` : ''}<button class="btn icon-btn sm danger" data-del>${icon('trash')}</button></div></header>
    <div class="kpis" style="margin-bottom:14px"><div class="card kpi"><div class="k">Público</div><div class="v">${list.length}</div></div><div class="card kpi"><div class="k">Enviadas</div><div class="v">${sentIds.size}</div></div><div class="card kpi"><div class="k">Agendaram depois</div><div class="v">${conv}</div><div class="d">desde a criação</div></div><div class="card kpi"><div class="k">Conversão</div><div class="v">${sentIds.size ? pct(conv / sentIds.size) : '—'}</div></div></div>
    <div class="card" style="margin-bottom:14px"><h3>Mensagem</h3><textarea class="input" id="msg" style="margin-top:10px;min-height:100px">${esc(c.message)}</textarea><button class="btn xs" style="margin-top:8px" data-savemsg>Salvar mensagem</button></div>
    <div class="card" style="padding:6px 12px" id="rl"></div>`;
  recipientList(el, list, 'campaign', null, { campaign_id: id, extra: (x) => (sentIds.has(x.id) ? ' · ✓ enviado' : '') });
  $('[data-savemsg]', el).onclick = (e) => busy(e.currentTarget, async () => { await db.update('ac_campaigns', `id=eq.${id}`, { message: $('#msg', el).value }); toast('Mensagem salva'); });
  const dn = $('[data-done]', el); if (dn) dn.onclick = (e) => busy(e.currentTarget, async () => { await db.update('ac_campaigns', `id=eq.${id}`, { status: 'done' }); toast('Campanha concluída'); campaignDetail(el, id); });
  $('[data-del]', el).onclick = async () => { if (!(await confirmDlg('Excluir campanha', 'O histórico de mensagens dos clientes será mantido.', { ok: 'Excluir', danger: true }))) return; try { await db.del('ac_campaigns', `id=eq.${id}`); go('/marketing/campanhas'); } catch (e) { fail(e); } };
}

/* ---------- Importação de clientes (CSV) ---------- */
function mkImport(el) {
  el.innerHTML = backBar('Importar e convidar') + `<div class="cols eq"><div class="card"><h3>Importar lista de clientes</h3><p class="small muted">Arquivo CSV (Excel → Salvar como CSV) com colunas: <b>nome</b>, <b>telefone</b>, e-mail, nascimento (AAAA-MM-DD ou DD/MM/AAAA). Telefones já cadastrados são ignorados.</p>
      <label class="btn block" style="margin-top:6px">${icon('download')} Escolher arquivo CSV<input type="file" accept=".csv,text/csv" hidden data-file></label>
      <label class="check" style="margin-top:12px"><input type="checkbox" data-consent><span class="small muted">Confirmo que estes clientes autorizaram receber mensagens do salão (LGPD)</span></label><div id="prev"></div></div>
    <div class="card"><h3>Convidar para agendar online</h3><p class="small muted">Compartilhe o link nas redes sociais, na bio do Instagram e no WhatsApp.</p><div class="input" style="display:flex;align-items:center;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(publicBookingUrl())}</div>
      <div class="row wrap" style="gap:8px;margin-top:12px"><button class="btn sm" data-copy>${icon('copy')} Copiar</button><button class="btn sm gold" data-sh>${icon('share')} Compartilhar</button><a class="btn sm" target="_blank" href="https://wa.me/?text=${enc('Agende seu horário no Anderson Clarkson Concept ✨ ' + publicBookingUrl())}">${icon('chat')} WhatsApp</a></div></div></div>`;
  $('[data-copy]', el).onclick = () => copy(publicBookingUrl()); $('[data-sh]', el).onclick = () => share('Agende seu horário no Anderson Clarkson Concept ✨', publicBookingUrl());
  $('[data-file]', el).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const text = await file.text(); const rows = parseCSV(text); if (rows.length < 2) return toast('Arquivo vazio ou inválido', 'err');
    const h = rows[0].map((x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim());
    const ix = (...names) => h.findIndex((x) => names.some((n) => x.includes(n)));
    const iN = ix('nome', 'name'), iP = ix('telefone', 'celular', 'phone', 'whats'), iE = ix('email', 'e-mail'), iB = ix('nasc', 'aniver', 'birth');
    if (iN < 0) return toast('Coluna "nome" não encontrada', 'err');
    const normB = (v) => { v = (v || '').trim(); let m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null; };
    const data = rows.slice(1).map((r) => ({ full_name: (r[iN] || '').trim(), phone: iP >= 0 ? digits(r[iP]).replace(/^55(?=\d{10,11}$)/, '') || null : null, email: iE >= 0 ? (r[iE] || '').trim() || null : null, birthdate: iB >= 0 ? normB(r[iB]) : null })).filter((r) => r.full_name.length >= 2);
    $('#prev', el).innerHTML = `<div class="divider"></div><p class="small"><b>${data.length}</b> cliente(s) prontos para importar.</p><div class="list" style="max-height:220px;overflow:auto">${data.slice(0, 50).map((r) => `<div class="li" style="cursor:default"><div class="grow"><div class="t small">${esc(r.full_name)}</div><div class="s">${esc(fmtPhone(r.phone))} ${esc(r.email || '')}</div></div></div>`).join('')}</div><button class="btn gold block" style="margin-top:12px" data-go>Importar ${data.length} cliente(s)</button>`;
    $('[data-go]', el).onclick = (ev) => busy(ev.currentTarget, async () => {
      const consent = $('[data-consent]', el).checked; let ok = 0, skip = 0;
      const existing = new Set((await db.get('ac_clients', 'select=phone&phone=not.is.null&limit=20000')).map((c) => c.phone));
      const seen = new Set(); const rowsOk = data.filter((r) => { if (r.phone && (existing.has(r.phone) || seen.has(r.phone))) { skip++; return false; } if (r.phone) seen.add(r.phone); return true; });
      for (let i = 0; i < rowsOk.length; i += 200) { const chunk = rowsOk.slice(i, i + 200).map((r) => ({ ...r, source: 'import', marketing_consent: consent })); await db.insert('ac_clients', chunk); ok += chunk.length; }
      toast(`${ok} importado(s), ${skip} ignorado(s) por telefone repetido`, 'ok', 6000); go('/clientes');
    });
  };
}
function parseCSV(text) {
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/* ---------- Gerador de promoções e folders (canvas, logo oficial embutida) ---------- */
const FLY_KINDS = {
  promo: { l: 'Promoção', eyebrow: 'PROMOÇÃO', ph: 'Ex.: Mechas com condição especial' },
  novidade: { l: 'Novidade', eyebrow: 'NOVIDADE', ph: 'Ex.: Novo tratamento de reconstrução' },
  agenda: { l: 'Agenda aberta', eyebrow: 'AGENDA ABERTA', ph: 'Ex.: Horários para dezembro' },
  aviso: { l: 'Informativo', eyebrow: 'COMUNICADO', ph: 'Ex.: Horário especial de fim de ano' },
};
const FLY_STYLES = { noir: 'Preto & ouro', champagne: 'Champanhe', vidro: 'Foto + vidro', claro: 'Minimal claro' };
const FLY_FMT = { feed: [1080, 1350, 'Feed'], story: [1080, 1920, 'Stories'], square: [1080, 1080, 'Quadrado'] };
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function mkFlyers(el) {
  const st = S.settings || {};
  const F = { kind: 'promo', fmt: 'feed', style: 'noir', title: '', service: '', from: '', to: '', until: '', details: '', cta: 'Agende pelo link na bio', photo: null };
  try { Object.assign(F, JSON.parse(localStorage.getItem('ac.flyer') || '{}'), { photo: null }); } catch {}
  const svcOpts = S.services.filter((s) => s.active).map((s) => `<option value="${esc(s.name)}">`).join('');
  el.innerHTML = backBar('Gerador de promoções') + `<div class="cols eq" style="align-items:start">
    <div class="card"><form id="ff" autocomplete="off">
      <div class="field"><label>Tipo de arte</label><div class="chips" style="flex-wrap:wrap">${Object.entries(FLY_KINDS).map(([k, v]) => `<button type="button" class="chip ${F.kind === k ? 'on' : ''}" data-kind="${k}">${v.l}</button>`).join('')}</div></div>
      <div class="field"><label>Título *</label><input class="input" name="title" maxlength="60" value="${esc(F.title)}" placeholder="${esc(FLY_KINDS[F.kind].ph)}"></div>
      <div class="field"><label>Serviço (opcional)</label><input class="input" name="service" list="flysvc" maxlength="60" value="${esc(F.service)}" placeholder="Escolha ou digite"><datalist id="flysvc">${svcOpts}</datalist></div>
      <div class="grid2" data-prices><div class="field"><label>Preço normal (de)</label><input class="input" name="from" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(F.from)}" placeholder="opcional"></div><div class="field"><label>Preço promocional (por)</label><input class="input" name="to" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(F.to)}"></div></div>
      <div class="field"><label>Válido até</label><input class="input" type="date" name="until" value="${esc(F.until)}"></div>
      <div class="field"><label>Informações extras</label><textarea class="input" name="details" maxlength="140" style="min-height:70px" placeholder="Ex.: Válido de terça a sexta. Vagas limitadas.">${esc(F.details)}</textarea></div>
      <div class="field"><label>Chamada</label><input class="input" name="cta" maxlength="40" value="${esc(F.cta)}"></div>
      <div class="row" style="gap:8px"><label class="btn sm grow">${icon('image')} <span data-phl>Foto de fundo (opcional)</span><input type="file" accept="image/*" hidden data-photo></label><button type="button" class="btn sm ghost hide" data-nophoto>${icon('x')}</button></div>
      <p class="xs muted" style="margin:10px 0 0">A logo oficial, o WhatsApp e o Instagram do perfil entram automaticamente.</p></form></div>
    <div class="stack"><div class="row between wrap" style="gap:8px"><div class="seg">${Object.entries(FLY_FMT).map(([k, v]) => `<button data-fmt="${k}" class="${F.fmt === k ? 'on' : ''}">${v[2]}</button>`).join('')}</div><span class="xs muted">Toque no estilo preferido</span></div>
      <div class="fly-grid">${Object.entries(FLY_STYLES).map(([k, l]) => `<button class="fly-opt ${F.style === k ? 'on' : ''}" data-style="${k}"><canvas data-cv="${k}"></canvas><span>${l}</span></button>`).join('')}</div>
      <div class="row wrap" style="gap:8px"><button class="btn gold grow" data-dl>${icon('download')} Baixar imagem</button><button class="btn grow" data-sh>${icon('share')} Compartilhar</button></div>
      <div class="row wrap" style="gap:8px"><button class="btn sm grow" data-cap>${icon('copy')} Copiar legenda</button>${can.marketing() ? `<button class="btn sm grow" data-camp>${icon('send')} Enviar para clientes</button>` : ''}</div></div></div>`;
  const f = $('#ff', el);
  let logoD = null, logoL = null;
  const contact = () => [st.whatsapp ? 'WhatsApp ' + fmtPhone(st.whatsapp) : '', st.instagram ? (st.instagram.startsWith('@') ? st.instagram : '@' + st.instagram) : ''].filter(Boolean).join('   •   ');
  const money = (v) => (v === '' || v == null || isNaN(+v) ? '' : brl(+v).replace(/,00$/, ''));
  const off = () => (+F.from > 0 && +F.to > 0 && +F.to < +F.from ? Math.round((1 - F.to / F.from) * 100) : 0);
  const sync = () => {
    const d = formData(f); Object.assign(F, { title: d.title, service: d.service, from: d.from, to: d.to, until: d.until, details: d.details, cta: d.cta });
    $('[data-prices]', el).classList.toggle('hide', F.kind !== 'promo');
    try { const { photo, ...save } = F; localStorage.setItem('ac.flyer', JSON.stringify(save)); } catch {}
    paintAll();
  };
  const caption = () => {
    const k = FLY_KINDS[F.kind]; const lines = [`✨ ${F.title || k.l} ✨`];
    if (F.service) lines.push(F.service);
    if (F.kind === 'promo' && F.to) lines.push(F.from && +F.from > +F.to ? `De ${money(F.from)} por ${money(F.to)}${off() ? ` (${off()}% OFF)` : ''}` : `Por ${money(F.to)}`);
    if (F.until) lines.push(`Válido até ${fmtDate(F.until)}.`);
    if (F.details) lines.push(F.details);
    lines.push('', `📅 Agende: ${publicBookingUrl()}`);
    if (st.whatsapp) lines.push(`💬 WhatsApp: ${fmtPhone(st.whatsapp)}`);
    if (st.address) lines.push(`📍 ${st.address}${st.city ? ', ' + st.city : ''}`);
    return lines.join('\n');
  };
  /* ---- desenho ---- */
  const spaced = (ctx, text, x, y, sp) => { const w = [...text].reduce((a, ch) => a + ctx.measureText(ch).width + sp, -sp); let cx = x - w / 2; ctx.textAlign = 'left'; for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp; } ctx.textAlign = 'center'; };
  const wrap = (ctx, text, maxW) => { const out = []; let line = ''; for (const w of String(text).split(/\s+/)) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
  const fit = (ctx, text, maxW, maxLines, big, small, weight) => { for (let sz = big; sz >= small; sz -= 4) { ctx.font = `${weight} ${sz}px Inter, -apple-system, Arial, sans-serif`; const l = wrap(ctx, text, maxW); if (l.length <= maxLines) return { l, sz }; } ctx.font = `${weight} ${small}px Inter, -apple-system, Arial, sans-serif`; return { l: wrap(ctx, text, maxW).slice(0, maxLines), sz: small }; };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); } };
  // bloco de conteúdo; dry=true apenas mede a altura
  function content(ctx, W, y0, c, k, dry) {
    let y = y0; const maxW = W - 200 * k; const sf = (s) => Math.round(s * k);
    const kd = FLY_KINDS[F.kind];
    ctx.font = `600 ${sf(26)}px Inter, -apple-system, Arial, sans-serif`; y += sf(26); if (!dry) { ctx.fillStyle = c.acc; spaced(ctx, kd.eyebrow, W / 2, y, sf(9)); } y += sf(34);
    const t = fit(ctx, F.title || kd.l, maxW, 3, sf(104), sf(56), 300);
    t.l.forEach((ln) => { y += t.sz * 0.98; if (!dry) { ctx.fillStyle = c.ink; ctx.fillText(ln, W / 2, y); } }); y += sf(26);
    if (!dry) { ctx.fillStyle = c.acc; ctx.fillRect(W / 2 - sf(46), y, sf(92), Math.max(2, sf(3))); } y += sf(30);
    if (F.service) { const sv = fit(ctx, F.service, maxW, 2, sf(42), sf(30), 500); sv.l.forEach((ln) => { y += sv.sz * 1.15; if (!dry) { ctx.fillStyle = c.ink2; ctx.fillText(ln, W / 2, y); } }); y += sf(18); }
    if (F.kind === 'promo' && F.to !== '' && F.to != null) {
      if (+F.from > +F.to) { ctx.font = `400 ${sf(40)}px Inter, -apple-system, Arial, sans-serif`; y += sf(48); const tx = 'de ' + money(F.from); if (!dry) { ctx.fillStyle = c.muted; ctx.fillText(tx, W / 2, y); const tw = ctx.measureText(tx).width; ctx.fillRect(W / 2 - tw / 2 + sf(52), y - sf(13), tw - sf(52), Math.max(2, sf(3))); } }
      ctx.font = `700 ${sf(150)}px Inter, -apple-system, Arial, sans-serif`; y += sf(160); const pv = money(F.to);
      if (!dry) { ctx.fillStyle = c.price; ctx.fillText(pv, W / 2, y); }
      if (off()) { const pw = ctx.measureText(pv).width; const bx = Math.min(W - sf(110), W / 2 + pw / 2 + sf(72)), by = y - sf(92); if (!dry) { ctx.fillStyle = c.badgeBg; ctx.beginPath(); ctx.arc(bx, by, sf(58), 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = c.badgeInk; ctx.font = `700 ${sf(36)}px Inter, Arial, sans-serif`; ctx.fillText(`-${off()}%`, bx, by + sf(13)); } }
      y += sf(20);
    }
    if (F.details) { const dt = fit(ctx, F.details, maxW - sf(40), 3, sf(34), sf(28), 400); y += sf(12); dt.l.forEach((ln) => { y += dt.sz * 1.3; if (!dry) { ctx.fillStyle = c.muted; ctx.fillText(ln, W / 2, y); } }); y += sf(10); }
    if (F.until) { ctx.font = `600 ${sf(30)}px Inter, Arial, sans-serif`; const tx = `Válido até ${fmtDate(F.until)}`; const tw = ctx.measureText(tx).width + sf(60); y += sf(30); if (!dry) { ctx.strokeStyle = c.acc; ctx.lineWidth = Math.max(2, sf(2)); rr(ctx, W / 2 - tw / 2, y, tw, sf(62), sf(31)); ctx.stroke(); ctx.fillStyle = c.ink; ctx.fillText(tx, W / 2, y + sf(42)); } y += sf(62); }
    return y;
  }
  function paint(cv, style) {
    const [W, H] = FLY_FMT[F.fmt]; cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); ctx.textAlign = 'center';
    let k = F.fmt === 'square' ? 0.82 : 1;
    const kb = k; // tamanho base de logo, chamada e rodapé
    const C = {
      noir: { bg: '#080808', ink: '#FFFFFF', ink2: 'rgba(255,255,255,.88)', muted: 'rgba(255,255,255,.62)', acc: '#C5A46D', price: '#E3CB9C', badgeBg: '#C5A46D', badgeInk: '#140f07', logo: logoD },
      champagne: { ink: '#140f07', ink2: 'rgba(20,15,7,.85)', muted: 'rgba(20,15,7,.66)', acc: '#140f07', price: '#080808', badgeBg: '#080808', badgeInk: '#E3CB9C', logo: logoD },
      vidro: { ink: '#FFFFFF', ink2: 'rgba(255,255,255,.9)', muted: 'rgba(255,255,255,.72)', acc: '#E3CB9C', price: '#FFFFFF', badgeBg: '#E3CB9C', badgeInk: '#140f07', logo: logoD },
      claro: { ink: '#121110', ink2: 'rgba(18,17,16,.85)', muted: '#6B675F', acc: '#8E6C35', price: '#121110', badgeBg: '#121110', badgeInk: '#E3CB9C', logo: logoL },
    }[style];
    // fundo
    if (style === 'champagne') { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#EAD7AE'); g.addColorStop(0.45, '#C5A46D'); g.addColorStop(1, '#8E6C35'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); const r = ctx.createRadialGradient(W * 0.2, H * 0.1, 0, W * 0.2, H * 0.1, W); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H); }
    else if (style === 'claro') { ctx.fillStyle = '#F6F3EC'; ctx.fillRect(0, 0, W, H); const r = ctx.createRadialGradient(W * 0.9, 0, 0, W * 0.9, 0, W * 0.9); r.addColorStop(0, 'rgba(197,164,109,.30)'); r.addColorStop(1, 'rgba(197,164,109,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H); }
    else { ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, W, H);
      if (style === 'vidro' && F.photo) { const p = F.photo; const s = Math.max(W / p.width, H / p.height); ctx.drawImage(p, (W - p.width * s) / 2, (H - p.height * s) / 2, p.width * s, p.height * s); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(8,8,8,.30)'); g.addColorStop(1, 'rgba(8,8,8,.70)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      else { [[0.85, 0.05, 'rgba(197,164,109,.38)'], [0.05, 0.75, 'rgba(197,164,109,.18)'], [0.6, 1.05, 'rgba(143,163,184,.16)']].forEach(([x, y, col]) => { const r = ctx.createRadialGradient(W * x, H * y, 0, W * x, H * y, W * 0.85); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H); }); } }
    // moldura
    if (style !== 'vidro') { ctx.strokeStyle = style === 'champagne' ? 'rgba(20,15,7,.35)' : style === 'claro' ? 'rgba(142,108,53,.45)' : 'rgba(197,164,109,.5)'; ctx.lineWidth = 2; ctx.strokeRect(36, 36, W - 72, H - 72); }
    // logo oficial (proporção preservada)
    const top = F.fmt === 'story' ? 170 : 90 * k; let logoBottom = top;
    if (C.logo) { const lw = Math.round(W * (F.fmt === 'square' ? 0.28 : F.fmt === 'story' ? 0.46 : 0.36)), lh = lw * C.logo.naturalHeight / C.logo.naturalWidth;
      if (style === 'champagne') { ctx.fillStyle = '#080808'; rr(ctx, (W - lw) / 2 - 36, top - 28, lw + 72, lh + 56, 32); ctx.fill(); }
      ctx.drawImage(C.logo, (W - lw) / 2, top, lw, lh); logoBottom = top + lh + (style === 'champagne' ? 28 : 0); }
    // rodapé: chamada + contatos
    const foot = H - (F.fmt === 'story' ? 210 : 120 * k); const ct = contact();
    const ctaY = foot - (ct ? 70 * k : 20);
    // conteúdo centralizado no espaço livre
    // ajusta o tamanho do texto até caber no espaço entre a logo e a chamada
    const avail = ctaY - 110 - logoBottom - 40; let ch = content(ctx, W, 0, C, k, true);
    while (ch > avail && k > 0.5) { k -= 0.04; ch = content(ctx, W, 0, C, k, true); }
    let y0 = logoBottom + 30 + Math.max(0, (avail - ch) / 2);
    if (style === 'vidro') { const px = 70, pw = W - 140, py = y0 - 50 * k, ph = ch + 100 * k; ctx.save(); rr(ctx, px, py, pw, ph, 44 * k); ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fill(); ctx.clip(); const hl = ctx.createLinearGradient(0, py, 0, py + ph * 0.5); hl.addColorStop(0, 'rgba(255,255,255,.20)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = hl; ctx.fillRect(px, py, pw, ph); ctx.restore(); ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 2; rr(ctx, px, py, pw, ph, 44 * k); ctx.stroke(); }
    content(ctx, W, y0, C, k, false);
    ctx.font = `600 ${Math.round(36 * kb)}px Inter, -apple-system, Arial, sans-serif`; const cw = ctx.measureText(F.cta || '').width + 110 * kb;
    if (F.cta) { ctx.fillStyle = style === 'champagne' ? '#080808' : style === 'claro' ? '#121110' : C.acc; rr(ctx, W / 2 - cw / 2, ctaY - 62 * kb, cw, 92 * kb, 46 * kb); ctx.fill(); ctx.fillStyle = style === 'champagne' || style === 'claro' ? '#E3CB9C' : '#140f07'; ctx.fillText(F.cta, W / 2, ctaY - 2 * kb); }
    if (ct) { ctx.font = `500 ${Math.round(28 * kb)}px Inter, -apple-system, Arial, sans-serif`; ctx.fillStyle = C.muted; ctx.fillText(ct, W / 2, foot + 30 * kb); }
  }
  const paintAll = () => $$('[data-cv]', el).forEach((cv) => paint(cv, cv.dataset.cv));
  const current = () => $(`[data-cv="${F.style}"]`, el);
  const blob = () => new Promise((r) => current().toBlob(r, 'image/png'));
  const fname = () => `${(F.title || FLY_KINDS[F.kind].l).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 40)}-${F.fmt}.png`;
  // eventos
  f.addEventListener('input', debounce(sync, 150));
  f.service.addEventListener('change', () => { const sv = S.services.find((x) => x.name === f.service.value); if (sv && sv.price_mode !== 'consult' && +sv.price > 0 && !f.from.value) { f.from.value = sv.price; sync(); } });
  $$('[data-kind]', el).forEach((b) => (b.onclick = () => { F.kind = b.dataset.kind; $$('[data-kind]', el).forEach((x) => x.classList.toggle('on', x === b)); f.title.placeholder = FLY_KINDS[F.kind].ph; sync(); }));
  $$('[data-fmt]', el).forEach((b) => (b.onclick = () => { F.fmt = b.dataset.fmt; $$('[data-fmt]', el).forEach((x) => x.classList.toggle('on', x === b)); sync(); }));
  $$('[data-style]', el).forEach((b) => (b.onclick = () => { F.style = b.dataset.style; $$('[data-style]', el).forEach((x) => x.classList.toggle('on', x === b)); sync(); }));
  $('[data-photo]', el).onchange = (e) => { const file = e.target.files[0]; if (!file) return; const img = new Image(); img.onload = () => { F.photo = img; if (F.style !== 'vidro') { F.style = 'vidro'; $$('[data-style]', el).forEach((x) => x.classList.toggle('on', x.dataset.style === 'vidro')); } $('[data-phl]', el).textContent = 'Foto adicionada'; $('[data-nophoto]', el).classList.remove('hide'); paintAll(); }; img.src = URL.createObjectURL(file); };
  $('[data-nophoto]', el).onclick = () => { F.photo = null; $('[data-phl]', el).textContent = 'Foto de fundo (opcional)'; $('[data-nophoto]', el).classList.add('hide'); $('[data-photo]', el).value = ''; paintAll(); };
  const need = () => { if (!F.title && F.kind !== 'agenda') { toast('Escreva o título da arte.', 'err'); f.title.focus(); return false; } return true; };
  $('[data-dl]', el).onclick = async () => { if (!need()) return; download(fname(), await blob()); toast('Imagem salva'); };
  $('[data-sh]', el).onclick = async () => { if (!need()) return; const b = await blob(); const file = new File([b], fname(), { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: caption() }); } catch {} } else { download(fname(), b); await copy(caption()); toast('Imagem baixada e legenda copiada — é só postar.'); } };
  $('[data-cap]', el).onclick = () => copy(caption());
  const cp = $('[data-camp]', el); if (cp) cp.onclick = (e) => { if (!need()) return; busy(e.currentTarget, async () => { const [c] = await db.insert('ac_campaigns', { name: `${FLY_KINDS[F.kind].l}: ${F.title || FLY_KINDS[F.kind].l}`.slice(0, 80), kind: 'custom', segment: { type: 'all' }, message: `Olá, {primeiro_nome}! ${caption()}`, status: 'active' }); toast('Campanha criada — envie para cada cliente pelo WhatsApp.'); go('/marketing/campanhas?id=' + c.id); }); };
  $('[data-prices]', el).classList.toggle('hide', F.kind !== 'promo');
  Promise.all([loadImg(LOGO), loadImg(LOGO_LIGHT), document.fonts?.load ? Promise.all(['300', '400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 40px Inter`).catch(() => {}))) : null]).then(([d, l]) => { logoD = d; logoL = l; paintAll(); });
  paintAll();
}
