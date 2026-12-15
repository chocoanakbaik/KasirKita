
create table if not exists public.kk_service_queue (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.kk_businesses(id) on delete cascade,
  outlet_id uuid not null references public.kk_outlets(id) on delete restrict,
  order_id uuid not null references public.kk_orders(id) on delete restrict,
  order_item_id uuid not null unique references public.kk_order_items(id) on delete restrict,
  employee_id uuid not null references public.kk_employees(id) on delete restrict,
  queue_code text not null,
  service_name_snapshot text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  status text not null default 'waiting' check (status in ('waiting','in_progress','completed','cancelled')),
  vehicle_type text,
  vehicle_plate text,
  notes text,
  created_by uuid not null references private.kk_identity_refs(user_id) on delete restrict,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(business_id,outlet_id,queue_code)
);

create index if not exists kk_service_queue_business_outlet_status_idx on public.kk_service_queue(business_id,outlet_id,status,created_at);
create index if not exists kk_service_queue_employee_status_idx on public.kk_service_queue(employee_id,status,created_at);
create index if not exists kk_service_queue_order_id_idx on public.kk_service_queue(order_id);

alter table public.kk_service_queue enable row level security;
drop policy if exists kk_require_tcs_register_issuer on public.kk_service_queue;
create policy kk_require_tcs_register_issuer on public.kk_service_queue as restrictive for all to authenticated
using (((select auth.jwt())->>'iss')='https://cvfuviuqukqockiahtca.supabase.co/auth/v1')
with check (((select auth.jwt())->>'iss')='https://cvfuviuqukqockiahtca.supabase.co/auth/v1');
drop policy if exists kk_service_queue_select on public.kk_service_queue;
create policy kk_service_queue_select on public.kk_service_queue for select to authenticated using (private.kk_is_member(business_id));
drop policy if exists kk_service_queue_insert on public.kk_service_queue;
create policy kk_service_queue_insert on public.kk_service_queue for insert to authenticated with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier']::text[]));
drop policy if exists kk_service_queue_update on public.kk_service_queue;
create policy kk_service_queue_update on public.kk_service_queue for update to authenticated using (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[])) with check (private.kk_has_role(business_id,array['owner','admin','manager','cashier','staff']::text[]));
grant select,insert,update on public.kk_service_queue to authenticated;

create or replace function public.kk_update_service_queue(
  p_queue_id uuid,
  p_status text,
  p_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_queue public.kk_service_queue%rowtype;
begin
  if auth.uid() is null then raise exception 'TCS Account session is required' using errcode='28000'; end if;
  if p_status not in ('in_progress','completed','cancelled') then raise exception 'Service queue status is invalid' using errcode='22023'; end if;
  select * into v_queue from public.kk_service_queue where id=p_queue_id for update;
  if not found then raise exception 'Service queue item not found' using errcode='P0002'; end if;
  if not private.kk_has_role(v_queue.business_id,array['owner','admin','manager','cashier','staff']::text[]) then raise exception 'You do not have permission to update this service queue' using errcode='42501'; end if;
  if v_queue.status in ('completed','cancelled') then raise exception 'Completed service queue items cannot be changed' using errcode='22023'; end if;
  if v_queue.status='waiting' and p_status='completed' then raise exception 'A service must be started before completion' using errcode='22023'; end if;
  update public.kk_service_queue
  set status=p_status,
      started_at=case when p_status='in_progress' then coalesce(started_at,now()) else started_at end,
      completed_at=case when p_status in ('completed','cancelled') then now() else completed_at end,
      notes=coalesce(nullif(btrim(coalesce(p_notes,'')),''),notes),
      updated_at=now()
  where id=p_queue_id;
  insert into public.kk_audit_logs(business_id,actor_id,action,entity_type,entity_id,details)
  values(v_queue.business_id,auth.uid(),'service_queue.status_changed','service_queue',p_queue_id,jsonb_build_object('status',p_status));
  return jsonb_build_object('queue_id',p_queue_id,'queue_code',v_queue.queue_code,'status',p_status);
end;
$function$;

revoke all on function public.kk_update_service_queue(uuid,text,text) from public,anon;
grant execute on function public.kk_update_service_queue(uuid,text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.kk_checkout(p_business_id uuid, p_outlet_id uuid, p_shift_id uuid, p_customer_id uuid, p_order_type text, p_order_discount bigint, p_notes text, p_table_label text, p_due_at date, p_idempotency_key uuid, p_lines jsonb, p_payments jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  v_queue_date date;
  v_queue_seq bigint;
  v_queue_code text;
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
  if coalesce(jsonb_typeof(p_lines),'') <> 'array' or jsonb_array_length(p_lines) not between 1 and 100 then raise exception 'The order must contain 1 to 100 items' using errcode='22023'; end if;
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
  if p_customer_id is not null then
    select * into v_customer from public.kk_customers where id=p_customer_id and business_id=p_business_id;
    if not found then raise exception 'Customer is invalid for this business' using errcode='22023'; end if;
  end if;

  select * into v_shift from public.kk_shifts
  where id=p_shift_id and business_id=p_business_id and outlet_id=p_outlet_id and status='open'
  for update;
  if not found then raise exception 'An open shift is required before checkout' using errcode='22023'; end if;

  if coalesce(p_order_type,'') not in ('walk_in','dine_in','takeaway','delivery','service') then raise exception 'Order type is invalid' using errcode='22023'; end if;
  if v_business_mode in ('barber','salon','steam_cuci_mobil_motor','petshop','agen') and p_order_type not in ('service','walk_in') then raise exception 'This business uses service orders' using errcode='22023'; end if;
  if v_business_mode not in ('barber','salon','steam_cuci_mobil_motor','petshop','agen') and p_order_type='service' then raise exception 'Service order type is not valid for this business mode' using errcode='22023'; end if;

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

    select p.id,p.name,p.unit,p.category_id,p.price_retail,p.price_wholesale,p.wholesale_min_qty,p.track_stock,p.allow_fractional,p.quantity_precision,
           c.id as matched_category_id,coalesce(c.kind,'product') as category_kind
    into v_product
    from public.kk_products p
    left join public.kk_categories c on c.id=p.category_id and c.business_id=p.business_id
    where p.id=v_product_id and p.business_id=p_business_id and p.is_active
    for update of p;
    if not found then raise exception 'A product or service is unavailable' using errcode='22023'; end if;
    if v_product.category_id is not null and v_product.matched_category_id is null then raise exception 'Product category does not belong to this business' using errcode='22023'; end if;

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
        v_commission_amount := least(v_line_total,round(v_line_total*v_employee.commission_rate/100)::bigint);
      else
        v_commission_amount := least(v_line_total,round(v_employee.commission_fixed_amount*v_quantity)::bigint);
      end if;
    elsif v_product.category_kind='service' then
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

    if v_line->>'category_kind'='service' then
      v_queue_date := (now() at time zone v_timezone)::date;
      perform pg_advisory_xact_lock(hashtext(p_business_id::text||':'||p_outlet_id::text),hashtext(v_queue_date::text));
      select count(*)+1 into v_queue_seq from public.kk_service_queue q
      where q.business_id=p_business_id and q.outlet_id=p_outlet_id and (q.created_at at time zone v_timezone)::date=v_queue_date;
      v_queue_code := 'SV-'||to_char(v_queue_date,'YYMMDD')||'-'||lpad(v_queue_seq::text,4,'0');
      insert into public.kk_service_queue(business_id,outlet_id,order_id,order_item_id,employee_id,queue_code,service_name_snapshot,quantity,status,vehicle_type,vehicle_plate,notes,created_by)
      values(p_business_id,p_outlet_id,v_order_id,v_item_id,(v_line->>'employee_id')::uuid,v_queue_code,v_line->>'item_name',(v_line->>'quantity')::numeric,'waiting',nullif(v_line->>'vehicle_type',''),nullif(v_line->>'vehicle_plate',''),nullif(v_line->>'notes',''),v_user_id);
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

