create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.kk_is_member(target_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
  );
$function$;

create or replace function private.kk_has_role(target_business uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.kk_memberships m
    where m.business_id = target_business
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
  );
$function$;

revoke all on function private.kk_is_member(uuid) from public, anon;
revoke all on function private.kk_has_role(uuid, text[]) from public, anon;
grant execute on function private.kk_is_member(uuid) to authenticated;
grant execute on function private.kk_has_role(uuid, text[]) to authenticated;

do $$
declare
  p record;
  using_expr text;
  check_expr text;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and tablename like 'kk_%'
      and (
        coalesce(qual, '') like '%kk_is_member(%'
        or coalesce(qual, '') like '%kk_has_role(%'
        or coalesce(with_check, '') like '%kk_is_member(%'
        or coalesce(with_check, '') like '%kk_has_role(%'
      )
  loop
    using_expr := case
      when p.qual is null then null
      else replace(
        replace(p.qual, 'public.kk_is_member(', 'private.kk_is_member('),
        'kk_is_member(', 'private.kk_is_member('
      )
    end;
    check_expr := case
      when p.with_check is null then null
      else replace(
        replace(p.with_check, 'public.kk_has_role(', 'private.kk_has_role('),
        'kk_has_role(', 'private.kk_has_role('
      )
    end;
    if using_expr is not null then
      using_expr := replace(using_expr, 'private.private.kk_is_member(', 'private.kk_is_member(');
      using_expr := replace(using_expr, 'private.private.kk_has_role(', 'private.kk_has_role(');
    end if;
    if check_expr is not null then
      check_expr := replace(check_expr, 'private.private.kk_is_member(', 'private.kk_is_member(');
      check_expr := replace(check_expr, 'private.private.kk_has_role(', 'private.kk_has_role(');
    end if;

    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if using_expr is not null then stmt := stmt || format(' using (%s)', using_expr); end if;
    if check_expr is not null then stmt := stmt || format(' with check (%s)', check_expr); end if;
    execute stmt;
  end loop;
end;
$$;

revoke all on function public.kk_is_member(uuid) from public, anon, authenticated;
revoke all on function public.kk_has_role(uuid, text[]) from public, anon, authenticated;
drop function public.kk_is_member(uuid);
drop function public.kk_has_role(uuid, text[]);
