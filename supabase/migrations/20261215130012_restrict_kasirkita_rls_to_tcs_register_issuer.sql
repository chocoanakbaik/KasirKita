do $$
declare t record;
begin
  for t in
    select tablename from pg_tables
    where schemaname='public' and tablename like 'kk_%'
    order by tablename
  loop
    execute format('drop policy if exists %I on public.%I','kk_require_tcs_register_issuer',t.tablename);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using ((auth.jwt()->>''iss'') = %L) with check ((auth.jwt()->>''iss'') = %L)',
      'kk_require_tcs_register_issuer',t.tablename,
      'https://cvfuviuqukqockiahtca.supabase.co/auth/v1',
      'https://cvfuviuqukqockiahtca.supabase.co/auth/v1'
    );
  end loop;
end;
$$;
