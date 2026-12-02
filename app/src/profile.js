/* ANDERSON CLARKSON CONCEPT — Perfil profissional (página comercial) */
route('/perfil', async ({ el, query }) => {
  let tab = query.tab || 'painel';
  const st = S.settings;
  const todayH = st.business_hours?.[dow(todayISO())];
  const url = publicBookingUrl();
  el.innerHTML = `<div class="card" style="padding:0;overflow:hidden;margin-bottom:16px">
      <div style="position:relative;height:210px;background:${st.cover_url ? `url('${esc(st.cover_url)}') center/cover` : 'var(--cover-empty)'}">
        ${st.cover_url ? '' : brandLogo('', 'position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:210px')}
        <a class="btn icon-btn" href="#/agendar" target="_blank" style="position:absolute;left:14px;top:14px" title="Ver página pública">${icon('eye')}</a><span style="position:absolute;left:66px;top:14px">${themeBtn()}</span>
        ${can.manage() ? `<a class="btn icon-btn" href="#/config" style="position:absolute;right:14px;top:14px" title="Configurações">${icon('settings')}</a>
        <label class="btn sm" style="position:absolute;right:14px;bottom:14px">${icon('edit')} Editar capa<input type="file" accept="image/*" hidden data-cover></label>` : ''}
      </div>
      <div style="padding:18px 18px 20px"><h1 class="serif" style="font-size:32px">${esc(st.business_name)}</h1>
        <div class="row between small" style="margin:6px 0 14px"><span class="muted">Hoje <b style="color:var(--text)">${esc(todayH || 'Fechado')}</b></span><a href="#/agenda" class="row muted">${icon('calendar').replace('<svg', '<svg style="width:16px;height:16px"')} Gerenciar agenda</a></div>
        <div class="row" style="gap:8px"><div class="input grow" style="display:flex;align-items:center;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--muted)">${esc(url.replace(/^https?:\/\//, ''))}</div><button class="btn icon-btn" data-copy title="Copiar link">${icon('copy')}</button></div>
        <button class="btn gold block lg" style="margin-top:10px" data-share>${icon('share')} Compartilhar link de agendamento</button></div></div>
    <div class="tabs">${[['painel', 'Painel'], ['servicos', 'Serviços'], ['avaliacoes', 'Avaliações'], ['portfolio', 'Portfólio'], ['detalhes', 'Detalhes']].map(([k, l]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="pt"></div>
    <div class="row" style="justify-content:center;margin-top:24px"><button class="btn ghost sm" data-logout>${icon('logout')} Sair da conta (${esc(S.me?.email || '')})</button></div>`;
  $('[data-copy]', el).onclick = () => copy(url);
  $('[data-share]', el).onclick = () => share(`Agende seu horário no ${st.business_name} ✨`, url);
  $('[data-logout]', el).onclick = logout;
  const cov = $('[data-cover]', el); if (cov) cov.onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { toast('Enviando imagem…'); const u = await storage.upload(f, 'cover'); await db.update('ac_settings', 'id=eq.1', { cover_url: u }); S.settings.cover_url = u; toast('Capa atualizada'); render(); } catch (err) { fail(err); } };
  $$('[data-t]', el).forEach((b) => (b.onclick = () => { tab = b.dataset.t; $$('[data-t]', el).forEach((x) => x.classList.toggle('on', x === b)); drawTab(); }));
  const drawTab = () => { const box = $('#pt', el); box.innerHTML = skeleton(3, 70); ({ painel: profPanel, servicos: profServices, avaliacoes: profReviews, portfolio: profPortfolio, detalhes: profDetails })[tab](box); };
  drawTab();
}, { title: 'Perfil' });

async function profPanel(box) {
  const st = S.settings;
  const checks = [
    ['Logo e nome comercial', !!st.business_name], ['Foto de capa', !!st.cover_url], ['Descrição do salão', !!st.description],
    ['Endereço e contato', !!(st.address && (st.phone || st.whatsapp))], ['Horário de funcionamento', Object.keys(st.business_hours || {}).length >= 3],
    ['Serviços com preço', S.services.length > 0 && S.services.every((s) => s.price_mode !== 'consult' && +s.price > 0)],
    ['Jornada de todos os profissionais', activePros().every((p) => S.hours.filter((h) => h.professional_id === p.id).length >= 3)],
  ];
  const [port, revs] = await Promise.all([db.count('ac_portfolio'), db.get('ac_reviews', 'select=rating')]);
  checks.push(['Fotos no portfólio', port >= 3]);
  const done = checks.filter((c) => c[1]).length;
  const level = done >= checks.length ? 'Completo' : done >= 5 ? 'Avançado' : done >= 3 ? 'Intermediário' : 'Iniciante';
  const avg = revs.length ? revs.reduce((a, r) => a + r.rating, 0) / revs.length : 0;
  box.innerHTML = `<div class="stack stagger"><div class="card"><div class="row between"><h3>${level}</h3><span class="small muted">${done} de ${checks.length} concluído</span></div><div class="bar" style="margin:12px 0 14px"><i style="width:${(done / checks.length) * 100}%;background:linear-gradient(90deg,#5aa57f,#7CC6A0)"></i></div>
      <div class="list">${checks.map(([t, ok]) => `<div class="li" style="cursor:default"><span style="color:${ok ? 'var(--ok)' : 'var(--faint)'}">${icon(ok ? 'check' : 'clock')}</span><span class="grow small ${ok ? 'muted' : ''}">${t}</span></div>`).join('')}</div></div>
    ${can.reports() ? `<div class="card"><h3>Desempenho da empresa</h3><div class="xs muted row" style="margin:4px 0 12px">${icon('eye').replace('<svg', '<svg style="width:13px;height:13px"')} Só você vê isso</div><div class="row" style="gap:22px;margin-bottom:12px"><div><div class="xs faint">AVALIAÇÃO</div><div style="font-size:20px;font-weight:700">${revs.length ? num(avg, 1) + ' ★' : '—'}</div></div><div><div class="xs faint">AVALIAÇÕES</div><div style="font-size:20px;font-weight:700">${revs.length}</div></div><div><div class="xs faint">PORTFÓLIO</div><div style="font-size:20px;font-weight:700">${port}</div></div></div><a class="btn block" href="#/relatorios">Estatísticas e relatórios</a></div>` : ''}</div>`;
}
async function profServices(box) {
  const cats = [...new Set(S.services.map((s) => s.category || 'Serviços'))];
  box.innerHTML = (can.manage() ? `<div class="row between" style="margin-bottom:12px"><span class="muted small">${S.services.length} serviço(s)</span><button class="btn gold sm" data-new>${icon('plus')} Serviço</button></div>` : '') + (S.services.length ? cats.map((c) => `<h3 class="eyebrow" style="margin:14px 0 8px">${esc(c)}</h3>` + S.services.filter((s) => (s.category || 'Serviços') === c).map((s) => `<div class="svc" data-s="${s.id}"><div class="grow"><b>${esc(s.name)}</b> ${s.active ? '' : '<span class="xs muted">(inativo)</span>'}${!s.online_booking ? '<span class="xs muted"> · só no salão</span>' : ''}<div class="xs muted">${hm(s.duration_min)} · ${prosForService(s.id).map((p) => p.name.split(' ')[0]).join(', ') || 'sem profissional'}</div></div><div class="p">${esc(priceLabel(s))}</div></div>`).join('')).join('') : emptyState('scissors', 'Nenhum serviço', 'Cadastre os serviços do salão.'));
  const nb = $('[data-new]', box); if (nb) nb.onclick = () => editService({}, () => profServices(box));
  if (can.manage()) $$('[data-s]', box).forEach((x) => (x.onclick = () => editService(svcById(x.dataset.s), () => profServices(box))));
}
async function profReviews(box) {
  const list = await db.get('ac_reviews', 'select=*&order=created_at.desc&limit=200');
  const avg = list.length ? list.reduce((a, r) => a + r.rating, 0) / list.length : 0;
  box.innerHTML = list.length ? `<div class="card" style="text-align:center;margin-bottom:12px"><div class="display">${num(avg, 1)}</div>${stars(avg)}<div class="xs muted">${list.length} avaliações · vinculadas a atendimentos concluídos</div></div>` + list.map((r) => `<div class="card" style="margin-bottom:10px"><div class="row between"><div><b>${esc(r.author_name || 'Cliente')}</b><div class="xs faint">${fmtDT(r.created_at)}${r.professional_id ? ' · ' + esc(proById(r.professional_id)?.name || '') : ''}</div></div>${stars(r.rating)}</div>${r.comment ? `<p style="margin:10px 0 0">${esc(r.comment)}</p>` : ''}${r.reply ? `<div class="notice info" style="margin-top:10px"><b>Sua resposta:</b> ${esc(r.reply)}</div>` : ''}
      ${can.manage() ? `<div class="row wrap" style="gap:8px;margin-top:12px"><button class="btn xs" data-reply="${r.id}">${icon('chat')} ${r.reply ? 'Editar resposta' : 'Responder'}</button><button class="btn xs" data-pub="${r.id}">${r.published ? icon('eye') + ' Publicada' : icon('lock') + ' Oculta'}</button></div>` : ''}</div>`).join('')
    : emptyState('star', 'Nenhuma avaliação', 'Após concluir um atendimento, peça a avaliação pelo WhatsApp (link único por atendimento).', '<a class="btn" href="#/marketing/pos">Pós-atendimento</a>');
  $$('[data-reply]', box).forEach((b) => (b.onclick = async () => { const r = list.find((x) => x.id === b.dataset.reply); const v = await promptDlg('Responder avaliação', 'Resposta pública', { value: r.reply || '', required: false }); if (v === null) return; try { await db.update('ac_reviews', `id=eq.${r.id}`, { reply: v || null }); toast('Resposta salva'); profReviews(box); } catch (e) { fail(e); } }));
  $$('[data-pub]', box).forEach((b) => (b.onclick = () => busy(b, async () => { const r = list.find((x) => x.id === b.dataset.pub); await db.update('ac_reviews', `id=eq.${r.id}`, { published: !r.published }); profReviews(box); })));
}
async function profPortfolio(box) {
  const list = await db.get('ac_portfolio', 'select=*&order=sort,created_at.desc');
  box.innerHTML = (can.manage() ? `<label class="btn gold block" style="margin-bottom:14px">${icon('plus')} Adicionar fotos<input type="file" accept="image/*" multiple hidden data-up></label>` : '') + (list.length ? `<div class="gallery">${list.map((p, i) => `<div class="g" data-p="${p.id}"><img src="${esc(p.image_url)}" alt="${esc(p.description || '')}" loading="lazy">${p.description ? `<span style="position:absolute;left:6px;right:6px;bottom:6px;font-size:11px;background:rgba(0,0,0,.55);padding:3px 6px;border-radius:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.description)}</span>` : ''}</div>`).join('')}</div>` : emptyState('image', 'Portfólio vazio', 'Adicione fotos dos seus melhores trabalhos. Elas aparecem na página pública.'));
  const up = $('[data-up]', box); if (up) up.onchange = async (e) => { const files = [...e.target.files]; if (!files.length) return; toast(`Enviando ${files.length} foto(s)…`); try { const base = list.length; for (let i = 0; i < files.length; i++) { const u = await storage.upload(files[i], 'portfolio'); await db.insert('ac_portfolio', { image_url: u, sort: base + i }); } toast('Fotos adicionadas'); profPortfolio(box); } catch (err) { fail(err); } };
  if (can.manage()) $$('[data-p]', box).forEach((g) => (g.onclick = () => {
    const p = list.find((x) => x.id === g.dataset.p); const i = list.indexOf(p);
    const s = sheet({ title: 'Foto do portfólio', body: `<img src="${esc(p.image_url)}" style="border-radius:16px;width:100%;margin-bottom:12px"><div class="field"><label>Descrição</label><input class="input" data-d value="${esc(p.description || '')}"></div><div class="field"><label>Profissional</label><select class="input" data-pr><option value="">—</option>${activePros().map((x) => `<option value="${x.id}" ${x.id === p.professional_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div class="row" style="gap:8px"><button class="btn sm" data-mv="-1" ${i === 0 ? 'disabled' : ''}>${icon('left')} Mover antes</button><button class="btn sm" data-mv="1" ${i === list.length - 1 ? 'disabled' : ''}>Mover depois ${icon('right')}</button></div>`, foot: `<button class="btn danger icon-btn" data-del>${icon('trash')}</button><button class="btn gold" data-ok>Salvar</button>` });
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { await db.update('ac_portfolio', `id=eq.${p.id}`, { description: s.$('[data-d]').value || null, professional_id: s.$('[data-pr]').value || null }); s.close(); profPortfolio(box); });
    s.$$('[data-mv]').forEach((b) => (b.onclick = () => busy(b, async () => { const j = i + +b.dataset.mv; const arr = [...list]; [arr[i], arr[j]] = [arr[j], arr[i]]; await Promise.all(arr.map((x, k) => db.update('ac_portfolio', `id=eq.${x.id}`, { sort: k }))); s.close(); profPortfolio(box); })));
    s.$('[data-del]').onclick = async () => { if (!(await confirmDlg('Excluir foto', 'Remover esta foto do portfólio?', { ok: 'Excluir', danger: true }))) return; try { await db.del('ac_portfolio', `id=eq.${p.id}`); s.close(); profPortfolio(box); } catch (err) { fail(err); } };
  }));
}
function profDetails(box) {
  const st = S.settings; const ro = !can.manage();
  const bh = st.business_hours || {};
  box.innerHTML = `<form id="pd" class="stack"><div class="card"><h3 style="margin-bottom:12px">Identidade</h3>
      <div class="row" style="gap:14px;margin-bottom:14px">${st.logo_url ? `<img src="${esc(st.logo_url)}" style="width:140px;border-radius:12px" alt="Logo">` : `<div style="width:150px">${brandLogo('', 'width:150px')}</div>`}<div class="grow small muted">Logo oficial AC (preservada sem alterações). ${!ro ? `<label class="btn xs" style="margin-top:8px">Substituir logo<input type="file" accept="image/*" hidden data-logo></label>${st.logo_url ? ' <button type="button" class="btn xs ghost" data-logo-reset>Usar a original</button>' : ''}` : ''}</div></div>
      <div class="field"><label>Nome comercial</label><input class="input" name="business_name" value="${esc(st.business_name || '')}" required></div>
      <div class="field"><label>Frase de apresentação</label><input class="input" name="tagline" value="${esc(st.tagline || '')}" maxlength="60"></div>
      <div class="field"><label>Descrição</label><textarea class="input" name="description" maxlength="1500" style="min-height:120px">${esc(st.description || '')}</textarea></div></div>
    <div class="card"><h3 style="margin-bottom:12px">Contato e localização</h3>
      <div class="field"><label>Endereço</label><input class="input" name="address" value="${esc(st.address || '')}"></div><div class="field"><label>Cidade / UF</label><input class="input" name="city" value="${esc(st.city || '')}"></div>
      <div class="grid2"><div class="field"><label>Telefone</label><input class="input" name="phone" inputmode="tel" value="${esc(st.phone || '')}"></div><div class="field"><label>WhatsApp</label><input class="input" name="whatsapp" inputmode="tel" value="${esc(st.whatsapp || '')}"></div></div>
      <div class="grid2"><div class="field"><label>Instagram</label><input class="input" name="instagram" value="${esc(st.instagram || '')}" placeholder="@seuperfil"></div><div class="field"><label>Facebook</label><input class="input" name="facebook" value="${esc(st.facebook || '')}"></div></div>
      <div class="field"><label>Site</label><input class="input" name="website" value="${esc(st.website || '')}"></div></div>
    <div class="card"><div class="row between" style="margin-bottom:12px"><h3>Horário de funcionamento</h3>${!ro ? '<button type="button" class="btn xs" data-fromhours>Preencher pela jornada</button>' : ''}</div>
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="row" style="margin-bottom:8px"><span style="width:80px" class="small">${WDL[d]}</span><input class="input" name="bh_${d}" value="${esc(bh[d] || '')}" placeholder="Fechado" style="min-height:40px"></div>`).join('')}</div>
    ${!ro ? '<button class="btn gold block lg">Salvar perfil</button>' : ''}</form>`;
  const f = $('#pd', box);
  if (ro) $$('input,textarea', f).forEach((i) => (i.disabled = true));
  const fh = $('[data-fromhours]', box); if (fh) fh.onclick = () => { [0, 1, 2, 3, 4, 5, 6].forEach((d) => { const w = S.hours.filter((h) => h.weekday === d); f['bh_' + d].value = w.length ? `${minToHHMM(Math.min(...w.map((h) => hhmmToMin(h.start_time))))}–${minToHHMM(Math.max(...w.map((h) => hhmmToMin(h.end_time))))}` : ''; }); };
  const lg = $('[data-logo]', box); if (lg) lg.onchange = async (e) => { const file = e.target.files[0]; if (!file) return; try { const u = await storage.upload(file, 'logo'); await db.update('ac_settings', 'id=eq.1', { logo_url: u }); S.settings.logo_url = u; toast('Logo atualizada'); profDetails(box); } catch (err) { fail(err); } };
  const lr = $('[data-logo-reset]', box); if (lr) lr.onclick = async () => { await db.update('ac_settings', 'id=eq.1', { logo_url: null }); S.settings.logo_url = null; profDetails(box); };
  f.onsubmit = (e) => { e.preventDefault(); busy(f.querySelector('button.gold.lg'), async () => {
    const d = formData(f); const hours = {}; [0, 1, 2, 3, 4, 5, 6].forEach((k) => { if (d['bh_' + k]) hours[k] = d['bh_' + k]; });
    const patch = { business_name: d.business_name, tagline: d.tagline || null, description: d.description || null, address: d.address || null, city: d.city || null, phone: d.phone || null, whatsapp: digits(d.whatsapp) || null, instagram: d.instagram || null, facebook: d.facebook || null, website: d.website || null, business_hours: hours };
    const [r] = await db.update('ac_settings', 'id=eq.1', patch); Object.assign(S.settings, r); toast('Perfil salvo');
  }); };
}
