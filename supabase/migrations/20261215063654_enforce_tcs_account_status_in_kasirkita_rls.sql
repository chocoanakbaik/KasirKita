create or replace function private.kk_is_active_tcs_user()
returns boolean
language sql stable security definer set search_path = ''
as $function$
  select exists (
    select 1
    from private.kk_identity_refs i
    where i.user_id = (select auth.uid())
      and i.account_status = 'active'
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
  );
$function$;

revoke all on function private.kk_is_active_tcs_user() from public, anon;
revoke all on function private.kk_is_business_owner(uuid) from public, anon;
grant execute on function private.kk_is_active_tcs_user() to authenticated;
grant execute on function private.kk_is_business_owner(uuid) to authenticated;

alter policy kk_business_insert on public.kk_businesses
  with check (owner_user_id = (select auth.uid()) and private.kk_is_active_tcs_user());

alter policy kk_business_select on public.kk_businesses
  using (private.kk_is_member(id));

alter policy kk_membership_insert on public.kk_memberships
  with check (
    private.kk_has_role(business_id, array['owner']::text[])
    or (
      user_id = (select auth.uid())
      and role = 'owner'
      and private.kk_is_business_owner(business_id)
    )
  );

alter policy kk_membership_select on public.kk_memberships
  using (
    (
      user_id = (select auth.uid())
      and private.kk_is_member(business_id)
    )
    or private.kk_has_role(business_id, array['owner','admin']::text[])
  );
