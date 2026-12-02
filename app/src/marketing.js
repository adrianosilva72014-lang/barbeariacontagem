/* ANDERSON CLARKSON CONCEPT — Marketing e relacionamento (envio manual via WhatsApp, com consentimento) */
route('/marketing', async ({ el, parts }) => {
  const sub = parts[1];
  if (sub) { const fn = ({ aniversariantes: mkBirthdays, recuperacao: mkReactivation, pos: mkPostService, campanhas: mkCampaigns, flyers: mkFlyers, importar: mkImport })[sub]; return fn ? fn(el) : go('/marketing'); }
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
      ${card('#/marketing/importar', '#E3B86A', 'users', `${total - consent} sem consentimento`, 'Importar e convidar clientes', 'Importe sua lista (CSV) e convide clientes para agendar online.', stat('Clientes', total) + stat('Com consentimento', consent))}
      ${card('#/marketing/aniversariantes', '#C5A46D', 'gift', `${bdays} este mês`, 'Aniversariantes', 'Mensagens personalizadas de aniversário pelo WhatsApp.', stat('No mês', bdays))}
      ${card('#/marketing/recuperacao', '#E07A7A', 'refresh', `${inactive} inativos`, 'Recuperação de clientes', `Clientes sem visita há mais de ${S.settings?.inactive_days || 60} dias e sem agendamento futuro.`, stat('Inativos', inactive))}
      ${card('#/marketing/pos', '#7CC6A0', 'star', `${post} atendimentos (7 dias)`, 'Pós-atendimento', 'Agradecimento, pedido de avaliação e convite para novo agendamento.', stat('Últimos 7 dias', post))}
      ${card('#/marketing/campanhas', '#8FB4E0', 'send', camps[0] ? `Última: ${esc(camps[0].name)}` : 'Nenhuma campanha', 'Campanhas', 'Crie campanhas segmentadas e acompanhe os resultados.', '')}
      ${card('#/marketing/flyers', '#A7A7A7', 'image', 'Editor', 'Flyers digitais', 'Crie peças com a identidade da marca e exporte para Instagram e WhatsApp.', '')}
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

/* ---------- Flyers digitais (canvas) ---------- */
function mkFlyers(el) {
  const F = { fmt: 'feed', theme: 'black', eyebrow: 'ANDERSON CLARKSON CONCEPT', title: 'Agenda aberta', sub: 'Mechas, cortes e tratamentos com hora marcada', hl: '', cta: 'Agende pelo link na bio', photo: null };
  const presets = { agenda: ['Agenda aberta', 'Garanta seu horário com antecedência', '', 'Agende pelo link na bio'], promo: ['Promoção especial', 'Válida somente este mês', 'R$ —', 'Chame no WhatsApp'], novidade: ['Novidade no salão', 'Descreva o novo serviço aqui', '', 'Agende já'], niver: ['Feliz aniversário!', 'Um mimo especial espera por você este mês', '', 'Agende seu momento'] };
  el.innerHTML = backBar('Flyers digitais') + `<div class="cols eq"><div class="card"><div class="field"><label>Modelo</label><div class="chips">${Object.keys(presets).map((k) => `<button class="chip" data-pre="${k}">${{ agenda: 'Agenda aberta', promo: 'Promoção', novidade: 'Novidade', niver: 'Aniversário' }[k]}</button>`).join('')}</div></div>
    <div class="grid2"><div class="field"><label>Formato</label><select class="input" data-k="fmt"><option value="feed">Feed 1080×1350</option><option value="story">Stories 1080×1920</option><option value="square">Quadrado 1080×1080</option></select></div><div class="field"><label>Fundo</label><select class="input" data-k="theme"><option value="black">Preto profundo</option><option value="gold">Champanhe</option><option value="photo">Foto</option></select></div></div>
    <label class="btn block sm hide" data-photo style="margin-bottom:12px">${icon('image')} Escolher foto<input type="file" accept="image/*" hidden></label>
    <div class="field"><label>Título</label><input class="input" data-k="title" value="${esc(F.title)}" maxlength="40"></div><div class="field"><label>Subtítulo</label><input class="input" data-k="sub" value="${esc(F.sub)}" maxlength="80"></div>
    <div class="grid2"><div class="field"><label>Destaque (preço/selo)</label><input class="input" data-k="hl" maxlength="20" placeholder="Ex.: 20% OFF"></div><div class="field"><label>Chamada</label><input class="input" data-k="cta" value="${esc(F.cta)}" maxlength="40"></div></div>
    <div class="row" style="gap:8px"><button class="btn gold grow" data-dl>${icon('download')} Baixar PNG</button><button class="btn grow" data-sh>${icon('share')} Compartilhar</button></div></div>
    <div><canvas class="flyer-canvas" id="fc"></canvas></div></div>`;
  const cv = $('#fc', el), ctx = cv.getContext('2d');
  const logo = new Image(); logo.src = LOGO; logo.onload = () => paint();
  const wrap = (text, maxW, font) => { ctx.font = font; const words = text.split(' '); const lines = []; let l = ''; words.forEach((w) => { const t = l ? l + ' ' + w : w; if (ctx.measureText(t).width > maxW && l) { lines.push(l); l = w; } else l = t; }); if (l) lines.push(l); return lines; };
  function paint() {
    const W = 1080, H = F.fmt === 'story' ? 1920 : F.fmt === 'square' ? 1080 : 1350; cv.width = W; cv.height = H;
    const gold = '#C5A46D';
    if (F.theme === 'gold') { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#E3CB9C'); g.addColorStop(0.5, '#C5A46D'); g.addColorStop(1, '#8E6F3E'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    else { ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, W, H); if (F.theme === 'photo' && F.photo) { const k = Math.max(W / F.photo.width, H / F.photo.height); const pw = F.photo.width * k, ph = F.photo.height * k; ctx.drawImage(F.photo, (W - pw) / 2, (H - ph) / 2, pw, ph); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(8,8,8,.35)'); g.addColorStop(0.55, 'rgba(8,8,8,.6)'); g.addColorStop(1, 'rgba(8,8,8,.95)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      else { const r = ctx.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, W); r.addColorStop(0, 'rgba(197,164,109,.35)'); r.addColorStop(1, 'rgba(197,164,109,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H); } }
    const dark = F.theme === 'gold';
    // moldura fina
    ctx.strokeStyle = dark ? 'rgba(8,8,8,.35)' : 'rgba(197,164,109,.55)'; ctx.lineWidth = 2; ctx.strokeRect(40, 40, W - 80, H - 80);
    // logo original (sem alterações, proporção preservada)
    if (logo.complete && logo.naturalWidth) { const lw = 520, lh = lw * logo.naturalHeight / logo.naturalWidth; const ly = F.fmt === 'story' ? 200 : 110;
      if (dark) { ctx.fillStyle = '#080808'; const pad = 26; ctx.beginPath(); ctx.roundRect((W - lw) / 2 - pad, ly - pad, lw + pad * 2, lh + pad * 2, 28); ctx.fill(); }
      ctx.drawImage(logo, (W - lw) / 2, ly, lw, lh); }
    const txt = dark ? '#080808' : '#FFFFFF', acc = dark ? '#080808' : gold;
    let y = F.fmt === 'story' ? 1020 : F.fmt === 'square' ? 640 : 760;
    ctx.textAlign = 'center';
    const tl = wrap(F.title, W - 200, '200 104px Inter, -apple-system, Arial, sans-serif'); ctx.fillStyle = txt; tl.forEach((l) => { ctx.fillText(l, W / 2, y); y += 110; });
    y += 10; ctx.fillStyle = acc; ctx.fillRect(W / 2 - 60, y - 30, 120, 3); y += 40;
    const sl = wrap(F.sub, W - 240, '400 42px Inter, -apple-system, Arial, sans-serif'); ctx.fillStyle = dark ? 'rgba(8,8,8,.8)' : 'rgba(255,255,255,.82)'; sl.forEach((l) => { ctx.fillText(l, W / 2, y); y += 56; });
    if (F.hl) { y += 30; ctx.font = '700 64px Inter, -apple-system, Arial, sans-serif'; const tw = ctx.measureText(F.hl).width + 90; ctx.fillStyle = dark ? '#080808' : gold; ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, y - 62, tw, 96, 48); ctx.fill(); ctx.fillStyle = dark ? gold : '#080808'; ctx.fillText(F.hl, W / 2, y + 4); y += 80; }
    ctx.font = '600 38px Inter, -apple-system, Arial, sans-serif'; const cw = ctx.measureText(F.cta).width + 100; const cy = H - (F.fmt === 'story' ? 260 : 170);
    ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(W / 2 - cw / 2, cy - 56, cw, 84, 42); ctx.stroke(); ctx.fillStyle = txt; ctx.fillText(F.cta, W / 2, cy);
    if (S.settings?.instagram) { ctx.font = '500 30px Inter, -apple-system, Arial, sans-serif'; ctx.fillStyle = dark ? 'rgba(8,8,8,.7)' : 'rgba(255,255,255,.6)'; ctx.fillText(S.settings.instagram.startsWith('@') ? S.settings.instagram : '@' + S.settings.instagram, W / 2, H - 80); }
  }
  $$('[data-k]', el).forEach((i) => (i.oninput = i.onchange = () => { F[i.dataset.k] = i.value; $('[data-photo]', el).classList.toggle('hide', F.theme !== 'photo'); paint(); }));
  $$('[data-pre]', el).forEach((b) => (b.onclick = () => { const [t, s, h, c] = presets[b.dataset.pre]; Object.assign(F, { title: t, sub: s, hl: h, cta: c }); $('[data-k=title]', el).value = t; $('[data-k=sub]', el).value = s; $('[data-k=hl]', el).value = h; $('[data-k=cta]', el).value = c; paint(); }));
  $('[data-photo] input', el).onchange = (e) => { const f = e.target.files[0]; if (!f) return; const img = new Image(); img.onload = () => { F.photo = img; paint(); }; img.src = URL.createObjectURL(f); };
  const blob = () => new Promise((r) => cv.toBlob(r, 'image/png'));
  $('[data-dl]', el).onclick = async () => download(`flyer-${F.fmt}.png`, await blob());
  $('[data-sh]', el).onclick = async () => { const b = await blob(); const file = new File([b], 'flyer.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: F.title }); } catch {} } else { download('flyer.png', b); toast('Imagem baixada — publique no Instagram/WhatsApp.'); } };
  (document.fonts?.ready || Promise.resolve()).then(paint); paint();
}
