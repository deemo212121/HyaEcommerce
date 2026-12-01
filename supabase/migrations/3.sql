-- 3 · J&T shipping fee at checkout (one payment for items + shipping)
-- Run in Supabase Dashboard → SQL Editor after 2.sql.
--
-- Fee = rate for (destination zone, smallest weight band that fits the parcel).
-- Origin is always Valenzuela (Metro Manila), so only the destination matters.
-- If rates are missing or the parcel is too heavy, the fee is left empty and
-- invoiced later (the old behaviour).

-- Store-wide shipping settings
alter table public.store_settings
  add column auto_shipping_fee boolean not null default true,
  add column packaging_grams int not null default 50 check (packaging_grams >= 0),
  add column default_item_grams int not null default 30 check (default_item_grams >= 0);

-- Weight per variant (optional; falls back to default_item_grams)
alter table public.product_variants
  add column weight_grams int check (weight_grams is null or weight_grams >= 0);

-- Provinces → J&T zone (editable in admin)
create table public.ph_provinces (
  name text primary key,
  zone text not null check (zone in ('metro_manila', 'luzon', 'visayas', 'mindanao', 'island')),
  sort_order int not null default 0
);

insert into public.ph_provinces (name, zone, sort_order) values
  ('Metro Manila', 'metro_manila', 0),
  -- Luzon
  ('Abra','luzon',1),('Albay','luzon',1),('Apayao','luzon',1),('Aurora','luzon',1),('Bataan','luzon',1),
  ('Batangas','luzon',1),('Benguet','luzon',1),('Bulacan','luzon',1),('Cagayan','luzon',1),
  ('Camarines Norte','luzon',1),('Camarines Sur','luzon',1),('Cavite','luzon',1),('Ifugao','luzon',1),
  ('Ilocos Norte','luzon',1),('Ilocos Sur','luzon',1),('Isabela','luzon',1),('Kalinga','luzon',1),
  ('La Union','luzon',1),('Laguna','luzon',1),('Masbate','luzon',1),('Mountain Province','luzon',1),
  ('Nueva Ecija','luzon',1),('Nueva Vizcaya','luzon',1),('Occidental Mindoro','luzon',1),
  ('Oriental Mindoro','luzon',1),('Palawan','luzon',1),('Pampanga','luzon',1),('Pangasinan','luzon',1),
  ('Quezon','luzon',1),('Quirino','luzon',1),('Rizal','luzon',1),('Sorsogon','luzon',1),
  ('Tarlac','luzon',1),('Zambales','luzon',1),
  -- Visayas
  ('Aklan','visayas',1),('Antique','visayas',1),('Biliran','visayas',1),('Bohol','visayas',1),
  ('Capiz','visayas',1),('Cebu','visayas',1),('Eastern Samar','visayas',1),('Guimaras','visayas',1),
  ('Iloilo','visayas',1),('Leyte','visayas',1),('Negros Occidental','visayas',1),
  ('Negros Oriental','visayas',1),('Northern Samar','visayas',1),('Samar','visayas',1),
  ('Southern Leyte','visayas',1),
  -- Mindanao
  ('Agusan del Norte','mindanao',1),('Agusan del Sur','mindanao',1),('Bukidnon','mindanao',1),
  ('Cotabato','mindanao',1),('Davao de Oro','mindanao',1),('Davao del Norte','mindanao',1),
  ('Davao del Sur','mindanao',1),('Davao Occidental','mindanao',1),('Davao Oriental','mindanao',1),
  ('Lanao del Norte','mindanao',1),('Lanao del Sur','mindanao',1),('Maguindanao del Norte','mindanao',1),
  ('Maguindanao del Sur','mindanao',1),('Misamis Occidental','mindanao',1),
  ('Misamis Oriental','mindanao',1),('Sarangani','mindanao',1),('South Cotabato','mindanao',1),
  ('Sultan Kudarat','mindanao',1),('Surigao del Norte','mindanao',1),('Surigao del Sur','mindanao',1),
  ('Zamboanga del Norte','mindanao',1),('Zamboanga del Sur','mindanao',1),
  ('Zamboanga Sibugay','mindanao',1),
  -- Island provinces (J&T "Island" rate) — adjust in Admin → Shipping if J&T classifies differently
  ('Basilan','island',1),('Batanes','island',1),('Camiguin','island',1),('Catanduanes','island',1),
  ('Dinagat Islands','island',1),('Marinduque','island',1),('Romblon','island',1),
  ('Siquijor','island',1),('Sulu','island',1),('Tawi-Tawi','island',1);

-- Rate table: one row per (zone, weight band upper limit)
create table public.shipping_rates (
  zone text not null check (zone in ('metro_manila', 'luzon', 'visayas', 'mindanao', 'island')),
  max_grams int not null check (max_grams > 0),
  fee numeric(10, 2) not null check (fee >= 0),
  primary key (zone, max_grams)
);

alter table public.ph_provinces enable row level security;
alter table public.shipping_rates enable row level security;
create policy "public provinces" on public.ph_provinces for select using (true);
create policy "admin provinces" on public.ph_provinces for update using (public.is_admin()) with check (public.is_admin());
create policy "public rates" on public.shipping_rates for select using (true);
create policy "admin rates" on public.shipping_rates for all using (public.is_admin()) with check (public.is_admin());

alter table public.orders add column parcel_grams int;

-- Quote: returns fee (null = invoice later), zone and parcel weight.
create or replace function public.quote_shipping(p_province text, p_items jsonb)
returns table (fee numeric, zone text, grams int)
language plpgsql stable security definer set search_path = public as $$
declare
  v_settings public.store_settings;
  v_zone text;
  v_grams int;
begin
  select * into v_settings from public.store_settings where id = 1;
  select pr.zone into v_zone from public.ph_provinces pr where pr.name = p_province;

  select v_settings.packaging_grams + coalesce(sum(coalesce(v.weight_grams, v_settings.default_item_grams) * (i ->> 'quantity')::int), 0)
    into v_grams
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) i
    join public.product_variants v on v.id = (i ->> 'variant_id')::uuid;

  if not v_settings.auto_shipping_fee or v_zone is null then
    return query select null::numeric, v_zone, v_grams;
    return;
  end if;

  return query
    select (select r.fee from public.shipping_rates r
             where r.zone = v_zone and r.max_grams >= v_grams
             order by r.max_grams limit 1),
           v_zone, v_grams;
end $$;
revoke all on function public.quote_shipping(text, jsonb) from public, anon, authenticated;
grant execute on function public.quote_shipping(text, jsonb) to service_role;

-- place_order v2: same as before + province check + automatic shipping fee
create or replace function public.place_order(
  p_customer_id uuid,
  p_contact jsonb,
  p_delivery jsonb,
  p_items jsonb
) returns table (order_id uuid, order_number text, access_token uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_order_id uuid;
  v_number text;
  v_token uuid;
  v_subtotal numeric(10, 2) := 0;
  v_preorder boolean := false;
  v_item jsonb;
  v_qty int;
  v_variant record;
  v_method public.delivery_method;
  v_settings public.store_settings;
  v_fee numeric(10, 2);
  v_grams int;
begin
  select * into v_settings from public.store_settings where id = 1;
  if not v_settings.accepting_orders then
    raise exception 'STORE_CLOSED';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'TOO_MANY_ITEMS';
  end if;

  v_method := (p_delivery ->> 'method')::public.delivery_method;
  if v_method = 'pickup' and not v_settings.pickup_enabled then
    raise exception 'PICKUP_DISABLED';
  end if;
  if v_method = 'shipping' and not v_settings.shipping_enabled then
    raise exception 'SHIPPING_DISABLED';
  end if;
  if v_method = 'shipping' and not exists (select 1 from public.ph_provinces where name = p_delivery ->> 'province') then
    raise exception 'BAD_PROVINCE';
  end if;

  loop
    v_number := 'HYA-' || to_char(now() at time zone 'Asia/Manila', 'YYMMDD') || '-' ||
                (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
                   from generate_series(1, 4));
    exit when not exists (select 1 from public.orders o where o.order_number = v_number);
  end loop;

  insert into public.orders (
    order_number, customer_id, first_name, last_name, nickname, email, phone, instagram,
    delivery_method, address_line1, address_line2, city, province, postal_code,
    special_instructions, subtotal
  ) values (
    v_number, p_customer_id,
    trim(p_contact ->> 'first_name'), trim(p_contact ->> 'last_name'),
    nullif(trim(p_contact ->> 'nickname'), ''), lower(trim(p_contact ->> 'email')),
    trim(p_contact ->> 'phone'), nullif(trim(p_contact ->> 'instagram'), ''),
    v_method,
    case when v_method = 'shipping' then nullif(trim(p_delivery ->> 'address_line1'), '') end,
    case when v_method = 'shipping' then nullif(trim(p_delivery ->> 'address_line2'), '') end,
    case when v_method = 'shipping' then nullif(trim(p_delivery ->> 'city'), '') end,
    case when v_method = 'shipping' then nullif(trim(p_delivery ->> 'province'), '') end,
    case when v_method = 'shipping' then nullif(trim(p_delivery ->> 'postal_code'), '') end,
    nullif(trim(p_delivery ->> 'special_instructions'), ''),
    0
  ) returning id, orders.access_token into v_order_id, v_token;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;

    select v.id, v.name, v.price, v.stock, v.max_per_order, v.is_active,
           p.id as product_id, p.name as product_name, p.is_active as product_active, p.is_preorder,
           p.option_names
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where v.id = (v_item ->> 'variant_id')::uuid
       for update of v;

    if not found or not v_variant.is_active or not v_variant.product_active then
      raise exception 'ITEM_UNAVAILABLE:%', coalesce(v_variant.product_name, v_item ->> 'variant_id');
    end if;
    if v_qty is null or v_qty < 1 or v_qty > v_variant.max_per_order then
      raise exception 'BAD_QUANTITY:%', v_variant.product_name;
    end if;
    if v_variant.stock is not null and v_variant.stock < v_qty then
      raise exception 'OUT_OF_STOCK:%', v_variant.product_name;
    end if;

    if v_variant.stock is not null then
      update public.product_variants set stock = stock - v_qty where id = v_variant.id;
    end if;

    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, unit_price, quantity, is_preorder)
    values (
      v_order_id, v_variant.product_id, v_variant.id, v_variant.product_name,
      case when cardinality(v_variant.option_names) = 0 then null else v_variant.name end,
      v_variant.price, v_qty, v_variant.is_preorder
    );

    v_subtotal := v_subtotal + v_variant.price * v_qty;
    v_preorder := v_preorder or v_variant.is_preorder;
  end loop;

  if v_method = 'shipping' then
    select q.fee, q.grams into v_fee, v_grams from public.quote_shipping(p_delivery ->> 'province', p_items) q;
  end if;

  update public.orders
     set subtotal = v_subtotal,
         is_preorder = v_preorder,
         shipping_fee = v_fee,
         parcel_grams = v_grams
   where id = v_order_id;

  insert into public.order_events (order_id, kind, message)
  values (
    v_order_id, 'created',
    case
      when v_method = 'shipping' and v_fee is not null
        then 'Order placed. J&T shipping (₱' || v_fee || ') is included. Waiting for GCash payment.'
      when v_method = 'shipping'
        then 'Order placed. Waiting for GCash payment. Shipping fee will be invoiced before dispatch.'
      else 'Order placed. Waiting for GCash payment.'
    end
  );

  return query select v_order_id, v_number, v_token;
end $$;

revoke all on function public.place_order(uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.place_order(uuid, jsonb, jsonb, jsonb) to service_role;

-- ---------------------------------------------------------------------
-- Fulfillment workflow guard
--   pending → preparing → shipped (shipping, needs tracking no.)
--                       → ready_for_pickup (pick-up)
--           → completed
-- Nothing past "pending" until the order is fully paid (payment verified).
-- Cancelling is always allowed (until shipped/completed, see cancel_order).
-- ---------------------------------------------------------------------
create or replace function public.guard_fulfillment()
returns trigger language plpgsql as $$
declare
begin
  if new.fulfillment_status is not distinct from old.fulfillment_status
     or new.fulfillment_status in ('cancelled', 'pending') then
    return new;
  end if;

  if new.payment_status <> 'verified' then
    raise exception 'NOT_PAID';
  end if;
  if new.fulfillment_status = 'shipped' then
    if new.delivery_method <> 'shipping' then raise exception 'NOT_SHIPPING_ORDER'; end if;
    if coalesce(trim(new.tracking_number), '') = '' then raise exception 'TRACKING_REQUIRED'; end if;
  end if;
  if new.fulfillment_status = 'ready_for_pickup' and new.delivery_method <> 'pickup' then
    raise exception 'NOT_PICKUP_ORDER';
  end if;
  if new.fulfillment_status = 'completed' and old.fulfillment_status not in ('shipped', 'ready_for_pickup') then
    raise exception 'SHIP_FIRST';
  end if;
  return new;
end $$;

create trigger orders_guard_fulfillment before update of fulfillment_status on public.orders
  for each row execute function public.guard_fulfillment();
