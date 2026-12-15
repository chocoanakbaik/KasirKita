drop policy if exists kk_identity_refs_service_role_only on private.kk_identity_refs;
create policy kk_identity_refs_service_role_only on private.kk_identity_refs for all to service_role using (true) with check (true);

