/* ANDERSON CLARKSON CONCEPT — página pública e agendamento online */
let PUB = null;
async function loadPublic() { PUB = await db.rpc('ac_public_profile'); return PUB; }

route('/agendar', async ({ query }) => {
  document.body.innerHTML = `<div class="pub"><div class="hero nocover"><div class="inner">${brandLogo()}</div></div><div class="pub-sec">${skeleton(5, 70)}</div></div>`;
  try { await loadPublic(); } catch (e) { document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card">${emptyState('ban', 'Página indisponível', e.message, '<button class="btn gold" onclick="location.reload()">Tentar de novo</button>')}</div></div>`; return; }
  const B = PUB.business || {}; const rating = PUB.rating || {};
  const cats = [...new Set(PUB.services.map((s) => s.category || 'Serviços'))];
  let tab = 'servicos';
  const hoursHtml = () => {
    const h = B.business_hours || {}; const keys = Object.keys(h);
    if (!keys.length) return '<p class="muted small">Horários a definir.</p>';
    return `<table class="table">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<tr><td>${WDL[d]}</td><td class="r ${h[d] ? '' : 'muted'}">${esc(h[d] || 'Fechado')}</td></tr>`).join('')}</table>`;
  };
  const draw = () => {
    document.body.innerHTML = `<div class="pub page-enter">
      <section class="hero ${B.cover_url ? '' : 'nocover'}">${B.cover_url ? `<div class="bg" style="background-image:url('${esc(B.cover_url)}')"></div>` : ''}
        <div class="inner">${B.logo_url ? `<img class="logo" src="${esc(B.logo_url)}" alt="${esc(B.name)}">` : brandLogo()}
          ${B.tagline ? `<span class="eyebrow">${esc(B.tagline)}</span>` : ''}
          ${rating.count ? `<div class="row small">${stars(rating.avg)} <b>${num(rating.avg, 1)}</b><span class="muted">(${rating.count} avaliações)</span></div>` : ''}
          <div class="row wrap" style="justify-content:center;margin-top:6px">
            ${B.whatsapp ? `<a class="btn sm" href="${waLink(B.whatsapp, 'Olá! Vim pelo link de agendamento.')}" target="_blank" rel="noopener">${icon('chat')} WhatsApp</a>` : ''}
            ${B.instagram ? `<a class="btn sm" href="https://instagram.com/${esc(B.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">${icon('insta')} Instagram</a>` : ''}
            <button class="btn sm" data-share>${icon('share')} Compartilhar</button>
            ${themeBtn('sm')}<a class="btn sm ghost" href="#/login" title="Área do salão">${icon('lock')}</a>
          </div></div></section>
      ${!B.online_booking_enabled ? '<div class="pub-sec"><div class="notice">O agendamento online está temporariamente pausado. Fale com o salão pelo WhatsApp.</div></div>' : ''}
      <div class="pub-sec"><div class="tabs">${[['servicos', 'Serviços'], ['avaliacoes', 'Avaliações'], ['portfolio', 'Portfólio'], ['detalhes', 'Detalhes']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div id="tabc"></div></div>
      ${B.online_booking_enabled && PUB.services.length ? `<div class="sticky-cta"><div class="inner"><div class="grow"><div class="small" style="font-weight:700">${esc(B.name)}</div><div class="xs muted">Escolha serviço, profissional e horário</div></div><button class="btn gold lg" data-book>AGENDAR HORÁRIO</button></div></div>` : ''}
    </div>`;
    $$('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; $$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); drawTab(); }));
    $('[data-share]').onclick = () => share(`Agende seu horário no ${B.name}`, publicBookingUrl());
    const bk = $('[data-book]'); if (bk) bk.onclick = () => openBooking({});
    drawTab();
    if (query.servico) { const s = PUB.services.find((x) => x.id === query.servico); if (s) openBooking({ service: s }); }
  };
  const drawTab = () => {
    const c = $('#tabc');
    if (tab === 'servicos') {
      c.innerHTML = PUB.services.length ? cats.map((cat) => `<h3 class="eyebrow" style="margin:18px 0 10px">${esc(cat)}</h3>` + PUB.services.filter((s) => (s.category || 'Serviços') === cat).map((s) => `
        <div class="svc" data-svc="${s.id}"><div class="grow"><div style="font-weight:700">${esc(s.name)}</div><div class="xs muted">${icon('clock', '').replace('<svg', '<svg style="width:12px;height:12px;vertical-align:-2px"')} ${hm(s.duration_min)}${s.description ? ' · ' + esc(s.description) : ''}</div></div>
        <div class="p">${esc(priceLabel(s))}</div><button class="btn sm">Agendar</button></div>`).join('')).join('')
        : emptyState('scissors', 'Serviços em breve', 'O salão ainda está cadastrando os serviços disponíveis online.');
      $$('[data-svc]', c).forEach((el) => (el.onclick = () => B.online_booking_enabled && openBooking({ service: PUB.services.find((s) => s.id === el.dataset.svc) })));
    } else if (tab === 'avaliacoes') {
      c.innerHTML = PUB.reviews.length ? `<div class="card" style="margin-bottom:12px;text-align:center"><div class="display">${num(rating.avg, 1)}</div>${stars(rating.avg)}<div class="xs muted">${rating.count} avaliações de atendimentos concluídos</div></div>` +
        PUB.reviews.map((r) => `<div class="card" style="margin-bottom:10px"><div class="row between"><b>${esc(r.author)}</b>${stars(r.rating)}</div>${r.comment ? `<p style="margin:8px 0 0">${esc(r.comment)}</p>` : ''}<div class="xs faint" style="margin-top:6px">${fmtDate(isoDateOf(r.date), { year: true })}${r.professional ? ' · ' + esc(r.professional) : ''}</div>${r.reply ? `<div class="notice info" style="margin-top:10px"><b>Resposta do salão:</b> ${esc(r.reply)}</div>` : ''}</div>`).join('')
        : emptyState('star', 'Sem avaliações ainda', 'As avaliações aparecem aqui após atendimentos concluídos.');
    } else if (tab === 'portfolio') {
      c.innerHTML = PUB.portfolio.length ? `<div class="gallery">${PUB.portfolio.map((p) => `<div class="g" data-img="${esc(p.image_url)}" data-d="${esc(p.description || '')}"><img src="${esc(p.image_url)}" alt="${esc(p.description || 'Trabalho')}" loading="lazy"></div>`).join('')}</div>`
        : emptyState('image', 'Portfólio em construção', 'Em breve, fotos dos nossos trabalhos.');
      $$('[data-img]', c).forEach((g) => (g.onclick = () => sheet({ title: 'Portfólio', body: `<img src="${g.dataset.img}" style="border-radius:18px;width:100%">${g.dataset.d ? `<p class="muted">${esc(g.dataset.d)}</p>` : ''}` })));
    } else {
      c.innerHTML = `<div class="stack">
        ${B.description ? `<div class="card"><h3 style="margin-bottom:8px">Sobre</h3><p class="muted" style="margin:0;white-space:pre-line">${esc(B.description)}</p></div>` : ''}
        <div class="card"><h3 style="margin-bottom:8px">Horário de funcionamento</h3>${hoursHtml()}</div>
        <div class="card stack" style="gap:10px"><h3>Contato</h3>
          ${B.address ? `<a class="row" href="https://maps.google.com/?q=${enc(B.address + ' ' + (B.city || ''))}" target="_blank" rel="noopener">${icon('pin')} <span>${esc(B.address)}${B.city ? ', ' + esc(B.city) : ''}</span></a>` : ''}
          ${B.phone ? `<a class="row" href="tel:${digits(B.phone)}">${icon('phone')} <span>${esc(fmtPhone(B.phone))}</span></a>` : ''}
          ${B.whatsapp ? `<a class="row" href="${waLink(B.whatsapp, 'Olá!')}" target="_blank" rel="noopener">${icon('chat')} <span>WhatsApp ${esc(fmtPhone(B.whatsapp))}</span></a>` : ''}
          ${B.instagram ? `<a class="row" href="https://instagram.com/${esc(B.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">${icon('insta')} <span>${esc(B.instagram)}</span></a>` : ''}
          ${!B.address && !B.phone && !B.whatsapp && !B.instagram ? '<p class="muted small" style="margin:0">Informações de contato em breve.</p>' : ''}
        </div>
        <div class="card"><h3 style="margin-bottom:10px">Equipe</h3><div class="row wrap" style="gap:16px">${PUB.professionals.map((p) => `<div class="row">${avatar(p.name, p.photo_url)}<div><b>${esc(p.name)}</b>${p.specialties ? `<div class="xs muted">${esc(p.specialties)}</div>` : ''}</div></div>`).join('')}</div></div>
      </div>`;
    }
  };
  draw();
}, { public: true, title: 'Agendar horário' });

/* Fluxo de reserva: serviço → profissional → data → horário → dados → confirmação */
function openBooking(init) {
  const b = { service: init.service || null, pro: undefined, date: null, slot: null, days: null, slots: null };
  const s = sheet({ title: 'Agendar horário', body: '<div id="bk"></div>', wide: false });
  const box = s.$('#bk');
  const step = () => (!b.service ? 0 : b.pro === undefined ? 1 : !b.slot ? 2 : 3);
  const head = () => `<div class="steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= step() ? 'on' : ''}"></i>`).join('')}</div>`;
  const summary = () => b.service ? `<div class="card" style="padding:14px;margin:12px 0"><div class="row between"><div><div style="font-weight:700">${esc(b.service.name)}</div><div class="xs muted">${hm(b.service.duration_min)} · ${esc(priceLabel(b.service))}</div></div><button class="btn xs" data-chg="svc">Trocar</button></div>
      ${b.pro !== undefined ? `<div class="divider" style="margin:10px 0"></div><div class="row between"><div class="small">${b.pro ? esc(PUB.professionals.find((p) => p.id === b.pro)?.name) : 'Qualquer profissional disponível'}</div><button class="btn xs" data-chg="pro">Trocar</button></div>` : ''}
      ${b.slot ? `<div class="divider" style="margin:10px 0"></div><div class="row between"><div class="small gold">${fmtDate(b.date, { long: true })} às ${timeOf(b.slot.starts_at)}</div><button class="btn xs" data-chg="time">Trocar</button></div>` : ''}</div>` : '';
  const bind = () => {
    $$('[data-chg]', box).forEach((x) => (x.onclick = () => { const k = x.dataset.chg; if (k === 'svc') Object.assign(b, { service: null, pro: undefined, slot: null, days: null }); if (k === 'pro') Object.assign(b, { pro: undefined, slot: null, days: null }); if (k === 'time') b.slot = null; draw(); }));
  };
  const draw = async () => {
    const st = step();
    if (st === 0) {
      box.innerHTML = head() + `<p class="muted small">Escolha o serviço</p>` + PUB.services.map((x) => `<div class="svc" data-s="${x.id}"><div class="grow"><b>${esc(x.name)}</b><div class="xs muted">${hm(x.duration_min)}</div></div><div class="p">${esc(priceLabel(x))}</div></div>`).join('');
      $$('[data-s]', box).forEach((el) => (el.onclick = () => { b.service = PUB.services.find((x) => x.id === el.dataset.s); draw(); }));
    } else if (st === 1) {
      const pros = PUB.professionals.filter((p) => (b.service.professionals || []).includes(p.id));
      if (pros.length === 1) { b.pro = pros[0].id; return draw(); }
      box.innerHTML = head() + summary() + `<p class="muted small">Com quem você prefere?</p>` + (pros.length ? `<div class="pro-pick"><button data-p=""><div class="avatar">${icon('sparkle')}</div><span>Qualquer profissional</span></button>${pros.map((p) => `<button data-p="${p.id}">${avatar(p.name, p.photo_url)}<span>${esc(p.name)}</span></button>`).join('')}</div>` : emptyState('team', 'Sem profissionais', 'Nenhum profissional atende este serviço online no momento.'));
      $$('[data-p]', box).forEach((el) => (el.onclick = () => { b.pro = el.dataset.p || null; draw(); }));
      bind();
    } else if (st === 2) {
      box.innerHTML = head() + summary() + `<p class="muted small">Escolha o dia</p><div class="days" id="days">${Array.from({ length: 8 }, () => '<div class="sk" style="width:62px;height:78px;flex:none;border-radius:18px"></div>').join('')}</div><div id="times" style="margin-top:12px"></div>`;
      bind();
      try {
        if (!b.days) b.days = await db.rpc('ac_available_days', { p_service: b.service.id, p_professional: b.pro, p_from: todayISO(), p_days: Math.min(PUB.business.booking_window_days || 31, 45) });
      } catch (e) { return ($('#days', box).innerHTML = `<div class="notice">${esc(e.message)}</div>`); }
      const avail = b.days.filter((d) => d.slots > 0);
      if (!avail.length) { $('#days', box).outerHTML = emptyState('calendar', 'Sem horários livres', 'Não há horários disponíveis nos próximos dias. Fale com o salão pelo WhatsApp.', PUB.business.whatsapp ? `<a class="btn gold" href="${waLink(PUB.business.whatsapp, `Olá! Gostaria de agendar ${b.service.name}.`)}" target="_blank">${icon('chat')} Chamar no WhatsApp</a>` : ''); return; }
      if (!b.date || !avail.some((d) => d.day === b.date)) b.date = avail[0].day;
      $('#days', box).innerHTML = b.days.map((d) => { const [, m, dd] = d.day.split('-'); return `<button class="${d.slots ? '' : 'dis'} ${d.day === b.date ? 'on' : ''}" data-d="${d.day}"><span class="w">${WD[dow(d.day)]}</span><span class="d">${+dd}</span><span class="m">${MO[+m - 1]}</span></button>`; }).join('');
      $$('[data-d]', box).forEach((el) => (el.onclick = () => { b.date = el.dataset.d; $$('[data-d]', box).forEach((x) => x.classList.toggle('on', x === el)); loadTimes(); }));
      $('[data-d].on', box)?.scrollIntoView({ inline: 'center', block: 'nearest' });
      loadTimes();
    } else {
      box.innerHTML = head() + summary() + `<form id="bf">
        <div class="field"><label>Nome completo</label><input class="input" name="name" required minlength="3" autocomplete="name"></div>
        <div class="field"><label>Celular / WhatsApp</label><input class="input" name="phone" required inputmode="tel" autocomplete="tel" placeholder="(31) 99999-9999"></div>
        <div class="field"><label>E-mail (opcional)</label><input class="input" type="email" name="email" autocomplete="email"></div>
        <div class="field"><label>Observações (opcional)</label><textarea class="input" name="notes" maxlength="500" placeholder="Ex.: comprimento do cabelo, referência…"></textarea></div>
        <label class="check"><input type="checkbox" name="consent"><span class="small muted">Aceito receber mensagens do salão (lembretes e novidades) pelo WhatsApp. Posso cancelar quando quiser.</span></label>
        <button class="btn gold block lg">Confirmar agendamento</button>
        <p class="xs faint" style="text-align:center;margin-top:10px">Seus dados são usados apenas para o agendamento, conforme a LGPD.</p></form>`;
      bind();
      const f = $('#bf', box); try { const saved = JSON.parse(localStorage.getItem('ac.client') || 'null'); if (saved) { f.name.value = saved.name || ''; f.phone.value = saved.phone || ''; f.email.value = saved.email || ''; } } catch {}
      f.phone.oninput = () => { const d = digits(f.phone.value).slice(0, 11); f.phone.value = d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; };
      f.onsubmit = (e) => { e.preventDefault(); const d = formData(f);
        if (digits(d.phone).length < 10) return toast('Informe o celular com DDD.', 'err');
        busy(f.querySelector('button'), async () => {
          try {
            const r = await db.rpc('ac_public_book', { p_service: b.service.id, p_professional: b.slot.professional_id || b.pro, p_starts_at: b.slot.starts_at, p_name: d.name, p_phone: d.phone, p_email: d.email || null, p_notes: d.notes || null, p_consent: !!d.consent });
            try { localStorage.setItem('ac.client', JSON.stringify({ name: d.name, phone: d.phone, email: d.email })); } catch {}
            s.close(); go('/r/' + r.token + '?novo=1');
          } catch (err) { if (/disponível|reservado/i.test(err.message)) { toast(err.message, 'err', 5000); b.slot = null; b.days = null; draw(); } else throw err; }
        });
      };
    }
  };
  const loadTimes = async () => {
    const t = $('#times', box); t.innerHTML = `<div class="times">${Array.from({ length: 8 }, () => '<div class="sk" style="height:44px"></div>').join('')}</div>`;
    try {
      const list = await db.rpc('ac_available_slots', { p_service: b.service.id, p_professional: b.pro, p_date: b.date });
      const uniq = []; const seen = new Set(); list.forEach((x) => { if (!seen.has(x.starts_at)) { seen.add(x.starts_at); uniq.push(x); } });
      const groups = { Manhã: [], Tarde: [], Noite: [] };
      uniq.forEach((x) => { const m = minutesOf(x.starts_at); (m < 720 ? groups.Manhã : m < 1080 ? groups.Tarde : groups.Noite).push(x); });
      t.innerHTML = uniq.length ? Object.entries(groups).filter(([, v]) => v.length).map(([k, v]) => `<p class="xs muted" style="margin:12px 0 8px;letter-spacing:.1em;text-transform:uppercase">${k}</p><div class="times">${v.map((x) => `<button data-t="${x.starts_at}">${timeOf(x.starts_at)}</button>`).join('')}</div>`).join('') : '<p class="muted small">Sem horários neste dia.</p>';
      $$('[data-t]', t).forEach((el) => (el.onclick = () => { const cands = list.filter((x) => x.starts_at === el.dataset.t); b.slot = { starts_at: el.dataset.t, professional_id: b.pro || null, n: cands.length }; draw(); }));
    } catch (e) { t.innerHTML = `<div class="notice">${esc(e.message)}</div>`; }
  };
  draw();
}

/* Página da reserva (confirmação, cancelamento, avaliação) */
route('/r', async ({ parts, query }) => {
  const token = parts[1];
  document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card" id="rc">${skeleton(4, 50)}</div></div>`;
  let a; try { a = await db.rpc('ac_public_appointment', { p_token: token }); } catch (e) { a = null; }
  const c = $('#rc');
  if (!a) { c.innerHTML = emptyState('ban', 'Agendamento não encontrado', 'Verifique o link recebido.', '<a class="btn gold" href="#/agendar">Agendar horário</a>'); return; }
  const start = a.starts_at, end = a.ends_at;
  const gfmt = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(a.service + ' — ' + a.business)}&dates=${gfmt(start)}/${gfmt(end)}&details=${enc('Profissional: ' + a.professional)}&location=${enc(a.address || '')}`;
  const isNew = query.novo === '1';
  c.innerHTML = `<div class="page-enter" style="text-align:center">
    ${isNew ? `<div class="success-ic">${icon('check')}</div><h2 class="serif" style="font-size:30px">${a.status === 'confirmed' ? 'Agendamento confirmado!' : 'Solicitação enviada!'}</h2><p class="muted small">${a.status === 'confirmed' ? 'Seu horário está garantido.' : 'O salão vai confirmar seu horário em breve.'}</p>`
      : `${brandLogo('', 'width:200px;margin:0 auto 10px')}<h2 class="serif" style="font-size:28px">Seu agendamento</h2>`}
    <div class="card" style="text-align:left;margin:18px 0">
      <div class="row between"><b>${esc(a.service)}</b>${pill(a.status)}</div>
      <div class="divider"></div>
      <div class="stack small" style="gap:8px"><div class="row">${icon('calendar')} ${fmtDate(isoDateOf(start), { long: true })}</div>
      <div class="row">${icon('clock')} ${timeOf(start)} – ${timeOf(end)}</div><div class="row">${icon('team')} ${esc(a.professional)}</div>
      ${a.address ? `<div class="row">${icon('pin')} ${esc(a.address)}</div>` : ''}</div></div>
    ${['requested', 'confirmed'].includes(a.status) ? `<div class="stack" style="gap:10px"><a class="btn block" href="${gcal}" target="_blank" rel="noopener">${icon('google')} Adicionar ao Google Agenda</a>
      <button class="btn block" data-ics>${icon('download')} Salvar no calendário (.ics)</button>
      <button class="btn block" data-copy>${icon('link')} Copiar link deste agendamento</button>
      ${a.can_cancel ? `<button class="btn danger block" data-cancel>Cancelar agendamento</button>` : ''}</div>` : ''}
    ${a.can_review ? `<a class="btn gold block lg" href="#/avaliar/${token}">${icon('star')} Avaliar atendimento</a>` : ''}
    <a class="btn ghost block" style="margin-top:10px" href="#/agendar">Voltar ao salão</a></div>`;
  const ics = $('[data-ics]'); if (ics) ics.onclick = () => { const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); download('agendamento.ics', `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//AC Concept//PT\r\nBEGIN:VEVENT\r\nUID:${token}@acconcept\r\nDTSTAMP:${f(Date.now())}\r\nDTSTART:${f(start)}\r\nDTEND:${f(end)}\r\nSUMMARY:${a.service} — ${a.business}\r\nDESCRIPTION:Profissional: ${a.professional}\r\nLOCATION:${a.address || ''}\r\nEND:VEVENT\r\nEND:VCALENDAR`, 'text/calendar'); };
  const cp = $('[data-copy]'); if (cp) cp.onclick = () => copy(location.href.replace('?novo=1', ''));
  const cn = $('[data-cancel]'); if (cn) cn.onclick = async () => { if (!(await confirmDlg('Cancelar agendamento', 'Tem certeza? O horário será liberado.', { ok: 'Cancelar horário', danger: true }))) return; try { await db.rpc('ac_public_cancel', { p_token: token }); toast('Agendamento cancelado.'); go('/r/' + token); } catch (e) { fail(e); } };
}, { public: true, title: 'Seu agendamento' });

route('/avaliar', async ({ parts }) => {
  const token = parts[1];
  document.body.innerHTML = `<div class="auth-wrap"><div class="card auth-card" id="rv">${skeleton(3, 50)}</div></div>`;
  const a = await db.rpc('ac_public_appointment', { p_token: token }).catch(() => null);
  const c = $('#rv');
  if (!a) return (c.innerHTML = emptyState('ban', 'Link inválido', 'Atendimento não encontrado.'));
  if (!a.can_review) return (c.innerHTML = emptyState('star', a.status === 'completed' ? 'Obrigado!' : 'Avaliação indisponível', a.status === 'completed' ? 'Este atendimento já foi avaliado.' : 'A avaliação é liberada após o atendimento ser concluído.', '<a class="btn gold" href="#/agendar">Agendar novamente</a>'));
  let rating = 0;
  c.innerHTML = `<div style="text-align:center" class="page-enter">${brandLogo('', 'width:190px;margin:0 auto 8px')}
    <h2 class="serif" style="font-size:28px">Como foi seu atendimento?</h2><p class="muted small">${esc(a.service)} com ${esc(a.professional)}</p>
    <div class="star-pick" style="margin:18px 0">${[1, 2, 3, 4, 5].map((i) => `<button data-r="${i}" aria-label="${i} estrelas">${icon('star')}</button>`).join('')}</div>
    <textarea class="input" id="cm" maxlength="1000" placeholder="Conte como foi (opcional)"></textarea>
    <button class="btn gold block lg" style="margin-top:14px" id="send" disabled>Enviar avaliação</button></div>`;
  $$('[data-r]').forEach((b) => (b.onclick = () => { rating = +b.dataset.r; $$('[data-r]').forEach((x) => x.classList.toggle('on', +x.dataset.r <= rating)); $('#send').disabled = false; }));
  $('#send').onclick = (e) => busy(e.currentTarget, async () => { await db.rpc('ac_submit_review', { p_token: token, p_rating: rating, p_comment: $('#cm').value }); c.innerHTML = `<div style="text-align:center"><div class="success-ic">${icon('check')}</div><h2 class="serif" style="font-size:28px">Muito obrigado!</h2><p class="muted">Sua avaliação foi registrada.</p><a class="btn gold" href="#/agendar">Agendar novamente</a></div>`; });
}, { public: true, title: 'Avaliar' });
