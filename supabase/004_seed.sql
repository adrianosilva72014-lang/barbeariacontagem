-- ANDERSON CLARKSON CONCEPT — 004 dados iniciais
-- Somente dados verificados nas telas reais do Booksy Biz enviadas pelo proprietário:
--   • Profissionais: Anderson Clarkson e Priscila (ambos 09:00–19:00 na terça-feira exibida)
--   • Serviço: "Mechas grande abaixo do ombro" (agendamento das 09:00 às 14:30 = 330 min); preço NÃO visível → "sob consulta"
-- Demais dias da jornada, preços e serviços devem ser configurados pelo proprietário no app.
update ac_settings set business_name = 'Anderson Clarkson Concept',
  tagline = 'Hair Concept',
  business_hours = '{"2":"09:00–19:00"}'::jsonb
where id = 1;

insert into ac_professionals (name, color, sort)
select * from (values ('Anderson Clarkson', '#C5A46D', 0), ('Priscila', '#8FA3B8', 1)) v(name, color, sort)
where not exists (select 1 from ac_professionals);

insert into ac_working_hours (professional_id, weekday, start_time, end_time)
select id, 2, '09:00', '19:00' from ac_professionals
on conflict do nothing;

insert into ac_services (name, category, duration_min, price, price_mode, description)
select 'Mechas grande abaixo do ombro', 'Mechas', 330, 0, 'consult', null
where not exists (select 1 from ac_services);

insert into ac_professional_services (professional_id, service_id)
select p.id, s.id from ac_professionals p cross join ac_services s
where p.name = 'Anderson Clarkson'
on conflict do nothing;

insert into ac_secrets (key, value)
select 'setup_code', upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10))
where not exists (select 1 from ac_staff where role = 'admin')
on conflict (key) do nothing;
