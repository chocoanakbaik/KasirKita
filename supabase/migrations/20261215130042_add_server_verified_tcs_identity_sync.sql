create or replace function public.kk_sync_tcs_identity(
  p_user_id uuid,
  p_tcs_account_id uuid,
  p_username text,
  p_display_name text,
  p_account_status text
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
     or p_account_status not in ('active','suspended','closed') then
    raise exception 'Invalid TCS identity payload' using errcode = '22023';
  end if;

  insert into private.kk_identity_refs(
    user_id, tcs_account_id, username, display_name, account_status, synced_at
  )
  values (
    p_user_id, p_tcs_account_id, p_username, p_display_name, p_account_status, now()
  )
  on conflict (user_id) do update set
    tcs_account_id = excluded.tcs_account_id,
    username = excluded.username,
    display_name = excluded.display_name,
    account_status = excluded.account_status,
    synced_at = now();
end;
$function$;

revoke all on function public.kk_sync_tcs_identity(uuid,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.kk_sync_tcs_identity(uuid,uuid,text,text,text) to service_role;
