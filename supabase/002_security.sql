-- ANDERSON CLARKSON CONCEPT — 002 papéis, triggers, RLS, storage

-- ---------- Helpers de papel ----------
create or replace function ac_my_role() returns ac_role
language sql stable security definer set search_path = public as $$
  select role from ac_staff where user_id = auth.uid() and active
$$;

create or replace function ac_is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ac_staff where user_id = auth.uid() and active)
$$;

create or replace function ac_has_role(variadic roles ac_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = any(roles) from ac_staff where user_id = auth.uid() and active), false)
$$;

create or replace function ac_my_professional() returns uuid
language sql stable security definer set search_path = public as $$
  select professional_id from ac_staff where user_id = auth.uid() and active
$$;

-- ---------- Triggers utilitários ----------
create or replace function ac_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function ac_norm_client() returns trigger language plpgsql as $$
begin
  new.full_name := trim(regexp_replace(new.full_name, '\s+', ' ', 'g'));
  new.phone := nullif(regexp_replace(coalesce(new.phone,''), '\D', '', 'g'), '');
  new.whatsapp := nullif(regexp_replace(coalesce(new.whatsapp,''), '\D', '', 'g'), '');
  if new.whatsapp is null then new.whatsapp := new.phone; end if;
  new.email := nullif(lower(trim(coalesce(new.email,''))), '');
  if new.marketing_consent and (tg_op = 'INSERT' or not old.marketing_consent) then new.consent_at := now(); end if;
  if not new.marketing_consent then new.consent_at := null; end if;
  return new;
end $$;

drop trigger if exists ac_clients_norm on ac_clients;
create trigger ac_clients_norm before insert or update on ac_clients for each row execute function ac_norm_client();
drop trigger if exists ac_clients_touch on ac_clients;
create trigger ac_clients_touch before update on ac_clients for each row execute function ac_touch();
drop trigger if exists ac_appt_touch on ac_appointments;
create trigger ac_appt_touch before update on ac_appointments for each row execute function ac_touch();
drop trigger if exists ac_settings_touch on ac_settings;
create trigger ac_settings_touch before update on ac_settings for each row execute function ac_touch();

-- Profissional só pode criar/alterar agendamentos da própria agenda
create or replace function ac_appt_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare r ac_role := ac_my_role();
begin
  if r = 'professional' then
    if new.professional_id is distinct from ac_my_professional()
       or (tg_op = 'UPDATE' and old.professional_id is distinct from ac_my_professional()) then
      raise exception 'Profissionais só podem alterar a própria agenda' using errcode = '42501';
    end if;
  end if;
  -- snapshot de cliente/serviço
  if new.client_id is not null and (tg_op = 'INSERT' or new.client_id is distinct from old.client_id) then
    select full_name, phone into new.client_name, new.client_phone from ac_clients where id = new.client_id;
  end if;
  if new.service_id is not null and (tg_op = 'INSERT' or new.service_id is distinct from old.service_id or new.service_name is null) then
    select name into new.service_name from ac_services where id = new.service_id;
  end if;
  return new;
end $$;
drop trigger if exists ac_appt_guard on ac_appointments;
create trigger ac_appt_guard before insert or update on ac_appointments for each row execute function ac_appt_guard();

-- Auditoria
create or replace function ac_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into ac_audit_log(action, entity, entity_id, data)
  values (lower(tg_op), tg_table_name,
          coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',
                   (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'user_id'),
          case when tg_op = 'UPDATE' then jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new))
               when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['ac_appointments','ac_sales','ac_payments','ac_clients','ac_staff','ac_settings','ac_services','ac_professionals','ac_expenses','ac_time_off'] loop
    execute format('drop trigger if exists %I on %I', t || '_audit', t);
    execute format('create trigger %I after insert or update or delete on %I for each row execute function ac_audit()', t || '_audit', t);
  end loop;
end $$;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['ac_settings','ac_secrets','ac_professionals','ac_staff','ac_services','ac_professional_services',
    'ac_working_hours','ac_time_off','ac_clients','ac_appointments','ac_products','ac_sales','ac_sale_items','ac_payments',
    'ac_commissions','ac_expenses','ac_cash_closings','ac_campaigns','ac_messages','ac_reviews','ac_portfolio','ac_audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
revoke all on ac_secrets from authenticated;

-- política genérica: leitura para equipe
create or replace function ac_policy(t text, cmd text, name text, using_expr text, check_expr text default null)
returns void language plpgsql as $$
begin
  execute format('drop policy if exists %I on %I', name, t);
  if cmd = 'insert' then
    execute format('create policy %I on %I for insert to authenticated with check (%s)', name, t, coalesce(check_expr, using_expr));
  elsif cmd in ('update','all') then
    execute format('create policy %I on %I for %s to authenticated using (%s) with check (%s)', name, t, cmd, using_expr, coalesce(check_expr, using_expr));
  else
    execute format('create policy %I on %I for %s to authenticated using (%s)', name, t, cmd, using_expr);
  end if;
end $$;

-- Configurações
select ac_policy('ac_settings','select','staff_read','ac_is_staff()');
select ac_policy('ac_settings','update','mgr_update','ac_has_role(''admin'',''manager'')');
-- Equipe (alterações de papéis somente via RPC)
select ac_policy('ac_staff','select','staff_read','ac_is_staff()');
-- Cadastros gerenciados por admin/gerente
do $$ declare t text; begin
  foreach t in array array['ac_professionals','ac_services','ac_professional_services','ac_working_hours','ac_products','ac_portfolio'] loop
    perform ac_policy(t,'select','staff_read','ac_is_staff()');
    perform ac_policy(t,'all','mgr_write','ac_has_role(''admin'',''manager'')');
  end loop;
end $$;
-- Bloqueios / folgas
select ac_policy('ac_time_off','select','staff_read','ac_is_staff()');
select ac_policy('ac_time_off','all','write',
  'ac_has_role(''admin'',''manager'',''receptionist'') or (ac_has_role(''professional'') and professional_id = ac_my_professional())');
-- Clientes
select ac_policy('ac_clients','select','staff_read','ac_is_staff()');
select ac_policy('ac_clients','insert','staff_insert','ac_is_staff()');
select ac_policy('ac_clients','update','staff_update','ac_is_staff()');
select ac_policy('ac_clients','delete','mgr_delete','ac_has_role(''admin'',''manager'')');
-- Agendamentos
select ac_policy('ac_appointments','select','staff_read','ac_is_staff()');
select ac_policy('ac_appointments','insert','staff_insert',
  'ac_has_role(''admin'',''manager'',''receptionist'') or (ac_has_role(''professional'') and professional_id = ac_my_professional())');
select ac_policy('ac_appointments','update','staff_update',
  'ac_has_role(''admin'',''manager'',''receptionist'') or (ac_has_role(''professional'') and professional_id = ac_my_professional())');
select ac_policy('ac_appointments','delete','mgr_delete','ac_has_role(''admin'',''manager'')');
-- Financeiro: leitura para admin/gerente/recepção; escrita via RPC
do $$ declare t text; begin
  foreach t in array array['ac_sales','ac_sale_items','ac_payments'] loop
    perform ac_policy(t,'select','fin_read','ac_has_role(''admin'',''manager'',''receptionist'')');
  end loop;
end $$;
select ac_policy('ac_commissions','select','read','ac_has_role(''admin'',''manager'') or professional_id = ac_my_professional()');
select ac_policy('ac_commissions','update','mgr_update','ac_has_role(''admin'',''manager'')');
select ac_policy('ac_expenses','select','read','ac_has_role(''admin'',''manager'')');
select ac_policy('ac_expenses','all','write','ac_has_role(''admin'',''manager'')');
select ac_policy('ac_cash_closings','select','read','ac_has_role(''admin'',''manager'',''receptionist'')');
select ac_policy('ac_cash_closings','insert','write','ac_has_role(''admin'',''manager'',''receptionist'')');
select ac_policy('ac_cash_closings','update','mgr_update','ac_has_role(''admin'',''manager'')');
-- Marketing
do $$ declare t text; begin
  foreach t in array array['ac_campaigns','ac_messages'] loop
    perform ac_policy(t,'select','read','ac_has_role(''admin'',''manager'',''receptionist'')');
    perform ac_policy(t,'all','write','ac_has_role(''admin'',''manager'',''receptionist'')');
  end loop;
end $$;
-- Avaliações
select ac_policy('ac_reviews','select','staff_read','ac_is_staff()');
select ac_policy('ac_reviews','update','mgr_update','ac_has_role(''admin'',''manager'')');
select ac_policy('ac_reviews','delete','mgr_delete','ac_has_role(''admin'',''manager'')');
-- Logs
select ac_policy('ac_audit_log','select','admin_read','ac_has_role(''admin'')');

drop function ac_policy(text,text,text,text,text);

-- ---------- Storage (fotos de capa, profissionais, portfólio) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ac-media', 'ac-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ac_media_insert on storage.objects;
create policy ac_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ac-media' and public.ac_has_role('admin','manager'));
drop policy if exists ac_media_update on storage.objects;
create policy ac_media_update on storage.objects for update to authenticated
  using (bucket_id = 'ac-media' and public.ac_has_role('admin','manager'));
drop policy if exists ac_media_delete on storage.objects;
create policy ac_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'ac-media' and public.ac_has_role('admin','manager'));
