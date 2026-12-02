-- ANDERSON CLARKSON CONCEPT — 003 funções de negócio (RPC)

-- ---------- Ativação do proprietário (uma única vez, com código) ----------
create or replace function ac_claim_owner(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare v_code text; v_email text;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro' using errcode = '42501'; end if;
  if exists (select 1 from ac_staff where role = 'admin') then
    raise exception 'O administrador já foi definido' using errcode = '42501';
  end if;
  select value into v_code from ac_secrets where key = 'setup_code';
  if v_code is null or upper(trim(p_code)) is distinct from v_code then
    raise exception 'Código de ativação inválido' using errcode = '42501';
  end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into ac_staff(user_id, email, full_name, role, professional_id)
  values (auth.uid(), v_email, 'Anderson Clarkson', 'admin',
          (select id from ac_professionals where name ilike 'Anderson%' order by created_at limit 1))
  on conflict (user_id) do update set role = 'admin', active = true;
  delete from ac_secrets where key = 'setup_code';
  return json_build_object('ok', true, 'role', 'admin');
end $$;

create or replace function ac_me() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('user_id', auth.uid(),
    'email', (select email from auth.users where id = auth.uid()),
    'staff', (select row_to_json(s) from ac_staff s where s.user_id = auth.uid()),
    'needs_owner', not exists (select 1 from ac_staff where role = 'admin'))
$$;

-- ---------- Gestão de acessos (somente admin) ----------
create or replace function ac_set_staff(p_email text, p_role ac_role, p_professional_id uuid default null,
                                        p_active boolean default true, p_name text default null) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  if not ac_has_role('admin') then raise exception 'Apenas o administrador gerencia acessos' using errcode = '42501'; end if;
  select id into v_uid from auth.users where lower(email) = lower(trim(p_email));
  if v_uid is null then
    raise exception 'Nenhuma conta encontrada com este e-mail. Peça para a pessoa criar a conta na tela de login primeiro.';
  end if;
  if v_uid = auth.uid() and (p_role <> 'admin' or not p_active) then
    raise exception 'Você não pode remover o seu próprio acesso de administrador';
  end if;
  insert into ac_staff(user_id, email, full_name, role, professional_id, active)
  values (v_uid, lower(trim(p_email)), p_name, p_role, p_professional_id, p_active)
  on conflict (user_id) do update set role = excluded.role, professional_id = excluded.professional_id,
    active = excluded.active, full_name = coalesce(excluded.full_name, ac_staff.full_name), email = excluded.email;
  return json_build_object('ok', true);
end $$;

-- ---------- Horários disponíveis ----------
create or replace function ac_available_slots(p_service uuid, p_professional uuid, p_date date)
returns table (professional_id uuid, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  st ac_settings; svc ac_services; prof record; wh record;
  t timestamptz; t_end timestamptz; v_public boolean := not ac_is_staff();
  v_dur interval; v_step interval; v_min timestamptz;
begin
  select * into st from ac_settings where id = 1;
  select * into svc from ac_services s where s.id = p_service and s.active;
  if svc.id is null then return; end if;
  if v_public then
    if not st.online_booking_enabled or not svc.online_booking then return; end if;
    if p_date > (now() at time zone st.timezone)::date + st.booking_window_days then return; end if;
    v_min := now() + make_interval(mins => st.booking_lead_min);
  else
    v_min := '-infinity'::timestamptz; -- equipe pode encaixar em qualquer horário
  end if;
  v_dur := make_interval(mins => svc.duration_min);
  v_step := make_interval(mins => st.slot_interval_min);

  for prof in
    select p.id from ac_professionals p
    join ac_professional_services ps on ps.professional_id = p.id and ps.service_id = svc.id
    where p.active and (not v_public or p.online_booking)
      and (p_professional is null or p.id = p_professional)
    order by p.sort, p.name
  loop
    for wh in select w.start_time, w.end_time from ac_working_hours w
              where w.professional_id = prof.id and w.weekday = extract(dow from p_date)::int
              order by w.start_time loop
      t := (p_date + wh.start_time) at time zone st.timezone;
      t_end := (p_date + wh.end_time) at time zone st.timezone;
      while t + v_dur <= t_end loop
        if t >= v_min
          and not exists (select 1 from ac_appointments a where a.professional_id = prof.id
                and a.status not in ('cancelled','no_show')
                and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(t, t + v_dur, '[)'))
          and not exists (select 1 from ac_time_off o where (o.professional_id = prof.id or o.professional_id is null)
                and tstzrange(o.starts_at, o.ends_at, '[)') && tstzrange(t, t + v_dur, '[)')) then
          professional_id := prof.id; starts_at := t; ends_at := t + v_dur;
          return next;
        end if;
        t := t + v_step;
      end loop;
    end loop;
  end loop;
end $$;

-- Dias com disponibilidade (para o calendário público)
create or replace function ac_available_days(p_service uuid, p_professional uuid, p_from date, p_days int default 31)
returns table (day date, slots int)
language sql stable security definer set search_path = public as $$
  select d::date, (select count(*)::int from ac_available_slots(p_service, p_professional, d::date))
  from generate_series(p_from, p_from + least(greatest(p_days,1),62) - 1, interval '1 day') d
$$;

-- ---------- Perfil público ----------
create or replace function ac_public_profile() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business', (select json_build_object('name', business_name, 'tagline', tagline, 'description', description,
        'address', address, 'city', city, 'phone', phone, 'whatsapp', whatsapp, 'instagram', instagram,
        'facebook', facebook, 'website', website, 'cover_url', cover_url, 'logo_url', logo_url,
        'business_hours', business_hours, 'online_booking_enabled', online_booking_enabled,
        'booking_window_days', booking_window_days, 'timezone', timezone) from ac_settings where id = 1),
    'services', coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name, 'category', s.category,
        'description', s.description, 'duration_min', s.duration_min, 'price', s.price, 'price_mode', s.price_mode,
        'professionals', (select coalesce(json_agg(ps.professional_id), '[]') from ac_professional_services ps
                           join ac_professionals p on p.id = ps.professional_id and p.active and p.online_booking
                           where ps.service_id = s.id))
        order by s.category nulls last, s.sort, s.name)
      from ac_services s where s.active and s.online_booking), '[]'),
    'professionals', coalesce((select json_agg(json_build_object('id', p.id, 'name', p.name, 'photo_url', p.photo_url,
        'specialties', p.specialties, 'bio', p.bio) order by p.sort, p.name)
      from ac_professionals p where p.active and p.online_booking), '[]'),
    'portfolio', coalesce((select json_agg(json_build_object('id', id, 'image_url', image_url, 'description', description)
        order by sort, created_at desc) from ac_portfolio), '[]'),
    'reviews', coalesce((select json_agg(x) from (select json_build_object('rating', r.rating, 'comment', r.comment,
        'reply', r.reply, 'author', split_part(coalesce(r.author_name, 'Cliente'), ' ', 1), 'date', r.created_at,
        'professional', p.name) x
        from ac_reviews r left join ac_professionals p on p.id = r.professional_id
        where r.published order by r.created_at desc limit 50) q), '[]'),
    'rating', (select json_build_object('avg', round(avg(rating)::numeric, 1), 'count', count(*))
               from ac_reviews where published)
  )
$$;

-- ---------- Reserva pública ----------
create or replace function ac_public_book(p_service uuid, p_professional uuid, p_starts_at timestamptz,
  p_name text, p_phone text, p_email text default null, p_notes text default null, p_consent boolean default false)
returns json
language plpgsql security definer set search_path = public as $$
declare
  st ac_settings; svc ac_services; v_phone text; v_name text; v_client uuid; v_prof uuid;
  v_appt ac_appointments; v_date date;
begin
  select * into st from ac_settings where id = 1;
  v_name := trim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g'));
  v_phone := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  if length(v_name) < 3 or length(v_name) > 120 then raise exception 'Informe seu nome completo'; end if;
  if length(v_phone) < 10 or length(v_phone) > 13 then raise exception 'Informe um telefone válido com DDD'; end if;
  if p_email is not null and p_email <> '' and p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'E-mail inválido';
  end if;
  if length(coalesce(p_notes,'')) > 500 then raise exception 'Observação muito longa'; end if;
  select * into svc from ac_services where id = p_service and active and online_booking;
  if svc.id is null then raise exception 'Serviço indisponível para agendamento online'; end if;
  if not st.online_booking_enabled then raise exception 'Agendamento online temporariamente desativado'; end if;

  v_date := (p_starts_at at time zone st.timezone)::date;
  -- o horário precisa estar na lista de horários realmente disponíveis
  select s.professional_id into v_prof from ac_available_slots(p_service, p_professional, v_date) s
  where s.starts_at = p_starts_at order by random() limit 1;
  if v_prof is null then raise exception 'Este horário não está mais disponível. Escolha outro.' using errcode = 'P0001'; end if;

  -- limite antiabuso: no máximo 3 reservas online futuras por telefone
  if (select count(*) from ac_appointments a join ac_clients c on c.id = a.client_id
      where c.phone = v_phone and a.source = 'online' and a.starts_at > now()
        and a.status in ('requested','confirmed')) >= 3 then
    raise exception 'Você já possui 3 agendamentos futuros. Fale com o salão para novos horários.';
  end if;

  select id into v_client from ac_clients where phone = v_phone;
  if v_client is null then
    insert into ac_clients(full_name, phone, email, source, marketing_consent)
    values (v_name, v_phone, nullif(p_email,''), 'online', coalesce(p_consent,false)) returning id into v_client;
  else
    update ac_clients set email = coalesce(email, nullif(p_email,'')),
      marketing_consent = marketing_consent or coalesce(p_consent,false) where id = v_client;
  end if;

  begin
    insert into ac_appointments(client_id, professional_id, service_id, starts_at, ends_at, price, status, notes, source, created_by)
    values (v_client, v_prof, svc.id, p_starts_at, p_starts_at + make_interval(mins => svc.duration_min),
            svc.price, case when st.auto_confirm then 'confirmed' else 'requested' end::ac_appt_status,
            nullif(trim(coalesce(p_notes,'')),''), 'online', null)
    returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'Este horário acabou de ser reservado por outra pessoa. Escolha outro.' using errcode = 'P0001';
  end;

  return json_build_object('token', v_appt.public_token, 'status', v_appt.status, 'starts_at', v_appt.starts_at,
    'ends_at', v_appt.ends_at, 'service', svc.name, 'price', svc.price, 'price_mode', svc.price_mode,
    'professional', (select name from ac_professionals where id = v_prof));
end $$;

create or replace function ac_public_appointment(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('status', a.status, 'starts_at', a.starts_at, 'ends_at', a.ends_at,
    'service', a.service_name, 'price', a.price, 'professional', p.name, 'client', split_part(a.client_name,' ',1),
    'can_cancel', a.status in ('requested','confirmed') and a.starts_at > now() + interval '2 hours',
    'can_review', a.status = 'completed' and not exists (select 1 from ac_reviews r where r.appointment_id = a.id),
    'business', (select business_name from ac_settings where id = 1),
    'address', (select address from ac_settings where id = 1))
  from ac_appointments a join ac_professionals p on p.id = a.professional_id
  where a.public_token = p_token
$$;

create or replace function ac_public_cancel(p_token uuid) returns json
language plpgsql security definer set search_path = public as $$
declare a ac_appointments;
begin
  select * into a from ac_appointments where public_token = p_token for update;
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  if a.status not in ('requested','confirmed') then raise exception 'Este agendamento não pode mais ser cancelado'; end if;
  if a.starts_at <= now() + interval '2 hours' then
    raise exception 'Cancelamentos online só até 2 horas antes. Fale com o salão.';
  end if;
  update ac_appointments set status = 'cancelled', cancel_reason = 'Cancelado pelo cliente (online)' where id = a.id;
  return json_build_object('ok', true);
end $$;

create or replace function ac_submit_review(p_token uuid, p_rating int, p_comment text) returns json
language plpgsql security definer set search_path = public as $$
declare a ac_appointments;
begin
  select * into a from ac_appointments where public_token = p_token;
  if a.id is null then raise exception 'Atendimento não encontrado'; end if;
  if a.status <> 'completed' then raise exception 'Só é possível avaliar atendimentos concluídos'; end if;
  if p_rating not between 1 and 5 then raise exception 'Nota inválida'; end if;
  if exists (select 1 from ac_reviews where appointment_id = a.id) then raise exception 'Este atendimento já foi avaliado'; end if;
  insert into ac_reviews(appointment_id, client_id, professional_id, author_name, rating, comment)
  values (a.id, a.client_id, a.professional_id, a.client_name, p_rating, nullif(left(trim(coalesce(p_comment,'')),1000),''));
  return json_build_object('ok', true);
end $$;

-- ---------- Vendas ----------
create or replace function ac_sale_refresh(p_sale uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_paid numeric; v_total numeric;
begin
  select coalesce(sum(amount),0) into v_paid from ac_payments where sale_id = p_sale;
  select total into v_total from ac_sales where id = p_sale;
  update ac_sales set paid = v_paid,
    status = case when status = 'void' then 'void'
                  when v_paid >= v_total then 'paid'
                  when v_paid > 0 then 'partial' else 'pending' end
  where id = p_sale;
end $$;

create or replace function ac_create_sale(p jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_sale uuid; it jsonb; pay jsonb; v_sub numeric := 0; v_disc numeric; v_total numeric; v_paysum numeric := 0;
  v_item uuid; v_desc text; v_price numeric; v_qty numeric; v_line numeric; v_prof uuid; v_pct numeric;
  v_methods jsonb; v_number bigint;
begin
  if not ac_has_role('admin','manager','receptionist') then
    raise exception 'Sem permissão para registrar vendas' using errcode = '42501';
  end if;
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'Adicione pelo menos um item'; end if;
  select payment_methods into v_methods from ac_settings where id = 1;

  -- subtotal calculado no servidor
  for it in select * from jsonb_array_elements(p->'items') loop
    v_qty := coalesce((it->>'qty')::numeric, 1);
    v_price := (it->>'unit_price')::numeric;
    if v_qty <= 0 or v_price is null or v_price < 0 then raise exception 'Item com quantidade ou preço inválido'; end if;
    v_sub := v_sub + round(v_qty * v_price, 2);
  end loop;
  v_disc := round(coalesce((p->>'discount')::numeric, 0), 2);
  if v_disc < 0 or v_disc > v_sub then raise exception 'Desconto inválido'; end if;
  v_total := v_sub - v_disc;
  for pay in select * from jsonb_array_elements(coalesce(p->'payments','[]')) loop
    if (pay->>'amount')::numeric <= 0 then raise exception 'Valor de pagamento inválido'; end if;
    if not (v_methods ? (pay->>'method')) then raise exception 'Forma de pagamento não habilitada: %', pay->>'method'; end if;
    v_paysum := v_paysum + round((pay->>'amount')::numeric, 2);
  end loop;
  if v_paysum > v_total then raise exception 'Pagamentos excedem o total da venda'; end if;

  insert into ac_sales(client_id, appointment_id, subtotal, discount, total, notes)
  values (nullif(p->>'client_id','')::uuid, nullif(p->>'appointment_id','')::uuid, v_sub, v_disc, v_total, p->>'notes')
  returning id, number into v_sale, v_number;

  for it in select * from jsonb_array_elements(p->'items') loop
    v_qty := coalesce((it->>'qty')::numeric, 1);
    v_price := (it->>'unit_price')::numeric;
    v_line := round(v_qty * v_price, 2);
    v_prof := nullif(it->>'professional_id','')::uuid;
    v_desc := nullif(trim(coalesce(it->>'description','')),'');
    if it->>'kind' = 'service' then
      select coalesce(v_desc, name) into v_desc from ac_services where id = (it->>'service_id')::uuid;
    elsif it->>'kind' = 'product' then
      select coalesce(v_desc, name) into v_desc from ac_products where id = (it->>'product_id')::uuid;
      update ac_products set stock = stock - v_qty::int where id = (it->>'product_id')::uuid;
    else raise exception 'Tipo de item inválido'; end if;
    if v_desc is null then raise exception 'Item não encontrado'; end if;
    insert into ac_sale_items(sale_id, kind, service_id, product_id, professional_id, description, qty, unit_price, total)
    values (v_sale, it->>'kind', nullif(it->>'service_id','')::uuid, nullif(it->>'product_id','')::uuid,
            v_prof, v_desc, v_qty, v_price, v_line) returning id into v_item;
    if v_prof is not null then
      select commission_pct into v_pct from ac_professionals where id = v_prof;
      if coalesce(v_pct,0) > 0 then
        insert into ac_commissions(sale_item_id, professional_id, pct, amount)
        values (v_item, v_prof, v_pct,
                round(v_line * (case when v_sub > 0 then v_total / v_sub else 0 end) * v_pct / 100, 2));
      end if;
    end if;
  end loop;

  for pay in select * from jsonb_array_elements(coalesce(p->'payments','[]')) loop
    insert into ac_payments(sale_id, method, amount, notes)
    values (v_sale, pay->>'method', round((pay->>'amount')::numeric,2), pay->>'notes');
  end loop;
  perform ac_sale_refresh(v_sale);

  if nullif(p->>'appointment_id','') is not null then
    update ac_appointments set status = 'completed'
    where id = (p->>'appointment_id')::uuid and status not in ('cancelled','no_show');
  end if;
  if nullif(p->>'client_id','') is not null then
    update ac_clients set first_visit = coalesce(first_visit, (now() at time zone 'America/Sao_Paulo')::date)
    where id = (p->>'client_id')::uuid;
  end if;
  return json_build_object('id', v_sale, 'number', v_number, 'total', v_total);
end $$;

create or replace function ac_add_payment(p_sale uuid, p_method text, p_amount numeric, p_notes text default null)
returns json language plpgsql security definer set search_path = public as $$
declare s ac_sales;
begin
  if not ac_has_role('admin','manager','receptionist') then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select * into s from ac_sales where id = p_sale for update;
  if s.id is null or s.status = 'void' then raise exception 'Venda inválida'; end if;
  if p_amount <= 0 or round(p_amount,2) > s.total - s.paid then raise exception 'Valor maior que o saldo pendente'; end if;
  if not ((select payment_methods from ac_settings where id = 1) ? p_method) then raise exception 'Forma de pagamento não habilitada'; end if;
  insert into ac_payments(sale_id, method, amount, notes) values (p_sale, p_method, round(p_amount,2), p_notes);
  perform ac_sale_refresh(p_sale);
  return json_build_object('ok', true);
end $$;

create or replace function ac_void_sale(p_sale uuid, p_reason text) returns json
language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if not ac_has_role('admin','manager') then raise exception 'Apenas admin/gerente pode estornar' using errcode = '42501'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Informe o motivo do estorno'; end if;
  if (select status from ac_sales where id = p_sale) = 'void' then raise exception 'Venda já estornada'; end if;
  for it in select product_id, qty from ac_sale_items where sale_id = p_sale and kind = 'product' and product_id is not null loop
    update ac_products set stock = stock + it.qty::int where id = it.product_id;
  end loop;
  delete from ac_commissions where sale_item_id in (select id from ac_sale_items where sale_id = p_sale);
  update ac_sales set status = 'void', void_reason = p_reason, voided_at = now() where id = p_sale;
  return json_build_object('ok', true);
end $$;

-- ---------- Visão de clientes (CRM) ----------
create or replace view ac_client_overview with (security_invoker = true) as
select c.*,
  (select count(*) from ac_appointments a where a.client_id = c.id and a.status = 'completed')::int as visits,
  (select count(*) from ac_appointments a where a.client_id = c.id and a.status in ('cancelled','no_show'))::int as cancellations,
  (select max(a.starts_at) from ac_appointments a where a.client_id = c.id and a.status = 'completed') as last_visit,
  (select min(a.starts_at) from ac_appointments a where a.client_id = c.id and a.starts_at > now()
     and a.status in ('requested','confirmed')) as next_visit,
  (select coalesce(sum(s.total),0) from ac_sales s where s.client_id = c.id and s.status <> 'void') as total_spent
from ac_clients c;
grant select on ac_client_overview to authenticated;
revoke all on ac_client_overview from anon;

-- ---------- Dashboard / relatórios ----------
create or replace function ac_dashboard(p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  tz text := 'America/Sao_Paulo'; v_from timestamptz; v_to timestamptz; v_prof uuid; v_fin boolean;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date; r json;
begin
  if not ac_is_staff() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  v_fin := ac_has_role('admin','manager','receptionist');
  v_prof := case when ac_my_role() = 'professional' then ac_my_professional() end;
  v_from := p_from::timestamp at time zone tz;
  v_to := (p_to + 1)::timestamp at time zone tz;

  with appts as (
    select a.* from ac_appointments a
    where a.starts_at >= v_from and a.starts_at < v_to and (v_prof is null or a.professional_id = v_prof)
  ), sales as (
    select s.* from ac_sales s where v_fin and s.status <> 'void' and s.created_at >= v_from and s.created_at < v_to
  ), items as (
    select i.*, s.total as s_total, s.subtotal as s_sub, s.created_at as s_at from ac_sale_items i join ac_sales s on s.id = i.sale_id
    where s.status <> 'void' and s.created_at >= v_from and s.created_at < v_to
      and (v_fin or i.professional_id = v_prof)
  ), work as (
    select coalesce(sum(extract(epoch from (w.end_time - w.start_time))/60),0) as minutes
    from generate_series(p_from, p_to, interval '1 day') d
    join ac_working_hours w on w.weekday = extract(dow from d)::int
    join ac_professionals p on p.id = w.professional_id and p.active
    where v_prof is null or w.professional_id = v_prof
  )
  select json_build_object(
    'finance_visible', v_fin,
    'revenue', (select coalesce(sum(total),0) from sales),
    'received', (select coalesce(sum(pm.amount),0) from ac_payments pm join ac_sales s on s.id = pm.sale_id
                 where v_fin and s.status <> 'void' and pm.paid_at >= v_from and pm.paid_at < v_to),
    'pending', (select coalesce(sum(total - paid),0) from ac_sales where v_fin and status in ('pending','partial')),
    'sales_count', (select count(*) from sales),
    'avg_ticket', (select coalesce(round(avg(total),2),0) from sales),
    'revenue_today', (select coalesce(sum(total),0) from ac_sales where v_fin and status <> 'void'
                      and created_at >= v_today::timestamp at time zone tz),
    'revenue_month', (select coalesce(sum(total),0) from ac_sales where v_fin and status <> 'void'
                      and created_at >= date_trunc('month', v_today)::timestamp at time zone tz),
    'monthly_goal', (select monthly_goal from ac_settings where id = 1),
    'expenses', (select coalesce(sum(amount),0) from ac_expenses where ac_has_role('admin','manager')
                 and expense_date between p_from and p_to),
    'appointments', (select count(*) from appts where status not in ('cancelled')),
    'completed', (select count(*) from appts where status = 'completed'),
    'cancelled', (select count(*) from appts where status = 'cancelled'),
    'no_show', (select count(*) from appts where status = 'no_show'),
    'online', (select count(*) from appts where source = 'online'),
    'booked_minutes', (select coalesce(sum(extract(epoch from (ends_at - starts_at))/60),0) from appts
                       where status not in ('cancelled','no_show')),
    'work_minutes', (select minutes from work),
    'new_clients', (select count(*) from ac_clients c where c.created_at >= v_from and c.created_at < v_to),
    'recurring_clients', (select count(distinct a.client_id) from appts a where a.client_id is not null
        and a.status not in ('cancelled','no_show')
        and exists (select 1 from ac_appointments b where b.client_id = a.client_id and b.starts_at < v_from
                    and b.status = 'completed')),
    'returning_in_period', (select count(distinct a.client_id) from appts a where a.client_id is not null
        and a.status not in ('cancelled','no_show')),
    'top_services', coalesce((select json_agg(x order by x.qty desc) from (
        select coalesce(service_name,'—') as name, count(*) as qty, coalesce(sum(price),0) as amount
        from appts where status not in ('cancelled','no_show') group by 1 order by 2 desc limit 8) x), '[]'),
    'by_professional', coalesce((select json_agg(x order by x.revenue desc) from (
        select p.id, p.name, p.color, p.commission_pct,
          (select count(*) from appts a where a.professional_id = p.id and a.status not in ('cancelled','no_show')) as appointments,
          (select coalesce(sum(i.total * case when i.s_sub > 0 then i.s_total / i.s_sub else 0 end),0)
             from items i where i.professional_id = p.id) as revenue,
          (select coalesce(sum(c.amount),0) from ac_commissions c join items i on i.id = c.sale_item_id
             where c.professional_id = p.id) as commission
        from ac_professionals p where p.active and (v_prof is null or p.id = v_prof)) x), '[]'),
    'daily', coalesce((select json_agg(x order by x.day) from (
        select d::date as day,
          (select coalesce(sum(total),0) from sales s where (s.created_at at time zone tz)::date = d::date) as revenue,
          (select count(*) from appts a where (a.starts_at at time zone tz)::date = d::date
             and a.status not in ('cancelled','no_show')) as appointments
        from generate_series(p_from, p_to, interval '1 day') d) x), '[]'),
    'payments_by_method', coalesce((select json_object_agg(method, amt) from (
        select pm.method, sum(pm.amount) amt from ac_payments pm join ac_sales s on s.id = pm.sale_id
        where v_fin and s.status <> 'void' and pm.paid_at >= v_from and pm.paid_at < v_to group by 1) x), '{}')
  ) into r;
  return r;
end $$;

-- ---------- Permissões de execução ----------
-- Somente funções ac_* são alteradas (o projeto pode conter outros sistemas)
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'ac\_%' and p.prokind = 'f' loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
do $$ declare f text; begin
  foreach f in array array['ac_available_slots(uuid,uuid,date)','ac_available_days(uuid,uuid,date,int)',
    'ac_public_profile()','ac_public_book(uuid,uuid,timestamptz,text,text,text,text,boolean)',
    'ac_public_appointment(uuid)','ac_public_cancel(uuid)','ac_submit_review(uuid,int,text)'] loop
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;
revoke execute on function ac_sale_refresh(uuid) from authenticated, public;
