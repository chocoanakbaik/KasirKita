
-- Keep issuer evaluation statement-scoped and add indexes for KasirKita foreign keys.

do $policies$
declare
  t record;
  v_issuer constant text := 'https://cvfuviuqukqockiahtca.supabase.co/auth/v1';
begin
  for t in
    select tablename
    from pg_tables
    where schemaname='public' and tablename like 'kk\_%' escape '\'
  loop
    execute format('drop policy if exists kk_require_tcs_register_issuer on public.%I',t.tablename);
    execute format(
      'create policy kk_require_tcs_register_issuer on public.%I as restrictive for all to authenticated using (((select auth.jwt())->>''iss'') = %L) with check (((select auth.jwt())->>''iss'') = %L)',
      t.tablename,v_issuer,v_issuer
    );
  end loop;
end;
$policies$;

create index if not exists kk_audit_logs_actor_id_idx on public.kk_audit_logs(actor_id);
create index if not exists kk_audit_logs_business_id_idx on public.kk_audit_logs(business_id);
create index if not exists kk_businesses_owner_user_id_idx on public.kk_businesses(owner_user_id);
create index if not exists kk_cash_movements_business_id_idx on public.kk_cash_movements(business_id);
create index if not exists kk_cash_movements_created_by_idx on public.kk_cash_movements(created_by);
create index if not exists kk_cash_movements_shift_id_idx on public.kk_cash_movements(shift_id);
create index if not exists kk_customers_business_id_idx on public.kk_customers(business_id);
create index if not exists kk_employees_business_id_idx on public.kk_employees(business_id);
create index if not exists kk_expenses_created_by_idx on public.kk_expenses(created_by);
create index if not exists kk_expenses_outlet_id_idx on public.kk_expenses(outlet_id);
create index if not exists kk_expenses_shift_id_idx on public.kk_expenses(shift_id);
create index if not exists kk_kitchen_ticket_items_business_id_idx on public.kk_kitchen_ticket_items(business_id);
create index if not exists kk_kitchen_ticket_items_ticket_id_idx on public.kk_kitchen_ticket_items(ticket_id);
create index if not exists kk_kitchen_tickets_created_by_idx on public.kk_kitchen_tickets(created_by);
create index if not exists kk_kitchen_tickets_outlet_id_idx on public.kk_kitchen_tickets(outlet_id);
create index if not exists kk_memberships_user_id_idx on public.kk_memberships(user_id);
create index if not exists kk_order_items_business_id_idx on public.kk_order_items(business_id);
create index if not exists kk_order_items_employee_id_idx on public.kk_order_items(employee_id);
create index if not exists kk_order_items_order_id_idx on public.kk_order_items(order_id);
create index if not exists kk_order_items_product_id_idx on public.kk_order_items(product_id);
create index if not exists kk_order_items_variant_id_idx on public.kk_order_items(variant_id);
create index if not exists kk_orders_cashier_id_idx on public.kk_orders(cashier_id);
create index if not exists kk_orders_customer_id_idx on public.kk_orders(customer_id);
create index if not exists kk_orders_outlet_id_idx on public.kk_orders(outlet_id);
create index if not exists kk_orders_shift_id_idx on public.kk_orders(shift_id);
create index if not exists kk_payments_created_by_idx on public.kk_payments(created_by);
create index if not exists kk_payments_order_id_idx on public.kk_payments(order_id);
create index if not exists kk_product_variants_business_id_idx on public.kk_product_variants(business_id);
create index if not exists kk_product_variants_product_id_idx on public.kk_product_variants(product_id);
create index if not exists kk_products_category_id_idx on public.kk_products(category_id);
create index if not exists kk_receivable_payments_receivable_id_idx on public.kk_receivable_payments(receivable_id);
create index if not exists kk_receivable_payments_received_by_idx on public.kk_receivable_payments(received_by);
create index if not exists kk_receivable_payments_shift_id_idx on public.kk_receivable_payments(shift_id);
create index if not exists kk_receivables_business_id_idx on public.kk_receivables(business_id);
create index if not exists kk_receivables_customer_id_idx on public.kk_receivables(customer_id);
create index if not exists kk_receivables_order_id_idx on public.kk_receivables(order_id);
create index if not exists kk_refunds_created_by_idx on public.kk_refunds(created_by);
create index if not exists kk_refunds_order_id_idx on public.kk_refunds(order_id);
create index if not exists kk_refunds_shift_id_idx on public.kk_refunds(shift_id);
create index if not exists kk_shifts_business_id_idx on public.kk_shifts(business_id);
create index if not exists kk_shifts_closed_by_idx on public.kk_shifts(closed_by);
create index if not exists kk_shifts_opened_by_idx on public.kk_shifts(opened_by);
create index if not exists kk_stock_movements_created_by_idx on public.kk_stock_movements(created_by);
create index if not exists kk_stock_movements_order_id_idx on public.kk_stock_movements(order_id);
create index if not exists kk_stock_movements_outlet_id_idx on public.kk_stock_movements(outlet_id);
create index if not exists kk_stock_movements_product_id_idx on public.kk_stock_movements(product_id);

