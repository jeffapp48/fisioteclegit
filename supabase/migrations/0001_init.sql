create extension if not exists pgcrypto;

create table if not exists public.tenants (
  id uuid primary key,
  name text not null,
  created_at timestamptz not null
);

create table if not exists public.users (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  email text not null,
  password_hash text not null,
  role text not null,
  is_active integer not null,
  created_at timestamptz not null,
  unique (email)
);

create table if not exists public.patients (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text not null,
  birth_date date,
  cpf text,
  cep text,
  address_line text,
  address_number text,
  address_complement text,
  neighborhood text,
  city text,
  state text,
  email text,
  phone text,
  whatsapp text,
  preferred_payment_method text,
  notes text,
  is_active integer not null,
  created_at timestamptz not null
);

create table if not exists public.professionals (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text not null,
  cpf text,
  professional_registry text,
  phone text,
  whatsapp text,
  email text,
  specialties_json text,
  is_active integer not null,
  created_at timestamptz not null
);

create table if not exists public.services (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  default_duration_minutes integer,
  base_price_cents integer,
  is_active integer not null,
  created_at timestamptz not null
);

create table if not exists public.rooms (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  capacity_per_slot integer not null,
  is_active integer not null,
  created_at timestamptz not null
);

create table if not exists public.appointments (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete restrict,
  professional_id uuid not null references public.professionals(id) on delete restrict,
  service_id uuid not null references public.services(id) on delete restrict,
  room_id uuid references public.rooms(id) on delete set null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null,
  price_cents integer,
  notes text,
  cancel_reason text,
  created_at timestamptz not null
);

create table if not exists public.clinical_forms (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  description text,
  is_active integer not null,
  created_at timestamptz not null
);

create table if not exists public.clinical_form_fields (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  form_id uuid not null references public.clinical_forms(id) on delete cascade,
  field_key text not null,
  label text not null,
  field_type text not null,
  required integer not null,
  options_json text,
  order_index integer not null,
  created_at timestamptz not null
);

create table if not exists public.clinical_form_responses (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  form_id uuid not null references public.clinical_forms(id) on delete restrict,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  author_user_id uuid not null references public.users(id) on delete restrict,
  status text not null,
  answers_json text,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.attachments (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  uploader_user_id uuid not null references public.users(id) on delete restrict,
  filename text not null,
  mime_type text not null,
  size_bytes integer not null,
  sha256 text not null,
  data_base64 text not null,
  created_at timestamptz not null
);

create table if not exists public.receivables (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete restrict,
  patient_id uuid not null references public.patients(id) on delete restrict,
  status text not null,
  amount_cents integer not null,
  payment_method text not null,
  received_at timestamptz,
  notes text,
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table if not exists public.audit_events (
  id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  actor_user_id uuid references public.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  created_at timestamptz not null,
  metadata_json text
);

create index if not exists idx_users_tenant on public.users(tenant_id);

create index if not exists idx_patients_tenant on public.patients(tenant_id, created_at);
create index if not exists idx_patients_search on public.patients(tenant_id, full_name, cpf);

create index if not exists idx_professionals_tenant on public.professionals(tenant_id, created_at);
create index if not exists idx_professionals_email on public.professionals(tenant_id, email);

create index if not exists idx_services_tenant on public.services(tenant_id, created_at);
create index if not exists idx_rooms_tenant on public.rooms(tenant_id, created_at);

create index if not exists idx_appointments_tenant on public.appointments(tenant_id, start_at);
create index if not exists idx_appointments_professional on public.appointments(tenant_id, professional_id, start_at);
create index if not exists idx_appointments_room on public.appointments(tenant_id, room_id, start_at);
create index if not exists idx_appointments_patient on public.appointments(tenant_id, patient_id, start_at);

create index if not exists idx_clinical_forms_tenant on public.clinical_forms(tenant_id, created_at);
create index if not exists idx_clinical_fields_form on public.clinical_form_fields(tenant_id, form_id, order_index);
create index if not exists idx_clinical_responses_appt on public.clinical_form_responses(tenant_id, appointment_id, updated_at);
create index if not exists idx_clinical_responses_patient on public.clinical_form_responses(tenant_id, patient_id, updated_at);

create index if not exists idx_attachments_patient on public.attachments(tenant_id, patient_id, created_at);
create index if not exists idx_attachments_appt on public.attachments(tenant_id, appointment_id, created_at);

create index if not exists idx_receivables_tenant on public.receivables(tenant_id, created_at);
create index if not exists idx_receivables_status on public.receivables(tenant_id, status, created_at);
create index if not exists idx_receivables_received on public.receivables(tenant_id, received_at);
create unique index if not exists uniq_receivable_appointment on public.receivables(tenant_id, appointment_id);

create index if not exists idx_audit_tenant on public.audit_events(tenant_id, created_at);

alter table public.tenants enable row level security;
alter table public.users enable row level security;
alter table public.patients enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.rooms enable row level security;
alter table public.appointments enable row level security;
alter table public.clinical_forms enable row level security;
alter table public.clinical_form_fields enable row level security;
alter table public.clinical_form_responses enable row level security;
alter table public.attachments enable row level security;
alter table public.receivables enable row level security;
alter table public.audit_events enable row level security;
