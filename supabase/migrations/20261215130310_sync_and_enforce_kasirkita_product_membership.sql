alter table private.kk_identity_refs
  add column if not exists product_membership_status text not null default 'inactive',
  add column if not exists product_plan_code text,
  add column if not exists product_valid_until timestamptz;

drop function if exists public.kk_sync_tcs_identity(uuid,uuid,text,text,text);

create function public.kk_sync_tcs_identity(
  p_user_id uuid,
  p_tcs_account_id uuid,
  p_username text,
  p_display_name text,
  p_account_status text,
  p_membership_status text,
  p_plan_code text,
  p_valid_until timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_user_id is null or p_tcs_account_id is null
     or p_username is null or p_username !~ '^[a-z0-9][a-z0-9_]{2,23}$'
     or p_display_name is null or char_length(p_display_name) not between 1 and 80
     or p_account_status not in ('active','suspended','closed')
     or p_membership_status is null or char_length(p_membership_status) > 32
     or (p_plan_code is not null and char_length(p_plan_code) > 64) then
    raise exception 'Invalid TCS identity payload' using errcode = '22023';
  end if;

  insert into private.kk_identity_refs(
    user_id, tcs_account_id, username, display_name, account_status,
    product_membership_status, product_plan_code, product_valid_until, synced_at
  )
  values (
    p_user_id, p_tcs_account_id, p_username, p_display_name, p_account_status,
    p_membership_status, p_plan_code, p_valid_until, now()
  )
  on conflict (user_id) do update set
    tcs_account_id = excluded.tcs_account_id,
    username = excluded.username,
    display_name = excluded.display_name,
    account_status = excluded.account_status,
    product_membership_status = excluded.product_membership_status,
    product_plan_code = excluded.product_plan_code,
    product_valid_until = excluded.product_valid_until,
    synced_at = now();
end;
$function$;

revoke all on function public.kk_sync_tcs_identity(uuid,uuid,text,text,text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.kk_sync_tcs_identity(uuid,uuid,text,text,text,text,text,timestamptz) to service_role;

create or replace function private.kk_is_active_tcs_user()
returns boolean
language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1 from private.kk_identity_refs i
    where i.user_id = (select auth.uid())
      and i.account_status = 'active'
      and i.product_membership_status = 'active'
      and (i.product_valid_until is null or i.product_valid_until > now())
  );
$function$;

create or replace function private.kk_is_member(target_business uuid)
returns boolean
language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    join private.kk_identity_refs i on i.user_id = m.user_id
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and i.account_status = 'active'
      and i.product_membership_status = 'active'
      and (i.product_valid_until is null or i.product_valid_until > now())
  );
$function$;

create or replace function private.kk_has_role(target_business uuid, allowed_roles text[])
returns boolean
language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    join private.kk_identity_refs i on i.user_id = m.user_id
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
      and i.account_status = 'active'
      and i.product_membership_status = 'active'
      and (i.product_valid_until is null or i.product_valid_until > now())
  );
$function$;

create or replace function private.kk_is_business_owner(target_business uuid)
returns boolean
language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_businesses b
    join private.kk_identity_refs i on i.user_id = b.owner_user_id
    where b.id = target_business
      and b.owner_user_id = (select auth.uid())
      and i.account_status = 'active'
      and i.product_membership_status = 'active'
      and (i.product_valid_until is null or i.product_valid_until > now())
  );
$function$;
