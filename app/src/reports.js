/* ANDERSON CLARKSON CONCEPT — Relatórios e Configurações */
const RP = { per: { p: 'mes' } };
route('/relatorios', async ({ el }) => {
  const draw = async () => {
    const pp = periodPicker(RP.per, draw); const [from, to] = periodRange(RP.per.p, RP.per);
    el.innerHTML = topbar('Relatórios', { eyebrow: `${fmtDate(from, { year: true })} – ${fmtDate(to, { year: true })}`, actions: `<button class="btn" data-pdf>${icon('download')}<span class="hide-sm">PDF</span></button><button class="btn gold" data-xls>${icon('download')}<span class="hide-sm">Excel</span></button>` })
      + `<div class="no-print" style="margin-bottom:14px">${pp.html}</div><div id="rp">${skeleton(6, 90)}</div>`;
    pp.bind(el);
    let d, items, appts, newClients;
    try {
      [d, items, appts, newClients] = await Promise.all([
        db.rpc('ac_dashboard', { p_from: from, p_to: to }),
        db.get('ac_sale_items', `select=*,ac_sales!inner(created_at,status,total,subtotal,number)&ac_sales.created_at=gte.${enc(toTs(from, '00:00'))}&ac_sales.created_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}&ac_sales.status=neq.void&limit=10000`),
        db.get('ac_appointments', `select=id,status,service_name,professional_id,starts_at,price,source,client_name&starts_at=gte.${enc(toTs(from, '00:00'))}&starts_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}&order=starts_at&limit=10000`),
        db.get('ac_clients', `select=full_name,phone,created_at,source&created_at=gte.${enc(toTs(from, '00:00'))}&created_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}&order=created_at&limit=5000`),
      ]);
    } catch (e) { $('#rp', el).innerHTML = emptyState('ban', 'Erro', e.message); return; }
    const occ = d.work_minutes ? d.booked_minutes / d.work_minutes : 0;
    const share = (i) => (+i.ac_sales.subtotal > 0 ? +i.ac_sales.total / +i.ac_sales.subtotal : 0);
    const svc = {}; items.filter((i) => i.kind === 'service').forEach((i) => { const k = i.description; (svc[k] ||= { q: 0, v: 0 }); svc[k].q += +i.qty; svc[k].v += +i.total * share(i); });
    const prod = {}; items.filter((i) => i.kind === 'product').forEach((i) => { const k = i.description; (prod[k] ||= { q: 0, v: 0 }); prod[k].q += +i.qty; prod[k].v += +i.total * share(i); });
    const byMonth = {}; d.daily.forEach((x) => { const k = x.day.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + +x.revenue; });
    const canc = appts.filter((a) => ['cancelled', 'no_show'].includes(a.status));
    const sections = {
      resumo: [['Indicador', 'Valor'], [['Faturamento', brl(d.revenue)], ['Recebido', brl(d.received)], ['Despesas', brl(d.expenses)], ['Resultado (faturamento − despesas)', brl(d.revenue - d.expenses)], ['Vendas', d.sales_count], ['Ticket médio', brl(d.avg_ticket)], ['Agendamentos', d.appointments], ['Concluídos', d.completed], ['Cancelamentos', d.cancelled], ['Não compareceu', d.no_show], ['Taxa de cancelamento', pct(d.appointments ? (d.cancelled + d.no_show) / (d.appointments + d.cancelled) : 0)], ['Taxa de ocupação', pct(occ)], ['Clientes novos', d.new_clients], ['Clientes recorrentes', d.recurring_clients]]],
      diario: [['Data', 'Faturamento', 'Atendimentos'], d.daily.map((x) => [fmtDate(x.day, { year: true }), +x.revenue, x.appointments])],
      profissionais: [['Profissional', 'Atendimentos', 'Faturamento', '% comissão', 'Comissão'], d.by_professional.map((p) => [p.name, p.appointments, +p.revenue, +p.commission_pct, +p.commission])],
      servicos: [['Serviço', 'Quantidade', 'Faturamento'], Object.entries(svc).sort((a, b) => b[1].v - a[1].v).map(([k, v]) => [k, v.q, Math.round(v.v * 100) / 100])],
      produtos: [['Produto', 'Quantidade', 'Faturamento'], Object.entries(prod).sort((a, b) => b[1].v - a[1].v).map(([k, v]) => [k, v.q, Math.round(v.v * 100) / 100])],
      cancelamentos: [['Data', 'Cliente', 'Serviço', 'Profissional', 'Status'], canc.map((a) => [fmtDT(a.starts_at), a.client_name || '', a.service_name || '', proById(a.professional_id)?.name || '', STATUS[a.status]])],
      novos: [['Cadastro', 'Cliente', 'Telefone', 'Origem'], newClients.map((c) => [fmtDate(isoDateOf(c.created_at), { year: true }), c.full_name, fmtPhone(c.phone), c.source])],
    };
    const tbl = (k, money = []) => { const [h, rows] = sections[k]; return rows.length ? `<div class="scroll-x"><table class="table"><tr>${h.map((x, i) => `<th class="${i ? 'r' : ''}">${x}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'r num' : ''}">${money.includes(i) ? brl(c) : esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="muted small">Sem dados no período.</p>'; };
    $('#rp', el).innerHTML = `<div class="stack stagger">
      <div class="kpis"><div class="card kpi"><div class="k">Faturamento</div><div class="v">${brl(d.revenue)}</div><div class="d">recebido ${brl(d.received)}</div></div><div class="card kpi"><div class="k">Ticket médio</div><div class="v">${brl(d.avg_ticket)}</div><div class="d">${d.sales_count} vendas</div></div><div class="card kpi"><div class="k">Ocupação da agenda</div><div class="v">${pct(occ)}</div><div class="d">${hm(d.booked_minutes)} reservados</div></div><div class="card kpi"><div class="k">Cancelamentos</div><div class="v">${d.cancelled + d.no_show}</div><div class="d">${d.no_show} não compareceram</div></div>
        <div class="card kpi"><div class="k">Clientes novos</div><div class="v">${d.new_clients}</div></div><div class="card kpi"><div class="k">Recorrentes</div><div class="v">${d.recurring_clients}</div></div><div class="card kpi"><div class="k">Despesas</div><div class="v">${brl(d.expenses)}</div></div><div class="card kpi"><div class="k">Resultado</div><div class="v" style="color:${d.revenue - d.expenses >= 0 ? 'var(--ok)' : 'var(--bad)'}">${brl(d.revenue - d.expenses)}</div></div></div>
      <div class="card"><div class="card-h"><h3>Faturamento diário</h3></div>${barChart(d.daily.map((x) => ({ l: x.day.slice(8) + '/' + x.day.slice(5, 7), v: +x.revenue })), { fmt: brl })}</div>
      ${Object.keys(byMonth).length > 1 ? `<div class="card"><div class="card-h"><h3>Faturamento mensal</h3></div>${barChart(Object.entries(byMonth).map(([k, v]) => ({ l: MO[+k.slice(5) - 1] + '/' + k.slice(2, 4), v })), { fmt: brl })}</div>` : ''}
      <div class="cols eq"><div class="card"><div class="card-h"><h3>Vendas por profissional e comissões</h3></div>${tbl('profissionais', [2, 4])}</div><div class="card"><div class="card-h"><h3>Serviços mais procurados</h3></div>${tbl('servicos', [2])}</div></div>
      <div class="cols eq"><div class="card"><div class="card-h"><h3>Atendimentos por serviço (agenda)</h3></div>${d.top_services.length ? donut(d.top_services.map((s) => ({ l: s.name, v: +s.qty, f: s.qty + '×' }))) : '<p class="muted small">Sem dados.</p>'}</div><div class="card"><div class="card-h"><h3>Formas de pagamento</h3></div>${Object.keys(d.payments_by_method).length ? donut(Object.entries(d.payments_by_method).map(([k, v]) => ({ l: PAY[k] || k, v: +v, f: brl(v) }))) : '<p class="muted small">Sem recebimentos.</p>'}</div></div>
      ${sections.produtos[1].length ? `<div class="card"><div class="card-h"><h3>Produtos vendidos</h3></div>${tbl('produtos', [2])}</div>` : ''}
      <div class="cols eq"><div class="card"><div class="card-h"><h3>Cancelamentos e faltas</h3></div>${tbl('cancelamentos')}</div><div class="card"><div class="card-h"><h3>Clientes novos</h3></div>${tbl('novos')}</div></div>
      <p class="xs faint">Faturamento = vendas registradas (exceto estornadas), já com descontos. Ocupação = minutos agendados ÷ minutos da jornada cadastrada.</p></div>`;
    $('[data-pdf]', el).onclick = () => window.print();
    $('[data-xls]', el).onclick = () => downloadXLSMulti(`relatorio-${from}_${to}.xls`, [['Resumo', ...sections.resumo], ['Diário', ...sections.diario], ['Profissionais', ...sections.profissionais], ['Serviços', ...sections.servicos], ['Produtos', ...sections.produtos], ['Cancelamentos', ...sections.cancelamentos], ['Clientes novos', ...sections.novos]]);
  };
  await draw();
}, { title: 'Relatórios', need: () => can.reports() });

function downloadXLSMulti(name, sheets) {
  const cell = (v) => typeof v === 'number' ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>` : `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#C5A46D" ss:Pattern="Solid"/></Style></Styles>${sheets.map(([n, h, rows]) => `<Worksheet ss:Name="${esc(n)}"><Table><Row>${h.map((x) => `<Cell ss:StyleID="h"><Data ss:Type="String">${esc(x)}</Data></Cell>`).join('')}</Row>${rows.map((r) => `<Row>${r.map(cell).join('')}</Row>`).join('')}</Table></Worksheet>`).join('')}</Workbook>`;
  download(name, '﻿' + xml, 'application/vnd.ms-excel');
}

/* ---------- Configurações ---------- */
route('/config', async ({ el }) => {
  const st = S.settings; const pm = new Set(st.payment_methods || []);
  el.innerHTML = topbar('Configurações') + `<form id="cfg" class="stack">
    <div class="card"><h3 style="margin-bottom:6px">Agenda e reservas online</h3>
      <div class="row-switch"><div><div>Agendamento online ativo</div><div class="xs muted">Clientes podem reservar pelo link público</div></div><label class="switch"><input type="checkbox" name="online_booking_enabled" ${st.online_booking_enabled ? 'checked' : ''}><span></span></label></div>
      <div class="row-switch"><div><div>Confirmar automaticamente</div><div class="xs muted">Desligado: reservas chegam como "Solicitado" para você confirmar</div></div><label class="switch"><input type="checkbox" name="auto_confirm" ${st.auto_confirm ? 'checked' : ''}><span></span></label></div>
      <div class="grid3" style="margin-top:14px"><div class="field"><label>Intervalo dos horários</label><select class="input" name="slot_interval_min">${[5, 10, 15, 20, 30, 45, 60].map((n) => `<option value="${n}" ${n === st.slot_interval_min ? 'selected' : ''}>${n} min</option>`).join('')}</select></div>
        <div class="field"><label>Antecedência mínima</label><select class="input" name="booking_lead_min">${[[0, 'Nenhuma'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas'], [720, '12 horas'], [1440, '1 dia'], [2880, '2 dias']].map(([v, l]) => `<option value="${v}" ${v === st.booking_lead_min ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>Reservas até</label><select class="input" name="booking_window_days">${[7, 14, 30, 45, 60, 90, 180].map((n) => `<option value="${n}" ${n === st.booking_window_days ? 'selected' : ''}>${n} dias</option>`).join('')}</select></div></div></div>
    <div class="card"><h3 style="margin-bottom:12px">Financeiro</h3><div class="grid2"><div class="field"><label>Meta de faturamento mensal (R$)</label><input class="input" type="number" min="0" step="100" name="monthly_goal" value="${st.monthly_goal || ''}"></div><div class="field"><label>Cliente VIP a partir de (R$ gastos)</label><input class="input" type="number" min="0" step="50" name="vip_threshold" value="${st.vip_threshold}"></div></div>
      <div class="field"><label>Cliente inativo após (dias sem visita)</label><input class="input" type="number" min="15" step="5" name="inactive_days" value="${st.inactive_days}"></div>
      <div class="field"><label>Formas de pagamento aceitas</label><div class="chips" style="flex-wrap:wrap">${Object.entries(PAY).map(([k, l]) => `<label class="chip ${pm.has(k) ? 'on' : ''}" style="cursor:pointer"><input type="checkbox" data-pm="${k}" ${pm.has(k) ? 'checked' : ''} hidden>${l}</label>`).join('')}</div></div></div>
    <div class="card"><h3 style="margin-bottom:12px">Integrações</h3><div class="list">
      <div class="li" style="cursor:default">${icon('google')}<div class="grow"><div class="t">Google Agenda</div><div class="s">Hoje: clientes adicionam a reserva ao Google Agenda/iPhone pela página de confirmação (.ics e link). Sincronização automática da agenda do salão requer credenciais OAuth do Google — estrutura pronta (campo google_calendar em ac_settings).</div></div><span class="pill" style="color:var(--gray)">Aguardando credenciais</span></div>
      <div class="li" style="cursor:default">${icon('chat')}<div class="grow"><div class="t">WhatsApp</div><div class="s">Envio individual pelo seu WhatsApp (wa.me), com mensagens prontas. Disparo automático exige WhatsApp Business Cloud API (Meta) com número verificado e modelos aprovados.</div></div><span class="pill" style="color:var(--ok)">Manual ativo</span></div>
      <div class="li" style="cursor:default">${icon('wallet')}<div class="grow"><div class="t">Pagamentos online (Pix/cartão)</div><div class="s">Os pagamentos são registrados internamente. Cobrança online exige conta em um provedor (ex.: Mercado Pago, Stripe, Pagar.me) e suas chaves no servidor.</div></div><span class="pill" style="color:var(--gray)">Não configurado</span></div></div></div>
    <button class="btn gold block lg">Salvar configurações</button></form>
    <div class="card" style="margin-top:14px"><h3 style="margin-bottom:8px">Dados e segurança</h3><p class="small muted" style="margin-top:0">Dados no Supabase (PostgreSQL) com Row Level Security, backups diários automáticos do provedor e registro de atividades. Exporte cópias sempre que quiser.</p><div class="row wrap" style="gap:8px"><button class="btn sm" data-bk>${icon('download')} Backup completo (JSON)</button><a class="btn sm" href="#/equipe?tab=acessos">${icon('lock')} Acessos e logs</a></div></div>`;
  $$('[data-pm]', el).forEach((c) => (c.onchange = () => c.parentElement.classList.toggle('on', c.checked)));
  const f = $('#cfg', el);
  f.onsubmit = (e) => { e.preventDefault(); busy(f.querySelector('button.lg'), async () => {
    const d = formData(f); const methodsSel = $$('[data-pm]', el).filter((c) => c.checked).map((c) => c.dataset.pm);
    if (!methodsSel.length) throw new Error('Selecione pelo menos uma forma de pagamento.');
    const [r] = await db.update('ac_settings', 'id=eq.1', { online_booking_enabled: d.online_booking_enabled, auto_confirm: d.auto_confirm, slot_interval_min: +d.slot_interval_min, booking_lead_min: +d.booking_lead_min, booking_window_days: +d.booking_window_days, monthly_goal: +d.monthly_goal || 0, vip_threshold: +d.vip_threshold || 0, inactive_days: +d.inactive_days || 60, payment_methods: methodsSel });
    Object.assign(S.settings, r); toast('Configurações salvas');
  }); };
  $('[data-bk]', el).onclick = (e) => busy(e.currentTarget, async () => {
    const tables = ['ac_settings', 'ac_professionals', 'ac_services', 'ac_professional_services', 'ac_working_hours', 'ac_time_off', 'ac_clients', 'ac_appointments', 'ac_products', 'ac_sales', 'ac_sale_items', 'ac_payments', 'ac_commissions', 'ac_expenses', 'ac_cash_closings', 'ac_campaigns', 'ac_messages', 'ac_reviews', 'ac_portfolio'];
    const out = { exported_at: new Date().toISOString() };
    for (const t of tables) out[t] = await db.get(t, 'select=*&limit=100000').catch(() => []);
    download(`backup-acconcept-${todayISO()}.json`, JSON.stringify(out, null, 2), 'application/json'); toast('Backup gerado');
  });
}, { title: 'Configurações', need: () => can.manage() });
