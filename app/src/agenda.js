/* ANDERSON CLARKSON CONCEPT — Agenda profissional */
const AG = { date: null, view: null, pro: 'all', ppm: 1.5 };
route('/agenda', async ({ el, query, seq }) => {
  AG.date ||= todayISO();
  AG.view ||= matchMedia('(min-width:1024px)').matches ? 'dia' : 'dia';
  if (query.data) AG.date = query.data;
  if (S.role === 'professional' && AG.pro === 'all' && S.me?.staff?.professional_id && !matchMedia('(min-width:1024px)').matches) AG.pro = S.me.staff.professional_id;

  const range = () => AG.view === 'dia' ? [AG.date, AG.date] : AG.view === 'semana' ? [startOfWeek(AG.date), addDays(startOfWeek(AG.date), 6)] : [startOfWeek(startOfMonth(AG.date)), addDays(startOfWeek(endOfMonth(AG.date)), 6)];
  const title = () => { const [y, m, d] = AG.date.split('-').map(Number); if (AG.view === 'mes') return `${MOL[m - 1]} ${y}`; if (AG.view === 'semana') { const s = startOfWeek(AG.date), e = addDays(s, 6); return `${fmtDate(s)} – ${fmtDate(e)}`; } return AG.date === todayISO() ? 'Hoje' : `${WD[dow(AG.date)]}, ${d} ${MO[m - 1]}`; };
  const shift = (n) => { AG.date = AG.view === 'dia' ? addDays(AG.date, n) : AG.view === 'semana' ? addDays(AG.date, 7 * n) : (() => { const d = new Date(AG.date.slice(0, 8) + '15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); })(); draw(); };
  let data = { appts: [], offs: [] };

  const draw = async () => {
    const pros = activePros().filter((p) => AG.pro === 'all' || p.id === AG.pro);
    const pendCount = await db.count('ac_appointments', `status=eq.requested&starts_at=gte.${enc(new Date().toISOString())}`).catch(() => 0);
    el.innerHTML = `<header class="topbar" style="margin-bottom:10px"><div class="row" style="gap:6px">
        <button class="btn icon-btn" data-pend title="Solicitações pendentes">${icon('bell')}${pendCount ? `<span class="badge">${pendCount}</span>` : ''}</button>
        <button class="btn ghost" data-pick style="padding:0 10px"><div style="text-align:left"><div class="serif" style="font-size:24px;line-height:1">${esc(title())} ${icon('down').replace('<svg', '<svg style="width:15px;height:15px;vertical-align:middle"')}</div><div class="xs muted" data-hours></div></div></button></div>
        <div class="actions"><button class="btn icon-btn sm" data-prev aria-label="Anterior">${icon('left')}</button><button class="btn sm" data-today>Hoje</button><button class="btn icon-btn sm" data-next aria-label="Próximo">${icon('right')}</button>
        <button class="btn icon-btn sm" data-more title="Mais opções">${icon('more')}</button></div></header>
      <div class="row between wrap" style="gap:10px;margin-bottom:10px">
        <div class="seg">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, l]) => `<button data-v="${k}" class="${AG.view === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="chips" style="max-width:100%">${activePros().length > 1 ? `<button class="chip ${AG.pro === 'all' ? 'on' : ''}" data-pro="all">Todos</button>` + activePros().map((p) => `<button class="chip ${AG.pro === p.id ? 'on' : ''}" data-pro="${p.id}"><i style="width:8px;height:8px;border-radius:50%;background:${esc(p.color)}"></i>${esc(p.name.split(' ')[0])}</button>`).join('') : ''}</div>
      </div>
      ${AG.view === 'dia' ? weekStrip() : ''}
      <div id="cal" class="card cal-wrap" style="padding:0">${skeleton(1, 420)}</div>
      <button class="btn gold icon-btn fab" data-new aria-label="Novo agendamento">${icon('plus')}</button>`;
    $('[data-prev]', el).onclick = () => shift(-1); $('[data-next]', el).onclick = () => shift(1);
    $('[data-today]', el).onclick = () => { AG.date = todayISO(); draw(); };
    $$('[data-v]', el).forEach((b) => (b.onclick = () => { AG.view = b.dataset.v; draw(); }));
    $$('[data-pro]', el).forEach((b) => (b.onclick = () => { AG.pro = b.dataset.pro; draw(); }));
    $$('[data-day]', el).forEach((b) => (b.onclick = () => { AG.date = b.dataset.day; draw(); }));
    $('[data-new]', el).onclick = () => openAppointment({ date: AG.date, professional_id: AG.pro !== 'all' ? AG.pro : S.me?.staff?.professional_id }, draw);
    $('[data-pend]', el).onclick = () => openPending(draw);
    $('[data-pick]', el).onclick = () => { const i = document.createElement('input'); i.type = 'date'; i.value = AG.date; i.style.cssText = 'position:fixed;opacity:0;top:50%;left:50%'; document.body.appendChild(i); i.onchange = () => { if (i.value) { AG.date = i.value; draw(); } i.remove(); }; i.onblur = () => setTimeout(() => i.remove(), 300); (i.showPicker ? i.showPicker() : i.click()); };
    $('[data-more]', el).onclick = () => agendaMenu(draw);
    const [from, to] = range();
    try {
      const proF = AG.pro !== 'all' ? `&professional_id=eq.${AG.pro}` : '';
      const [appts, offs] = await Promise.all([
        db.get('ac_appointments', `select=*&starts_at=gte.${enc(toTs(from, '00:00'))}&starts_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}${proF}&order=starts_at`),
        db.get('ac_time_off', `select=*&starts_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}&ends_at=gt.${enc(toTs(from, '00:00'))}&order=starts_at`),
      ]);
      data = { appts, offs };
    } catch (e) { $('#cal', el).innerHTML = emptyState('ban', 'Erro ao carregar agenda', e.message); return; }
    if (seq !== renderSeq) return;
    const wh = S.hours.filter((h) => h.weekday === dow(AG.date) && pros.some((p) => p.id === h.professional_id));
    $('[data-hours]', el).textContent = AG.view === 'dia' ? (wh.length ? `${minToHHMM(Math.min(...wh.map((h) => hhmmToMin(h.start_time))))} – ${minToHHMM(Math.max(...wh.map((h) => hhmmToMin(h.end_time))))}` : 'Sem expediente') : `${data.appts.filter((a) => !['cancelled', 'no_show'].includes(a.status)).length} agendamento(s)`;
    if (AG.view === 'mes') drawMonth(); else drawTimeline(pros);
    if (query.novo === '1') { query.novo = null; history.replaceState(null, '', '#/agenda'); $('[data-new]', el).click(); }
    if (query.pendentes === '1') { query.pendentes = null; history.replaceState(null, '', '#/agenda'); openPending(draw); }
  };

  const weekStrip = () => { const s = startOfWeek(AG.date), t = todayISO(); return `<div class="week-strip">${Array.from({ length: 7 }, (_, i) => { const d = addDays(s, i); return `<button data-day="${d}" class="${d === AG.date ? 'on' : ''} ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}"><span class="dw">${WD[i]}.</span><span class="dn">${+d.slice(8)}</span></button>`; }).join('')}</div>`; };

  function drawTimeline(pros) {
    const days = AG.view === 'semana' ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(AG.date), i)) : [AG.date];
    const cols = AG.view === 'dia' ? pros.map((p) => ({ key: p.id, date: AG.date, pro: p })) : days.map((d) => ({ key: d, date: d, pro: null }));
    if (!cols.length) { $('#cal').innerHTML = emptyState('team', 'Nenhum profissional ativo', 'Cadastre profissionais em Equipe.', `<a class="btn gold" href="#/equipe">Ir para equipe</a>`); return; }
    // faixa de horas visível
    const relevant = S.hours.filter((h) => pros.some((p) => p.id === h.professional_id) && days.some((d) => dow(d) === h.weekday));
    let startM = relevant.length ? Math.min(...relevant.map((h) => hhmmToMin(h.start_time))) - 60 : 8 * 60;
    let endM = relevant.length ? Math.max(...relevant.map((h) => hhmmToMin(h.end_time))) + 60 : 20 * 60;
    data.appts.forEach((a) => { startM = Math.min(startM, minutesOf(a.starts_at)); endM = Math.max(endM, minutesOf(a.ends_at) + (isoDateOf(a.ends_at) > isoDateOf(a.starts_at) ? 1440 : 0)); });
    startM = Math.max(0, Math.floor(startM / 60) * 60); endM = Math.min(1440, Math.ceil(endM / 60) * 60);
    const step = 15, ppm = AG.ppm, H = (endM - startM) * ppm;
    const colW = AG.view === 'dia' ? (pros.length > 2 ? 'minmax(150px,1fr)' : '1fr') : 'minmax(110px,1fr)';
    const tpl = `56px repeat(${cols.length}, ${colW})`;
    const head = AG.view === 'dia'
      ? cols.map((c) => { const w = S.hours.filter((h) => h.professional_id === c.pro.id && h.weekday === dow(c.date)); return `<div class="ph">${avatar(c.pro.name, c.pro.photo_url)}<div style="min-width:0"><div class="n">${esc(c.pro.name)}</div><div class="h">${w.length ? w.map((x) => x.start_time.slice(0, 5) + '–' + x.end_time.slice(0, 5)).join(', ') : 'Folga'}</div></div></div>`; }).join('')
      : cols.map((c) => `<div class="wcol-h ${c.date === todayISO() ? 'today' : ''}" data-goto="${c.date}" style="cursor:pointer"><div class="dw">${WD[dow(c.date)]}</div><div class="dn">${+c.date.slice(8)}</div></div>`).join('');
    const times = []; for (let m = startM; m < endM; m += 60) times.push(`<div style="height:${60 * ppm}px">${minToHHMM(m)}</div>`);
    const slots = []; for (let m = startM; m < endM; m += step) slots.push(`<div class="slot ${m % 60 === 0 ? 'hour' : ''}" data-m="${m}" style="height:${step * ppm}px"></div>`);
    const colHtml = cols.map((c) => {
      const prosInCol = c.pro ? [c.pro] : pros;
      // áreas fora do expediente
      let off = '';
      if (c.pro) {
        const w = S.hours.filter((h) => h.professional_id === c.pro.id && h.weekday === dow(c.date)).map((h) => [hhmmToMin(h.start_time), hhmmToMin(h.end_time)]).sort((a, b) => a[0] - b[0]);
        let cur = startM; w.forEach(([s, e]) => { if (s > cur) off += `<div class="off" style="top:${(cur - startM) * ppm}px;height:${(s - cur) * ppm}px"></div>`; cur = Math.max(cur, e); });
        if (cur < endM) off += `<div class="off" style="top:${(cur - startM) * ppm}px;height:${(endM - cur) * ppm}px"></div>`;
      }
      const dayStart = new Date(toTs(c.date, '00:00')).getTime(), dayEnd = dayStart + 864e5;
      const blocks = data.offs.filter((o) => (!o.professional_id || prosInCol.some((p) => p.id === o.professional_id)) && new Date(o.starts_at) < dayEnd && new Date(o.ends_at) > dayStart).map((o) => {
        const s = Math.max(startM, (Math.max(new Date(o.starts_at).getTime(), dayStart) - dayStart) / 6e4), e = Math.min(endM, (Math.min(new Date(o.ends_at).getTime(), dayEnd) - dayStart) / 6e4);
        if (e <= s) return '';
        return `<div class="blk" data-off="${o.id}" style="top:${(s - startM) * ppm}px;height:${(e - s) * ppm}px">${icon('lock').replace('<svg', '<svg style="width:12px;height:12px;vertical-align:-2px"')} ${esc(o.reason || o.kind)}${!o.professional_id ? ' · salão' : ''}</div>`;
      }).join('');
      const evs = data.appts.filter((a) => isoDateOf(a.starts_at) === c.date && prosInCol.some((p) => p.id === a.professional_id));
      // sobreposição (cancelados ao lado) — distribui em faixas
      const lanes = []; evs.forEach((a) => { const s = +new Date(a.starts_at); let li = lanes.findIndex((end) => end <= s); if (li < 0) { li = lanes.length; lanes.push(0); } lanes[li] = +new Date(a.ends_at); a._lane = li; });
      const nl = Math.max(1, lanes.length);
      const evHtml = evs.map((a) => {
        const p = proById(a.professional_id); const s = minutesOf(a.starts_at), dur = (new Date(a.ends_at) - new Date(a.starts_at)) / 6e4;
        const hgt = Math.max(22, dur * ppm - 2);
        return `<div class="ev st-${a.status}" data-ev="${a.id}" style="--c:${esc(p?.color || '#C5A46D')};top:${(s - startM) * ppm + 1}px;height:${hgt}px;${nl > 1 ? `left:calc(${(a._lane / nl) * 100}% + 3px);right:auto;width:calc(${100 / nl}% - 6px);` : ''}">
          <div class="tm">${timeOf(a.starts_at)} – ${timeOf(a.ends_at)}${a.status === 'requested' ? ' · ' + icon('bell').replace('<svg', '<svg style="width:11px;height:11px;vertical-align:-1px"') : ''}</div>
          ${hgt > 34 ? `<div class="nm">${esc(a.client_name || 'Cliente')}</div>` : ''}${hgt > 52 ? `<div class="sv">${esc(a.service_name || '')}${!c.pro ? ' · ' + esc(p?.name.split(' ')[0] || '') : ''}</div>` : ''}</div>`;
      }).join('');
      const nowM = minutesOf(Date.now());
      const nowLine = c.date === todayISO() && nowM >= startM && nowM <= endM ? `<div class="now-line" style="top:${(nowM - startM) * ppm}px"></div>` : '';
      return `<div class="cal-col" data-col="${c.key}" data-date="${c.date}" data-pro="${c.pro?.id || ''}" style="height:${H}px">${slots.join('')}${off}${blocks}${evHtml}${nowLine}</div>`;
    }).join('');
    $('#cal').innerHTML = `<div class="cal-scroll ${AG.view === 'semana' ? 'week-view' : ''}"><div class="cal-cols-head" style="grid-template-columns:${tpl}"><div></div>${head}</div>
      <div class="cal-grid" style="grid-template-columns:${tpl}"><div class="cal-times" style="height:${H}px;padding-top:0">${times.join('')}</div>${colHtml}</div></div>`;
    const sc = $('.cal-scroll');
    const focusM = AG.date === todayISO() ? minutesOf(Date.now()) - 60 : (relevant.length ? Math.min(...relevant.map((h) => hhmmToMin(h.start_time))) : 8 * 60);
    sc.scrollTop = Math.max(0, (focusM - startM) * ppm - 10);
    $$('[data-goto]').forEach((x) => (x.onclick = () => { AG.date = x.dataset.goto; AG.view = 'dia'; draw(); }));
    // clique em horário vazio → novo agendamento
    $$('.cal-col').forEach((col) => col.addEventListener('click', (e) => {
      if (e.target.closest('.ev,.blk') || col.dataset.dragged) return;
      const r = col.getBoundingClientRect(); let m = startM + Math.floor(((e.clientY - r.top) / ppm) / step) * step;
      const proId = col.dataset.pro || (AG.pro !== 'all' ? AG.pro : S.me?.staff?.professional_id) || null;
      openAppointment({ date: col.dataset.date, time: minToHHMM(m), professional_id: proId }, draw);
    }));
    $$('[data-off]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); openTimeOff(data.offs.find((o) => o.id === b.dataset.off), draw); }));
    $$('[data-ev]').forEach((evEl) => {
      const a = data.appts.find((x) => x.id === evEl.dataset.ev);
      evEl.addEventListener('click', (e) => { e.stopPropagation(); if (evEl.dataset.justDragged) return; openAppointment(a, draw); });
      if (matchMedia('(pointer:fine)').matches && can.editAppt(a) && !['cancelled', 'no_show', 'completed'].includes(a.status)) enableDrag(evEl, a, { startM, ppm, step });
    });
  }

  /* Arrastar e soltar (desktop) — com validação no servidor */
  function enableDrag(evEl, a, { startM, ppm, step }) {
    evEl.style.cursor = 'grab';
    evEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return; const y0 = e.clientY, x0 = e.clientX; const top0 = parseFloat(evEl.style.top); let moved = false; let targetCol = evEl.parentElement;
      const dur = (new Date(a.ends_at) - new Date(a.starts_at)) / 6e4;
      const onMove = (ev) => {
        const dy = ev.clientY - y0, dx = ev.clientX - x0; if (!moved && Math.hypot(dx, dy) < 6) return;
        if (!moved) { moved = true; evEl.classList.add('dragging'); evEl.setPointerCapture(e.pointerId); }
        const snapped = Math.round(dy / ppm / step) * step; evEl.style.top = `${top0 + snapped * ppm}px`;
        const under = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n.classList?.contains('cal-col'));
        if (under && under !== targetCol) { targetCol = under; under.appendChild(evEl); }
        const m = startM + (parseFloat(evEl.style.top) - 1) / ppm; $('.tm', evEl).textContent = `${minToHHMM(Math.round(m))} – ${minToHHMM(Math.round(m + dur))}`;
      };
      const onUp = async () => {
        evEl.removeEventListener('pointermove', onMove); evEl.removeEventListener('pointerup', onUp); evEl.classList.remove('dragging');
        if (!moved) return; evEl.dataset.justDragged = 1; setTimeout(() => delete evEl.dataset.justDragged, 300);
        const m = Math.round(startM + (parseFloat(evEl.style.top) - 1) / ppm);
        const date = targetCol.dataset.date, pro = targetCol.dataset.pro || a.professional_id;
        const ns = toTs(date, minToHHMM(m)), ne = new Date(new Date(ns).getTime() + dur * 6e4).toISOString();
        if (new Date(ns).getTime() === new Date(a.starts_at).getTime() && pro === a.professional_id) return;
        try { await db.update('ac_appointments', `id=eq.${a.id}`, { starts_at: ns, ends_at: ne, professional_id: pro }); toast(`Reagendado para ${fmtDate(date)} às ${minToHHMM(m)}`); }
        catch (err) { fail(err); }
        draw();
      };
      evEl.addEventListener('pointermove', onMove); evEl.addEventListener('pointerup', onUp);
    });
  }

  function drawMonth() {
    const s = startOfWeek(startOfMonth(AG.date)), t = todayISO(), mo = AG.date.slice(0, 7);
    const byDay = {}; data.appts.filter((a) => !['cancelled', 'no_show'].includes(a.status)).forEach((a) => { (byDay[isoDateOf(a.starts_at)] ||= []).push(a); });
    const cells = Array.from({ length: 42 }, (_, i) => addDays(s, i));
    $('#cal').innerHTML = `<div style="padding:12px"><div class="month-grid">${WD.map((w) => `<div class="dh">${w}</div>`).join('')}${cells.map((d) => { const l = byDay[d] || []; return `<div class="md ${d.slice(0, 7) !== mo ? 'out' : ''} ${d === t ? 'today' : ''}" data-md="${d}"><div class="n">${+d.slice(8)}</div>${l.length ? `<div class="c">${l.length} agend.</div><div class="dots">${l.slice(0, 8).map((a) => `<i style="background:${esc(proById(a.professional_id)?.color || '#C5A46D')}"></i>`).join('')}</div>` : ''}</div>`; }).join('')}</div></div>`;
    $$('[data-md]').forEach((x) => (x.onclick = () => { AG.date = x.dataset.md; AG.view = 'dia'; draw(); }));
  }
  await draw();
}, { title: 'Agendamentos' });

function agendaMenu(redraw) {
  const s = sheet({ title: 'Opções da agenda', body: `<div class="list">
    <div class="li" data-a="block">${icon('lock')}<div class="grow t">Bloquear horário / folga / feriado</div>${icon('right')}</div>
    <div class="li" data-a="offs">${icon('list')}<div class="grow t">Ver bloqueios e feriados</div>${icon('right')}</div>
    ${can.manage() ? `<a class="li" href="#/equipe?tab=jornada">${icon('clock')}<div class="grow t">Jornada de trabalho e intervalos</div>${icon('right')}</a>
    <a class="li" href="#/config">${icon('settings')}<div class="grow t">Intervalo da agenda e regras de reserva</div>${icon('right')}</a>` : ''}
    <div class="li" data-a="zoom">${icon('search')}<div class="grow t">Zoom da agenda</div><span class="muted small">${AG.ppm === 1.5 ? 'Normal' : AG.ppm > 1.5 ? 'Grande' : 'Compacto'}</span></div>
    <div class="li" data-a="share">${icon('share')}<div class="grow t">Compartilhar link de agendamento</div></div></div>` });
  s.$$('[data-a]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.a; s.close();
    if (a === 'block') openTimeOff({ date: AG.date, professional_id: AG.pro !== 'all' ? AG.pro : null }, redraw);
    if (a === 'offs') listTimeOff(redraw);
    if (a === 'zoom') { AG.ppm = AG.ppm === 1.5 ? 2.2 : AG.ppm === 2.2 ? 1 : 1.5; redraw(); }
    if (a === 'share') share('Agende seu horário no Anderson Clarkson Concept ✨', publicBookingUrl());
  }));
  s.$$('a.li').forEach((x) => (x.onclick = () => s.close()));
}

async function openPending(redraw) {
  const list = await db.get('ac_appointments', `select=*&status=eq.requested&starts_at=gte.${enc(new Date().toISOString())}&order=starts_at`).catch((e) => (fail(e), []));
  const s = sheet({ title: 'Solicitações online', body: list.length ? `<div class="list">${list.map((a) => `<div class="li" data-id="${a.id}" style="cursor:default"><div class="grow"><div class="t">${esc(a.client_name)}</div><div class="s">${fmtDT(a.starts_at)} · ${esc(a.service_name)} · ${esc(proById(a.professional_id)?.name || '')}</div></div>
      <button class="btn xs gold" data-ok="${a.id}">Confirmar</button><button class="btn xs" data-open="${a.id}">Abrir</button></div>`).join('')}</div>` : emptyState('check', 'Tudo em dia', 'Nenhuma solicitação pendente.') });
  s.$$('[data-ok]').forEach((b) => (b.onclick = () => busy(b, async () => { const a = list.find((x) => x.id === b.dataset.ok); await db.update('ac_appointments', `id=eq.${a.id}`, { status: 'confirmed' }); toast('Agendamento confirmado'); b.closest('.li').remove(); redraw?.();
    if (a.client_phone && (await confirmDlg('Avisar cliente?', 'Abrir o WhatsApp com a mensagem de confirmação?', { ok: 'Abrir WhatsApp' }))) window.open(waLink(a.client_phone, tplFill(tpl('confirm'), a)), '_blank'); })));
  s.$$('[data-open]').forEach((b) => (b.onclick = () => { s.close(); openAppointment(list.find((x) => x.id === b.dataset.open), redraw); }));
}

/* ---------- Mensagens prontas ---------- */
const TPL_DEFAULT = {
  confirm: 'Olá, {primeiro_nome}! Seu horário no Anderson Clarkson Concept está confirmado: {servico} em {data} às {hora} com {profissional}. Até lá! ✨',
  reminder: 'Olá, {primeiro_nome}! Passando para lembrar do seu horário amanhã, {data} às {hora} ({servico}). Qualquer imprevisto, é só avisar. 💛',
  thanks: 'Olá, {primeiro_nome}! Obrigado pela visita ao Anderson Clarkson Concept. Foi um prazer cuidar de você! ✨',
  review: 'Olá, {primeiro_nome}! Sua opinião é muito importante para nós. Pode avaliar seu atendimento? Leva 10 segundos: {link_avaliacao}',
  rebook: 'Olá, {primeiro_nome}! Que tal já garantir seu próximo horário? Agende aqui: {link_agendamento}',
  birthday: 'Feliz aniversário, {primeiro_nome}! 🎉 O Anderson Clarkson Concept deseja um ano incrível. Temos um mimo especial para você este mês — agende: {link_agendamento}',
  reactivation: 'Olá, {primeiro_nome}! Sentimos sua falta no Anderson Clarkson Concept. Que tal renovar o visual? Agende quando quiser: {link_agendamento}',
};
const tpl = (k) => (S.settings?.msg_templates || {})[k] || TPL_DEFAULT[k];
function tplFill(text, a = {}) {
  const base = (CFG.publicUrl || location.origin + location.pathname).replace(/#.*$/, '');
  return text.replace(/\{primeiro_nome\}/g, (a.client_name || a.full_name || '').split(' ')[0])
    .replace(/\{nome\}/g, a.client_name || a.full_name || '')
    .replace(/\{servico\}/g, a.service_name || '').replace(/\{profissional\}/g, proById(a.professional_id)?.name || '')
    .replace(/\{data\}/g, a.starts_at ? fmtDate(isoDateOf(a.starts_at)) : '').replace(/\{hora\}/g, a.starts_at ? timeOf(a.starts_at) : '')
    .replace(/\{link_agendamento\}/g, publicBookingUrl()).replace(/\{link_avaliacao\}/g, a.public_token ? `${base}#/avaliar/${a.public_token}` : publicBookingUrl());
}

/* ---------- Agendamento: criar / editar ---------- */
async function openAppointment(a = {}, redraw) {
  const isNew = !a.id;
  if (!isNew && !a.client_name && a.client_id) { const c = await db.one('ac_clients', `select=full_name,phone&id=eq.${a.client_id}`).catch(() => null); if (c) { a.client_name = c.full_name; a.client_phone = c.phone; } }
  const editable = isNew || can.editAppt(a);
  const date0 = a.starts_at ? isoDateOf(a.starts_at) : a.date || todayISO();
  const time0 = a.starts_at ? timeOf(a.starts_at) : a.time || '';
  const dur0 = a.starts_at ? (new Date(a.ends_at) - new Date(a.starts_at)) / 6e4 : null;
  const pros = activePros().filter((p) => S.role !== 'professional' || p.id === S.me?.staff?.professional_id || !isNew);
  let client = a.client_id ? { id: a.client_id, full_name: a.client_name, phone: a.client_phone } : null;
  const step = S.settings?.slot_interval_min || 15;
  const timeOpts = (sel) => { const o = []; for (let m = 6 * 60; m <= 22 * 60; m += step) o.push(`<option ${minToHHMM(m) === sel ? 'selected' : ''}>${minToHHMM(m)}</option>`); if (sel && !o.some((x) => x.includes('>' + sel + '<'))) o.unshift(`<option selected>${sel}</option>`); return o.join(''); };
  const view = !isNew ? `<div class="card" style="padding:16px;margin-bottom:16px"><div class="row between"><div class="row">${avatar(a.client_name)}<div><b>${esc(a.client_name || 'Cliente')}</b><div class="xs muted">${esc(fmtPhone(a.client_phone))}</div></div></div>${pill(a.status)}</div>
      ${a.client_phone ? `<div class="row wrap" style="margin-top:12px;gap:8px"><a class="btn sm" href="tel:${digits(a.client_phone)}">${icon('phone')} Ligar</a><a class="btn sm" target="_blank" href="${waLink(a.client_phone, tplFill(tpl('confirm'), a))}">${icon('chat')} WhatsApp</a>${a.client_id ? `<a class="btn sm ghost" href="#/clientes/${a.client_id}">Ficha</a>` : ''}</div>` : ''}
      ${a.source === 'online' ? '<div class="xs gold" style="margin-top:10px">Agendado online pelo cliente</div>' : ''}
      ${a.cancel_reason ? `<div class="xs muted" style="margin-top:6px">Motivo: ${esc(a.cancel_reason)}</div>` : ''}</div>
      ${editable && !['cancelled', 'no_show'].includes(a.status) ? `<div class="row wrap" style="gap:8px;margin-bottom:16px">
        ${a.status === 'requested' ? `<button class="btn sm gold" data-st="confirmed">${icon('check')} Confirmar</button>` : ''}
        ${['requested', 'confirmed'].includes(a.status) ? `<button class="btn sm" data-st="in_service">Iniciar atendimento</button>` : ''}
        ${a.status !== 'completed' ? `<button class="btn sm" data-st="completed">Concluir</button>` : ''}
        ${can.finance() ? `<button class="btn sm gold" data-checkout>${icon('receipt')} Checkout</button>` : ''}
        ${['requested', 'confirmed'].includes(a.status) ? `<button class="btn sm" data-st="no_show">Não compareceu</button><button class="btn sm danger" data-cancel>Cancelar</button>` : ''}
        ${a.status === 'completed' && a.client_phone ? `<a class="btn sm" target="_blank" href="${waLink(a.client_phone, tplFill(tpl('review'), a))}">${icon('star')} Pedir avaliação</a>` : ''}
      </div>` : ''}
      ${['cancelled', 'no_show'].includes(a.status) && editable ? `<button class="btn sm" data-st="confirmed" style="margin-bottom:16px">${icon('refresh')} Reativar agendamento</button>` : ''}` : '';
  const s = sheet({ title: isNew ? 'Novo agendamento' : 'Agendamento', body: `${view}<form id="apf">
    <div class="field"><label>Cliente</label><div id="cpick"></div></div>
    <div class="field"><label>Serviço</label><select class="input" name="service_id" required><option value="">Selecione…</option>${S.services.filter((x) => x.active || x.id === a.service_id).map((x) => `<option value="${x.id}" ${x.id === a.service_id ? 'selected' : ''}>${esc(x.name)} · ${hm(x.duration_min)}</option>`).join('')}</select></div>
    <div class="field"><label>Profissional</label><select class="input" name="professional_id" required>${pros.map((p) => `<option value="${p.id}" ${p.id === a.professional_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label>Data</label><input class="input" type="date" name="date" value="${date0}" required></div>
      <div class="field"><label>Início</label><select class="input" name="time" required><option value="">--:--</option>${timeOpts(time0)}</select></div></div>
    <div class="grid2"><div class="field"><label>Duração (min)</label><input class="input" type="number" name="duration" min="5" max="720" step="5" value="${dur0 || ''}" required></div>
      <div class="field"><label>Valor (R$)</label><input class="input" type="number" name="price" min="0" step="0.01" value="${a.price ?? ''}"></div></div>
    <div class="xs muted" data-endinfo style="margin:-6px 0 12px"></div>
    <div class="field"><label>Status</label><select class="input" name="status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === (a.status || 'confirmed') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label>Observações</label><textarea class="input" name="notes" placeholder="Preferências, fórmula de cor…">${esc(a.notes || '')}</textarea></div>
    <div data-avail></div></form>`,
    foot: editable ? `${!isNew && can.manage() ? `<button class="btn icon-btn danger" data-del title="Excluir">${icon('trash')}</button>` : ''}<button class="btn gold" data-save>${isNew ? 'Agendar' : 'Salvar alterações'}</button>` : '' });
  const f = s.$('#apf');
  if (!editable) $$('input,select,textarea', f).forEach((x) => (x.disabled = true));
  // seletor de cliente com busca
  const cbox = s.$('#cpick');
  const drawClient = () => {
    if (client) { cbox.innerHTML = `<div class="row" style="padding:8px 10px;border:1px solid var(--line-2);border-radius:14px">${avatar(client.full_name)}<div class="grow"><b>${esc(client.full_name)}</b><div class="xs muted">${esc(fmtPhone(client.phone))}</div></div>${editable ? `<button type="button" class="btn xs" data-cx>Trocar</button>` : ''}</div>`; const cx = $('[data-cx]', cbox); if (cx) cx.onclick = () => { client = null; drawClient(); }; return; }
    cbox.innerHTML = `<div class="search">${icon('search')}<input class="input" placeholder="Buscar por nome ou telefone" data-cs autocomplete="off"></div><div class="list" data-cres style="max-height:220px;overflow:auto"></div>`;
    const inp = $('[data-cs]', cbox), res = $('[data-cres]', cbox);
    const run = debounce(async () => {
      const q = safeQ(inp.value); if (q.length < 2) { res.innerHTML = ''; return; }
      const dq = digits(q); const filter = dq.length >= 3 ? `or=(full_name.ilike.*${enc(q)}*,phone.like.*${dq}*)` : `full_name=ilike.*${enc(q)}*`;
      const list = await db.get('ac_clients', `select=id,full_name,phone&${filter}&order=full_name&limit=8`).catch(() => []);
      res.innerHTML = list.map((c) => `<div class="li" data-c="${c.id}">${avatar(c.full_name)}<div class="grow"><div class="t">${esc(c.full_name)}</div><div class="s">${esc(fmtPhone(c.phone))}</div></div></div>`).join('') + `<div class="li" data-newc>${icon('plus')}<div class="grow t gold">Cadastrar "${esc(q)}"</div></div>`;
      $$('[data-c]', res).forEach((x) => (x.onclick = () => { client = list.find((c) => c.id === x.dataset.c); drawClient(); }));
      $('[data-newc]', res).onclick = () => quickClient(dq.length >= 8 ? { phone: q } : { full_name: q }).then((c) => { if (c) { client = c; drawClient(); } });
    }, 250);
    inp.oninput = run;
  };
  drawClient();
  const svcSel = f.service_id, proSel = f.professional_id;
  const syncSvc = (setDefaults) => { const sv = svcById(svcSel.value); if (!sv) return; if (setDefaults || !f.duration.value) f.duration.value = sv.duration_min; if (setDefaults || f.price.value === '') f.price.value = sv.price_mode === 'consult' ? '' : sv.price; const ok = prosForService(sv.id).map((p) => p.id); $$('option', proSel).forEach((o) => (o.textContent = o.textContent.replace(/ \(não executa\)$/, '') + (ok.length && !ok.includes(o.value) ? ' (não executa)' : ''))); checkAvail(); };
  const endInfo = () => { const t = f.time.value, d = +f.duration.value; s.$('[data-endinfo]').textContent = t && d ? `Término previsto: ${minToHHMM(hhmmToMin(t) + d)}` : ''; };
  const checkAvail = debounce(async () => {
    endInfo(); const box = s.$('[data-avail]'); if (!f.time.value || !f.duration.value || !proSel.value) return (box.innerHTML = '');
    const st = toTs(f.date.value, f.time.value), en = new Date(new Date(st).getTime() + f.duration.value * 6e4).toISOString();
    const [conf, offs] = await Promise.all([
      db.get('ac_appointments', `select=id,client_name,starts_at,ends_at&professional_id=eq.${proSel.value}&status=not.in.(cancelled,no_show)&starts_at=lt.${enc(en)}&ends_at=gt.${enc(st)}${a.id ? '&id=neq.' + a.id : ''}`).catch(() => []),
      db.get('ac_time_off', `select=id,reason,kind&or=(professional_id.eq.${proSel.value},professional_id.is.null)&starts_at=lt.${enc(en)}&ends_at=gt.${enc(st)}`).catch(() => []),
    ]);
    const wh = S.hours.filter((h) => h.professional_id === proSel.value && h.weekday === dow(f.date.value));
    const sm = hhmmToMin(f.time.value), em = sm + +f.duration.value;
    const inHours = wh.some((h) => sm >= hhmmToMin(h.start_time) && em <= hhmmToMin(h.end_time));
    box.innerHTML = conf.length ? `<div class="notice" style="border-color:rgba(224,122,122,.5);background:rgba(224,122,122,.1);color:#ffd5d5">${icon('ban').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} Conflito com ${esc(conf[0].client_name || 'outro atendimento')} (${timeOf(conf[0].starts_at)}–${timeOf(conf[0].ends_at)}). O sistema não permitirá salvar.</div>`
      : offs.length ? `<div class="notice">Horário bloqueado: ${esc(offs[0].reason || offs[0].kind)}. Você pode agendar mesmo assim (encaixe).</div>`
      : !inHours ? `<div class="notice">Fora da jornada do profissional (encaixe).</div>` : `<div class="notice info">${icon('check').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} Horário livre.</div>`;
  }, 300);
  svcSel.onchange = () => syncSvc(true); proSel.onchange = checkAvail; f.date.onchange = checkAvail; f.time.onchange = checkAvail; f.duration.oninput = checkAvail;
  if (svcSel.value) syncSvc(false); else if (S.services.length === 1 && isNew) { svcSel.value = S.services[0].id; syncSvc(true); }
  const save = async (patch) => {
    if (a.id) await db.update('ac_appointments', `id=eq.${a.id}`, patch); else await db.insert('ac_appointments', patch);
    toast(isNew ? 'Agendamento criado' : 'Agendamento atualizado'); s.close(); redraw?.();
  };
  const saveBtn = s.$('[data-save]');
  if (saveBtn) saveBtn.onclick = () => busy(saveBtn, async () => {
    const d = formData(f);
    if (!client) throw new Error('Selecione ou cadastre o cliente.');
    if (!d.service_id || !d.professional_id || !d.time || !d.duration) throw new Error('Preencha serviço, profissional, horário e duração.');
    const st = toTs(d.date, d.time); const en = new Date(new Date(st).getTime() + +d.duration * 6e4).toISOString();
    await save({ client_id: client.id, service_id: d.service_id, professional_id: d.professional_id, starts_at: st, ends_at: en, price: d.price === '' ? 0 : +d.price, status: d.status, notes: d.notes || null, ...(d.status === 'cancelled' && !a.cancel_reason ? { cancel_reason: 'Cancelado pelo salão' } : {}) });
  });
  s.$$('[data-st]').forEach((b) => (b.onclick = () => busy(b, async () => {
    const st = b.dataset.st; await db.update('ac_appointments', `id=eq.${a.id}`, { status: st, ...(st === 'confirmed' ? { cancel_reason: null } : {}) });
    toast(`Status: ${STATUS[st]}`); s.close(); redraw?.();
    if (st === 'completed' && can.finance() && (await confirmDlg('Registrar pagamento?', 'Deseja abrir o checkout deste atendimento agora?', { ok: 'Abrir checkout' }))) openCheckout({ appointment: { ...a, status: 'completed' } });
    else if (st === 'confirmed' && a.client_phone && a.status === 'requested' && (await confirmDlg('Avisar cliente?', 'Abrir o WhatsApp com a confirmação?', { ok: 'Abrir WhatsApp' }))) window.open(waLink(a.client_phone, tplFill(tpl('confirm'), a)), '_blank');
  })));
  const ck = s.$('[data-checkout]'); if (ck) ck.onclick = () => { s.close(); openCheckout({ appointment: a }); };
  const cn = s.$('[data-cancel]'); if (cn) cn.onclick = async () => { const reason = await promptDlg('Cancelar agendamento', 'Motivo do cancelamento', { ok: 'Cancelar agendamento', required: false }); if (reason === null) return; try { await db.update('ac_appointments', `id=eq.${a.id}`, { status: 'cancelled', cancel_reason: reason || 'Cancelado pelo salão' }); toast('Agendamento cancelado'); s.close(); redraw?.(); } catch (e) { fail(e); } };
  const del = s.$('[data-del]'); if (del) del.onclick = async () => { if (!(await confirmDlg('Excluir agendamento', 'Esta ação remove o registro definitivamente. Prefira "Cancelar" para manter o histórico.', { ok: 'Excluir', danger: true }))) return; try { await db.del('ac_appointments', `id=eq.${a.id}`); toast('Excluído'); s.close(); redraw?.(); } catch (e) { fail(e); } };
}

async function quickClient(pre = {}) {
  return new Promise((res) => {
    let done = false;
    const s = sheet({ title: 'Novo cliente', body: `<form id="qc"><div class="field"><label>Nome completo</label><input class="input" name="full_name" required value="${esc(pre.full_name || '')}"></div>
      <div class="field"><label>Celular / WhatsApp</label><input class="input" name="phone" inputmode="tel" value="${esc(pre.phone || '')}"></div>
      <div class="field"><label>Data de nascimento (opcional)</label><input class="input" type="date" name="birthdate"></div>
      <label class="check"><input type="checkbox" name="marketing_consent"><span class="small muted">Cliente autorizou receber mensagens (LGPD)</span></label></form>`,
      foot: `<button class="btn" data-x>Cancelar</button><button class="btn gold" data-ok>Cadastrar</button>`, onClose: () => { if (!done) res(null); } });
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { const d = formData(s.$('#qc')); if (d.full_name.length < 2) throw new Error('Informe o nome.'); const [c] = await db.insert('ac_clients', { full_name: d.full_name, phone: d.phone || null, birthdate: d.birthdate || null, marketing_consent: d.marketing_consent }); toast('Cliente cadastrado'); done = true; res(c); s.close(); });
  });
}

/* ---------- Bloqueios, folgas e feriados ---------- */
function openTimeOff(o = {}, redraw) {
  const isNew = !o.id;
  const d0 = o.starts_at ? isoDateOf(o.starts_at) : o.date || todayISO();
  const allDay = o.starts_at ? timeOf(o.starts_at) === '00:00' && (new Date(o.ends_at) - new Date(o.starts_at)) % 864e5 === 0 : false;
  const pros = activePros().filter((p) => S.role !== 'professional' || p.id === S.me?.staff?.professional_id);
  const s = sheet({ title: isNew ? 'Bloquear horário' : 'Bloqueio', body: `<form id="tof">
    <div class="field"><label>Tipo</label><div class="chips">${[['bloqueio', 'Bloqueio'], ['intervalo', 'Intervalo'], ['folga', 'Folga'], ['feriado', 'Feriado']].map(([k, l]) => `<button type="button" class="chip ${(o.kind || 'bloqueio') === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div></div>
    <div class="field"><label>Profissional</label><select class="input" name="professional_id">${['admin', 'manager', 'receptionist'].includes(S.role) ? `<option value="">Salão inteiro (todos)</option>` : ''}${pros.map((p) => `<option value="${p.id}" ${p.id === o.professional_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label>Data inicial</label><input class="input" type="date" name="d1" value="${d0}" required></div><div class="field"><label>Data final</label><input class="input" type="date" name="d2" value="${o.ends_at ? isoDateOf(new Date(new Date(o.ends_at).getTime() - (allDay ? 1 : 0))) : d0}" required></div></div>
    <label class="check"><input type="checkbox" name="allday" ${allDay || (isNew && ['folga', 'feriado'].includes(o.kind)) ? 'checked' : ''}><span>Dia inteiro</span></label>
    <div class="grid2" data-times><div class="field"><label>Das</label><input class="input" type="time" name="t1" value="${o.starts_at && !allDay ? timeOf(o.starts_at) : '12:00'}" step="300"></div><div class="field"><label>Até</label><input class="input" type="time" name="t2" value="${o.ends_at && !allDay ? timeOf(o.ends_at) : '13:00'}" step="300"></div></div>
    <div class="field"><label>Motivo / descrição</label><input class="input" name="reason" value="${esc(o.reason || '')}" placeholder="Ex.: almoço, curso, Natal"></div></form>`,
    foot: `${!isNew ? `<button class="btn danger" data-del>${icon('trash')} Remover</button>` : ''}<button class="btn gold" data-save>Salvar</button>` });
  const f = s.$('#tof'); let kind = o.kind || 'bloqueio';
  s.$$('[data-k]').forEach((b) => (b.onclick = () => { kind = b.dataset.k; s.$$('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); if (['folga', 'feriado'].includes(kind)) { f.allday.checked = true; sync(); } if (kind === 'feriado') f.professional_id.value = ''; }));
  const sync = () => s.$('[data-times]').classList.toggle('hide', f.allday.checked); f.allday.onchange = sync; sync();
  s.$('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
    const d = formData(f); if (d.d2 < d.d1) throw new Error('Data final antes da inicial.');
    const st = toTs(d.d1, d.allday ? '00:00' : d.t1); const en = d.allday ? toTs(addDays(d.d2, 1), '00:00') : toTs(d.d2, d.t2);
    if (new Date(en) <= new Date(st)) throw new Error('Horário final deve ser depois do inicial.');
    const row = { kind, professional_id: d.professional_id || null, starts_at: st, ends_at: en, reason: d.reason || null };
    if (isNew) await db.insert('ac_time_off', row); else await db.update('ac_time_off', `id=eq.${o.id}`, row);
    toast('Bloqueio salvo'); s.close(); redraw?.();
  });
  const del = s.$('[data-del]'); if (del) del.onclick = () => busy(del, async () => { await db.del('ac_time_off', `id=eq.${o.id}`); toast('Bloqueio removido'); s.close(); redraw?.(); });
}
async function listTimeOff(redraw) {
  const list = await db.get('ac_time_off', `select=*&ends_at=gte.${enc(new Date().toISOString())}&order=starts_at&limit=100`).catch((e) => (fail(e), []));
  const s = sheet({ title: 'Bloqueios e feriados', body: (list.length ? `<div class="list">${list.map((o) => `<div class="li" data-o="${o.id}"><div class="avatar" style="width:36px;height:36px">${icon(o.kind === 'feriado' ? 'gift' : 'lock')}</div><div class="grow"><div class="t">${esc(o.reason || o.kind)}</div><div class="s">${fmtDT(o.starts_at)} → ${fmtDT(o.ends_at)} · ${o.professional_id ? esc(proById(o.professional_id)?.name || '') : 'Salão inteiro'}</div></div>${icon('right')}</div>`).join('')}</div>` : emptyState('lock', 'Nenhum bloqueio futuro', 'Bloqueie horários, folgas e feriados para que não apareçam no agendamento online.')) + `<button class="btn gold block" style="margin-top:14px" data-new>${icon('plus')} Novo bloqueio</button>` });
  s.$$('[data-o]').forEach((x) => (x.onclick = () => { s.close(); openTimeOff(list.find((o) => o.id === x.dataset.o), redraw); }));
  s.$('[data-new]').onclick = () => { s.close(); openTimeOff({}, redraw); };
}
