/* ANDERSON CLARKSON CONCEPT — Equipe, serviços, jornada e acessos */
route('/equipe', async ({ el, query }) => {
  let tab = query.tab || 'profissionais';
  const tabs = [['profissionais', 'Profissionais'], ['servicos', 'Serviços'], ['jornada', 'Jornada'], ['folgas', 'Folgas e feriados'], ...(can.access() ? [['acessos', 'Acessos']] : [])];
  el.innerHTML = topbar('Equipe e serviços') + `<div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="et"></div>`;
  $$('[data-t]', el).forEach((b) => (b.onclick = () => { tab = b.dataset.t; $$('[data-t]', el).forEach((x) => x.classList.toggle('on', x === b)); drawTab(); }));
  const drawTab = async () => { const box = $('#et', el); box.innerHTML = skeleton(4, 64); await loadBase(true); ({ profissionais: teamPros, servicos: teamServices, jornada: teamHours, folgas: teamOffs, acessos: teamAccess })[tab](box); };
  drawTab();
}, { title: 'Equipe' });

async function teamPros(box) {
  const [y, m] = todayISO().split('-'); const from = `${y}-${m}-01`;
  const stats = can.reports() ? await db.rpc('ac_dashboard', { p_from: from, p_to: endOfMonth(from) }).catch(() => null) : null;
  box.innerHTML = (can.manage() ? `<div class="row between" style="margin-bottom:12px"><span class="muted small">${S.pros.length} profissional(is)</span><button class="btn gold sm" data-new>${icon('plus')} Profissional</button></div>` : '') + `<div class="cols eq">${S.pros.map((p) => { const s = stats?.by_professional?.find((x) => x.id === p.id); return `<div class="card ${can.manage() ? 'tap' : ''}" data-p="${p.id}"><div class="row">${avatar(p.name, p.photo_url, 'lg')}<div class="grow"><div class="row" style="gap:8px"><b style="font-size:17px">${esc(p.name)}</b><i style="width:10px;height:10px;border-radius:50%;background:${esc(p.color)}"></i>${p.active ? '' : '<span class="pill" style="color:var(--gray)">Inativo</span>'}</div><div class="xs muted">${esc(p.specialties || 'Especialidades não informadas')}</div><div class="xs muted" style="margin-top:4px">${S.proServ.filter((x) => x.professional_id === p.id).length} serviço(s) · comissão ${num(p.commission_pct)}% · ${p.online_booking ? 'agenda online' : 'só no salão'}</div></div></div>
      ${s ? `<div class="divider"></div><div class="row" style="gap:20px"><div><div class="xs faint">ATEND. NO MÊS</div><b>${s.appointments}</b></div>${stats.finance_visible ? `<div><div class="xs faint">FATURAMENTO</div><b>${brl(s.revenue)}</b></div><div><div class="xs faint">COMISSÃO</div><b>${brl(s.commission)}</b></div>` : ''}</div>` : ''}</div>`; }).join('')}</div>`;
  const nb = $('[data-new]', box); if (nb) nb.onclick = () => editPro({}, () => teamPros(box));
  if (can.manage()) $$('[data-p]', box).forEach((x) => (x.onclick = () => editPro(proById(x.dataset.p), () => teamPros(box))));
}
function editPro(p = {}, done) {
  const isNew = !p.id; let photo = p.photo_url || null;
  const mine = new Set(S.proServ.filter((x) => x.professional_id === p.id).map((x) => x.service_id));
  const colors = ['#C5A46D', '#8FA3B8', '#7CC6A0', '#C08BD8', '#E07A7A', '#E3B86A', '#6FB7C9', '#A7A7A7'];
  const s = sheet({ title: isNew ? 'Novo profissional' : p.name, body: `<form id="prf"><div class="row" style="gap:14px;margin-bottom:14px"><div data-ph>${avatar(p.name || '?', photo, 'lg')}</div><label class="btn sm">${icon('image')} Foto<input type="file" accept="image/*" hidden data-photo></label></div>
    <div class="field"><label>Nome</label><input class="input" name="name" required value="${esc(p.name || '')}"></div>
    <div class="field"><label>Especialidades</label><input class="input" name="specialties" value="${esc(p.specialties || '')}" placeholder="Mechas, loiros, cortes"></div>
    <div class="field"><label>Mini bio (página pública)</label><textarea class="input" name="bio">${esc(p.bio || '')}</textarea></div>
    <div class="grid2"><div class="field"><label>Comissão (%)</label><input class="input" type="number" min="0" max="100" step="0.5" name="commission_pct" value="${p.commission_pct ?? 0}"></div><div class="field"><label>Ordem</label><input class="input" type="number" name="sort" value="${p.sort ?? S.pros.length}"></div></div>
    <div class="field"><label>Cor na agenda</label><div class="row wrap" style="gap:8px">${colors.map((c) => `<label style="cursor:pointer"><input type="radio" name="color" value="${c}" ${c === (p.color || '#C5A46D') ? 'checked' : ''} hidden><i style="display:block;width:30px;height:30px;border-radius:50%;background:${c};border:2px solid ${c === (p.color || '#C5A46D') ? '#fff' : 'transparent'}" data-c></i></label>`).join('')}</div></div>
    <div class="field"><label>Serviços que realiza</label><div class="stack" style="gap:0">${S.services.map((sv) => `<label class="check" style="margin:0;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-svc="${sv.id}" ${mine.has(sv.id) ? 'checked' : ''}><span class="small">${esc(sv.name)} <span class="muted">· ${hm(sv.duration_min)}</span></span></label>`).join('') || '<p class="muted small">Cadastre serviços primeiro.</p>'}</div></div>
    <div class="row-switch"><span>Ativo</span><label class="switch"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}><span></span></label></div>
    <div class="row-switch"><span>Disponível no agendamento online</span><label class="switch"><input type="checkbox" name="online_booking" ${p.online_booking !== false ? 'checked' : ''}><span></span></label></div></form>`,
    foot: `<button class="btn gold" data-ok>Salvar</button>` });
  s.$$('input[name=color]').forEach((r) => (r.onchange = () => s.$$('[data-c]').forEach((i) => (i.style.borderColor = i.previousElementSibling.checked ? '#fff' : 'transparent'))));
  s.$('[data-photo]').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { toast('Enviando foto…'); photo = await storage.upload(f, 'team'); s.$('[data-ph]').innerHTML = avatar('', photo, 'lg'); } catch (err) { fail(err); } };
  s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => {
    const d = formData(s.$('#prf')); if (d.name.length < 2) throw new Error('Informe o nome.');
    const row = { name: d.name, specialties: d.specialties || null, bio: d.bio || null, commission_pct: +d.commission_pct || 0, sort: +d.sort || 0, color: s.$('input[name=color]:checked')?.value || '#C5A46D', active: d.active, online_booking: d.online_booking, photo_url: photo };
    const [saved] = isNew ? await db.insert('ac_professionals', row) : await db.update('ac_professionals', `id=eq.${p.id}`, row);
    const want = s.$$('[data-svc]').filter((c) => c.checked).map((c) => c.dataset.svc);
    const add = want.filter((id) => !mine.has(id)), rem = [...mine].filter((id) => !want.includes(id));
    if (add.length) await db.insert('ac_professional_services', add.map((sid) => ({ professional_id: saved.id, service_id: sid })));
    if (rem.length) await db.del('ac_professional_services', `professional_id=eq.${saved.id}&service_id=in.(${rem.join(',')})`);
    await loadBase(true); toast('Profissional salvo'); s.close(); done?.();
  });
}

async function teamServices(box) {
  const cats = [...new Set(S.services.map((s) => s.category || 'Sem categoria'))];
  box.innerHTML = (can.manage() ? `<div class="row between" style="margin-bottom:12px"><span class="muted small">${S.services.length} serviço(s)</span><button class="btn gold sm" data-new>${icon('plus')} Serviço</button></div>` : '') + (S.services.length ? cats.map((c) => `<h3 class="eyebrow" style="margin:16px 0 8px">${esc(c)}</h3><div class="card" style="padding:6px 12px"><div class="list">${S.services.filter((s) => (s.category || 'Sem categoria') === c).map((s) => `<div class="li" data-s="${s.id}"><div class="grow"><div class="t">${esc(s.name)} ${s.active ? '' : '<span class="xs muted">(inativo)</span>'}</div><div class="s">${hm(s.duration_min)} · ${prosForService(s.id).map((p) => p.name.split(' ')[0]).join(', ') || '<span style="color:var(--warn)">nenhum profissional</span>'}${s.online_booking ? '' : ' · só no salão'}</div></div><b class="num small">${esc(priceLabel(s))}</b></div>`).join('')}</div></div>`).join('') : emptyState('scissors', 'Nenhum serviço', 'Cadastre serviços com duração e preço.'));
  const nb = $('[data-new]', box); if (nb) nb.onclick = () => editService({}, () => teamServices(box));
  if (can.manage()) $$('[data-s]', box).forEach((x) => (x.onclick = () => editService(svcById(x.dataset.s), () => teamServices(box))));
}
function editService(sv = {}, done) {
  const isNew = !sv.id; const has = new Set(S.proServ.filter((x) => x.service_id === sv.id).map((x) => x.professional_id));
  const cats = [...new Set(S.services.map((s) => s.category).filter(Boolean))];
  const s = sheet({ title: isNew ? 'Novo serviço' : 'Editar serviço', body: `<form id="svf"><div class="field"><label>Nome</label><input class="input" name="name" required value="${esc(sv.name || '')}"></div>
    <div class="field"><label>Categoria</label><input class="input" name="category" list="svcats" value="${esc(sv.category || '')}" placeholder="Ex.: Mechas, Cortes, Tratamentos"><datalist id="svcats">${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</datalist></div>
    <div class="grid2"><div class="field"><label>Duração (min)</label><input class="input" type="number" min="5" max="720" step="5" name="duration_min" required value="${sv.duration_min || 60}"></div><div class="field"><label>Preço</label><select class="input" name="price_mode"><option value="fixed" ${sv.price_mode === 'fixed' || !sv.price_mode ? 'selected' : ''}>Valor fixo</option><option value="from" ${sv.price_mode === 'from' ? 'selected' : ''}>A partir de</option><option value="consult" ${sv.price_mode === 'consult' ? 'selected' : ''}>Sob consulta</option></select></div></div>
    <div class="field" data-pricef><label>Valor (R$)</label><input class="input" type="number" min="0" step="0.01" name="price" value="${sv.price ?? ''}"></div>
    <div class="field"><label>Descrição</label><textarea class="input" name="description">${esc(sv.description || '')}</textarea></div>
    <div class="field"><label>Profissionais que realizam</label>${activePros().map((p) => `<label class="check" style="margin:0;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-pro="${p.id}" ${has.has(p.id) || (isNew && activePros().length === 1) ? 'checked' : ''}><span class="small">${esc(p.name)}</span></label>`).join('')}</div>
    <div class="row-switch"><span>Ativo</span><label class="switch"><input type="checkbox" name="active" ${sv.active !== false ? 'checked' : ''}><span></span></label></div>
    <div class="row-switch"><span>Disponível para agendamento online</span><label class="switch"><input type="checkbox" name="online_booking" ${sv.online_booking !== false ? 'checked' : ''}><span></span></label></div></form>`,
    foot: `${!isNew ? `<button class="btn icon-btn danger" data-del>${icon('trash')}</button>` : ''}<button class="btn gold" data-ok>Salvar</button>` });
  const f = s.$('#svf'); const sync = () => s.$('[data-pricef]').classList.toggle('hide', f.price_mode.value === 'consult'); f.price_mode.onchange = sync; sync();
  s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => {
    const d = formData(f); if (d.name.length < 2) throw new Error('Informe o nome do serviço.');
    if (d.price_mode !== 'consult' && !(d.price !== '' && +d.price >= 0)) throw new Error('Informe o valor do serviço.');
    const row = { name: d.name, category: d.category || null, duration_min: +d.duration_min, price_mode: d.price_mode, price: d.price_mode === 'consult' ? 0 : +d.price, description: d.description || null, active: d.active, online_booking: d.online_booking };
    const [saved] = isNew ? await db.insert('ac_services', row) : await db.update('ac_services', `id=eq.${sv.id}`, row);
    const want = s.$$('[data-pro]').filter((c) => c.checked).map((c) => c.dataset.pro);
    const add = want.filter((id) => !has.has(id)), rem = [...has].filter((id) => !want.includes(id));
    if (add.length) await db.insert('ac_professional_services', add.map((pid) => ({ professional_id: pid, service_id: saved.id })));
    if (rem.length) await db.del('ac_professional_services', `service_id=eq.${saved.id}&professional_id=in.(${rem.join(',')})`);
    await loadBase(true); toast('Serviço salvo'); s.close(); done?.();
  });
  const del = s.$('[data-del]'); if (del) del.onclick = async () => { if (!(await confirmDlg('Excluir serviço', 'Agendamentos antigos mantêm o nome do serviço. Se preferir, apenas desative.', { ok: 'Excluir', danger: true }))) return; try { await db.del('ac_services', `id=eq.${sv.id}`); await loadBase(true); toast('Serviço excluído'); s.close(); done?.(); } catch (err) { fail(err); } };
}

async function teamHours(box) {
  const pros = activePros(); let sel = pros[0]?.id;
  if (S.role === 'professional') sel = S.me?.staff?.professional_id;
  const draw = () => {
    const p = proById(sel); if (!p) { box.innerHTML = emptyState('team', 'Sem profissionais', ''); return; }
    const mine = S.hours.filter((h) => h.professional_id === sel);
    box.innerHTML = `<div class="chips" style="margin-bottom:12px">${pros.map((x) => `<button class="chip ${x.id === sel ? 'on' : ''}" data-p="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <div class="card"><p class="small muted" style="margin-top:0">Defina os períodos de trabalho de cada dia. Para intervalo (almoço), use dois períodos — ex.: 09:00–12:00 e 13:00–19:00. Dias sem período = folga semanal.</p>
      <form id="whf">${[1, 2, 3, 4, 5, 6, 0].map((d) => { const per = mine.filter((h) => h.weekday === d); return `<div style="padding:12px 0;border-bottom:1px solid var(--line)" data-day="${d}"><div class="row between"><b class="small">${WDL[d]}</b><button type="button" class="btn xs" data-addp="${d}" ${can.manage() ? '' : 'disabled'}>${icon('plus')} Período</button></div><div class="stack" style="gap:6px;margin-top:8px" data-list="${d}">${per.map((h) => perRow(h.start_time.slice(0, 5), h.end_time.slice(0, 5))).join('') || '<span class="xs muted" data-none>Folga</span>'}</div></div>`; }).join('')}</form>
      ${can.manage() ? `<div class="row wrap" style="gap:8px;margin-top:14px"><button class="btn sm" data-copyall>Copiar para outros profissionais</button><button class="btn gold grow" data-save>Salvar jornada</button></div>` : ''}</div>`;
    $$('[data-p]', box).forEach((b) => (b.onclick = () => { sel = b.dataset.p; draw(); }));
    const bindRm = () => $$('[data-rm]', box).forEach((b) => (b.onclick = () => { const l = b.closest('[data-list]'); b.closest('.row').remove(); if (!$('.row', l)) l.innerHTML = '<span class="xs muted" data-none>Folga</span>'; }));
    $$('[data-addp]', box).forEach((b) => (b.onclick = () => { const l = $(`[data-list="${b.dataset.addp}"]`, box); $('[data-none]', l)?.remove(); const last = $$('input[type=time]', l).pop()?.value; l.insertAdjacentHTML('beforeend', perRow(last || '09:00', last ? minToHHMM(Math.min(1439, hhmmToMin(last) + 240)) : '19:00')); bindRm(); }));
    bindRm();
    if (!can.manage()) $$('input', box).forEach((i) => (i.disabled = true));
    const collect = () => { const rows = []; for (const d of [0, 1, 2, 3, 4, 5, 6]) { const ps = $$(`[data-list="${d}"] .row`, box).map((r) => [$$('input', r)[0].value, $$('input', r)[1].value]).sort(); for (let i = 0; i < ps.length; i++) { const [a, b] = ps[i]; if (!a || !b || b <= a) throw new Error(`${WDL[d]}: horário final deve ser depois do inicial.`); if (i && a < ps[i - 1][1]) throw new Error(`${WDL[d]}: períodos sobrepostos.`); rows.push({ weekday: d, start_time: a, end_time: b }); } } return rows; };
    const saveFor = async (pid, rows) => { await db.del('ac_working_hours', `professional_id=eq.${pid}`); if (rows.length) await db.insert('ac_working_hours', rows.map((r) => ({ ...r, professional_id: pid }))); };
    const sv = $('[data-save]', box); if (sv) sv.onclick = () => busy(sv, async () => { const rows = collect(); await saveFor(sel, rows); await loadBase(true); toast('Jornada salva'); draw(); });
    const ca = $('[data-copyall]', box); if (ca) ca.onclick = async () => { const rows = collect(); const others = pros.filter((x) => x.id !== sel); if (!others.length) return toast('Não há outros profissionais.', 'err'); if (!(await confirmDlg('Copiar jornada', `Aplicar esta jornada para ${others.map((o) => o.name).join(', ')}? A jornada atual deles será substituída.`, { ok: 'Copiar' }))) return; try { for (const o of others) await saveFor(o.id, rows); await saveFor(sel, rows); await loadBase(true); toast('Jornada copiada'); draw(); } catch (e) { fail(e); } };
  };
  const perRow = (a, b) => `<div class="row" style="gap:6px"><input class="input" type="time" value="${a}" step="300" style="min-height:40px"><span class="muted">às</span><input class="input" type="time" value="${b}" step="300" style="min-height:40px"><button type="button" class="btn icon-btn sm ghost" data-rm>${icon('x')}</button></div>`;
  draw();
}
async function teamOffs(box) {
  const list = await db.get('ac_time_off', `select=*&ends_at=gte.${enc(new Date().toISOString())}&order=starts_at&limit=200`);
  box.innerHTML = `<div class="row between" style="margin-bottom:12px"><span class="muted small">Bloqueios futuros não aparecem no agendamento online.</span><button class="btn gold sm" data-new>${icon('plus')} Novo</button></div><div class="card" style="padding:6px 12px">${list.length ? `<div class="list">${list.map((o) => `<div class="li" data-o="${o.id}"><div class="avatar" style="width:36px;height:36px">${icon(o.kind === 'feriado' ? 'gift' : 'lock')}</div><div class="grow"><div class="t">${esc(o.reason || o.kind)} <span class="xs muted">· ${esc(o.kind)}</span></div><div class="s">${fmtDT(o.starts_at)} → ${fmtDT(o.ends_at)} · ${o.professional_id ? esc(proById(o.professional_id)?.name || '') : 'Salão inteiro'}</div></div>${icon('right')}</div>`).join('')}</div>` : emptyState('gift', 'Nenhuma folga ou feriado futuro', 'Cadastre feriados, férias e folgas extras.')}</div>`;
  $('[data-new]', box).onclick = () => openTimeOff({ kind: 'feriado' }, () => teamOffs(box));
  $$('[data-o]', box).forEach((x) => (x.onclick = () => openTimeOff(list.find((o) => o.id === x.dataset.o), () => teamOffs(box))));
}
async function teamAccess(box) {
  const list = await db.get('ac_staff', 'select=*&order=created_at');
  box.innerHTML = `<div class="notice info" style="margin-bottom:12px">Para dar acesso: a pessoa cria a conta em "Área do salão → Criar conta" e você libera aqui pelo e-mail, escolhendo o perfil.</div>
    <div class="card" style="margin-bottom:14px"><h3 style="margin-bottom:10px">Permissões por perfil</h3><div class="scroll-x"><table class="table"><tr><th></th><th>Admin</th><th>Gerente</th><th>Recepção</th><th>Profissional</th></tr>
      ${[['Agenda (todas)', 1, 1, 1, 'ver; edita a própria'], ['Clientes', 1, 1, 1, 1], ['Vendas e caixa', 1, 1, 1, 0], ['Marketing', 1, 1, 1, 0], ['Relatórios', 1, 1, 0, 'próprios'], ['Serviços, equipe, config.', 1, 1, 0, 0], ['Despesas e comissões', 1, 1, 0, 'próprias'], ['Acessos e logs', 1, 0, 0, 0]].map(([l, ...v]) => `<tr><td class="small">${l}</td>${v.map((x) => `<td class="small">${x === 1 ? `<span style="color:var(--ok)">${icon('check').replace('<svg', '<svg style="width:16px;height:16px"')}</span>` : x === 0 ? '<span class="faint">—</span>' : `<span class="muted xs">${x}</span>`}</td>`).join('')}</tr>`).join('')}</table></div></div>
    <div class="row between" style="margin-bottom:10px"><h3>Usuários</h3><button class="btn gold sm" data-new>${icon('plus')} Liberar acesso</button></div>
    <div class="card" style="padding:6px 12px"><div class="list">${list.map((u) => `<div class="li" data-u="${u.user_id}">${avatar(u.full_name || u.email)}<div class="grow"><div class="t">${esc(u.full_name || u.email)} ${u.user_id === S.me?.user_id ? '<span class="xs gold">(você)</span>' : ''}</div><div class="s">${esc(u.email || '')}${u.professional_id ? ' · agenda de ' + esc(proById(u.professional_id)?.name || '') : ''}</div></div><span class="pill" style="color:${u.active ? 'var(--gold)' : 'var(--gray)'}">${u.active ? ROLES[u.role] : 'Bloqueado'}</span></div>`).join('')}</div></div>
    <div style="margin-top:14px"><button class="btn sm ghost" data-logs>${icon('list')} Ver registro de atividades (logs)</button></div>`;
  const edit = (u = {}) => { const s = sheet({ title: u.user_id ? 'Editar acesso' : 'Liberar acesso', body: `<form id="acf"><div class="field"><label>E-mail da conta</label><input class="input" type="email" name="email" required value="${esc(u.email || '')}" ${u.user_id ? 'readonly' : ''}></div><div class="field"><label>Nome</label><input class="input" name="name" value="${esc(u.full_name || '')}"></div>
      <div class="field"><label>Perfil</label><select class="input" name="role">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${k === (u.role || 'receptionist') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Vincular à agenda do profissional</label><select class="input" name="pro"><option value="">— nenhum —</option>${S.pros.map((p) => `<option value="${p.id}" ${p.id === u.professional_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><span class="xs muted">Obrigatório para o perfil Profissional.</span></div>
      <div class="row-switch"><span>Acesso ativo</span><label class="switch"><input type="checkbox" name="active" ${u.active !== false ? 'checked' : ''}><span></span></label></div></form>`, foot: `<button class="btn gold" data-ok>Salvar</button>` });
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { const d = formData(s.$('#acf')); if (d.role === 'professional' && !d.pro) throw new Error('Vincule o profissional à sua agenda.'); await db.rpc('ac_set_staff', { p_email: d.email, p_role: d.role, p_professional_id: d.pro || null, p_active: d.active, p_name: d.name || null }); toast('Acesso salvo'); s.close(); teamAccess(box); }); };
  $('[data-new]', box).onclick = () => edit();
  $$('[data-u]', box).forEach((x) => (x.onclick = () => edit(list.find((u) => u.user_id === x.dataset.u))));
  $('[data-logs]', box).onclick = async () => { const logs = await db.get('ac_audit_log', 'select=*&order=created_at.desc&limit=150').catch((e) => (fail(e), [])); const who = Object.fromEntries(list.map((u) => [u.user_id, u.full_name || u.email])); sheet({ title: 'Registro de atividades', wide: true, body: logs.length ? `<div class="scroll-x"><table class="table"><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Tabela</th></tr>${logs.map((l) => `<tr><td class="xs">${fmtDT(l.created_at)}</td><td class="xs">${esc(who[l.user_id] || (l.user_id ? 'usuário' : 'cliente/sistema'))}</td><td class="xs">${{ insert: 'criou', update: 'alterou', delete: 'excluiu' }[l.action] || l.action}</td><td class="xs">${esc(l.entity.replace('ac_', ''))}</td></tr>`).join('')}</table></div>` : emptyState('list', 'Sem registros', '') }); };
}
