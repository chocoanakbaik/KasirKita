CREATE OR REPLACE FUNCTION public.kk_api_execute(p_user_id uuid, p_action text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null then raise exception 'Outlet name is required' using errcode='22023'; end if;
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
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null or coalesce((p_payload->>'price_retail')::bigint,0)<=0 then raise exception 'Product name and retail price are required' using errcode='22023'; end if;
      if v_initial_stock<0 then raise exception 'Initial stock cannot be negative' using errcode='22023'; end if;
      if nullif(p_payload->>'category_id','') is not null and not exists(select 1 from public.kk_categories c where c.id=(p_payload->>'category_id')::uuid and c.business_id=v_business_id) then raise exception 'Category does not belong to this business' using errcode='22023'; end if;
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
      if v_result is null then raise exception 'Product not found in this business' using errcode='P0002'; end if;

    when 'add_category' then
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null then raise exception 'Category name is required' using errcode='22023'; end if;
      if not private.kk_has_role(v_business_id,array['owner','admin','manager']::text[]) then raise exception 'Category permission denied' using errcode='42501'; end if;
      insert into public.kk_categories(business_id,name,kind)
      values(v_business_id,btrim(p_payload->>'name'),coalesce(p_payload->>'kind','product'))
      returning to_jsonb(public.kk_categories.*) into v_result;

    when 'adjust_stock' then
      v_result:=public.kk_record_stock_adjustment(v_business_id,v_outlet_id,(p_payload->>'product_id')::uuid,(p_payload->>'quantity_delta')::numeric,p_payload->>'reason');

    when 'add_customer' then
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null then raise exception 'Customer name is required' using errcode='22023'; end if;
      if not private.kk_has_role(v_business_id,array['owner','admin','manager','cashier']::text[]) then raise exception 'Customer permission denied' using errcode='42501'; end if;
      insert into public.kk_customers(business_id,name,phone,credit_limit)
      values(v_business_id,btrim(p_payload->>'name'),nullif(p_payload->>'phone',''),coalesce((p_payload->>'credit_limit')::bigint,0))
      returning to_jsonb(public.kk_customers.*) into v_result;

    when 'add_employee' then
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null then raise exception 'Employee name is required' using errcode='22023'; end if;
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
      if v_result is null then raise exception 'Employee not found in this business' using errcode='P0002'; end if;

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
      if nullif(btrim(coalesce(p_payload->>'name','')),'') is null or nullif(btrim(coalesce(p_payload->>'outlet_name','')),'') is null then raise exception 'Business and outlet names are required' using errcode='22023'; end if;
      if coalesce((p_payload->>'tax_rate')::numeric,0)<0 or coalesce((p_payload->>'tax_rate')::numeric,0)>100 then raise exception 'Tax rate must be between 0 and 100' using errcode='22023'; end if;
      if not private.kk_has_role(v_business_id,array['owner']::text[]) then raise exception 'Business settings permission denied' using errcode='42501'; end if;
      update public.kk_businesses set name=btrim(p_payload->>'name'),tax_rate=(p_payload->>'tax_rate')::numeric,
        receipt_footer=nullif(p_payload->>'receipt_footer','') where id=v_business_id;
      update public.kk_outlets set name=btrim(p_payload->>'outlet_name'),address=nullif(p_payload->>'address','')
        where id=v_outlet_id and business_id=v_business_id;
      if not found then raise exception 'Outlet not found in this business' using errcode='P0002'; end if;
      v_result:=jsonb_build_object('saved',true);

    else
      raise exception 'Unknown KasirKita API action: %',p_action using errcode='22023';
  end case;

  return coalesce(v_result,'{}'::jsonb);
end;
$function$;

