-- ANDERSON CLARKSON CONCEPT — 001 schema
-- Todas as tabelas usam o prefixo ac_ para conviver com outros sistemas no mesmo projeto.
create extension if not exists btree_gist;

do $$ begin
  create type ac_role as enum ('admin','manager','professional','receptionist');
exception when duplicate_object then null; end $$;
do $$ begin
  create type ac_appt_status as enum ('requested','confirmed','in_service','completed','cancelled','no_show');
exception when duplicate_object then null; end $$;

-- ---------- Configurações ----------
create table if not exists ac_settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'Anderson Clarkson Concept',
  tagline text,
  description text,
  address text,
  city text,
  phone text,
  whatsapp text,
  instagram text,
  facebook text,
  website text,
  cover_url text,
  logo_url text,
  business_hours jsonb not null default '{}'::jsonb,
  slot_interval_min int not null default 15 check (slot_interval_min between 5 and 120),
  booking_lead_min int not null default 60 check (booking_lead_min between 0 and 10080),
  booking_window_days int not null default 60 check (booking_window_days between 1 and 365),
  online_booking_enabled boolean not null default true,
  auto_confirm boolean not null default false,
  timezone text not null default 'America/Sao_Paulo',
  monthly_goal numeric(12,2) not null default 0,
  payment_methods jsonb not null default '["pix","dinheiro","credito","debito","outros"]'::jsonb,
  msg_templates jsonb not null default '{}'::jsonb,
  vip_threshold numeric(12,2) not null default 1000,
  inactive_days int not null default 60,
  google_calendar jsonb not null default '{"enabled":false}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into ac_settings(id) values (1) on conflict do nothing;

create table if not exists ac_secrets (
  key text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

-- ---------- Equipe ----------
create table if not exists ac_professionals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 80),
  photo_url text,
  specialties text,
  bio text,
  color text not null default '#C5A46D',
  commission_pct numeric(5,2) not null default 0 check (commission_pct between 0 and 100),
  active boolean not null default true,
  online_booking boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists ac_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role ac_role not null,
  professional_id uuid references ac_professionals(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Serviços ----------
create table if not exists ac_services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  category text,
  description text,
  duration_min int not null check (duration_min between 5 and 720),
  price numeric(10,2) not null default 0 check (price >= 0),
  price_mode text not null default 'fixed' check (price_mode in ('fixed','from','consult')),
  active boolean not null default true,
  online_booking boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists ac_professional_services (
  professional_id uuid not null references ac_professionals(id) on delete cascade,
  service_id uuid not null references ac_services(id) on delete cascade,
  primary key (professional_id, service_id)
);

create table if not exists ac_working_hours (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references ac_professionals(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time),
  unique (professional_id, weekday, start_time)
);

create table if not exists ac_time_off (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references ac_professionals(id) on delete cascade, -- null = salão inteiro
  kind text not null default 'bloqueio' check (kind in ('bloqueio','folga','feriado','intervalo')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists ac_time_off_range on ac_time_off using gist (tstzrange(starts_at, ends_at, '[)'));

-- ---------- Clientes ----------
create table if not exists ac_clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  phone text,
  whatsapp text,
  email text,
  birthdate date,
  first_visit date,
  notes text,
  preferences text,
  internal_notes text,
  tags text[] not null default '{}',
  marketing_consent boolean not null default false,
  consent_at timestamptz,
  source text not null default 'manual' check (source in ('manual','online','import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists ac_clients_phone_uq on ac_clients (phone) where phone is not null and phone <> '';
create index if not exists ac_clients_name_idx on ac_clients (lower(full_name));

-- ---------- Agendamentos ----------
create table if not exists ac_appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references ac_clients(id) on delete set null,
  professional_id uuid not null references ac_professionals(id) on delete restrict,
  service_id uuid references ac_services(id) on delete set null,
  service_name text,
  client_name text,
  client_phone text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price numeric(10,2) not null default 0 check (price >= 0),
  status ac_appt_status not null default 'confirmed',
  notes text,
  source text not null default 'admin' check (source in ('admin','online')),
  cancel_reason text,
  public_token uuid not null default gen_random_uuid() unique,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Prevenção de conflito no banco: impossível dois atendimentos ativos sobrepostos
  -- para o mesmo profissional, mesmo com requisições simultâneas.
  constraint ac_no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status not in ('cancelled','no_show'))
);
create index if not exists ac_appt_starts on ac_appointments (starts_at);
create index if not exists ac_appt_client on ac_appointments (client_id);

-- ---------- Vendas e financeiro ----------
create table if not exists ac_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text,
  price numeric(10,2) not null default 0 check (price >= 0),
  cost numeric(10,2) not null default 0 check (cost >= 0),
  stock int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists ac_sales (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  client_id uuid references ac_clients(id) on delete set null,
  appointment_id uuid references ac_appointments(id) on delete set null,
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  paid numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('paid','partial','pending','void')),
  notes text,
  void_reason text,
  voided_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists ac_sales_created on ac_sales (created_at);

create table if not exists ac_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references ac_sales(id) on delete cascade,
  kind text not null check (kind in ('service','product')),
  service_id uuid references ac_services(id) on delete set null,
  product_id uuid references ac_products(id) on delete set null,
  professional_id uuid references ac_professionals(id) on delete set null,
  description text not null,
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  total numeric(12,2) not null
);

create table if not exists ac_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references ac_sales(id) on delete cascade,
  method text not null,
  amount numeric(12,2) not null check (amount > 0),
  notes text,
  paid_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists ac_payments_paid on ac_payments (paid_at);

create table if not exists ac_commissions (
  id uuid primary key default gen_random_uuid(),
  sale_item_id uuid not null unique references ac_sale_items(id) on delete cascade,
  professional_id uuid not null references ac_professionals(id) on delete cascade,
  pct numeric(5,2) not null,
  amount numeric(12,2) not null,
  status text not null default 'open' check (status in ('open','paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists ac_expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  category text,
  amount numeric(12,2) not null check (amount > 0),
  method text,
  expense_date date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists ac_cash_closings (
  id uuid primary key default gen_random_uuid(),
  closing_date date not null unique,
  expected jsonb not null default '{}'::jsonb,
  counted numeric(12,2),
  difference numeric(12,2),
  notes text,
  closed_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- Marketing ----------
create table if not exists ac_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'custom' check (kind in ('birthday','reactivation','post_service','custom')),
  segment jsonb not null default '{}'::jsonb,
  message text not null default '',
  status text not null default 'draft' check (status in ('draft','active','done')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists ac_messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references ac_clients(id) on delete cascade,
  campaign_id uuid references ac_campaigns(id) on delete set null,
  kind text not null default 'custom',
  channel text not null default 'whatsapp',
  body text not null,
  status text not null default 'prepared' check (status in ('prepared','sent','replied','converted')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- Perfil público ----------
create table if not exists ac_reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid unique references ac_appointments(id) on delete set null,
  client_id uuid references ac_clients(id) on delete set null,
  professional_id uuid references ac_professionals(id) on delete set null,
  author_name text,
  rating int not null check (rating between 1 and 5),
  comment text check (length(comment) <= 1000),
  reply text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists ac_portfolio (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  description text,
  professional_id uuid references ac_professionals(id) on delete set null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Logs ----------
create table if not exists ac_audit_log (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(),
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb,
  created_at timestamptz not null default now()
);
