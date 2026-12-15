create table if not exists private.kk_identity_refs (
  user_id uuid primary key,
  tcs_account_id uuid not null unique,
  username text not null,
  display_name text not null,
  account_status text not null default 'active'
    check (account_status in ('active','suspended','closed')),
  synced_at timestamptz not null default now(),
  constraint kk_identity_refs_username_format
    check (username = lower(username) and username ~ '^[a-z0-9][a-z0-9_]{2,23}$'),
  constraint kk_identity_refs_display_name_length
    check (char_length(display_name) between 1 and 80)
);

comment on table private.kk_identity_refs is
  'Non-authentication identity references synchronized from central TCS Register. Contains no passwords or local credentials.';

alter table private.kk_identity_refs enable row level security;
revoke all on table private.kk_identity_refs from public, anon, authenticated;
grant all on table private.kk_identity_refs to service_role;

alter table public.kk_businesses drop constraint if exists kk_businesses_owner_user_id_fkey;
alter table public.kk_memberships drop constraint if exists kk_memberships_user_id_fkey;
alter table public.kk_shifts drop constraint if exists kk_shifts_closed_by_fkey;
alter table public.kk_shifts drop constraint if exists kk_shifts_opened_by_fkey;
alter table public.kk_cash_movements drop constraint if exists kk_cash_movements_created_by_fkey;
alter table public.kk_orders drop constraint if exists kk_orders_cashier_id_fkey;
alter table public.kk_stock_movements drop constraint if exists kk_stock_movements_created_by_fkey;
alter table public.kk_audit_logs drop constraint if exists kk_audit_logs_actor_id_fkey;

alter table public.kk_businesses
  add constraint kk_businesses_owner_identity_fkey
  foreign key (owner_user_id) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_memberships
  add constraint kk_memberships_user_identity_fkey
  foreign key (user_id) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_shifts
  add constraint kk_shifts_closed_by_identity_fkey
  foreign key (closed_by) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_shifts
  add constraint kk_shifts_opened_by_identity_fkey
  foreign key (opened_by) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_cash_movements
  add constraint kk_cash_movements_created_by_identity_fkey
  foreign key (created_by) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_orders
  add constraint kk_orders_cashier_identity_fkey
  foreign key (cashier_id) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_stock_movements
  add constraint kk_stock_movements_created_by_identity_fkey
  foreign key (created_by) references private.kk_identity_refs(user_id) on delete restrict;
alter table public.kk_audit_logs
  add constraint kk_audit_logs_actor_identity_fkey
  foreign key (actor_id) references private.kk_identity_refs(user_id) on delete restrict;

create or replace function private.kk_is_member(target_business uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    join private.kk_identity_refs i on i.user_id = m.user_id
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and i.account_status = 'active'
  );
$function$;

create or replace function private.kk_has_role(target_business uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    join private.kk_identity_refs i on i.user_id = m.user_id
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
      and i.account_status = 'active'
  );
$function$;

revoke all on function private.kk_is_member(uuid) from public, anon;
revoke all on function private.kk_has_role(uuid, text[]) from public, anon;
grant execute on function private.kk_is_member(uuid) to authenticated;
grant execute on function private.kk_has_role(uuid, text[]) to authenticated;
