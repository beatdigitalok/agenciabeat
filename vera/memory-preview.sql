-- Apply only to the isolated QA database after verifying its identity.
begin;
create table if not exists public.vera_policy_preview (
 id boolean primary key default true check(id),
 environment text not null default 'preview' check(environment='preview'),
 mode text not null default 'manual' check(mode in ('manual','supervised')),
 stopped boolean not null default true,
 enabled boolean not null default false,
 draft_writes boolean not null default false,
 updated_at timestamptz not null default now()
);
insert into public.vera_policy_preview(id) values(true) on conflict do nothing;
create table if not exists public.vera_audit_preview (
 id bigint generated always as identity primary key,
 agent text not null default 'VERA' check(agent='VERA'),
 skill text not null check(skill ~ '^[a-z_]{1,50}$'),
 state text not null check(state in ('started','confirmed','unconfirmed','error_or_uncertain')),
 created_at timestamptz not null default now()
);
alter table public.vera_policy_preview enable row level security;
alter table public.vera_audit_preview enable row level security;
revoke all on public.vera_policy_preview, public.vera_audit_preview from public, anon, authenticated;
grant select, update on public.vera_policy_preview to service_role;
grant select, insert on public.vera_audit_preview to service_role;
grant usage, select on sequence public.vera_audit_preview_id_seq to service_role;
commit;
