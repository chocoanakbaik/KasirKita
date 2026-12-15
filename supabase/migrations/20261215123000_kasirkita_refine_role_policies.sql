-- Tighten tenant roles after initial KasirKita foundation.
-- Only owners can change membership and business ownership metadata.
drop policy if exists kk_membership_insert on public.kk_memberships;
create policy kk_membership_insert on public.kk_memberships for insert to authenticated
with check (public.kk_has_role(business_id,array['owner']) or (user_id=auth.uid() and role='owner' and exists(select 1 from public.kk_businesses b where b.id=business_id and b.owner_user_id=auth.uid())));
drop policy if exists kk_membership_update on public.kk_memberships;
create policy kk_membership_update on public.kk_memberships for update to authenticated
using (public.kk_has_role(business_id,array['owner'])) with check (public.kk_has_role(business_id,array['owner']));
drop policy if exists kk_business_update on public.kk_businesses;
create policy kk_business_update on public.kk_businesses for update to authenticated
using (public.kk_has_role(id,array['owner'])) with check (public.kk_has_role(id,array['owner']));
do $$ declare t text; begin
foreach t in array array['kk_categories','kk_products','kk_product_variants','kk_customers','kk_employees','kk_outlets'] loop
 execute format('drop policy if exists %I on public.%I',t||'_insert',t);
 execute format('create policy %I on public.%I for insert to authenticated with check(public.kk_has_role(business_id,array[''owner'',''admin'',''manager'']))',t||'_insert',t);
 execute format('drop policy if exists %I on public.%I',t||'_update',t);
 execute format('create policy %I on public.%I for update to authenticated using(public.kk_has_role(business_id,array[''owner'',''admin'',''manager''])) with check(public.kk_has_role(business_id,array[''owner'',''admin'',''manager'']))',t||'_update',t);
end loop;
foreach t in array array['kk_shifts','kk_cash_movements','kk_orders','kk_order_items','kk_stock_movements','kk_receivables'] loop
 execute format('drop policy if exists %I on public.%I',t||'_insert',t);
 execute format('create policy %I on public.%I for insert to authenticated with check(public.kk_has_role(business_id,array[''owner'',''admin'',''manager'',''cashier'']))',t||'_insert',t);
 execute format('drop policy if exists %I on public.%I',t||'_update',t);
 execute format('create policy %I on public.%I for update to authenticated using(public.kk_has_role(business_id,array[''owner'',''admin'',''manager'',''cashier''])) with check(public.kk_has_role(business_id,array[''owner'',''admin'',''manager'',''cashier'']))',t||'_update',t);
end loop;
drop policy if exists kk_audit_logs_update on public.kk_audit_logs;
end $$;
