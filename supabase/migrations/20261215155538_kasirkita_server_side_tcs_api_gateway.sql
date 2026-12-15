
create or replace function private.kk_set_tcs_context(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path=''
as $function$
begin
  if p_user_id is null then raise exception 'TCS Account user is required' using errcode='28000'; end if;
  perform set_config('request.jwt.claim.sub',p_user_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object(
    'sub',p_user_id::text,
    'role','authenticated',
    'iss','https://cvfuviuqukqockiahtca.supabase.co/auth/v1',
    'aud','authenticated'
  )::text,true);
  if auth.uid()<>p_user_id or auth.jwt()->>'iss'<>'https://cvfuviuqukqockiahtca.supabase.co/auth/v1' then
    raise exception 'TCS Account issuer validation failed' using errcode='28000';
  end if;
  if not private.kk_is_active_tcs_user() then
    raise exception 'TCS Account or KasirKita membership is inactive' using errcode='42501';
  end if;
end;
$function$;

revoke all on function private.kk_set_tcs_context(uuid) from public,anon,authenticated;
grant execute on function private.kk_set_tcs_context(uuid) to service_role;

create or replace function public.kk_api_workspace(
  p_user_id uuid,
  p_mode text,
  p_business_id uuid default null,
  p_outlet_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_businesses jsonb := '[]'::jsonb;
  v_outlets jsonb := '[]'::jsonb;
  v_business jsonb := null;
  v_outlet jsonb := null;
  v_business_id uuid;
  v_outlet_id uuid;
  v_role text := 'owner';
  v_products jsonb := '[]'::jsonb;
  v_categories jsonb := '[]'::jsonb;
  v_customers jsonb := '[]'::jsonb;
  v_employees jsonb := '[]'::jsonb;
  v_orders jsonb := '[]'::jsonb;
  v_order_items jsonb := '[]'::jsonb;
  v_payments jsonb := '[]'::jsonb;
  v_refunds jsonb := '[]'::jsonb;
  v_receivables jsonb := '[]'::jsonb;
  v_shifts jsonb := '[]'::jsonb;
  v_cash_movements jsonb := '[]'::jsonb;
  v_expenses jsonb := '[]'::jsonb;
  v_stock_movements jsonb := '[]'::jsonb;
  v_kitchen_tickets jsonb := '[]'::jsonb;
  v_kitchen_ticket_items jsonb := '[]'::jsonb;
  v_service_queue jsonb := '[]'::jsonb;
begin
  perform private.kk_set_tcs_context(p_user_id);
  if p_mode not in ('warteg','kedai_kopi','booth_makanan_minuman','angkringan','barber','salon','steam_cuci_mobil_motor','sembako','kosmetik','petshop','agen','toko') then
    raise exception 'Business mode is invalid' using errcode='22023';
  end if;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb)
  into v_businesses
  from (
    select b.* from public.kk_businesses b
    where b.business_mode=p_mode and private.kk_is_member(b.id)
    order by b.created_at
  ) x;

  if p_business_id is not null then
    select b.id into v_business_id
    from public.kk_businesses b
    where b.id=p_business_id and b.business_mode=p_mode and private.kk_is_member(b.id);
    if v_business_id is null then raise exception 'Business access denied' using errcode='42501'; end if;
  else
    select b.id into v_business_id
    from public.kk_businesses b
    where b.business_mode=p_mode and private.kk_is_member(b.id)
    order by b.created_at limit 1;
  end if;

  if v_business_id is null then
    return jsonb_build_object('businesses',v_businesses,'business',null,'outlets','[]'::jsonb,'outlet',null,'role',null,
      'products','[]'::jsonb,'categories','[]'::jsonb,'customers','[]'::jsonb,'employees','[]'::jsonb,
      'orders','[]'::jsonb,'order_items','[]'::jsonb,'payments','[]'::jsonb,'refunds','[]'::jsonb,
      'receivables','[]'::jsonb,'shifts','[]'::jsonb,'cash_movements','[]'::jsonb,'expenses','[]'::jsonb,
      'stock_movements','[]'::jsonb,'kitchen_tickets','[]'::jsonb,'kitchen_ticket_items','[]'::jsonb,'service_queue','[]'::jsonb);
  end if;

  select to_jsonb(b) into v_business from public.kk_businesses b where b.id=v_business_id;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb)
  into v_outlets
  from (select o.* from public.kk_outlets o where o.business_id=v_business_id and o.is_active order by o.created_at) x;

  if p_outlet_id is not null then
    select o.id into v_outlet_id from public.kk_outlets o
    where o.id=p_outlet_id and o.business_id=v_business_id and o.is_active;
    if v_outlet_id is null then raise exception 'Outlet access denied' using errcode='42501'; end if;
  else
    select o.id into v_outlet_id from public.kk_outlets o
    where o.business_id=v_business_id and o.is_active order by o.created_at limit 1;
  end if;

  select m.role into v_role from public.kk_memberships m
  where m.business_id=v_business_id and m.user_id=p_user_id;
  if v_role is null then v_role:='owner'; end if;

  if v_outlet_id is not null then
    select to_jsonb(o) into v_outlet from public.kk_outlets o where o.id=v_outlet_id;
  end if;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) into v_products
  from (select * from public.kk_products where business_id=v_business_id order by name) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) into v_categories
  from (select * from public.kk_categories where business_id=v_business_id order by name) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) into v_customers
  from (select * from public.kk_customers where business_id=v_business_id order by name) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name),'[]'::jsonb) into v_employees
  from (select * from public.kk_employees where business_id=v_business_id order by name) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_orders
  from (select * from public.kk_orders where business_id=v_business_id order by created_at desc limit 150) x;
  select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into v_order_items
  from (select * from public.kk_order_items where business_id=v_business_id order by created_at desc limit 5000) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_payments
  from (select * from public.kk_payments where business_id=v_business_id order by created_at desc limit 2000) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_refunds
  from (select * from public.kk_refunds where business_id=v_business_id order by created_at desc limit 500) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_receivables
  from (select * from public.kk_receivables where business_id=v_business_id order by created_at desc limit 500) x;

  if v_outlet_id is not null then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.opened_at desc),'[]'::jsonb) into v_shifts
    from (select * from public.kk_shifts where business_id=v_business_id and outlet_id=v_outlet_id order by opened_at desc limit 30) x;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_cash_movements
    from (select cm.* from public.kk_cash_movements cm join public.kk_shifts s on s.id=cm.shift_id
      where cm.business_id=v_business_id and s.outlet_id=v_outlet_id order by cm.created_at desc limit 500) x;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_expenses
    from (select * from public.kk_expenses where business_id=v_business_id and outlet_id=v_outlet_id order by created_at desc limit 500) x;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_stock_movements
    from (select product_id,quantity_delta,outlet_id,created_at from public.kk_stock_movements
      where business_id=v_business_id and outlet_id=v_outlet_id order by created_at desc limit 5000) x;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at),'[]'::jsonb) into v_kitchen_tickets
    from (select * from public.kk_kitchen_tickets where business_id=v_business_id and outlet_id=v_outlet_id
      and status in ('queued','preparing','ready') order by created_at) x;
    select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into v_kitchen_ticket_items
    from (select ki.* from public.kk_kitchen_ticket_items ki where ki.business_id=v_business_id
      and ki.ticket_id in (select id from public.kk_kitchen_tickets where business_id=v_business_id and outlet_id=v_outlet_id and status in ('queued','preparing','ready'))) x;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at),'[]'::jsonb) into v_service_queue
    from (select * from public.kk_service_queue where business_id=v_business_id and outlet_id=v_outlet_id
      and status in ('waiting','in_progress') order by created_at) x;
  end if;

  return jsonb_build_object(
    'businesses',v_businesses,'business',v_business,'outlets',v_outlets,'outlet',v_outlet,'role',v_role,
    'products',v_products,'categories',v_categories,'customers',v_customers,'employees',v_employees,
    'orders',v_orders,'order_items',v_order_items,'payments',v_payments,'refunds',v_refunds,
    'receivables',v_receivables,'shifts',v_shifts,'cash_movements',v_cash_movements,'expenses',v_expenses,
    'stock_movements',v_stock_movements,'kitchen_tickets',v_kitchen_tickets,
    'kitchen_ticket_items',v_kitchen_ticket_items,'service_queue',v_service_queue
  );
end;
$function$;

create or replace function public.kk_api_execute(
  p_user_id uuid,
  p_action text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_business_id uuid := nullif(p_payload->>'business_id','')::uuid;
  v_outlet_id uuid := nullif(p_payload->>'outlet_id','')::uuid;
  v_product_id uuid;
  v_employee_id uuid;
  v_result jsonb;
  v_row jsonb;
  v_initial_stock numeric := coalesce(nullif(p_payload->>'initial_stock','')::numeric,0);
begin
  perform private.kk_set_tcs_context(p_user_id);

  case p_action
    when 'create_business' then
      v_result:=public.kk_create_business(
        p_payload->>'name',p_payload->>'business_mode',p_payload->>'outlet_name',
        nullif(p_payload->>'address',''),coalesce((p_payload->>'tax_rate')::numeric,0),p_payload->>'owner_display_name'
      );

    when 'create_outlet' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Outlet permission denied' using errcode='42501'; end if;
      insert into public.kk_outlets(business_id,name,address,is_active)
      values(v_business_id,btrim(p_payload->>'name'),nullif(p_payload->>'address',''),true)
      returning to_jsonb(public.kk_outlets.*) into v_result;

    when 'checkout' then
      v_result:=public.kk_checkout(
        v_business_id,v_outlet_id,nullif(p_payload->>'shift_id','')::uuid,
        nullif(p_payload->>'customer_id','')::uuid,p_payload->>'order_type',
        coalesce((p_payload->>'order_discount')::bigint,0),p_payload->>'notes',p_payload->>'table_label',
        nullif(p_payload->>'due_at','')::date,nullif(p_payload->>'idempotency_key','')::uuid,
        coalesce(p_payload->'lines','[]'::jsonb),coalesce(p_payload->'payments','[]'::jsonb)
      );

    when 'save_product' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Product permission denied' using errcode='42501'; end if;
      v_product_id:=nullif(p_payload->>'product_id','')::uuid;
      if v_product_id is null then
        insert into public.kk_products(
          business_id,category_id,name,sku,barcode,unit,price_retail,price_wholesale,wholesale_min_qty,
          cost_price,low_stock_threshold,track_stock,is_active,allow_fractional,quantity_precision,service_duration_minutes
        ) values(
          v_business_id,nullif(p_payload->>'category_id','')::uuid,btrim(p_payload->>'name'),
          nullif(p_payload->>'sku',''),nullif(p_payload->>'barcode',''),coalesce(p_payload->>'unit','pcs'),
          (p_payload->>'price_retail')::bigint,nullif(p_payload->>'price_wholesale','')::bigint,
          nullif(p_payload->>'wholesale_min_qty','')::numeric,coalesce((p_payload->>'cost_price')::bigint,0),
          coalesce((p_payload->>'low_stock_threshold')::numeric,0),coalesce((p_payload->>'track_stock')::boolean,true),true,
          coalesce((p_payload->>'allow_fractional')::boolean,false),coalesce((p_payload->>'quantity_precision')::smallint,0),
          nullif(p_payload->>'service_duration_minutes','')::smallint
        ) returning id into v_product_id;
        if v_initial_stock>0 and coalesce((p_payload->>'track_stock')::boolean,true) then
          perform public.kk_record_stock_adjustment(v_business_id,v_outlet_id,v_product_id,v_initial_stock,'Stok awal produk');
        end if;
      else
        update public.kk_products set
          category_id=nullif(p_payload->>'category_id','')::uuid,name=btrim(p_payload->>'name'),
          sku=nullif(p_payload->>'sku',''),barcode=nullif(p_payload->>'barcode',''),unit=coalesce(p_payload->>'unit','pcs'),
          price_retail=(p_payload->>'price_retail')::bigint,price_wholesale=nullif(p_payload->>'price_wholesale','')::bigint,
          wholesale_min_qty=nullif(p_payload->>'wholesale_min_qty','')::numeric,cost_price=coalesce((p_payload->>'cost_price')::bigint,0),
          low_stock_threshold=coalesce((p_payload->>'low_stock_threshold')::numeric,0),
          track_stock=coalesce((p_payload->>'track_stock')::boolean,true),allow_fractional=coalesce((p_payload->>'allow_fractional')::boolean,false),
          quantity_precision=coalesce((p_payload->>'quantity_precision')::smallint,0),
          service_duration_minutes=nullif(p_payload->>'service_duration_minutes','')::smallint,is_active=true
        where id=v_product_id and business_id=v_business_id returning id into v_product_id;
        if v_product_id is null then raise exception 'Product not found in this business' using errcode='P0002'; end if;
      end if;
      select to_jsonb(p) into v_result from public.kk_products p where p.id=v_product_id;

    when 'archive_product' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Product permission denied' using errcode='42501'; end if;
      update public.kk_products set is_active=false where id=(p_payload->>'product_id')::uuid and business_id=v_business_id returning to_jsonb(public.kk_products.*) into v_result;

    when 'add_category' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Category permission denied' using errcode='42501'; end if;
      insert into public.kk_categories(business_id,name,kind)
      values(v_business_id,btrim(p_payload->>'name'),coalesce(p_payload->>'kind','product'))
      returning to_jsonb(public.kk_categories.*) into v_result;

    when 'adjust_stock' then
      v_result:=public.kk_record_stock_adjustment(v_business_id,v_outlet_id,(p_payload->>'product_id')::uuid,(p_payload->>'quantity_delta')::numeric,p_payload->>'reason');

    when 'add_customer' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'Customer permission denied' using errcode='42501'; end if;
      insert into public.kk_customers(business_id,name,phone,credit_limit)
      values(v_business_id,btrim(p_payload->>'name'),nullif(p_payload->>'phone',''),coalesce((p_payload->>'credit_limit')::bigint,0))
      returning to_jsonb(public.kk_customers.*) into v_result;

    when 'add_employee' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Employee permission denied' using errcode='42501'; end if;
      insert into public.kk_employees(business_id,name,role_title,commission_rate,commission_type,commission_fixed_amount,is_active)
      values(v_business_id,btrim(p_payload->>'name'),nullif(p_payload->>'role_title',''),
        coalesce((p_payload->>'commission_rate')::numeric,0),coalesce(p_payload->>'commission_type','percentage'),
        coalesce((p_payload->>'commission_fixed_amount')::bigint,0),true)
      returning to_jsonb(public.kk_employees.*) into v_result;

    when 'toggle_employee' then
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Employee permission denied' using errcode='42501'; end if;
      update public.kk_employees set is_active=(p_payload->>'is_active')::boolean
      where id=(p_payload->>'employee_id')::uuid and business_id=v_business_id returning to_jsonb(public.kk_employees.*) into v_result;

    when 'open_shift' then
      v_result:=public.kk_open_shift(v_business_id,v_outlet_id,(p_payload->>'opening_cash')::bigint);

    when 'close_shift' then
      v_result:=public.kk_close_shift((p_payload->>'shift_id')::uuid,(p_payload->>'counted_cash')::bigint,p_payload->>'close_note');

    when 'add_cash_movement' then
      v_result:=public.kk_add_cash_movement((p_payload->>'shift_id')::uuid,p_payload->>'movement_type',(p_payload->>'amount')::bigint,p_payload->>'reason');

    when 'add_expense' then
      v_result:=public.kk_add_expense(v_business_id,v_outlet_id,nullif(p_payload->>'shift_id','')::uuid,
        p_payload->>'category',p_payload->>'description',(p_payload->>'amount')::bigint,p_payload->>'payment_method');

    when 'receive_receivable' then
      v_result:=public.kk_receive_receivable_payment((p_payload->>'receivable_id')::uuid,(p_payload->>'shift_id')::uuid,
        (p_payload->>'amount')::bigint,p_payload->>'payment_method',p_payload->>'notes');

    when 'refund_order' then
      v_result:=public.kk_refund_order((p_payload->>'order_id')::uuid,(p_payload->>'shift_id')::uuid,
        (p_payload->>'amount')::bigint,p_payload->>'refund_method',p_payload->>'reason',coalesce((p_payload->>'restock')::boolean,false));

    when 'update_kitchen_ticket' then
      v_result:=public.kk_update_kitchen_ticket((p_payload->>'ticket_id')::uuid,p_payload->>'status',p_payload->>'notes');

    when 'update_service_queue' then
      v_result:=public.kk_update_service_queue((p_payload->>'queue_id')::uuid,p_payload->>'status',p_payload->>'notes');

    when 'save_settings' then
      if not private.kk_has_role(v_business_id,array['owner']::text[]) then raise exception 'Business settings permission denied' using errcode='42501'; end if;
      update public.kk_businesses set name=btrim(p_payload->>'name'),tax_rate=(p_payload->>'tax_rate')::numeric,
        receipt_footer=nullif(p_payload->>'receipt_footer','') where id=v_business_id;
      update public.kk_outlets set name=btrim(p_payload->>'outlet_name'),address=nullif(p_payload->>'address','')
        where id=v_outlet_id and business_id=v_business_id;
      v_result:=jsonb_build_object('saved',true);

    else
      raise exception 'Unknown KasirKita API action: %',p_action using errcode='22023';
  end case;

  return coalesce(v_result,'{}'::jsonb);
end;
$function$;

revoke all on function public.kk_api_workspace(uuid,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.kk_api_workspace(uuid,text,uuid,uuid) to service_role;
revoke all on function public.kk_api_execute(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.kk_api_execute(uuid,text,jsonb) to service_role;

