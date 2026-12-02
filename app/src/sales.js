/* ANDERSON CLARKSON CONCEPT — Vendas, checkout e financeiro */
const VD = { tab: 'vendas', per: { p: 'mes' }, status: 'all', cashDate: null };
const methods = () => (S.settings?.payment_methods || Object.keys(PAY));

route('/vendas', async ({ el, query }) => {
  if (query.tab) VD.tab = query.tab;
  const tabs = [['vendas', 'Vendas'], ['caixa', 'Caixa'], ...(can.manage() ? [['despesas', 'Despesas'], ['comissoes', 'Comissões'], ['produtos', 'Produtos']] : [])];
  el.innerHTML = topbar('Vendas', { actions: `<button class="btn gold" data-new>${icon('plus')}<span>Nova venda</span></button>` }) + `<div class="tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${VD.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="vt"></div>`;
  $('[data-new]', el).onclick = () => openCheckout({});
  $$('[data-t]', el).forEach((b) => (b.onclick = () => { VD.tab = b.dataset.t; $$('[data-t]', el).forEach((x) => x.classList.toggle('on', x === b)); drawTab(); }));
  const drawTab = () => { const box = $('#vt', el); box.innerHTML = skeleton(5, 60); ({ vendas: salesList, caixa: cashTab, despesas: expensesTab, comissoes: commissionsTab, produtos: productsTab })[VD.tab](box); };
  drawTab();
}, { title: 'Vendas', need: () => can.finance() });

async function salesList(box) {
  const pp = periodPicker(VD.per, () => salesList(box));
  const [from, to] = periodRange(VD.per.p, VD.per);
  box.innerHTML = `<div class="row between wrap" style="gap:10px;margin-bottom:12px">${pp.html}<div class="chips">${[['all', 'Todas'], ['paid', 'Pagas'], ['partial', 'Parciais'], ['pending', 'Pendentes'], ['void', 'Estornadas']].map(([k, l]) => `<button class="chip ${VD.status === k ? 'on' : ''}" data-s="${k}">${l}</button>`).join('')}</div></div><div id="sl">${skeleton(5, 60)}</div>`;
  pp.bind(box);
  $$('[data-s]', box).forEach((b) => (b.onclick = () => { VD.status = b.dataset.s; salesList(box); }));
  try {
    const st = VD.status === 'all' ? '' : `&status=eq.${VD.status}`;
    const pendAll = VD.status === 'pending' || VD.status === 'partial';
    const list = await db.get('ac_sales', `select=*,ac_clients(full_name),ac_sale_items(description)${pendAll ? '' : `&created_at=gte.${enc(toTs(from, '00:00'))}&created_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}`}${st}&order=created_at.desc&limit=300`);
    const valid = list.filter((v) => v.status !== 'void');
    const tot = valid.reduce((a, v) => a + +v.total, 0), paid = valid.reduce((a, v) => a + +v.paid, 0);
    $('#sl', box).innerHTML = `<div class="kpis" style="margin-bottom:14px"><div class="card kpi"><div class="k">Vendido</div><div class="v">${brl(tot)}</div><div class="d">${valid.length} venda(s)</div></div><div class="card kpi"><div class="k">Recebido</div><div class="v">${brl(paid)}</div></div><div class="card kpi"><div class="k">A receber</div><div class="v" style="color:${tot - paid > 0 ? 'var(--warn)' : 'inherit'}">${brl(tot - paid)}</div></div><div class="card kpi"><div class="k">Ticket médio</div><div class="v">${brl(valid.length ? tot / valid.length : 0)}</div></div></div>
      <div class="card" style="padding:6px 12px">${list.length ? `<div class="list">${list.map((v) => `<div class="li" data-v="${v.id}"><div class="avatar" style="width:38px;height:38px;font-size:12px">#${v.number}</div><div class="grow"><div class="t">${esc(v.ac_clients?.full_name || 'Cliente avulso')}</div><div class="s">${fmtDT(v.created_at)} · ${esc((v.ac_sale_items || []).map((i) => i.description).join(', '))}</div></div><div style="text-align:right"><b class="num">${brl(v.total)}</b><div style="margin-top:3px">${pill(v.status, SALE_STATUS)}</div></div></div>`).join('')}</div>` : emptyState('receipt', 'Nenhuma venda no período', 'Registre vendas pelo botão "Nova venda" ou pelo checkout do agendamento.')}</div>`;
    $$('[data-v]', box).forEach((x) => (x.onclick = () => openSale(x.dataset.v, () => salesList(box))));
  } catch (e) { $('#sl', box).innerHTML = emptyState('ban', 'Erro', e.message); }
}

/* ---------- Checkout ---------- */
async function openCheckout({ appointment, client } = {}) {
  let products = [];
  try { products = await db.get('ac_products', 'select=*&active=is.true&order=name'); } catch {}
  const st = { client: client ? { id: client.id, full_name: client.full_name, phone: client.phone } : appointment?.client_id ? { id: appointment.client_id, full_name: appointment.client_name, phone: appointment.client_phone } : null,
    items: [], discount: 0, discType: 'R$', pays: [], notes: '' };
  if (appointment) st.items.push({ k: uid(), kind: 'service', service_id: appointment.service_id, professional_id: appointment.professional_id, description: appointment.service_name, qty: 1, unit_price: +appointment.price || 0 });
  const s = sheet({ title: 'Checkout', wide: true, body: '<div id="co"></div>', foot: `<button class="btn" data-x>Cancelar</button><button class="btn gold" data-fin>Finalizar venda</button>` });
  const box = s.$('#co');
  const sub = () => st.items.reduce((a, i) => a + Math.round(i.qty * i.unit_price * 100) / 100, 0);
  const disc = () => Math.min(sub(), st.discType === '%' ? Math.round(sub() * st.discount) / 100 : +st.discount || 0);
  const total = () => Math.max(0, Math.round((sub() - disc()) * 100) / 100);
  const paid = () => st.pays.reduce((a, p) => a + (+p.amount || 0), 0);
  const draw = () => {
    box.innerHTML = `<div class="cols eq" style="gap:18px"><div>
      <div class="field"><label>Cliente</label><div data-cli></div></div>
      ${appointment ? `<div class="notice info" style="margin-bottom:12px">Vinculado ao agendamento de ${fmtDT(appointment.starts_at)} — ao finalizar ele será marcado como concluído.</div>` : ''}
      <div class="row between" style="margin:6px 0 10px"><span class="lbl">ITENS</span><div class="row" style="gap:6px"><button class="btn xs" data-add="service">${icon('scissors')} Serviço</button><button class="btn xs" data-add="product">${icon('package')} Produto</button></div></div>
      <div class="stack" style="gap:10px">${st.items.map((i) => `<div class="card" style="padding:12px" data-k="${i.k}">
        <div class="row" style="gap:8px">${i.kind === 'service'
          ? `<select class="input" data-f="service_id" style="min-height:40px"><option value="">Serviço…</option>${S.services.map((x) => `<option value="${x.id}" ${x.id === i.service_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`
          : `<select class="input" data-f="product_id" style="min-height:40px"><option value="">Produto…</option>${products.map((x) => `<option value="${x.id}" ${x.id === i.product_id ? 'selected' : ''}>${esc(x.name)} (${x.stock} em estoque)</option>`).join('')}</select>`}
          <button class="btn icon-btn sm ghost" data-rm title="Remover">${icon('trash')}</button></div>
        <div class="grid3" style="margin-top:8px">${i.kind === 'service' ? `<select class="input" data-f="professional_id" style="min-height:40px"><option value="">Profissional…</option>${activePros().map((p) => `<option value="${p.id}" ${p.id === i.professional_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : `<input class="input" type="number" min="1" step="1" data-f="qty" value="${i.qty}" style="min-height:40px" title="Quantidade">`}
          <input class="input" type="number" min="0" step="0.01" data-f="unit_price" value="${i.unit_price}" style="min-height:40px" title="Preço unitário">
          <div class="row" style="justify-content:flex-end;font-weight:700" class="num">${brl(i.qty * i.unit_price)}</div></div></div>`).join('') || '<p class="muted small">Adicione serviços ou produtos.</p>'}</div>
      <div class="field" style="margin-top:14px"><label>Observações</label><input class="input" data-notes value="${esc(st.notes)}"></div>
    </div><div>
      <div class="card" style="padding:16px"><div class="row between small"><span class="muted">Subtotal</span><b class="num">${brl(sub())}</b></div>
        <div class="row between small" style="margin-top:10px;gap:8px"><span class="muted">Desconto</span><div class="row" style="gap:6px"><div class="seg" style="padding:2px"><button data-dt="R$" class="${st.discType === 'R$' ? 'on' : ''}" style="height:28px;padding:0 10px">R$</button><button data-dt="%" class="${st.discType === '%' ? 'on' : ''}" style="height:28px;padding:0 10px">%</button></div><input class="input" type="number" min="0" step="0.01" data-disc value="${st.discount || ''}" style="width:96px;min-height:36px"></div></div>
        <div class="divider"></div><div class="row between"><span>Total</span><span class="display num" style="font-size:32px">${brl(total())}</span></div></div>
      <div class="row between" style="margin:16px 0 10px"><span class="lbl">PAGAMENTOS</span><span class="xs muted">Deixe em aberto para registrar como pendente</span></div>
      <div class="chips" style="margin-bottom:10px">${methods().map((m) => `<button class="chip" data-pm="${m}">${icon('plus').replace('<svg', '<svg style="width:13px;height:13px"')} ${esc(PAY[m] || m)}</button>`).join('')}</div>
      <div class="stack" style="gap:8px">${st.pays.map((p, i) => `<div class="row" style="gap:8px"><span class="grow small" style="font-weight:600">${esc(PAY[p.method] || p.method)}</span><input class="input" type="number" min="0" step="0.01" data-pa="${i}" value="${p.amount}" style="width:120px;min-height:40px"><button class="btn icon-btn sm ghost" data-prm="${i}">${icon('x')}</button></div>`).join('')}</div>
      ${(() => { const rest = Math.round((total() - paid()) * 100) / 100; const cash = st.pays.find((p) => p.method === 'dinheiro'); return `<div class="card" style="padding:14px;margin-top:12px">${rest > 0 ? `<div class="row between"><span class="muted small">Restante (ficará pendente)</span><b class="num" style="color:var(--warn)">${brl(rest)}</b></div>` : rest < 0 ? `<div class="row between"><span class="small">${cash ? 'Troco' : 'Excedente'}</span><b class="num" style="color:${cash ? 'var(--ok)' : 'var(--bad)'}">${brl(-rest)}</b></div>${cash ? '<div class="xs muted" style="margin-top:4px">O valor registrado em dinheiro será ajustado descontando o troco.</div>' : '<div class="xs" style="color:var(--bad)">Os pagamentos excedem o total.</div>'}` : `<div class="row between"><span class="small">Pagamento completo</span>${icon('check')}</div>`}</div>`; })()}
    </div></div>`;
    // cliente
    clientPicker($('[data-cli]', box), st.client, (c) => { st.client = c; });
    $$('[data-add]', box).forEach((b) => (b.onclick = () => { st.items.push({ k: uid(), kind: b.dataset.add, qty: 1, unit_price: 0, professional_id: b.dataset.add === 'service' ? (S.me?.staff?.professional_id || '') : null }); draw(); }));
    $$('[data-k]', box).forEach((card) => {
      const it = st.items.find((x) => x.k === card.dataset.k);
      $('[data-rm]', card).onclick = () => { st.items = st.items.filter((x) => x !== it); draw(); };
      $$('[data-f]', card).forEach((inp) => (inp.onchange = () => {
        const f = inp.dataset.f; it[f] = ['qty', 'unit_price'].includes(f) ? Math.max(f === 'qty' ? 1 : 0, +inp.value || 0) : inp.value;
        if (f === 'service_id') { const sv = svcById(inp.value); if (sv) { it.unit_price = sv.price_mode === 'consult' ? it.unit_price : +sv.price; it.description = sv.name; } }
        if (f === 'product_id') { const p = products.find((x) => x.id === inp.value); if (p) { it.unit_price = +p.price; it.description = p.name; } }
        draw();
      }));
    });
    const di = $('[data-disc]', box); di.onchange = () => { st.discount = Math.max(0, +di.value || 0); draw(); };
    $$('[data-dt]', box).forEach((b) => (b.onclick = () => { st.discType = b.dataset.dt; draw(); }));
    $$('[data-pm]', box).forEach((b) => (b.onclick = () => { const rest = Math.max(0, Math.round((total() - paid()) * 100) / 100); st.pays.push({ method: b.dataset.pm, amount: rest }); draw(); }));
    $$('[data-pa]', box).forEach((inp) => (inp.onchange = () => { st.pays[+inp.dataset.pa].amount = Math.max(0, +inp.value || 0); draw(); }));
    $$('[data-prm]', box).forEach((b) => (b.onclick = () => { st.pays.splice(+b.dataset.prm, 1); draw(); }));
    $('[data-notes]', box).onchange = (e) => (st.notes = e.target.value);
  };
  draw();
  s.$('[data-fin]').onclick = (e) => busy(e.currentTarget, async () => {
    if (!st.items.length) throw new Error('Adicione pelo menos um item.');
    if (st.items.some((i) => (i.kind === 'service' ? !i.service_id : !i.product_id))) throw new Error('Selecione o serviço/produto de todos os itens.');
    let pays = st.pays.filter((p) => +p.amount > 0).map((p) => ({ ...p, amount: Math.round(+p.amount * 100) / 100 }));
    let over = Math.round((pays.reduce((a, p) => a + p.amount, 0) - total()) * 100) / 100;
    if (over > 0) { const cash = pays.find((p) => p.method === 'dinheiro'); if (!cash || cash.amount < over) throw new Error('Os pagamentos excedem o total da venda.'); cash.amount = Math.round((cash.amount - over) * 100) / 100; cash.notes = `Recebido ${brl(cash.amount + over)}, troco ${brl(over)}`; pays = pays.filter((p) => p.amount > 0); }
    const rest = total() - pays.reduce((a, p) => a + p.amount, 0);
    if (rest > 0.009 && !(await confirmDlg('Venda com saldo pendente', `Ficará pendente ${brl(rest)}. Deseja registrar assim?`, { ok: 'Registrar' }))) return;
    const r = await db.rpc('ac_create_sale', { p: { client_id: st.client?.id || null, appointment_id: appointment?.id || null, discount: disc(), notes: st.notes || null,
      items: st.items.map((i) => ({ kind: i.kind, service_id: i.service_id || null, product_id: i.product_id || null, professional_id: i.professional_id || null, qty: i.qty, unit_price: i.unit_price })), payments: pays } });
    toast(`Venda #${r.number} registrada`); s.close(); openSale(r.id, () => render());
  });
}

function clientPicker(cbox, initial, onChange) {
  let client = initial;
  const drawC = () => {
    if (client) { cbox.innerHTML = `<div class="row" style="padding:8px 10px;border:1px solid var(--line-2);border-radius:14px">${avatar(client.full_name)}<div class="grow"><b>${esc(client.full_name)}</b><div class="xs muted">${esc(fmtPhone(client.phone))}</div></div><button type="button" class="btn xs" data-cx>Trocar</button></div>`; $('[data-cx]', cbox).onclick = () => { client = null; onChange(null); drawC(); }; return; }
    cbox.innerHTML = `<div class="search">${icon('search')}<input class="input" placeholder="Buscar cliente (opcional)" autocomplete="off" data-cs></div><div class="list" data-cres style="max-height:200px;overflow:auto"></div>`;
    const inp = $('[data-cs]', cbox), res = $('[data-cres]', cbox);
    inp.oninput = debounce(async () => {
      const q = safeQ(inp.value); if (q.length < 2) return (res.innerHTML = '');
      const dq = digits(q); const list = await db.get('ac_clients', `select=id,full_name,phone&${dq.length >= 3 ? `or=(full_name.ilike.*${enc(q)}*,phone.like.*${dq}*)` : `full_name=ilike.*${enc(q)}*`}&order=full_name&limit=8`).catch(() => []);
      res.innerHTML = list.map((c) => `<div class="li" data-c="${c.id}">${avatar(c.full_name)}<div class="grow"><div class="t">${esc(c.full_name)}</div><div class="s">${esc(fmtPhone(c.phone))}</div></div></div>`).join('') + `<div class="li" data-newc>${icon('plus')}<div class="grow t gold">Cadastrar "${esc(q)}"</div></div>`;
      $$('[data-c]', res).forEach((x) => (x.onclick = () => { client = list.find((c) => c.id === x.dataset.c); onChange(client); drawC(); }));
      $('[data-newc]', res).onclick = () => quickClient(dq.length >= 8 ? { phone: q } : { full_name: q }).then((c) => { if (c) { client = c; onChange(c); drawC(); } });
    }, 250);
  };
  drawC();
}

/* ---------- Recibo / detalhes da venda ---------- */
async function openSale(id, redraw) {
  const v = await db.one('ac_sales', `select=*,ac_clients(full_name,phone),ac_sale_items(*),ac_payments(*)&id=eq.${id}`).catch((e) => (fail(e), null));
  if (!v) return;
  const rest = Math.round((v.total - v.paid) * 100) / 100;
  const st = S.settings || {};
  const s = sheet({ title: `Venda #${v.number}`, body: `<div class="row between" style="margin-bottom:12px"><div><b>${esc(v.ac_clients?.full_name || 'Cliente avulso')}</b><div class="xs muted">${fmtDT(v.created_at)}</div></div>${pill(v.status, SALE_STATUS)}</div>
    <div class="card" style="padding:14px"><table class="table">${v.ac_sale_items.map((i) => `<tr><td>${esc(i.description)}${i.qty > 1 ? ` <span class="muted">× ${num(i.qty)}</span>` : ''}${i.professional_id ? `<div class="xs muted">${esc(proById(i.professional_id)?.name || '')}</div>` : ''}</td><td class="r num">${brl(i.total)}</td></tr>`).join('')}
      <tr><td class="muted">Subtotal</td><td class="r num">${brl(v.subtotal)}</td></tr>${+v.discount ? `<tr><td class="muted">Desconto</td><td class="r num">− ${brl(v.discount)}</td></tr>` : ''}<tr><td><b>Total</b></td><td class="r num"><b>${brl(v.total)}</b></td></tr></table></div>
    <h3 style="margin:16px 0 8px">Pagamentos</h3>${v.ac_payments.length ? `<div class="list">${v.ac_payments.map((p) => `<div class="li" style="cursor:default"><div class="grow"><div class="t small">${esc(PAY[p.method] || p.method)}</div><div class="s">${fmtDT(p.paid_at)}${p.notes ? ' · ' + esc(p.notes) : ''}</div></div><b class="num">${brl(p.amount)}</b></div>`).join('')}</div>` : '<p class="muted small">Nenhum pagamento registrado.</p>'}
    ${rest > 0 && v.status !== 'void' ? `<div class="notice" style="margin-top:12px">Saldo pendente: <b>${brl(rest)}</b></div>` : ''}
    ${v.status === 'void' ? `<div class="notice" style="margin-top:12px">Estornada em ${fmtDT(v.voided_at)}: ${esc(v.void_reason)}</div>` : ''}${v.notes ? `<p class="small muted">Obs.: ${esc(v.notes)}</p>` : ''}`,
    foot: `${v.status !== 'void' && can.manage() ? `<button class="btn danger icon-btn" data-void title="Estornar">${icon('ban')}</button>` : ''}<button class="btn" data-print>${icon('download')} Recibo</button>${v.ac_clients?.phone ? `<a class="btn" target="_blank" data-wa>${icon('chat')}</a>` : ''}${rest > 0 && v.status !== 'void' ? `<button class="btn gold" data-pay>Receber</button>` : ''}` });
  const receiptText = `*${st.business_name || 'Anderson Clarkson Concept'}*\nRecibo da venda #${v.number} — ${fmtDT(v.created_at)}\n\n${v.ac_sale_items.map((i) => `• ${i.description}${i.qty > 1 ? ' x' + num(i.qty) : ''}: ${brl(i.total)}`).join('\n')}\n${+v.discount ? `Desconto: -${brl(v.discount)}\n` : ''}*Total: ${brl(v.total)}*\nPago: ${brl(v.paid)}${rest > 0 ? `\nPendente: ${brl(rest)}` : ''}\n\nObrigado pela preferência! ✨`;
  const wa = s.$('[data-wa]'); if (wa) wa.href = waLink(v.ac_clients.phone, receiptText);
  s.$('[data-print]').onclick = () => printReceipt(v);
  const pay = s.$('[data-pay]'); if (pay) pay.onclick = () => {
    const p = sheet({ title: 'Receber pagamento', body: `<div class="field"><label>Forma de pagamento</label><select class="input" data-m>${methods().map((m) => `<option value="${m}">${esc(PAY[m] || m)}</option>`).join('')}</select></div><div class="field"><label>Valor (saldo ${brl(rest)})</label><input class="input" type="number" step="0.01" min="0.01" max="${rest}" value="${rest}" data-a></div>`, foot: `<button class="btn gold" data-ok>Registrar pagamento</button>` });
    p.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { await db.rpc('ac_add_payment', { p_sale: v.id, p_method: p.$('[data-m]').value, p_amount: +p.$('[data-a]').value }); toast('Pagamento registrado'); p.close(); s.close(); openSale(id, redraw); redraw?.(); });
  };
  const vo = s.$('[data-void]'); if (vo) vo.onclick = async () => { const r = await promptDlg('Estornar venda', 'Motivo do estorno', { ok: 'Estornar' }); if (!r) return; try { await db.rpc('ac_void_sale', { p_sale: v.id, p_reason: r }); toast('Venda estornada'); s.close(); redraw?.(); } catch (e) { fail(e); } };
}
function printReceipt(v) {
  const st = S.settings || {};
  const w = window.open('', '_blank', 'width=420,height=700'); if (!w) return toast('Permita pop-ups para imprimir o recibo.', 'err');
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo #${v.number}</title><style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:360px;margin:20px auto;color:#111;font-size:13px}img{width:190px;display:block;margin:0 auto 8px}h2{text-align:center;font-weight:500;margin:4px 0}td{padding:5px 0;border-bottom:1px dashed #ccc}.r{text-align:right}.c{text-align:center;color:#666}table{width:100%;border-collapse:collapse;margin:12px 0}</style></head><body>
    <img src="${new URL(LOGO_LIGHT, location.href).href}"><h2>${esc(st.business_name || 'Anderson Clarkson Concept')}</h2><div class="c">${esc(st.address || '')}${st.phone ? ' · ' + esc(fmtPhone(st.phone)) : ''}</div>
    <p><b>Recibo nº ${v.number}</b><br>${fmtDT(v.created_at)}<br>Cliente: ${esc(v.ac_clients?.full_name || 'Avulso')}</p>
    <table>${v.ac_sale_items.map((i) => `<tr><td>${esc(i.description)}${i.qty > 1 ? ' × ' + num(i.qty) : ''}</td><td class="r">${brl(i.total)}</td></tr>`).join('')}${+v.discount ? `<tr><td>Desconto</td><td class="r">− ${brl(v.discount)}</td></tr>` : ''}<tr><td><b>Total</b></td><td class="r"><b>${brl(v.total)}</b></td></tr>
    ${v.ac_payments.map((p) => `<tr><td>${esc(PAY[p.method] || p.method)}</td><td class="r">${brl(p.amount)}</td></tr>`).join('')}${v.total - v.paid > 0 ? `<tr><td>Pendente</td><td class="r">${brl(v.total - v.paid)}</td></tr>` : ''}</table>
    <p class="c">Documento sem valor fiscal.<br>Obrigado pela preferência!</p><script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
  w.document.close();
}

/* ---------- Caixa (fechamento diário) ---------- */
async function cashTab(box) {
  VD.cashDate ||= todayISO();
  const d = VD.cashDate; const from = toTs(d, '00:00'), to = toTs(addDays(d, 1), '00:00');
  const [pays, exps, closing] = await Promise.all([
    db.get('ac_payments', `select=*,ac_sales!inner(number,status)&paid_at=gte.${enc(from)}&paid_at=lt.${enc(to)}&ac_sales.status=neq.void&order=paid_at`),
    can.manage() ? db.get('ac_expenses', `select=*&expense_date=eq.${d}`) : Promise.resolve([]),
    db.one('ac_cash_closings', `select=*&closing_date=eq.${d}`),
  ]);
  const byM = {}; pays.forEach((p) => (byM[p.method] = (byM[p.method] || 0) + +p.amount));
  const inTotal = pays.reduce((a, p) => a + +p.amount, 0), outTotal = exps.reduce((a, e) => a + +e.amount, 0);
  const cashOut = exps.filter((e) => e.method === 'dinheiro').reduce((a, e) => a + +e.amount, 0);
  const expectedCash = (byM.dinheiro || 0) - cashOut;
  box.innerHTML = `<div class="row between wrap" style="gap:10px;margin-bottom:14px"><div class="row"><button class="btn icon-btn sm" data-p>${icon('left')}</button><input class="input" type="date" value="${d}" data-d style="width:170px;min-height:40px"><button class="btn icon-btn sm" data-n>${icon('right')}</button></div>
    ${closing ? `<span class="pill" style="color:var(--ok)">Caixa fechado</span>` : `<button class="btn gold" data-close>${icon('lock')} Fechar caixa</button>`}</div>
    <div class="kpis" style="margin-bottom:14px"><div class="card kpi"><div class="k">Entradas</div><div class="v" style="color:var(--ok)">${brl(inTotal)}</div><div class="d">${pays.length} pagamento(s)</div></div>
      ${can.manage() ? `<div class="card kpi"><div class="k">Saídas</div><div class="v" style="color:var(--bad)">${brl(outTotal)}</div><div class="d">${exps.length} despesa(s)</div></div><div class="card kpi"><div class="k">Saldo do dia</div><div class="v">${brl(inTotal - outTotal)}</div></div>` : ''}
      <div class="card kpi"><div class="k">Dinheiro esperado na gaveta</div><div class="v">${brl(expectedCash)}</div></div></div>
    <div class="cols eq"><div class="card"><h3 style="margin-bottom:10px">Entradas por forma</h3>${Object.keys(byM).length ? donut(Object.entries(byM).map(([k, v]) => ({ l: PAY[k] || k, v, f: brl(v) }))) : '<p class="muted small">Nenhum recebimento neste dia.</p>'}</div>
    <div class="card"><h3 style="margin-bottom:10px">Movimentos</h3><div class="list" style="max-height:360px;overflow:auto">${pays.map((p) => `<div class="li" style="cursor:default"><span class="pill" style="color:var(--ok)">+</span><div class="grow"><div class="t small">Venda #${p.ac_sales.number} · ${esc(PAY[p.method] || p.method)}</div><div class="s">${timeOf(p.paid_at)}</div></div><b class="num">${brl(p.amount)}</b></div>`).join('')}${exps.map((e) => `<div class="li" style="cursor:default"><span class="pill" style="color:var(--bad)">−</span><div class="grow"><div class="t small">${esc(e.description)}</div><div class="s">${esc(e.category || '')} ${e.method ? '· ' + esc(PAY[e.method] || e.method) : ''}</div></div><b class="num">${brl(e.amount)}</b></div>`).join('') || '<p class="muted small">Sem movimentos.</p>'}</div></div></div>
    ${closing ? `<div class="card" style="margin-top:14px"><h3>Fechamento registrado</h3><p class="small muted">Contado em dinheiro: <b>${brl(closing.counted)}</b> · Diferença: <b style="color:${+closing.difference === 0 ? 'var(--ok)' : 'var(--warn)'}">${brl(closing.difference)}</b>${closing.notes ? ' · ' + esc(closing.notes) : ''}</p></div>` : ''}`;
  $('[data-p]', box).onclick = () => { VD.cashDate = addDays(d, -1); cashTab(box); };
  $('[data-n]', box).onclick = () => { VD.cashDate = addDays(d, 1); cashTab(box); };
  $('[data-d]', box).onchange = (e) => { if (e.target.value) { VD.cashDate = e.target.value; cashTab(box); } };
  const cl = $('[data-close]', box); if (cl) cl.onclick = () => {
    const s = sheet({ title: `Fechar caixa · ${fmtDate(d)}`, body: `<p class="muted small">Esperado em dinheiro: <b>${brl(expectedCash)}</b></p><div class="field"><label>Valor contado em dinheiro</label><input class="input" type="number" step="0.01" data-c value="${expectedCash.toFixed(2)}"></div><div class="field"><label>Observações</label><input class="input" data-o></div>`, foot: `<button class="btn gold" data-ok>Confirmar fechamento</button>` });
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { const counted = +s.$('[data-c]').value || 0; await db.insert('ac_cash_closings', { closing_date: d, expected: { ...byM, total: inTotal, expenses: outTotal, cash_expected: expectedCash }, counted, difference: Math.round((counted - expectedCash) * 100) / 100, notes: s.$('[data-o]').value || null }); toast('Caixa fechado'); s.close(); cashTab(box); });
  };
}

/* ---------- Despesas ---------- */
async function expensesTab(box) {
  const pp = periodPicker(VD.per, () => expensesTab(box)); const [from, to] = periodRange(VD.per.p, VD.per);
  const list = await db.get('ac_expenses', `select=*&expense_date=gte.${from}&expense_date=lte.${to}&order=expense_date.desc,created_at.desc`);
  const total = list.reduce((a, e) => a + +e.amount, 0);
  const byCat = {}; list.forEach((e) => (byCat[e.category || 'Outros'] = (byCat[e.category || 'Outros'] || 0) + +e.amount));
  box.innerHTML = `<div class="row between wrap" style="gap:10px;margin-bottom:12px">${pp.html}<button class="btn gold" data-new>${icon('plus')} Despesa</button></div>
    <div class="cols"><div class="card" style="padding:6px 12px">${list.length ? `<div class="list">${list.map((e) => `<div class="li" data-e="${e.id}"><div class="grow"><div class="t">${esc(e.description)}</div><div class="s">${fmtDate(e.expense_date)} · ${esc(e.category || 'Outros')}${e.method ? ' · ' + esc(PAY[e.method] || e.method) : ''}</div></div><b class="num">${brl(e.amount)}</b></div>`).join('')}</div>` : emptyState('wallet', 'Nenhuma despesa', 'Registre aluguel, produtos, contas e outras saídas.')}</div>
    <div class="card"><div class="k muted small">Total no período</div><div class="display num">${brl(total)}</div><div class="divider"></div>${Object.keys(byCat).length ? donut(Object.entries(byCat).map(([l, v]) => ({ l, v, f: brl(v) }))) : ''}</div></div>`;
  pp.bind(box);
  const edit = (e = {}) => { const s = sheet({ title: e.id ? 'Editar despesa' : 'Nova despesa', body: `<form id="ef"><div class="field"><label>Descrição</label><input class="input" name="description" required value="${esc(e.description || '')}"></div>
      <div class="grid2"><div class="field"><label>Valor (R$)</label><input class="input" type="number" step="0.01" min="0.01" name="amount" required value="${e.amount || ''}"></div><div class="field"><label>Data</label><input class="input" type="date" name="expense_date" value="${e.expense_date || todayISO()}"></div></div>
      <div class="grid2"><div class="field"><label>Categoria</label><input class="input" name="category" list="expcats" value="${esc(e.category || '')}"><datalist id="expcats">${['Aluguel', 'Produtos', 'Energia', 'Água', 'Internet', 'Salários', 'Comissões', 'Marketing', 'Manutenção', 'Impostos', 'Outros'].map((c) => `<option>${c}</option>`).join('')}</datalist></div>
      <div class="field"><label>Forma</label><select class="input" name="method"><option value="">—</option>${methods().map((m) => `<option value="${m}" ${m === e.method ? 'selected' : ''}>${esc(PAY[m] || m)}</option>`).join('')}</select></div></div></form>`,
    foot: `${e.id ? `<button class="btn danger icon-btn" data-del>${icon('trash')}</button>` : ''}<button class="btn gold" data-ok>Salvar</button>` });
    s.$('[data-ok]').onclick = (ev) => busy(ev.currentTarget, async () => { const d = formData(s.$('#ef')); if (!d.description || !(+d.amount > 0)) throw new Error('Informe descrição e valor.'); const row = { description: d.description, amount: +d.amount, expense_date: d.expense_date, category: d.category || null, method: d.method || null }; if (e.id) await db.update('ac_expenses', `id=eq.${e.id}`, row); else await db.insert('ac_expenses', row); toast('Despesa salva'); s.close(); expensesTab(box); });
    const del = s.$('[data-del]'); if (del) del.onclick = () => busy(del, async () => { if (!(await confirmDlg('Excluir despesa', 'Confirmar exclusão?', { ok: 'Excluir', danger: true }))) return; await db.del('ac_expenses', `id=eq.${e.id}`); s.close(); expensesTab(box); });
  };
  $('[data-new]', box).onclick = () => edit();
  $$('[data-e]', box).forEach((x) => (x.onclick = () => edit(list.find((e) => e.id === x.dataset.e))));
}

/* ---------- Comissões ---------- */
async function commissionsTab(box) {
  const pp = periodPicker(VD.per, () => commissionsTab(box)); const [from, to] = periodRange(VD.per.p, VD.per);
  const list = await db.get('ac_commissions', `select=*,ac_sale_items(description,total,ac_sales(number,created_at,status))&created_at=gte.${enc(toTs(from, '00:00'))}&created_at=lt.${enc(toTs(addDays(to, 1), '00:00'))}&order=created_at.desc`);
  const by = {}; list.forEach((c) => { const k = c.professional_id; (by[k] ||= { open: 0, paid: 0, items: [] }); by[k][c.status] += +c.amount; by[k].items.push(c); });
  box.innerHTML = `<div class="row between wrap" style="margin-bottom:12px">${pp.html}<a class="btn sm" href="#/equipe">Definir % de comissão</a></div>` + (Object.keys(by).length ? `<div class="stack">${Object.entries(by).map(([pid, v]) => `<div class="card"><div class="row between"><div class="row">${avatar(proById(pid)?.name)}<div><b>${esc(proById(pid)?.name || '—')}</b><div class="xs muted">${proById(pid)?.commission_pct || 0}% de comissão</div></div></div><div style="text-align:right"><div class="small">A pagar <b class="num" style="color:var(--warn)">${brl(v.open)}</b></div><div class="xs muted">Pago ${brl(v.paid)}</div></div></div>
      <div class="list" style="margin-top:10px">${v.items.map((c) => `<div class="li" style="cursor:default"><div class="grow"><div class="t small">${esc(c.ac_sale_items?.description)} · venda #${c.ac_sale_items?.ac_sales?.number}</div><div class="s">${fmtDT(c.created_at)} · ${c.pct}% de ${brl(c.ac_sale_items?.total)}</div></div><b class="num">${brl(c.amount)}</b>${pill(c.status === 'paid' ? 'paid' : 'pending', { paid: 'Pago', pending: 'Aberto' })}</div>`).join('')}</div>
      ${v.open > 0 ? `<button class="btn gold sm" style="margin-top:10px" data-pay="${pid}">Marcar ${brl(v.open)} como pago</button>` : ''}</div>`).join('')}</div>` : `<div class="card">${emptyState('wallet', 'Sem comissões no período', 'Comissões são geradas automaticamente nas vendas de serviços de profissionais com % definido.')}</div>`);
  pp.bind(box);
  $$('[data-pay]', box).forEach((b) => (b.onclick = () => busy(b, async () => { if (!(await confirmDlg('Pagar comissões', 'Marcar todas as comissões em aberto deste profissional no período como pagas?', { ok: 'Confirmar' }))) return; const ids = by[b.dataset.pay].items.filter((c) => c.status === 'open').map((c) => c.id); await db.update('ac_commissions', `id=in.(${ids.join(',')})`, { status: 'paid', paid_at: new Date().toISOString() }); toast('Comissões marcadas como pagas'); commissionsTab(box); })));
}

/* ---------- Produtos ---------- */
async function productsTab(box) {
  const list = await db.get('ac_products', 'select=*&order=active.desc,name');
  box.innerHTML = `<div class="row between" style="margin-bottom:12px"><span class="muted small">${list.length} produto(s)</span><button class="btn gold" data-new>${icon('plus')} Produto</button></div><div class="card" style="padding:6px 12px">${list.length ? `<div class="list">${list.map((p) => `<div class="li" data-p="${p.id}"><div class="avatar" style="width:38px;height:38px">${icon('package')}</div><div class="grow"><div class="t">${esc(p.name)} ${p.active ? '' : '<span class="muted xs">(inativo)</span>'}</div><div class="s">${p.sku ? esc(p.sku) + ' · ' : ''}estoque ${p.stock}${p.stock <= 2 ? ' ⚠️' : ''}</div></div><b class="num">${brl(p.price)}</b></div>`).join('')}</div>` : emptyState('package', 'Nenhum produto', 'Cadastre produtos para vender no checkout.')}</div>`;
  const edit = (p = {}) => { const s = sheet({ title: p.id ? 'Editar produto' : 'Novo produto', body: `<form id="pf"><div class="field"><label>Nome</label><input class="input" name="name" required value="${esc(p.name || '')}"></div><div class="grid2"><div class="field"><label>Preço de venda</label><input class="input" type="number" step="0.01" min="0" name="price" value="${p.price ?? ''}" required></div><div class="field"><label>Custo</label><input class="input" type="number" step="0.01" min="0" name="cost" value="${p.cost ?? ''}"></div></div><div class="grid2"><div class="field"><label>Estoque</label><input class="input" type="number" step="1" name="stock" value="${p.stock ?? 0}"></div><div class="field"><label>Código / SKU</label><input class="input" name="sku" value="${esc(p.sku || '')}"></div></div><label class="check"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}><span>Ativo</span></label></form>`, foot: `<button class="btn gold" data-ok>Salvar</button>` });
    s.$('[data-ok]').onclick = (e) => busy(e.currentTarget, async () => { const d = formData(s.$('#pf')); if (!d.name) throw new Error('Informe o nome.'); const row = { name: d.name, price: +d.price || 0, cost: +d.cost || 0, stock: parseInt(d.stock) || 0, sku: d.sku || null, active: d.active }; if (p.id) await db.update('ac_products', `id=eq.${p.id}`, row); else await db.insert('ac_products', row); toast('Produto salvo'); s.close(); productsTab(box); }); };
  $('[data-new]', box).onclick = () => edit();
  $$('[data-p]', box).forEach((x) => (x.onclick = () => edit(list.find((p) => p.id === x.dataset.p))));
}
