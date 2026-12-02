/* ANDERSON CLARKSON CONCEPT — Dashboard */
function periodRange(p, custom = {}) {
  const t = todayISO();
  if (p === 'dia') return [t, t];
  if (p === 'semana') { const s = startOfWeek(t); return [s, addDays(s, 6)]; }
  if (p === 'mes') return [startOfMonth(t), endOfMonth(t)];
  return [custom.from || addDays(t, -29), custom.to || t];
}
function periodPicker(state, onChange) {
  const html = `<div class="row wrap" style="gap:8px"><div class="seg" data-per>${[['dia', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['custom', 'Período']].map(([k, l]) => `<button data-p="${k}" class="${state.p === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="row ${state.p === 'custom' ? '' : 'hide'}" data-custom style="gap:6px"><input class="input" type="date" data-from value="${state.from || ''}" style="min-height:40px;width:150px"><span class="muted">até</span><input class="input" type="date" data-to value="${state.to || ''}" style="min-height:40px;width:150px"></div></div>`;
  const bind = (root) => {
    $$('[data-p]', root).forEach((b) => (b.onclick = () => { state.p = b.dataset.p; if (state.p === 'custom') { [state.from, state.to] = periodRange('custom', state); } onChange(); }));
    const f = $('[data-from]', root), t = $('[data-to]', root);
    if (f) f.onchange = t.onchange = () => { if (f.value && t.value && f.value <= t.value) { state.from = f.value; state.to = t.value; onChange(); } else toast('Período inválido', 'err'); };
  };
  return { html, bind };
}

route('/inicio', async ({ el, seq }) => {
  const state = { p: 'dia' };
  const greeting = () => { const h = spDate(Date.now()).getUTCHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
  const name = (S.me?.staff?.full_name || '').split(' ')[0];
  const draw = async () => {
    const [from, to] = periodRange(state.p, state);
    const pp = periodPicker(state, draw);
    el.innerHTML = topbar(`${greeting()}${name ? ', ' + name : ''}`, { eyebrow: fmtDate(todayISO(), { long: true }), actions: `${themeBtn()}<button class="btn icon-btn" data-share title="Compartilhar link de agendamento">${icon('share')}</button><a class="btn gold hide-sm" href="#/agenda?novo=1">${icon('plus')}<span>Agendar</span></a>` })
      + `<div class="row between wrap" style="margin-bottom:14px;gap:10px">${pp.html}</div><div id="dash">${skeleton(1, 110)}<div class="kpis">${skeleton(4, 96)}</div></div>`;
    pp.bind(el);
    $('[data-share]', el).onclick = () => share('Agende seu horário no Anderson Clarkson Concept ✨', publicBookingUrl());
    let d, today, reqs;
    try {
      [d, today, reqs] = await Promise.all([
        db.rpc('ac_dashboard', { p_from: from, p_to: to }),
        db.get('ac_appointments', `select=*&starts_at=gte.${enc(toTs(todayISO(), '00:00'))}&starts_at=lt.${enc(toTs(addDays(todayISO(), 1), '00:00'))}&status=not.in.(cancelled)&order=starts_at`),
        db.count('ac_appointments', `status=eq.requested&starts_at=gte.${enc(new Date().toISOString())}`),
      ]);
    } catch (e) { $('#dash', el).innerHTML = `<div class="card">${emptyState('ban', 'Erro ao carregar', e.message)}</div>`; return; }
    if (seq !== renderSeq) return;
    const occ = d.work_minutes ? d.booked_minutes / d.work_minutes : 0;
    const goal = +d.monthly_goal || 0; const goalPct = goal ? Math.min(1, d.revenue_month / goal) : 0;
    const now = Date.now();
    const next = today.filter((a) => new Date(a.ends_at) > now && !['completed', 'no_show'].includes(a.status)).slice(0, 6);
    // horários livres hoje por profissional
    const free = activePros().map((p) => {
      const wh = S.hours.filter((h) => h.professional_id === p.id && h.weekday === dow(todayISO()));
      let total = wh.reduce((s, h) => s + hhmmToMin(h.end_time) - hhmmToMin(h.start_time), 0);
      const nowMin = minutesOf(now);
      let remaining = wh.reduce((s, h) => s + Math.max(0, hhmmToMin(h.end_time) - Math.max(nowMin, hhmmToMin(h.start_time))), 0);
      today.filter((a) => a.professional_id === p.id && !['cancelled', 'no_show'].includes(a.status)).forEach((a) => { const s0 = Math.max(nowMin, minutesOf(a.starts_at)), e0 = minutesOf(a.ends_at); if (e0 > s0) remaining -= e0 - s0; });
      return { p, total, remaining: Math.max(0, remaining) };
    });
    const setup = [];
    const days = new Set(S.hours.map((h) => h.weekday));
    if (days.size < 2) setup.push(['Configure a jornada de trabalho de todos os dias', '#/equipe?tab=jornada']);
    if (S.services.some((s) => s.price_mode === 'consult' || !s.price)) setup.push(['Defina preços dos serviços', '#/equipe?tab=servicos']);
    if (S.services.length < 3) setup.push(['Cadastre todos os serviços do salão', '#/equipe?tab=servicos']);
    if (!S.settings?.address || !S.settings?.whatsapp) setup.push(['Complete endereço e WhatsApp no perfil', '#/perfil?tab=detalhes']);
    if (!goal && can.manage()) setup.push(['Defina a meta financeira mensal', '#/config']);
    $('#dash', el).innerHTML = `<div class="stack stagger">
      ${reqs ? `<a class="card tap row" href="#/agenda?pendentes=1" style="border-color:rgba(227,184,106,.4)"><div class="avatar" style="color:var(--warn)">${icon('bell')}</div><div class="grow"><b>${reqs} solicitação(ões) de agendamento online</b><div class="xs muted">Toque para confirmar</div></div>${icon('right')}</a>` : ''}
      ${setup.length && can.manage() ? `<div class="card"><div class="card-h"><h3>Configuração inicial</h3><span class="xs muted">${setup.length} pendência(s)</span></div><div class="list">${setup.map(([t, h]) => `<a class="li" href="${h}"><div class="avatar" style="width:32px;height:32px">${icon('sparkle')}</div><div class="grow t small">${t}</div>${icon('right')}</a>`).join('')}</div></div>` : ''}
      ${d.finance_visible ? `<div class="card" style="padding:22px;background:linear-gradient(145deg,rgba(197,164,109,.16),rgba(255,255,255,.02))">
        <div class="row between wrap"><div><div class="eyebrow">Faturamento no período</div><div class="display num" style="margin-top:6px">${brl(d.revenue)}</div>
        <div class="small muted">Recebido ${brl(d.received)} · ${d.sales_count} venda(s)${d.pending > 0 ? ` · <span style="color:var(--warn)">${brl(d.pending)} a receber</span>` : ''}</div></div>
        <div style="min-width:220px;flex:1;max-width:340px"><div class="row between small"><span class="muted">Mês: ${brl(d.revenue_month)}</span><span class="gold">${goal ? pct(goalPct) + ' da meta' : 'Sem meta'}</span></div><div class="bar" style="margin-top:8px"><i style="width:${goalPct * 100}%"></i></div><div class="xs faint" style="margin-top:6px">${goal ? 'Meta mensal ' + brl(goal) : can.manage() ? '<a href="#/config">Definir meta mensal</a>' : ''}</div></div></div></div>` : ''}
      <div class="kpis">
        ${d.finance_visible ? `<div class="card kpi"><div class="k">${icon('wallet')}Hoje</div><div class="v">${brl(d.revenue_today)}</div><div class="d">faturamento do dia</div></div>
        <div class="card kpi"><div class="k">${icon('trend')}Ticket médio</div><div class="v">${brl(d.avg_ticket)}</div><div class="d">por venda</div></div>` : ''}
        <div class="card kpi"><div class="k">${icon('calendar')}Agendamentos</div><div class="v">${d.appointments}</div><div class="d">${d.completed} concluídos · ${d.online} online</div></div>
        <div class="card kpi"><div class="k">${icon('clock')}Ocupação</div><div class="v">${pct(occ)}</div><div class="d">${hm(d.booked_minutes)} de ${hm(d.work_minutes)}</div></div>
        <div class="card kpi"><div class="k">${icon('users')}Clientes novos</div><div class="v">${d.new_clients}</div><div class="d">no período</div></div>
        <div class="card kpi"><div class="k">${icon('refresh')}Recorrentes</div><div class="v">${d.recurring_clients}</div><div class="d">de ${d.returning_in_period} atendidos</div></div>
        <div class="card kpi"><div class="k">${icon('ban')}Cancelamentos</div><div class="v">${d.cancelled}</div><div class="d">${d.no_show} não compareceram</div></div>
        ${d.finance_visible ? `<div class="card kpi"><div class="k">${icon('receipt')}Despesas</div><div class="v">${brl(d.expenses)}</div><div class="d">no período</div></div>` : ''}
      </div>
      <div class="cols">
        <div class="stack">
          ${d.daily.length > 1 && d.finance_visible ? `<div class="card"><div class="card-h"><h3>Faturamento diário</h3><span class="xs muted">${fmtDate(from)} – ${fmtDate(to)}</span></div>${barChart(d.daily.map((x) => ({ l: x.day.slice(8), v: +x.revenue })), { fmt: brl })}</div>` : ''}
          <div class="card"><div class="card-h"><h3>Próximos atendimentos</h3><a class="btn xs" href="#/agenda">Ver agenda</a></div>
            ${next.length ? `<div class="list">${next.map((a) => { const p = proById(a.professional_id); return `<div class="li" data-appt="${a.id}"><div style="width:52px;text-align:center"><div style="font-weight:700" class="num">${timeOf(a.starts_at)}</div><div class="xs faint num">${timeOf(a.ends_at)}</div></div><i style="width:3px;align-self:stretch;border-radius:3px;background:${esc(p?.color || '#C5A46D')}"></i><div class="grow"><div class="t">${esc(a.client_name || 'Cliente')}</div><div class="s">${esc(a.service_name || '')} · ${esc(p?.name || '')}</div></div>${pill(a.status)}</div>`; }).join('')}</div>` : emptyState('calendar', 'Agenda livre', 'Nenhum atendimento restante hoje.', `<a class="btn gold sm" href="#/agenda?novo=1">${icon('plus')} Novo agendamento</a>`)}
          </div>
          <div class="card"><div class="card-h"><h3>Desempenho dos profissionais</h3></div>
            ${d.by_professional.length ? (() => { const mx = Math.max(1, ...d.by_professional.map((p) => d.finance_visible ? +p.revenue : p.appointments)); return d.by_professional.map((p) => `<div style="margin-bottom:14px"><div class="row between small"><span class="row"><i style="width:9px;height:9px;border-radius:50%;background:${esc(p.color)}"></i><b>${esc(p.name)}</b></span><span class="muted num">${p.appointments} atend.${d.finance_visible ? ' · ' + brl(p.revenue) : ''}</span></div><div class="bar" style="margin-top:7px"><i style="width:${((d.finance_visible ? +p.revenue : p.appointments) / mx) * 100}%"></i></div>${+p.commission ? `<div class="xs faint" style="margin-top:4px">Comissão: ${brl(p.commission)}</div>` : ''}</div>`).join(''); })() : '<p class="muted small">Sem dados.</p>'}
          </div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-h"><h3>Horários disponíveis hoje</h3></div>${free.map((f) => `<div class="row" style="margin-bottom:12px">${avatar(f.p.name, f.p.photo_url)}<div class="grow"><b class="small">${esc(f.p.name)}</b><div class="xs muted">${f.total ? `${hm(f.remaining)} livres de ${hm(f.total)}` : 'Não trabalha hoje'}</div></div>${f.total ? `<span class="pill" style="color:${f.remaining > 60 ? 'var(--ok)' : 'var(--warn)'}">${f.remaining > 60 ? 'Disponível' : 'Lotado'}</span>` : ''}</div>`).join('') || '<p class="muted small">Nenhum profissional ativo.</p>'}</div>
          <div class="card"><div class="card-h"><h3>Serviços mais vendidos</h3></div>${d.top_services.length ? d.top_services.map((s, i) => `<div class="row small" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="gold num" style="width:18px">${i + 1}</span><span class="grow">${esc(s.name)}</span><b class="num">${s.qty}×</b></div>`).join('') : '<p class="muted small">Sem atendimentos no período.</p>'}</div>
          ${d.finance_visible && Object.keys(d.payments_by_method).length ? `<div class="card"><div class="card-h"><h3>Formas de pagamento</h3></div>${donut(Object.entries(d.payments_by_method).map(([k, v]) => ({ l: PAY[k] || k, v: +v, f: brl(v) })))}</div>` : ''}
        </div>
      </div></div>`;
    $$('[data-appt]', el).forEach((x) => (x.onclick = () => openAppointment(today.find((a) => a.id === x.dataset.appt), draw)));
  };
  await draw();
}, { title: 'Início' });
