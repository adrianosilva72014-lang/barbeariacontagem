/* ANDERSON CLARKSON CONCEPT — CRM de clientes */
const CL = { filter: 'todos', q: '', days: 60, page: 0 };
const PAGE = 40;
function clientFilterQS() {
  const t = todayISO(); const st = S.settings || {};
  const f = CL.filter;
  let qs = '';
  if (CL.q) { const d = digits(CL.q); qs += d.length >= 3 ? `&or=(full_name.ilike.*${enc(CL.q)}*,phone.like.*${d}*,email.ilike.*${enc(CL.q)}*)` : `&or=(full_name.ilike.*${enc(CL.q)}*,email.ilike.*${enc(CL.q)}*)`; }
  if (f === 'novos') qs += `&created_at=gte.${enc(toTs(addDays(t, -30), '00:00'))}`;
  if (f === 'recorrentes') qs += `&visits=gte.2`;
  if (f === 'vip') qs += `&total_spent=gte.${+st.vip_threshold || 1000}`;
  if (f === 'inativos') qs += `&last_visit=lt.${enc(toTs(addDays(t, -(+st.inactive_days || 60)), '00:00'))}`;
  if (f === 'sem_retorno') qs += `&last_visit=lt.${enc(toTs(addDays(t, -CL.days), '00:00'))}&next_visit=is.null`;
  return qs;
}
route('/clientes', async ({ el, parts, seq }) => {
  if (parts[1]) return clientProfile(el, parts[1]);
  const draw = async (append = false) => {
    if (!append) {
      CL.page = 0;
      el.innerHTML = topbar('Clientes', { actions: `<button class="btn icon-btn" data-exp title="Exportar">${icon('download')}</button><button class="btn gold" data-new>${icon('plus')}<span>Novo</span></button>` }) + `
        <div class="search" style="margin-bottom:12px">${icon('search')}<input class="input" placeholder="Buscar por nome, telefone ou e-mail" value="${esc(CL.q)}" data-q></div>
        <div class="chips" style="margin-bottom:12px">${[['todos', 'Todos'], ['novos', 'Novos (30d)'], ['recorrentes', 'Recorrentes'], ['vip', 'VIP'], ['inativos', 'Inativos'], ['aniversariantes', 'Aniversariantes do mês'], ['sem_retorno', 'Sem retorno há…']].map(([k, l]) => `<button class="chip ${CL.filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        ${CL.filter === 'sem_retorno' ? `<div class="row" style="margin-bottom:12px"><span class="small muted">Sem retorno há mais de</span><select class="input" data-days style="width:auto;min-height:38px">${[30, 45, 60, 90, 120, 180].map((n) => `<option ${n === CL.days ? 'selected' : ''} value="${n}">${n} dias</option>`).join('')}</select></div>` : ''}
        <div class="card" style="padding:6px 12px"><div class="row between" style="padding:8px 4px"><span class="xs muted" data-count></span></div><div class="list" id="cl">${skeleton(6, 58)}</div><div id="more"></div></div>`;
      const q = $('[data-q]', el); q.oninput = debounce(() => { CL.q = safeQ(q.value); draw(); }, 300);
      $$('[data-f]', el).forEach((b) => (b.onclick = () => { CL.filter = b.dataset.f; draw(); }));
      const dd = $('[data-days]', el); if (dd) dd.onchange = () => { CL.days = +dd.value; draw(); };
      $('[data-new]', el).onclick = () => editClient({}, () => draw());
      $('[data-exp]', el).onclick = (e) => busy(e.currentTarget, exportClients);
    }
    let list;
    try {
      if (CL.filter === 'aniversariantes') {
        const all = await db.get('ac_client_overview', `select=*&birthdate=not.is.null${clientFilterQS()}&order=full_name&limit=2000`);
        const m = todayISO().slice(5, 7); list = all.filter((c) => c.birthdate.slice(5, 7) === m).sort((a, b) => a.birthdate.slice(8) - b.birthdate.slice(8));
        $('[data-count]', el).textContent = `${list.length} aniversariante(s) em ${MOL[+m - 1].toLowerCase()}`;
      } else {
        list = await db.get('ac_client_overview', `select=*${clientFilterQS()}&order=full_name&offset=${CL.page * PAGE}&limit=${PAGE}`);
        if (!append) db.count('ac_client_overview', clientFilterQS().slice(1)).then((n) => { const c = $('[data-count]', el); if (c) c.textContent = `${n} cliente(s)`; });
      }
    } catch (e) { $('#cl', el).innerHTML = emptyState('ban', 'Erro', e.message); return; }
    if (seq !== renderSeq) return;
    const vip = +S.settings?.vip_threshold || 1000;
    const html = list.map((c) => `<a class="li" href="#/clientes/${c.id}">${avatar(c.full_name)}<div class="grow"><div class="t">${esc(c.full_name)} ${+c.total_spent >= vip ? `<span style="color:var(--gold)">${icon('crown').replace('<svg', '<svg style="width:13px;height:13px;vertical-align:-1px"')}</span>` : ''}</div><div class="s">${esc(fmtPhone(c.phone)) || 'Sem telefone'}${c.last_visit ? ' · última visita ' + fmtDate(isoDateOf(c.last_visit)) : ''}${CL.filter === 'aniversariantes' ? ' · 🎂 ' + fmtDate(c.birthdate) : ''}</div></div><div style="text-align:right"><div class="small num" style="font-weight:700">${c.visits} visita${c.visits === 1 ? '' : 's'}</div>${can.finance() ? `<div class="xs muted num">${brl(c.total_spent)}</div>` : ''}</div></a>`).join('');
    const box = $('#cl', el);
    if (append) box.insertAdjacentHTML('beforeend', html); else box.innerHTML = html || emptyState('users', CL.q || CL.filter !== 'todos' ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda', CL.q ? 'Tente outro termo de busca.' : 'Clientes cadastrados e os que agendam online aparecem aqui.', !CL.q ? `<button class="btn gold" onclick="editClient({},()=>render())">${icon('plus')} Cadastrar cliente</button>` : '');
    $('#more', el).innerHTML = CL.filter !== 'aniversariantes' && list.length === PAGE ? `<button class="btn block ghost" data-more>Carregar mais</button>` : '';
    const mb = $('[data-more]', el); if (mb) mb.onclick = () => { CL.page++; draw(true); };
  };
  await draw();
}, { title: 'Clientes' });

async function exportClients() {
  const list = await db.get('ac_client_overview', `select=*${clientFilterQS()}&order=full_name&limit=10000`);
  const cols = [['full_name', 'Nome'], ['phone', 'Telefone'], ['email', 'E-mail'], ['birthdate', 'Nascimento'], ['first_visit', 'Primeiro atendimento'], ['visits', 'Visitas'], ['total_spent', 'Total gasto'], ['last_visit', 'Última visita'], ['marketing_consent', 'Aceita mensagens']];
  downloadXLS('clientes.xls', 'Clientes', cols.map((c) => c[1]), list.map((c) => cols.map(([k]) => k === 'last_visit' && c[k] ? fmtDate(isoDateOf(c[k]), { year: true }) : k === 'marketing_consent' ? (c[k] ? 'Sim' : 'Não') : c[k] ?? '')));
}

function editClient(c = {}, done) {
  const isNew = !c.id;
  const s = sheet({ title: isNew ? 'Novo cliente' : 'Editar cliente', body: `<form id="cf">
    <div class="field"><label>Nome completo *</label><input class="input" name="full_name" required value="${esc(c.full_name || '')}" autocomplete="off"></div>
    <div class="grid2"><div class="field"><label>Telefone</label><input class="input" name="phone" inputmode="tel" value="${esc(fmtPhone(c.phone || ''))}"></div><div class="field"><label>WhatsApp</label><input class="input" name="whatsapp" inputmode="tel" value="${esc(c.whatsapp && c.whatsapp !== c.phone ? fmtPhone(c.whatsapp) : '')}" placeholder="Igual ao telefone"></div></div>
    <div class="field"><label>E-mail</label><input class="input" type="email" name="email" value="${esc(c.email || '')}"></div>
    <div class="grid2"><div class="field"><label>Nascimento</label><input class="input" type="date" name="birthdate" value="${c.birthdate || ''}"></div><div class="field"><label>Primeiro atendimento</label><input class="input" type="date" name="first_visit" value="${c.first_visit || ''}"></div></div>
    <div class="field"><label>Preferências</label><textarea class="input" name="preferences" placeholder="Ex.: prefere manhãs, café sem açúcar…">${esc(c.preferences || '')}</textarea></div>
    <div class="field"><label>Observações (visíveis na ficha)</label><textarea class="input" name="notes">${esc(c.notes || '')}</textarea></div>
    <div class="field"><label>Observações internas (técnicas, fórmulas)</label><textarea class="input" name="internal_notes">${esc(c.internal_notes || '')}</textarea></div>
    <div class="field"><label>Etiquetas (separe por vírgula)</label><input class="input" name="tags" value="${esc((c.tags || []).join(', '))}" placeholder="loira, alongamento"></div>
    <label class="check"><input type="checkbox" name="marketing_consent" ${c.marketing_consent ? 'checked' : ''}><span class="small">Cliente autorizou receber mensagens de marketing (LGPD)${c.consent_at ? ` <span class="muted">· desde ${fmtDate(isoDateOf(c.consent_at), { year: true })}</span>` : ''}</span></label></form>`,
    foot: `${!isNew && can.manage() ? `<button class="btn icon-btn danger" data-del title="Excluir">${icon('trash')}</button>` : ''}<button class="btn gold" data-save>Salvar</button>` });
  s.$('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
    const d = formData(s.$('#cf')); if (d.full_name.length < 2) throw new Error('Informe o nome do cliente.');
    const row = { full_name: d.full_name, phone: d.phone || null, whatsapp: d.whatsapp || null, email: d.email || null, birthdate: d.birthdate || null, first_visit: d.first_visit || null, preferences: d.preferences || null, notes: d.notes || null, internal_notes: d.internal_notes || null, tags: d.tags ? d.tags.split(',').map((t) => t.trim()).filter(Boolean) : [], marketing_consent: d.marketing_consent };
    const [saved] = isNew ? await db.insert('ac_clients', row) : await db.update('ac_clients', `id=eq.${c.id}`, row);
    toast('Cliente salvo'); s.close(); done?.(saved);
  });
  const del = s.$('[data-del]'); if (del) del.onclick = async () => { if (!(await confirmDlg('Excluir cliente', 'Os agendamentos e vendas serão mantidos sem vínculo. Para LGPD (direito ao esquecimento), use esta opção.', { ok: 'Excluir', danger: true }))) return; try { await db.del('ac_clients', `id=eq.${c.id}`); toast('Cliente excluído'); s.close(); go('/clientes'); } catch (e) { fail(e); } };
}

async function clientProfile(el, id) {
  const [c, appts, sales, msgs] = await Promise.all([
    db.one('ac_client_overview', `select=*&id=eq.${id}`),
    db.get('ac_appointments', `select=*&client_id=eq.${id}&order=starts_at.desc&limit=200`),
    can.finance() ? db.get('ac_sales', `select=*,ac_sale_items(description,qty,total,kind)&client_id=eq.${id}&order=created_at.desc&limit=100`) : Promise.resolve([]),
    can.marketing() ? db.get('ac_messages', `select=*&client_id=eq.${id}&order=created_at.desc&limit=50`) : Promise.resolve([]),
  ]);
  if (!c) { el.innerHTML = emptyState('users', 'Cliente não encontrado', '', '<a class="btn" href="#/clientes">Voltar</a>'); return; }
  const done = appts.filter((a) => a.status === 'completed');
  const fav = Object.entries(done.reduce((m, a) => ((m[a.service_name || '—'] = (m[a.service_name || '—'] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const canc = appts.filter((a) => ['cancelled', 'no_show'].includes(a.status));
  const vip = +c.total_spent >= (+S.settings?.vip_threshold || 1000);
  const a_ = age(c.birthdate);
  let tab = 'historico';
  el.innerHTML = `<header class="topbar"><a class="btn icon-btn" href="#/clientes" aria-label="Voltar">${icon('left')}</a><div class="actions"><button class="btn sm" data-edit>${icon('edit')} Editar</button></div></header>
    <div class="card" style="padding:22px;margin-bottom:14px"><div class="row" style="gap:16px;align-items:flex-start">${avatar(c.full_name, null, 'lg')}<div class="grow">
      <h1 class="serif" style="font-size:30px;line-height:1.1">${esc(c.full_name)}</h1>
      <div class="row wrap small muted" style="gap:6px 14px;margin-top:6px">${c.phone ? `<span>${esc(fmtPhone(c.phone))}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}${c.birthdate ? `<span>🎂 ${fmtDate(c.birthdate)}${a_ != null ? ` (${a_} anos)` : ''}</span>` : ''}</div>
      <div class="row wrap" style="gap:6px;margin-top:10px">${vip ? `<span class="pill" style="color:var(--gold)">VIP</span>` : ''}${c.visits >= 2 ? '<span class="pill" style="color:var(--ok)">Recorrente</span>' : c.visits === 0 ? '<span class="pill" style="color:var(--info)">Novo</span>' : ''}${(c.tags || []).map((t) => `<span class="pill" style="color:var(--gray)">${esc(t)}</span>`).join('')}${c.marketing_consent ? '' : '<span class="pill" style="color:var(--gray)">Sem consentimento de marketing</span>'}</div></div></div>
      <div class="row wrap" style="gap:8px;margin-top:16px">${c.phone ? `<a class="btn sm" href="tel:${digits(c.phone)}">${icon('phone')} Ligar</a><a class="btn sm" href="${waLink(c.whatsapp || c.phone, `Olá, ${c.full_name.split(' ')[0]}!`)}" target="_blank" rel="noopener" data-wa>${icon('chat')} WhatsApp</a>` : ''}
        <button class="btn sm gold" data-book>${icon('calendar')} Agendar</button>${can.finance() ? `<button class="btn sm" data-sale>${icon('receipt')} Nova venda</button>` : ''}</div></div>
    <div class="kpis" style="margin-bottom:14px">
      <div class="card kpi"><div class="k">Visitas</div><div class="v">${c.visits}</div></div>
      ${can.finance() ? `<div class="card kpi"><div class="k">Total gasto</div><div class="v">${brl(c.total_spent)}</div></div>` : ''}
      <div class="card kpi"><div class="k">Último atendimento</div><div class="v" style="font-size:18px">${c.last_visit ? fmtDate(isoDateOf(c.last_visit), { year: true }) : '—'}</div><div class="d">${c.last_visit ? daysBetween(isoDateOf(c.last_visit), todayISO()) + ' dias atrás' : ''}</div></div>
      <div class="card kpi"><div class="k">Próximo agendamento</div><div class="v" style="font-size:18px">${c.next_visit ? fmtDT(c.next_visit) : '—'}</div></div>
    </div>
    <div class="cols"><div><div class="tabs">${[['historico', 'Atendimentos'], ...(can.finance() ? [['compras', 'Compras']] : []), ['cancel', `Cancelamentos (${canc.length})`], ...(can.marketing() ? [['contatos', 'Contatos']] : [])].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="ct"></div></div>
    <div class="stack"><div class="card"><h3 style="margin-bottom:10px">Serviços preferidos</h3>${fav.length ? fav.map(([n, q]) => `<div class="row between small" style="padding:6px 0"><span>${esc(n)}</span><b>${q}×</b></div>`).join('') : '<p class="muted small" style="margin:0">Sem histórico.</p>'}</div>
      <div class="card"><h3 style="margin-bottom:8px">Preferências</h3><p class="small ${c.preferences ? '' : 'muted'}" style="margin:0;white-space:pre-line">${esc(c.preferences || 'Nenhuma registrada.')}</p></div>
      <div class="card"><h3 style="margin-bottom:8px">Observações</h3><p class="small ${c.notes ? '' : 'muted'}" style="margin:0;white-space:pre-line">${esc(c.notes || '—')}</p></div>
      <div class="card" style="border-color:rgba(197,164,109,.3)"><h3 style="margin-bottom:8px">${icon('lock').replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')} Observações internas</h3><p class="small ${c.internal_notes ? '' : 'muted'}" style="margin:0;white-space:pre-line">${esc(c.internal_notes || '—')}</p></div>
      <div class="xs faint">Cliente desde ${fmtDate(isoDateOf(c.created_at), { year: true })}${c.first_visit ? ` · primeiro atendimento ${fmtDate(c.first_visit, { year: true })}` : ''} · origem: ${c.source === 'online' ? 'agendamento online' : c.source === 'import' ? 'importação' : 'cadastro manual'}</div></div></div>`;
  const drawTab = () => {
    const box = $('#ct', el);
    const apptRow = (a) => `<div class="li" data-a="${a.id}"><div style="width:62px"><div class="small" style="font-weight:700">${fmtDate(isoDateOf(a.starts_at))}</div><div class="xs muted">${timeOf(a.starts_at)}</div></div><div class="grow"><div class="t">${esc(a.service_name || '—')}</div><div class="s">${esc(proById(a.professional_id)?.name || '')}${a.cancel_reason ? ' · ' + esc(a.cancel_reason) : ''}</div></div>${pill(a.status)}</div>`;
    if (tab === 'historico') box.innerHTML = `<div class="card" style="padding:6px 12px">${appts.length ? `<div class="list">${appts.map(apptRow).join('')}</div>` : emptyState('calendar', 'Sem atendimentos', 'O histórico aparece aqui.')}</div>`;
    if (tab === 'cancel') box.innerHTML = `<div class="card" style="padding:6px 12px">${canc.length ? `<div class="list">${canc.map(apptRow).join('')}</div>` : emptyState('check', 'Nenhum cancelamento', '')}</div>`;
    if (tab === 'compras') box.innerHTML = `<div class="card" style="padding:6px 12px">${sales.length ? `<div class="list">${sales.map((v) => `<div class="li" data-s="${v.id}"><div class="grow"><div class="t">#${v.number} · ${esc((v.ac_sale_items || []).map((i) => i.description).join(', '))}</div><div class="s">${fmtDT(v.created_at)}</div></div><div style="text-align:right"><b class="num">${brl(v.total)}</b><div>${pill(v.status, SALE_STATUS)}</div></div></div>`).join('')}</div>` : emptyState('receipt', 'Sem compras', '')}</div>`;
    if (tab === 'contatos') box.innerHTML = `<div class="card" style="padding:6px 12px">${msgs.length ? `<div class="list">${msgs.map((m) => `<div class="li" style="cursor:default"><div class="avatar" style="width:34px;height:34px">${icon('chat')}</div><div class="grow"><div class="t small">${esc(m.body)}</div><div class="s">${fmtDT(m.created_at)} · ${esc(m.kind)} · ${esc(m.status)}</div></div></div>`).join('')}</div>` : emptyState('chat', 'Nenhum contato registrado', 'Mensagens enviadas pelo módulo de marketing ficam registradas aqui.')}</div>`;
    $$('[data-a]', box).forEach((x) => (x.onclick = () => openAppointment(appts.find((a) => a.id === x.dataset.a), () => clientProfile(el, id))));
    $$('[data-s]', box).forEach((x) => (x.onclick = () => openSale(x.dataset.s)));
  };
  $$('[data-t]', el).forEach((b) => (b.onclick = () => { tab = b.dataset.t; $$('[data-t]', el).forEach((x) => x.classList.toggle('on', x === b)); drawTab(); }));
  drawTab();
  $('[data-edit]', el).onclick = () => editClient(c, () => clientProfile(el, id));
  $('[data-book]', el).onclick = () => openAppointment({ client_id: c.id, client_name: c.full_name, client_phone: c.phone, date: todayISO(), professional_id: S.me?.staff?.professional_id }, () => clientProfile(el, id));
  const sb = $('[data-sale]', el); if (sb) sb.onclick = () => openCheckout({ client: c });
  const wa = $('[data-wa]', el); if (wa && can.marketing()) wa.addEventListener('click', () => db.insert('ac_messages', { client_id: c.id, kind: 'contato', body: 'Conversa iniciada pelo WhatsApp (ficha do cliente)', status: 'sent' }).catch(() => {}));
}

/* Excel: planilha SpreadsheetML (abre no Excel/Google Sheets/LibreOffice) */
function downloadXLS(name, sheetName, header, rows) {
  const cell = (v) => typeof v === 'number' || (v !== '' && !isNaN(v) && /^-?\d+(\.\d+)?$/.test(String(v))) ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#C5A46D" ss:Pattern="Solid"/></Style></Styles><Worksheet ss:Name="${esc(sheetName).slice(0, 30)}"><Table><Row>${header.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${esc(h)}</Data></Cell>`).join('')}</Row>${rows.map((r) => `<Row>${r.map(cell).join('')}</Row>`).join('')}</Table></Worksheet></Workbook>`;
  download(name, '﻿' + xml, 'application/vnd.ms-excel');
}
