alter table public.services add column if not exists group_name text;
alter table public.services add column if not exists plan_kind text;
alter table public.services add column if not exists frequency_per_week integer;
alter table public.services add column if not exists billing_period text;
alter table public.services add column if not exists sessions_count integer;

create index if not exists idx_services_group on public.services(tenant_id, group_name, created_at);
