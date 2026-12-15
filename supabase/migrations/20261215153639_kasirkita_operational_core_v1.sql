
-- KasirKita operational core: tenant onboarding, transactional sales, payment ledgers,
-- shifts, stock, receivables, refunds, expenses, and kitchen workflow.

alter table public.kk_businesses
  add column if not exists tax_rate numeric(5,2) not null default 0,
  add column if not exists currency text not null default 'IDR',
  add column if not exists timezone text not null default 'Asia/Jakarta',
  add column if not exists receipt_footer text;

alter table public.kk_businesses
  drop constraint if exists kk_businesses_tax_rate_check,
  add constraint kk_businesses_tax_rate_check check (tax_rate between 0 and 100),
  drop constraint if exists kk_businesses_currency_check,
  add constraint kk_businesses_currency_check check (currency ~ '^[A-Z]{3}$');

alter table public.kk_products
  add column if not exists cost_price bigint not null default 0,
  add column if not exists low_stock_threshold numeric(14,3) not null default 0,
  add column if not exists allow_fractional boolean not null default false,
  add column if not exists quantity_precision smallint not null default 0,
  add column if not exists service_duration_minutes smallint;

alter table public.kk_products
  drop constraint if exists kk_products_cost_price_check,
  add constraint kk_products_cost_price_check check (cost_price >= 0),
  drop constraint if exists kk_products_low_stock_threshold_check,
  add constraint kk_products_low_stock_threshold_check check (low_stock_threshold >= 0),
  drop constraint if exists kk_products_quantity_precision_check,
  add constraint kk_products_quantity_precision_check check (quantity_precision between 0 and 3),
  drop constraint if exists kk_products_service_duration_check,
  add constraint kk_products_service_duration_check check (service_duration_minutes is null or service_duration_minutes between 1 and 1440);

alter table public.kk_employees
  add column if not exists commission_type text not null default 'percentage',
  add column if not exists commission_fixed_amount bigint not null default 0;

alter table public.kk_employees
  drop constraint if exists kk_employees_commission_type_check,
  add constraint kk_employees_commission_type_check check (commission_type in ('percentage','fixed')),
  drop constraint if exists kk_employees_commission_fixed_amount_check,
  add constraint kk_employees_commission_fixed_amount_check check (commission_fixed_amount >= 0);

alter table public.kk_orders
  add column if not exists notes text,
  add column if not exists table_label text,
  add column if not exists refund_total bigint not null default 0,
  add column if not exists change_amount bigint not null default 0,
  add column if not exists kitchen_status text not null default 'not_required',
  add column if not exists updated_at timestamptz not null default now();

alter table public.kk_orders
  drop constraint if exists kk_orders_refund_total_check,
  add constraint kk_orders_refund_total_check check (refund_total >= 0 and refund_total <= total),
  drop constraint if exists kk_orders_change_amount_check,
  add constraint kk_orders_change_amount_check check (change_amount >= 0),
  drop constraint if exists kk_orders_kitchen_status_check,
  add constraint kk_orders_kitchen_status_check check (kitchen_status in ('not_required','queued','preparing','ready','served','cancelled'));

alter table public.kk_order_items
  add column if not exists variant_id uuid references public.kk_product_variants(id) on delete set null,
  add column if not exists variant_name_snapshot text,
  add column if not exists notes text,
  add column if not exists commission_rate_snapshot numeric(7,4),
  add column if not exists commission_type_snapshot text;

alter table public.kk_receivables
  add column if not exists notes text,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.kk_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  order_id uuid not null references public.kk_orders(id) on delete restrict,
  shift_id uuid not null references public.kk_shifts(id) on delete restrict,
  payment_method text not null check (payment_method in ('cash','bank_transfer','qris','debit_card','credit_card','other')),
  amount bigint not null check (amount > 0),
  tendered_amount bigint not null default 0 check (tendered_amount >= 0),
  change_amount bigint not null default 0 check (change_amount >= 0),
  reference text,
  created_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((payment_method = 'cash' and tendered_amount >= amount and change_amount = tendered_amount - amount)
      or (payment_method <> 'cash' and tendered_amount = amount and change_amount = 0))
);

create table if not exists public.kk_receivable_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  receivable_id uuid not null references public.kk_receivables(id) on delete restrict,
  shift_id uuid not null references public.kk_shifts(id) on delete restrict,
  payment_method text not null check (payment_method in ('cash','bank_transfer','qris','debit_card','credit_card','other')),
  amount bigint not null check (amount > 0),
  notes text,
  received_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.kk_refunds (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  order_id uuid not null references public.kk_orders(id) on delete restrict,
  shift_id uuid not null references public.kk_shifts(id) on delete restrict,
  amount bigint not null check (amount > 0),
  refund_method text not null check (refund_method in ('cash','bank_transfer','qris','debit_card','credit_card','other')),
  reason text not null check (length(btrim(reason)) between 3 and 500),
  restocked boolean not null default false,
  created_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.kk_expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  outlet_id uuid not null references public.kk_outlets(id) on delete restrict,
  shift_id uuid references public.kk_shifts(id) on delete restrict,
  category text not null check (length(btrim(category)) between 1 and 80),
  description text not null check (length(btrim(description)) between 1 and 300),
  amount bigint not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash','bank_transfer','qris','debit_card','credit_card','other')),
  created_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.kk_kitchen_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  outlet_id uuid not null references public.kk_outlets(id) on delete restrict,
  order_id uuid not null unique references public.kk_orders(id) on delete restrict,
  status text not null default 'queued' check (status in ('queued','preparing','ready','served','cancelled')),
  notes text,
  created_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.kk_kitchen_ticket_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  ticket_id uuid not null references public.kk_kitchen_tickets(id) on delete cascade,
  order_item_id uuid not null unique references public.kk_order_items(id) on delete restrict,
  status text not null default 'queued' check (status in ('queued','preparing','ready','served','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists kk_payments_business_created_idx on public.kk_payments(business_id,created_at desc);
create index if not exists kk_payments_shift_method_idx on public.kk_payments(shift_id,payment_method);
create index if not exists kk_receivable_payments_business_created_idx on public.kk_receivable_payments(business_id,created_at desc);
create index if not exists kk_refunds_business_created_idx on public.kk_refunds(business_id,created_at desc);
create index if not exists kk_expenses_business_created_idx on public.kk_expenses(business_id,created_at desc);
create index if not exists kk_kitchen_tickets_business_status_idx on public.kk_kitchen_tickets(business_id,status,created_at);
create index if not exists kk_stock_movements_product_outlet_idx on public.kk_stock_movements(business_id,outlet_id,product_id,created_at);

alter table public.kk_payments enable row level security;
alter table public.kk_receivable_payments enable row level security;
alter table public.kk_refunds enable row level security;
alter table public.kk_expenses enable row level security;
alter table public.kk_kitchen_tickets enable row level security;
alter table public.kk_kitchen_ticket_items enable row level security;

do $policies$
declare
  t text;
begin
  foreach t in array array['kk_payments','kk_receivable_payments','kk_refunds','kk_expenses','kk_kitchen_tickets','kk_kitchen_ticket_items'] loop
    execute format(
      'drop policy if exists %I on public.%I',
      'kk_require_tcs_register_issuer', t
    );
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using ((auth.jwt()->>''iss'') = %L) with check ((auth.jwt()->>''iss'') = %L)',
      'kk_require_tcs_register_issuer', t,
      'https://cvfuviuqukqockiahtca.supabase.co/auth/v1',
      'https://cvfuviuqukqockiahtca.supabase.co/auth/v1'
    );
  end loop;
end;
$policies$;

drop policy if exists kk_payments_select on public.kk_payments;
create policy kk_payments_select on public.kk_payments for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_payments_insert on public.kk_payments;
create policy kk_payments_insert on public.kk_payments for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier']::text[]));

drop policy if exists kk_receivable_payments_select on public.kk_receivable_payments;
create policy kk_receivable_payments_select on public.kk_receivable_payments for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_receivable_payments_insert on public.kk_receivable_payments;
create policy kk_receivable_payments_insert on public.kk_receivable_payments for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier']::text[]));

drop policy if exists kk_refunds_select on public.kk_refunds;
create policy kk_refunds_select on public.kk_refunds for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_refunds_insert on public.kk_refunds;
create policy kk_refunds_insert on public.kk_refunds for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager']::text[]));

drop policy if exists kk_expenses_select on public.kk_expenses;
create policy kk_expenses_select on public.kk_expenses for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_expenses_insert on public.kk_expenses;
create policy kk_expenses_insert on public.kk_expenses for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier']::text[]));
drop policy if exists kk_expenses_update on public.kk_expenses;
create policy kk_expenses_update on public.kk_expenses for update to authenticated using (private.kk_has_role(business_id,array['owner','admin','manager']::text[])) with check (private.kk_has_role(business_id,array['owner','admin','manager']::text[]));

drop policy if exists kk_kitchen_tickets_select on public.kk_kitchen_tickets;
create policy kk_kitchen_tickets_select on public.kk_kitchen_tickets for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_kitchen_tickets_insert on public.kk_kitchen_tickets;
create policy kk_kitchen_tickets_insert on public.kk_kitchen_tickets for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[]));
drop policy if exists kk_kitchen_tickets_update on public.kk_kitchen_tickets;
create policy kk_kitchen_tickets_update on public.kk_kitchen_tickets for update to authenticated using (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[])) with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[]));

drop policy if exists kk_kitchen_ticket_items_select on public.kk_kitchen_ticket_items;
create policy kk_kitchen_ticket_items_select on public.kk_kitchen_ticket_items for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_kitchen_ticket_items_insert on public.kk_kitchen_ticket_items;
create policy kk_kitchen_ticket_items_insert on public.kk_kitchen_ticket_items for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[]));
drop policy if exists kk_kitchen_ticket_items_update on public.kk_kitchen_ticket_items;
create policy kk_kitchen_ticket_items_update on public.kk_kitchen_ticket_items for update to authenticated using (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[])) with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[]));

grant select,insert on public.kk_payments,public.kk_receivable_payments,public.kk_refunds,public.kk_expenses,public.kk_kitchen_tickets,public.kk_kitchen_ticket_items to authenticated;
grant update on public.kk_expenses,public.kk_kitchen_tickets,public.kk_kitchen_ticket_items to authenticated;

create or replace function public.kk_create_business(
  p_name text,
  p_business_mode text,
  p_outlet_name text,
  p_address text default null,
  p_tax_rate numeric default 0,
  p_owner_display_name text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_business_id uuid;
  v_outlet_id uuid;
  v_employee_id uuid;
  v_category record;
  v_business_name text := btrim(coalesce(p_name,''));
  v_outlet_name text := btrim(coalesce(p_outlet_name,''));
begin
  if v_user_id is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if not private.kk_is_active_tcs_user() then raise exception 'Active TCS Account and KasirKita membership are required' using errcode='42501'; end if;
  if length(v_business_name) not between 1 and 120 then raise exception 'Business name must contain 1 to 120 characters' using errcode='22023'; end if;
  if length(v_outlet_name) not between 1 and 120 then raise exception 'Outlet name must contain 1 to 120 characters' using errcode='22023'; end if;
  if p_business_mode not in ('warteg','kedai_kopi','booth_makanan_minuman','angkringan','barber','salon','steam_cuci_mobil_motor','sembako','kosmetik','petshop','agen','toko') then
    raise exception 'Unsupported business mode' using errcode='22023';
  end if;
  if coalesce(p_tax_rate,0) < 0 or coalesce(p_tax_rate,0) > 100 then raise exception 'Tax rate must be between 0 and 100' using errcode='22023'; end if;

  insert into public.kk_businesses(name,business_mode,owner_user_id,tax_rate,currency,timezone)
  values(v_business_name,p_business_mode,v_user_id,coalesce(p_tax_rate,0),'IDR','Asia/Jakarta')
  returning id into v_business_id;

  insert into public.kk_memberships(business_id,user_id,role)
  values(v_business_id,v_user_id,'owner');

  insert into public.kk_outlets(business_id,name,address,is_active)
  values(v_business_id,v_outlet_name,nullif(btrim(coalesce(p_address,'')),''),true)
  returning id into v_outlet_id;

  for v_category in
    select seed.category_name, seed.category_kind
    from (values
      ('warteg','Makanan','product'),('warteg','Minuman','product'),('warteg','Lauk','product'),('warteg','Tambahan','addon'),
      ('kedai_kopi','Kopi','product'),('kedai_kopi','Non-kopi','product'),('kedai_kopi','Makanan','product'),('kedai_kopi','Tambahan','addon'),
      ('booth_makanan_minuman','Makanan','product'),('booth_makanan_minuman','Minuman','product'),('booth_makanan_minuman','Tambahan','addon'),
      ('angkringan','Makanan','product'),('angkringan','Minuman','product'),('angkringan','Sate dan tusukan','product'),('angkringan','Tambahan','addon'),
      ('barber','Potong rambut','service'),('barber','Perawatan','service'),('barber','Tambahan','addon'),
      ('salon','Perawatan rambut','service'),('salon','Perawatan wajah','service'),('salon','Perawatan kuku','service'),('salon','Tambahan','addon'),
      ('steam_cuci_mobil_motor','Cuci kendaraan','service'),('steam_cuci_mobil_motor','Detailing','service'),('steam_cuci_mobil_motor','Tambahan','addon'),
      ('sembako','Bahan pokok','product'),('sembako','Minuman','product'),('sembako','Bumbu dan dapur','product'),('sembako','Kebutuhan rumah','product'),
      ('kosmetik','Skincare','product'),('kosmetik','Makeup','product'),('kosmetik','Body care','product'),('kosmetik','Aksesori','product'),
      ('petshop','Makanan hewan','product'),('petshop','Aksesori','product'),('petshop','Perawatan','service'),
      ('agen','Barang dagangan','product'),('agen','Jasa','service'),
      ('toko','Barang dagangan','product'),('toko','Perlengkapan','product'),('toko','Aksesori','product')
    ) as seed(mode,category_name,category_kind)
    where seed.mode=p_business_mode
  loop
    insert into public.kk_categories(business_id,name,kind)
    values(v_business_id,v_category.category_name,v_category.category_kind);
  end loop;

  if p_business_mode in ('barber','salon','steam_cuci_mobil_motor') then
    insert into public.kk_employees(business_id,name,role_title,commission_rate,commission_type,commission_fixed_amount,is_active)
    values(v_business_id,coalesce(nullif(btrim(p_owner_display_name),''),'Pemilik'),'Pemilik',0,'percentage',0,true)
    returning id into v_employee_id;
  end if;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_business_id,v_user_id,'business.created','business',v_business_id,
    jsonb_build_object('business_mode',p_business_mode,'outlet_id',v_outlet_id));

  return jsonb_build_object(
    'business_id',v_business_id,
    'outlet_id',v_outlet_id,
    'business_mode',p_business_mode,
    'default_employee_id',v_employee_id
  );
end;
$function$;

revoke all on function public.kk_create_business(text,text,text,text,numeric,text) from public,anon;
grant execute on function public.kk_create_business(text,text,text,text,numeric,text) to authenticated;

create or replace function public.kk_open_shift(
  p_business_id uuid,
  p_outlet_id uuid,
  p_opening_cash bigint
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_shift_id uuid;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_opening_cash is null or p_opening_cash < 0 then raise exception 'Opening cash cannot be negative' using errcode='22023'; end if;
  if not private.kk_has_role(p_business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to open a shift' using errcode='42501'; end if;
  if not exists(select 1 from public.kk_outlets o where o.id=p_outlet_id and o.business_id=p_business_id and o.is_active) then raise exception 'Outlet is not active or does not belong to this business' using errcode='22023'; end if;

  insert into public.kk_shifts(business_id,outlet_id,opened_by,opening_cash,status)
  values(p_business_id,p_outlet_id,auth.uid(),p_opening_cash,'open')
  returning id into v_shift_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(p_business_id,auth.uid(),'shift.opened','shift',v_shift_id,jsonb_build_object('opening_cash',p_opening_cash));

  return jsonb_build_object('shift_id',v_shift_id,'status','open','opening_cash',p_opening_cash);
exception
  when unique_violation then
    raise exception 'This outlet already has an open shift' using errcode='23505';
end;
$function$;

revoke all on function public.kk_open_shift(uuid,uuid,bigint) from public,anon;
grant execute on function public.kk_open_shift(uuid,uuid,bigint) to authenticated;

create or replace function public.kk_close_shift(
  p_shift_id uuid,
  p_counted_cash bigint,
  p_close_note text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_shift public.kk_shifts%rowtype;
  v_cash_sales bigint := 0;
  v_cash_receivables bigint := 0;
  v_cash_movements bigint := 0;
  v_cash_refunds bigint := 0;
  v_expected bigint := 0;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_counted_cash is null or p_counted_cash < 0 then raise exception 'Counted cash cannot be negative' using errcode='22023'; end if;

  select * into v_shift from public.kk_shifts where id=p_shift_id for update;
  if not found then raise exception 'Shift not found' using errcode='P0002'; end if;
  if v_shift.status <> 'open' then raise exception 'Shift is already closed' using errcode='22023'; end if;
  if not private.kk_has_role(v_shift.business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to close this shift' using errcode='42501'; end if;
  if v_shift.opened_by <> auth.uid() and not private.kk_has_role(v_shift.business_id,array['owner','admin','manager']::text[]) then
    raise exception 'Only the shift owner or a manager can close this shift' using errcode='42501';
  end if;

  select coalesce(sum(p.amount),0) into v_cash_sales
  from public.kk_payments p where p.shift_id=p_shift_id and p.payment_method='cash';

  select coalesce(sum(p.amount),0) into v_cash_receivables
  from public.kk_receivable_payments p where p.shift_id=p_shift_id and p.payment_method='cash';

  select coalesce(sum(case when movement_type='cash_in' then amount else -amount end),0)
  into v_cash_movements
  from public.kk_cash_movements where shift_id=p_shift_id;

  select coalesce(sum(r.amount),0) into v_cash_refunds
  from public.kk_refunds r where r.shift_id=p_shift_id and r.refund_method='cash';

  v_expected := v_shift.opening_cash + v_cash_sales + v_cash_receivables + v_cash_movements - v_cash_refunds;

  update public.kk_shifts
  set expected_cash=v_expected,
      counted_cash=p_counted_cash,
      cash_variance=p_counted_cash-v_expected,
      status='closed',
      closed_by=auth.uid(),
      closed_at=now(),
      close_note=nullif(btrim(coalesce(p_close_note,'')),'')
  where id=p_shift_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_shift.business_id,auth.uid(),'shift.closed','shift',p_shift_id,
    jsonb_build_object('expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_variance',p_counted_cash-v_expected));

  return jsonb_build_object('shift_id',p_shift_id,'expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_variance',p_counted_cash-v_expected,'status','closed');
end;
$function$;

revoke all on function public.kk_close_shift(uuid,bigint,text) from public,anon;
grant execute on function public.kk_close_shift(uuid,bigint,text) to authenticated;

create or replace function public.kk_add_cash_movement(
  p_shift_id uuid,
  p_movement_type text,
  p_amount bigint,
  p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_shift public.kk_shifts%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_movement_type not in ('cash_in','cash_out') or p_amount is null or p_amount <= 0 then raise exception 'Cash movement data is invalid' using errcode='22023'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 300 then raise exception 'A clear reason is required' using errcode='22023'; end if;

  select * into v_shift from public.kk_shifts where id=p_shift_id for update;
  if not found or v_shift.status <> 'open' then raise exception 'An open shift is required' using errcode='22023'; end if;
  if not private.kk_has_role(v_shift.business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to change the cash drawer' using errcode='42501'; end if;

  insert into public.kk_cash_movements(business_id,shift_id,movement_type,amount,reason,created_by)
  values(v_shift.business_id,p_shift_id,p_movement_type,p_amount,btrim(p_reason),auth.uid())
  returning id into v_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_shift.business_id,auth.uid(),'cash.'||p_movement_type,'cash_movement',v_id,jsonb_build_object('amount',p_amount,'reason',btrim(p_reason)));

  return jsonb_build_object('movement_id',v_id,'movement_type',p_movement_type,'amount',p_amount);
end;
$function$;

revoke all on function public.kk_add_cash_movement(uuid,text,bigint,text) from public,anon;
grant execute on function public.kk_add_cash_movement(uuid,text,bigint,text) to authenticated;

create or replace function public.kk_record_stock_adjustment(
  p_business_id uuid,
  p_outlet_id uuid,
  p_product_id uuid,
  p_quantity_delta numeric,
  p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_product public.kk_products%rowtype;
  v_stock numeric(14,3);
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if not private.kk_has_role(p_business_id,array['owner','admin','manager']::text[]) then raise exception 'Only managers can adjust stock' using errcode='42501'; end if;
  if p_quantity_delta is null or p_quantity_delta=0 or abs(p_quantity_delta)>1000000 then raise exception 'Stock adjustment quantity is invalid' using errcode='22023'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 300 then raise exception 'A stock adjustment reason is required' using errcode='22023'; end if;

  select * into v_product from public.kk_products
  where id=p_product_id and business_id=p_business_id and track_stock and is_active
  for update;
  if not found then raise exception 'Stock-tracked product not found' using errcode='P0002'; end if;
  if not exists(select 1 from public.kk_outlets where id=p_outlet_id and business_id=p_business_id and is_active) then raise exception 'Outlet is invalid' using errcode='22023'; end if;

  select coalesce(sum(quantity_delta),0) into v_stock
  from public.kk_stock_movements
  where business_id=p_business_id and outlet_id=p_outlet_id and product_id=p_product_id;

  if v_stock + p_quantity_delta < 0 then raise exception 'Stock cannot become negative' using errcode='22023'; end if;

  insert into public.kk_stock_movements(business_id,outlet_id,product_id,quantity_delta,reason,created_by)
  values(p_business_id,p_outlet_id,p_product_id,p_quantity_delta,btrim(p_reason),auth.uid())
  returning id into v_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(p_business_id,auth.uid(),'stock.adjusted','stock_movement',v_id,jsonb_build_object('product_id',p_product_id,'quantity_delta',p_quantity_delta,'reason',btrim(p_reason)));

  return jsonb_build_object('movement_id',v_id,'quantity_delta',p_quantity_delta,'stock_after',v_stock+p_quantity_delta);
end;
$function$;

revoke all on function public.kk_record_stock_adjustment(uuid,uuid,uuid,numeric,text) from public,anon;
grant execute on function public.kk_record_stock_adjustment(uuid,uuid,uuid,numeric,text) to authenticated;

create or replace function public.kk_receive_receivable_payment(
  p_receivable_id uuid,
  p_shift_id uuid,
  p_amount bigint,
  p_payment_method text,
  p_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_receivable public.kk_receivables%rowtype;
  v_shift public.kk_shifts%rowtype;
  v_outstanding bigint;
  v_new_paid bigint;
  v_payment_id uuid;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Payment amount must be positive' using errcode='22023'; end if;
  if p_payment_method not in ('cash','bank_transfer','qris','debit_card','credit_card','other') then raise exception 'Payment method is invalid' using errcode='22023'; end if;

  select * into v_receivable from public.kk_receivables where id=p_receivable_id for update;
  if not found then raise exception 'Receivable not found' using errcode='P0002'; end if;
  if not private.kk_has_role(v_receivable.business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to collect receivables' using errcode='42501'; end if;

  select * into v_shift from public.kk_shifts where id=p_shift_id and business_id=v_receivable.business_id and status='open' for update;
  if not found then raise exception 'An open shift for this business is required' using errcode='22023'; end if;

  v_outstanding := v_receivable.original_amount-v_receivable.paid_amount;
  if p_amount > v_outstanding then raise exception 'Payment exceeds outstanding balance' using errcode='22023'; end if;
  v_new_paid := v_receivable.paid_amount+p_amount;

  insert into public.kk_receivable_payments(business_id,receivable_id,shift_id,payment_method,amount,notes,received_by)
  values(v_receivable.business_id,p_receivable_id,p_shift_id,p_payment_method,p_amount,nullif(btrim(coalesce(p_notes,'')),''),auth.uid())
  returning id into v_payment_id;

  update public.kk_receivables
  set paid_amount=v_new_paid,
      status=case when v_new_paid=v_receivable.original_amount then 'paid' else 'partial' end,
      updated_at=now()
  where id=p_receivable_id;

  update public.kk_orders
  set paid_amount=paid_amount+p_amount,
      payment_status=case when paid_amount+p_amount>=total then 'paid' else 'partial' end,
      updated_at=now()
  where id=v_receivable.order_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_receivable.business_id,auth.uid(),'receivable.payment_received','receivable',p_receivable_id,
    jsonb_build_object('payment_id',v_payment_id,'amount',p_amount,'method',p_payment_method));

  return jsonb_build_object('payment_id',v_payment_id,'paid_amount',v_new_paid,'outstanding_amount',v_receivable.original_amount-v_new_paid);
end;
$function$;

revoke all on function public.kk_receive_receivable_payment(uuid,uuid,bigint,text,text) from public,anon;
grant execute on function public.kk_receive_receivable_payment(uuid,uuid,bigint,text,text) to authenticated;

create or replace function public.kk_add_expense(
  p_business_id uuid,
  p_outlet_id uuid,
  p_shift_id uuid,
  p_category text,
  p_description text,
  p_amount bigint,
  p_payment_method text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_id uuid;
  v_shift public.kk_shifts%rowtype;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if not private.kk_has_role(p_business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to record expenses' using errcode='42501'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Expense amount must be positive' using errcode='22023'; end if;
  if p_payment_method not in ('cash','bank_transfer','qris','debit_card','credit_card','other') then raise exception 'Payment method is invalid' using errcode='22023'; end if;
  if length(btrim(coalesce(p_category,''))) not between 1 and 80 or length(btrim(coalesce(p_description,''))) not between 1 and 300 then raise exception 'Expense description is invalid' using errcode='22023'; end if;
  if not exists(select 1 from public.kk_outlets where id=p_outlet_id and business_id=p_business_id and is_active) then raise exception 'Outlet is invalid' using errcode='22023'; end if;

  if p_payment_method='cash' then
    select * into v_shift from public.kk_shifts where id=p_shift_id and business_id=p_business_id and outlet_id=p_outlet_id and status='open' for update;
    if not found then raise exception 'An open shift is required for cash expenses' using errcode='22023'; end if;
  elsif p_shift_id is not null then
    select * into v_shift from public.kk_shifts where id=p_shift_id and business_id=p_business_id and outlet_id=p_outlet_id and status='open' for update;
    if not found then raise exception 'Selected shift is not open' using errcode='22023'; end if;
  end if;

  insert into public.kk_expenses(business_id,outlet_id,shift_id,category,description,amount,payment_method,created_by)
  values(p_business_id,p_outlet_id,p_shift_id,btrim(p_category),btrim(p_description),p_amount,p_payment_method,auth.uid())
  returning id into v_id;

  if p_payment_method='cash' then
    insert into public.kk_cash_movements(business_id,shift_id,movement_type,amount,reason,created_by)
    values(p_business_id,p_shift_id,'cash_out',p_amount,'Pengeluaran: '||btrim(p_description),auth.uid());
  end if;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(p_business_id,auth.uid(),'expense.created','expense',v_id,jsonb_build_object('amount',p_amount,'payment_method',p_payment_method));

  return jsonb_build_object('expense_id',v_id,'amount',p_amount);
end;
$function$;

revoke all on function public.kk_add_expense(uuid,uuid,uuid,text,text,bigint,text) from public,anon;
grant execute on function public.kk_add_expense(uuid,uuid,uuid,text,text,bigint,text) to authenticated;

create or replace function public.kk_update_kitchen_ticket(
  p_ticket_id uuid,
  p_status text,
  p_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_ticket public.kk_kitchen_tickets%rowtype;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_status not in ('preparing','ready','served','cancelled') then raise exception 'Kitchen status is invalid' using errcode='22023'; end if;

  select * into v_ticket from public.kk_kitchen_tickets where id=p_ticket_id for update;
  if not found then raise exception 'Kitchen ticket not found' using errcode='P0002'; end if;
  if not private.kk_has_role(v_ticket.business_id,array['owner','admin','manager','cashier','staff']::text[]) then raise exception 'You do not have permission to update kitchen tickets' using errcode='42501'; end if;
  if v_ticket.status in ('served','cancelled') then raise exception 'Completed kitchen tickets cannot be changed' using errcode='22023'; end if;
  if (v_ticket.status='queued' and p_status='served') then raise exception 'A ticket must be marked ready before serving' using errcode='22023'; end if;
  if (v_ticket.status='ready' and p_status='preparing') then raise exception 'A ready ticket cannot return to preparation' using errcode='22023'; end if;

  update public.kk_kitchen_tickets set status=p_status,notes=coalesce(nullif(btrim(coalesce(p_notes,'')),''),notes),updated_at=now() where id=p_ticket_id;
  update public.kk_kitchen_ticket_items set status=p_status,updated_at=now() where ticket_id=p_ticket_id;

  update public.kk_orders
  set kitchen_status=p_status,updated_at=now()
  where id=v_ticket.order_id;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_ticket.business_id,auth.uid(),'kitchen.status_changed','kitchen_ticket',p_ticket_id,jsonb_build_object('status',p_status));

  return jsonb_build_object('ticket_id',p_ticket_id,'status',p_status);
end;
$function$;

revoke all on function public.kk_update_kitchen_ticket(uuid,text,text) from public,anon;
grant execute on function public.kk_update_kitchen_ticket(uuid,text,text) to authenticated;

create or replace function public.kk_refund_order(
  p_order_id uuid,
  p_shift_id uuid,
  p_amount bigint,
  p_refund_method text,
  p_reason text,
  p_restock boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_order public.kk_orders%rowtype;
  v_shift public.kk_shifts%rowtype;
  v_refund_id uuid;
  v_new_refund_total bigint;
  v_item record;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Refund amount must be positive' using errcode='22023'; end if;
  if p_refund_method not in ('cash','bank_transfer','qris','debit_card','credit_card','other') then raise exception 'Refund method is invalid' using errcode='22023'; end if;
  if length(btrim(coalesce(p_reason,''))) not between 3 and 500 then raise exception 'A refund reason is required' using errcode='22023'; end if;

  select * into v_order from public.kk_orders where id=p_order_id for update;
  if not found then raise exception 'Order not found' using errcode='P0002'; end if;
  if not private.kk_has_role(v_order.business_id,array['owner','admin','manager']::text[]) then raise exception 'Only managers can approve refunds' using errcode='42501'; end if;
  if v_order.payment_status <> 'paid' or v_order.paid_amount <> v_order.total then raise exception 'Credit and partially paid orders must be settled before refund' using errcode='22023'; end if;
  if p_amount > v_order.paid_amount-v_order.refund_total then raise exception 'Refund exceeds the refundable balance' using errcode='22023'; end if;

  select * into v_shift from public.kk_shifts where id=p_shift_id and business_id=v_order.business_id and outlet_id=v_order.outlet_id and status='open' for update;
  if not found then raise exception 'An open shift for this outlet is required' using errcode='22023'; end if;

  if p_restock and (p_amount <> v_order.total or v_order.refund_total <> 0) then
    raise exception 'Stock can only be returned with a full first-time refund' using errcode='22023';
  end if;

  insert into public.kk_refunds(business_id,order_id,shift_id,amount,refund_method,reason,restocked,created_by)
  values(v_order.business_id,p_order_id,p_shift_id,p_amount,p_refund_method,btrim(p_reason),p_restock,auth.uid())
  returning id into v_refund_id;

  v_new_refund_total := v_order.refund_total+p_amount;
  update public.kk_orders
  set refund_total=v_new_refund_total,
      status=case when v_new_refund_total>=v_order.total then 'refunded' else status end,
      updated_at=now()
  where id=p_order_id;

  if p_restock then
    for v_item in
      select oi.product_id,oi.quantity,p.track_stock
      from public.kk_order_items oi
      join public.kk_products p on p.id=oi.product_id
      where oi.order_id=p_order_id and oi.business_id=v_order.business_id
    loop
      if v_item.track_stock and v_item.product_id is not null then
        insert into public.kk_stock_movements(business_id,outlet_id,product_id,order_id,quantity_delta,reason,created_by)
        values(v_order.business_id,v_order.outlet_id,v_item.product_id,p_order_id,v_item.quantity,'refund_restock',auth.uid());
      end if;
    end loop;
  end if;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_order.business_id,auth.uid(),'order.refunded','order',p_order_id,
    jsonb_build_object('refund_id',v_refund_id,'amount',p_amount,'method',p_refund_method,'restocked',p_restock,'reason',btrim(p_reason)));

  return jsonb_build_object('refund_id',v_refund_id,'order_id',p_order_id,'refund_total',v_new_refund_total,'status',case when v_new_refund_total>=v_order.total then 'refunded' else 'completed' end);
end;
$function$;

revoke all on function public.kk_refund_order(uuid,uuid,bigint,text,text,boolean) from public,anon;
grant execute on function public.kk_refund_order(uuid,uuid,bigint,text,text,boolean) to authenticated;

create or replace function public.kk_checkout(
  p_business_id uuid,
  p_outlet_id uuid,
  p_shift_id uuid,
  p_customer_id uuid,
  p_order_type text,
  p_order_discount bigint,
  p_notes text,
  p_table_label text,
  p_due_at date,
  p_idempotency_key uuid,
  p_lines jsonb,
  p_payments jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_business_mode text;
  v_tax_rate numeric;
  v_timezone text;
  v_shift public.kk_shifts%rowtype;
  v_product record;
  v_variant record;
  v_employee record;
  v_line jsonb;
  v_payment jsonb;
  v_product_id uuid;
  v_variant_id uuid;
  v_employee_id uuid;
  v_quantity numeric(14,3);
  v_unit_price bigint;
  v_line_discount bigint;
  v_gross bigint;
  v_line_total bigint;
  v_subtotal bigint := 0;
  v_line_discounts bigint := 0;
  v_order_discount bigint := 0;
  v_tax bigint := 0;
  v_total bigint := 0;
  v_paid bigint := 0;
  v_change bigint := 0;
  v_credit bigint := 0;
  v_tendered bigint;
  v_payment_amount bigint;
  v_payment_method text;
  v_payment_change bigint;
  v_payment_status text;
  v_order_id uuid;
  v_existing record;
  v_order_number text;
  v_order_seq bigint;
  v_business_date date;
  v_item_id uuid;
  v_ticket_id uuid;
  v_kitchen boolean := false;
  v_reserved_stock jsonb := '{}'::jsonb;
  v_already_reserved numeric := 0;
  v_stock_balance numeric := 0;
  v_commission_amount bigint;
  v_commission_rate numeric(7,4);
  v_commission_type text;
  v_variant_name text;
  v_items jsonb := '[]'::jsonb;
  v_payments jsonb := '[]'::jsonb;
  v_customer public.kk_customers%rowtype;
begin
  if v_user_id is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_idempotency_key is null then raise exception 'An idempotency key is required' using errcode='22023'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'The order must contain 1 to 100 items' using errcode='22023'; end if;
  if p_payments is not null and jsonb_typeof(p_payments) <> 'array' then raise exception 'Payment allocation must be an array' using errcode='22023'; end if;
  if p_payments is not null and jsonb_array_length(p_payments) > 10 then raise exception 'Too many payment methods' using errcode='22023'; end if;
  if coalesce(p_order_discount,0) < 0 then raise exception 'Order discount cannot be negative' using errcode='22023'; end if;
  if not private.kk_has_role(p_business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'You do not have permission to create sales' using errcode='42501'; end if;

  select b.business_mode,b.tax_rate,b.timezone
  into v_business_mode,v_tax_rate,v_timezone
  from public.kk_businesses b
  where b.id=p_business_id;
  if not found then raise exception 'Business not found' using errcode='P0002'; end if;

  if not exists(select 1 from public.kk_outlets o where o.id=p_outlet_id and o.business_id=p_business_id and o.is_active) then raise exception 'Outlet is invalid' using errcode='22023'; end if;

  select * into v_shift from public.kk_shifts
  where id=p_shift_id and business_id=p_business_id and outlet_id=p_outlet_id and status='open'
  for update;
  if not found then raise exception 'An open shift is required before checkout' using errcode='22023'; end if;

  if p_order_type not in ('walk_in','dine_in','takeaway','delivery','service') then raise exception 'Order type is invalid' using errcode='22023'; end if;
  if v_business_mode in ('barber','salon','steam_cuci_mobil_motor') and p_order_type not in ('service','walk_in') then raise exception 'This business uses service orders' using errcode='22023'; end if;
  if v_business_mode not in ('barber','salon','steam_cuci_mobil_motor') and p_order_type='service' then raise exception 'Service order type is not valid for this business mode' using errcode='22023'; end if;

  select id,order_number,total,paid_amount,payment_status
  into v_existing
  from public.kk_orders
  where business_id=p_business_id and idempotency_key=p_idempotency_key;
  if found then
    return jsonb_build_object('ok',true,'duplicate',true,'order_id',v_existing.id,'order_number',v_existing.order_number,'total',v_existing.total,'paid_amount',v_existing.paid_amount,'payment_status',v_existing.payment_status);
  end if;

  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_product_id := nullif(v_line->>'product_id','')::uuid;
    v_variant_id := nullif(v_line->>'variant_id','')::uuid;
    v_employee_id := nullif(v_line->>'employee_id','')::uuid;
    v_quantity := nullif(v_line->>'quantity','')::numeric(14,3);
    v_line_discount := coalesce(nullif(v_line->>'discount','')::bigint,0);
    if v_product_id is null or v_quantity is null or v_quantity <= 0 or v_quantity > 1000000 then raise exception 'Order item data is invalid' using errcode='22023'; end if;
    if v_line_discount < 0 then raise exception 'Item discount cannot be negative' using errcode='22023'; end if;

    select p.id,p.name,p.unit,p.price_retail,p.price_wholesale,p.wholesale_min_qty,p.track_stock,p.allow_fractional,p.quantity_precision,
           coalesce(c.kind,'product') as category_kind
    into v_product
    from public.kk_products p
    left join public.kk_categories c on c.id=p.category_id and c.business_id=p.business_id
    where p.id=v_product_id and p.business_id=p_business_id and p.is_active
    for update of p;
    if not found then raise exception 'A product or service is unavailable' using errcode='22023'; end if;

    if not v_product.allow_fractional and v_quantity <> trunc(v_quantity) then raise exception 'This item only accepts whole quantities' using errcode='22023'; end if;
    if v_quantity <> round(v_quantity,v_product.quantity_precision) then raise exception 'Item quantity exceeds its configured precision' using errcode='22023'; end if;

    v_unit_price := v_product.price_retail;
    v_variant_name := null;
    if v_product.price_wholesale is not null and v_product.wholesale_min_qty is not null and v_quantity >= v_product.wholesale_min_qty then
      v_unit_price := v_product.price_wholesale;
    end if;

    if v_variant_id is not null then
      select name,price_delta into v_variant
      from public.kk_product_variants
      where id=v_variant_id and product_id=v_product_id and business_id=p_business_id;
      if not found then raise exception 'Selected product variant is invalid' using errcode='22023'; end if;
      v_variant_name := v_variant.name;
      v_unit_price := v_unit_price+v_variant.price_delta;
    end if;
    if v_unit_price < 0 then raise exception 'The calculated item price is invalid' using errcode='22023'; end if;

    v_gross := round(v_quantity*v_unit_price)::bigint;
    if v_line_discount > v_gross then raise exception 'Item discount exceeds its subtotal' using errcode='22023'; end if;
    v_line_total := v_gross-v_line_discount;

    v_commission_amount := 0;
    v_commission_rate := null;
    v_commission_type := null;
    if v_employee_id is not null then
      select id,commission_rate,commission_type,commission_fixed_amount
      into v_employee
      from public.kk_employees
      where id=v_employee_id and business_id=p_business_id and is_active;
      if not found then raise exception 'Assigned employee is unavailable' using errcode='22023'; end if;
      v_commission_rate := v_employee.commission_rate;
      v_commission_type := v_employee.commission_type;
      if v_employee.commission_type='percentage' then
        v_commission_amount := round(v_line_total*v_employee.commission_rate/100)::bigint;
      else
        v_commission_amount := round(v_employee.commission_fixed_amount*v_quantity)::bigint;
      end if;
    elsif v_product.category_kind='service' and v_business_mode in ('barber','salon','steam_cuci_mobil_motor') then
      raise exception 'Every service line must have an assigned employee' using errcode='22023';
    end if;

    if v_product.track_stock then
      select coalesce(sum(sm.quantity_delta),0) into v_stock_balance
      from public.kk_stock_movements sm
      where sm.business_id=p_business_id and sm.outlet_id=p_outlet_id and sm.product_id=v_product_id;
      v_already_reserved := coalesce((v_reserved_stock->>v_product_id::text)::numeric,0);
      if v_stock_balance-v_already_reserved < v_quantity then
        raise exception 'Insufficient stock for %',v_product.name using errcode='22023';
      end if;
      v_reserved_stock := jsonb_set(v_reserved_stock,array[v_product_id::text],to_jsonb(v_already_reserved+v_quantity),true);
    end if;

    v_subtotal := v_subtotal+v_gross;
    v_line_discounts := v_line_discounts+v_line_discount;
    v_items := v_items||jsonb_build_array(jsonb_build_object(
      'product_id',v_product_id,
      'variant_id',v_variant_id,
      'variant_name',v_variant_name,
      'employee_id',v_employee_id,
      'item_name',v_product.name,
      'unit',v_product.unit,
      'quantity',v_quantity,
      'unit_price',v_unit_price,
      'discount',v_line_discount,
      'line_total',v_line_total,
      'commission_amount',v_commission_amount,
      'commission_rate',v_commission_rate,
      'commission_type',v_commission_type,
      'notes',nullif(btrim(coalesce(v_line->>'notes','')),''),
      'track_stock',v_product.track_stock,
      'category_kind',v_product.category_kind
    ));
  end loop;

  v_order_discount := coalesce(p_order_discount,0);
  if v_order_discount > v_subtotal-v_line_discounts then raise exception 'Order discount exceeds the remaining subtotal' using errcode='22023'; end if;
  v_tax := round((v_subtotal-v_line_discounts-v_order_discount)*v_tax_rate/100)::bigint;
  v_total := v_subtotal-v_line_discounts-v_order_discount+v_tax;

  for v_payment in select value from jsonb_array_elements(coalesce(p_payments,'[]'::jsonb))
  loop
    v_payment_method := v_payment->>'method';
    v_payment_amount := nullif(v_payment->>'amount','')::bigint;
    v_tendered := coalesce(nullif(v_payment->>'tendered_amount','')::bigint,v_payment_amount);
    if v_payment_method not in ('cash','bank_transfer','qris','debit_card','credit_card','other') or v_payment_amount is null or v_payment_amount <= 0 then
      raise exception 'Payment data is invalid' using errcode='22023';
    end if;
    if v_payment_method='cash' then
      if v_tendered < v_payment_amount then raise exception 'Cash tendered is less than the amount due' using errcode='22023'; end if;
      v_payment_change := v_tendered-v_payment_amount;
    else
      if v_tendered <> v_payment_amount then raise exception 'Non-cash tendered amount must equal the payment amount' using errcode='22023'; end if;
      v_payment_change := 0;
    end if;
    v_paid := v_paid+v_payment_amount;
    v_change := v_change+v_payment_change;
    v_payments := v_payments||jsonb_build_array(jsonb_build_object(
      'method',v_payment_method,'amount',v_payment_amount,'tendered_amount',v_tendered,
      'change_amount',v_payment_change,'reference',nullif(btrim(coalesce(v_payment->>'reference','')),'')
    ));
  end loop;

  if v_paid > v_total then raise exception 'Payments exceed the order total' using errcode='22023'; end if;
  v_credit := v_total-v_paid;
  if v_credit > 0 then
    if p_customer_id is null then raise exception 'A customer is required for unpaid balances' using errcode='22023'; end if;
    select * into v_customer from public.kk_customers where id=p_customer_id and business_id=p_business_id for update;
    if not found then raise exception 'Customer is invalid' using errcode='22023'; end if;
    if v_customer.credit_limit <= 0 then raise exception 'This customer does not have a credit limit' using errcode='22023'; end if;
    if (select coalesce(sum(r.original_amount-r.paid_amount),0) from public.kk_receivables r where r.customer_id=p_customer_id and r.business_id=p_business_id and r.status in ('open','partial'))+v_credit > v_customer.credit_limit then
      raise exception 'Customer credit limit would be exceeded' using errcode='22023';
    end if;
  end if;

  v_payment_status := case when v_paid=v_total then 'paid' when v_paid=0 then 'credit' else 'partial' end;
  v_kitchen := v_business_mode in ('warteg','kedai_kopi','booth_makanan_minuman','angkringan') and p_order_type in ('walk_in','dine_in','takeaway','delivery');
  v_business_date := (now() at time zone v_timezone)::date;
  perform pg_advisory_xact_lock(hashtext(p_business_id::text),hashtext(v_business_date::text));
  select count(*)+1 into v_order_seq
  from public.kk_orders o
  where o.business_id=p_business_id and (o.created_at at time zone v_timezone)::date=v_business_date;
  v_order_number := 'KK-'||to_char(v_business_date,'YYMMDD')||'-'||lpad(v_order_seq::text,4,'0');

  insert into public.kk_orders(
    business_id,outlet_id,shift_id,customer_id,order_number,order_type,status,
    subtotal,discount,tax,total,paid_amount,payment_status,idempotency_key,cashier_id,
    notes,table_label,change_amount,kitchen_status
  )
  values(
    p_business_id,p_outlet_id,p_shift_id,p_customer_id,v_order_number,p_order_type,'completed',
    v_subtotal,v_line_discounts+v_order_discount,v_tax,v_total,v_paid,v_payment_status,p_idempotency_key,v_user_id,
    nullif(btrim(coalesce(p_notes,'')),''),nullif(btrim(coalesce(p_table_label,'')),''),v_change,
    case when v_kitchen then 'queued' else 'not_required' end
  )
  on conflict (business_id,idempotency_key) do nothing
  returning id into v_order_id;

  if v_order_id is null then
    select id,order_number,total,paid_amount,payment_status into v_existing
    from public.kk_orders where business_id=p_business_id and idempotency_key=p_idempotency_key;
    return jsonb_build_object('ok',true,'duplicate',true,'order_id',v_existing.id,'order_number',v_existing.order_number,'total',v_existing.total,'paid_amount',v_existing.paid_amount,'payment_status',v_existing.payment_status);
  end if;

  if v_kitchen then
    insert into public.kk_kitchen_tickets(business_id,outlet_id,order_id,status,notes,created_by)
    values(p_business_id,p_outlet_id,v_order_id,'queued',nullif(btrim(coalesce(p_notes,'')),''),v_user_id)
    returning id into v_ticket_id;
  end if;

  for v_line in select value from jsonb_array_elements(v_items)
  loop
    insert into public.kk_order_items(
      business_id,order_id,product_id,employee_id,item_name_snapshot,unit_snapshot,quantity,unit_price,
      discount,line_total,commission_amount,variant_id,variant_name_snapshot,notes,commission_rate_snapshot,commission_type_snapshot
    )
    values(
      p_business_id,v_order_id,(v_line->>'product_id')::uuid,nullif(v_line->>'employee_id','')::uuid,
      v_line->>'item_name',v_line->>'unit',(v_line->>'quantity')::numeric,(v_line->>'unit_price')::bigint,
      (v_line->>'discount')::bigint,(v_line->>'line_total')::bigint,(v_line->>'commission_amount')::bigint,
      nullif(v_line->>'variant_id','')::uuid,nullif(v_line->>'variant_name',''),nullif(v_line->>'notes',''),
      nullif(v_line->>'commission_rate','')::numeric,nullif(v_line->>'commission_type','')
    )
    returning id into v_item_id;

    if (v_line->>'track_stock')::boolean then
      insert into public.kk_stock_movements(business_id,outlet_id,product_id,order_id,quantity_delta,reason,created_by)
      values(p_business_id,p_outlet_id,(v_line->>'product_id')::uuid,v_order_id,-(v_line->>'quantity')::numeric,'sale',v_user_id);
    end if;

    if v_kitchen and v_line->>'category_kind' <> 'service' then
      insert into public.kk_kitchen_ticket_items(business_id,ticket_id,order_item_id,status,notes)
      values(p_business_id,v_ticket_id,v_item_id,'queued',nullif(v_line->>'notes',''));
    end if;
  end loop;

  for v_payment in select value from jsonb_array_elements(v_payments)
  loop
    insert into public.kk_payments(business_id,order_id,shift_id,payment_method,amount,tendered_amount,change_amount,reference,created_by)
    values(
      p_business_id,v_order_id,p_shift_id,v_payment->>'method',(v_payment->>'amount')::bigint,
      (v_payment->>'tendered_amount')::bigint,(v_payment->>'change_amount')::bigint,
      nullif(v_payment->>'reference',''),v_user_id
    );
  end loop;

  if v_credit > 0 then
    insert into public.kk_receivables(business_id,order_id,customer_id,original_amount,paid_amount,due_at,status,notes)
    values(p_business_id,v_order_id,p_customer_id,v_credit,0,p_due_at,'open',nullif(btrim(coalesce(p_notes,'')),''));
  end if;

  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(p_business_id,v_user_id,'order.completed','order',v_order_id,
    jsonb_build_object('order_number',v_order_number,'total',v_total,'paid_amount',v_paid,'credit_amount',v_credit,'items',jsonb_array_length(v_items)));

  return jsonb_build_object(
    'ok',true,'duplicate',false,'order_id',v_order_id,'order_number',v_order_number,
    'subtotal',v_subtotal,'discount',v_line_discounts+v_order_discount,'tax',v_tax,
    'total',v_total,'paid_amount',v_paid,'credit_amount',v_credit,'change_amount',v_change,
    'payment_status',v_payment_status,'kitchen_ticket_id',v_ticket_id
  );
end;
$function$;

revoke all on function public.kk_checkout(uuid,uuid,uuid,uuid,text,bigint,text,text,date,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.kk_checkout(uuid,uuid,uuid,uuid,text,bigint,text,text,date,uuid,jsonb,jsonb) to authenticated;

