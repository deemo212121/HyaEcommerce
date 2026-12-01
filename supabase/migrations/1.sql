-- =====================================================================
-- 1 · From Hya schema
-- Run once in Supabase Dashboard → SQL Editor (or `supabase db push`).
-- =====================================================================

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type public.user_role as enum ('customer', 'admin');
create type public.delivery_method as enum ('pickup', 'shipping');
create type public.payment_status as enum ('unpaid', 'submitted', 'verified', 'rejected', 'balance_due', 'refunded');
create type public.fulfillment_status as enum ('pending', 'preparing', 'ready_for_pickup', 'shipped', 'completed', 'cancelled');
create type public.submission_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  email text,
  first_name text,
  last_name text,
  nickname text,
  instagram text,
  phone text,
  address_line1 text,
  address_line2 text,
  city text,
  province text,
  postal_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New auth user → profile row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'first_name',
    new.raw_user_meta_data ->> 'last_name'
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Customers may never change their own role.
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
    raise exception 'Not allowed to change role';
  end if;
  return new;
end $$;
create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  category_id uuid references public.categories (id) on delete set null,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  is_preorder boolean not null default false,
  preorder_note text,
  preorder_ships_on date,
  option_names text[] not null default '{}',   -- e.g. {Material} or {Set,Type}
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, ''))
  ) stored
);
create index products_category_idx on public.products (category_id);
create index products_search_idx on public.products using gin (search);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  options jsonb not null default '{}'::jsonb,  -- {"Material":"Vinyl Matte"}
  name text not null default 'Default',        -- human label, e.g. "Vinyl Matte"
  sku text unique,
  price numeric(10, 2) not null check (price >= 0),
  stock int check (stock is null or stock >= 0), -- null = made to order / unlimited
  max_per_order int not null default 10 check (max_per_order > 0),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  path text not null,       -- storage path in bucket product-images
  alt text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id);

-- ---------------------------------------------------------------------
-- Store settings (single row, id = 1)
-- ---------------------------------------------------------------------
create table public.store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'From Hya',
  tagline text default 'a lifestyle & hobby shop for slow days, soft stories, and little things made with love',
  announcement text,
  accepting_orders boolean not null default true,
  gcash_name text,
  gcash_number text,
  gcash_qr_path text,            -- storage path in bucket store-assets
  pickup_enabled boolean not null default false,
  pickup_details text,
  shipping_enabled boolean not null default true,
  shipping_details text default 'J&T Express from Valenzuela. Shipping fee is computed and invoiced before dispatch.',
  instagram_handle text default 'fromhyaa',
  contact_email text default 'fromhyaa@gmail.com',
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  access_token uuid not null default gen_random_uuid(), -- lets guests open their order link
  customer_id uuid references public.profiles (id) on delete set null,

  first_name text not null,
  last_name text not null,
  nickname text,
  email text not null,
  phone text not null,
  instagram text,

  delivery_method public.delivery_method not null,
  address_line1 text,
  address_line2 text,
  city text,
  province text,
  postal_code text,
  special_instructions text,

  subtotal numeric(10, 2) not null check (subtotal >= 0),
  shipping_fee numeric(10, 2) check (shipping_fee is null or shipping_fee >= 0),
  total numeric(10, 2) generated always as (subtotal + coalesce(shipping_fee, 0)) stored,
  amount_paid numeric(10, 2) not null default 0,

  is_preorder boolean not null default false,
  payment_status public.payment_status not null default 'unpaid',
  fulfillment_status public.fulfillment_status not null default 'pending',
  tracking_number text,
  cancel_reason text,
  admin_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  sleeping_at timestamptz,   -- set when the order goes to sleep (inactive history)

  constraint shipping_needs_address check (
    delivery_method <> 'shipping'
    or (address_line1 is not null and city is not null and province is not null and postal_code is not null)
  )
);
create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_awake_idx on public.orders (created_at desc) where sleeping_at is null;
create index orders_payment_idx on public.orders (payment_status) where sleeping_at is null;
create index orders_fulfillment_idx on public.orders (fulfillment_status) where sleeping_at is null;
create index orders_email_idx on public.orders (lower(email));

-- Any meaningful update counts as activity and wakes a sleeping order.
create or replace function public.touch_order()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if new.sleeping_at is not null and old.sleeping_at is null then
    -- the sleep job is putting this order to sleep: leave activity alone
    return new;
  end if;
  -- any other change (including an explicit wake) is activity
  new.last_activity_at = now();
  new.sleeping_at = null;
  return new;
end $$;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_order();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text,
  unit_price numeric(10, 2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10, 2) generated always as (unit_price * quantity) stored,
  is_preorder boolean not null default false
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  reference_number text not null,
  amount numeric(10, 2) not null check (amount > 0),
  receipt_path text not null,  -- storage path in bucket payment-receipts
  status public.submission_status not null default 'pending',
  reject_reason text,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index payment_submissions_order_idx on public.payment_submissions (order_id, created_at desc);
create index payment_submissions_pending_idx on public.payment_submissions (created_at) where status = 'pending';

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null check (kind in ('created', 'payment', 'fulfillment', 'note', 'cancelled', 'shipping_fee')),
  message text not null,
  visible_to_customer boolean not null default true,
  actor_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

-- ---------------------------------------------------------------------
-- Admin activity log (hot) + sleeping archive (cold)
-- ---------------------------------------------------------------------
create table public.admin_activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_activity_logs_created_idx on public.admin_activity_logs (created_at desc);

create table public.admin_activity_logs_sleeping (like public.admin_activity_logs including defaults);
alter table public.admin_activity_logs_sleeping add primary key (id);
create index admin_activity_logs_sleeping_created_idx on public.admin_activity_logs_sleeping (created_at desc);

-- ---------------------------------------------------------------------
-- Order placement (server only — called with the service role key)
-- Prices and stock are always read from the database, never trusted
-- from the browser. Stock rows are locked to handle concurrent orders.
-- p_items: [{"variant_id": "...", "quantity": 2}, ...]
-- ---------------------------------------------------------------------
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

  -- order number: HYA-YYMMDD-XXXX (retry on the rare collision)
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

  update public.orders set subtotal = v_subtotal, is_preorder = v_preorder where id = v_order_id;

  insert into public.order_events (order_id, kind, message)
  values (v_order_id, 'created', 'Order placed. Waiting for GCash payment.');

  return query select v_order_id, v_number, v_token;
end $$;

-- Put stock back when an order is cancelled (server only).
create or replace function public.cancel_order(p_order_id uuid, p_reason text, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_status public.fulfillment_status;
begin
  select fulfillment_status into v_status from public.orders where id = p_order_id for update;
  if v_status is null then raise exception 'NOT_FOUND'; end if;
  if v_status in ('cancelled', 'completed', 'shipped') then raise exception 'CANNOT_CANCEL'; end if;

  update public.product_variants v
     set stock = v.stock + i.quantity
    from public.order_items i
   where i.order_id = p_order_id and i.variant_id = v.id and v.stock is not null;

  update public.orders
     set fulfillment_status = 'cancelled', cancel_reason = nullif(trim(p_reason), '')
   where id = p_order_id;

  insert into public.order_events (order_id, kind, message, actor_id)
  values (p_order_id, 'cancelled', 'Order cancelled' || coalesce(': ' || nullif(trim(p_reason), ''), '.'), p_actor);
end $$;

-- Approve / reject a payment submission (server only, admin checked in app).
create or replace function public.review_payment(
  p_submission_id uuid, p_approve boolean, p_reason text, p_actor uuid
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_sub public.payment_submissions;
  v_order public.orders;
  v_paid numeric(10, 2);
begin
  select * into v_sub from public.payment_submissions where id = p_submission_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_sub.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;

  update public.payment_submissions
     set status = case when p_approve then 'approved'::public.submission_status else 'rejected'::public.submission_status end,
         reject_reason = case when p_approve then null else nullif(trim(p_reason), '') end,
         reviewed_by = p_actor, reviewed_at = now()
   where id = p_submission_id;

  select * into v_order from public.orders where id = v_sub.order_id for update;
  select coalesce(sum(amount), 0) into v_paid
    from public.payment_submissions where order_id = v_order.id and status = 'approved';

  if p_approve then
    update public.orders
       set amount_paid = v_paid,
           payment_status = case when v_paid >= v_order.total then 'verified'::public.payment_status
                                 else 'balance_due'::public.payment_status end,
           fulfillment_status = case when v_order.fulfillment_status = 'pending' and v_paid >= v_order.total
                                     then 'preparing'::public.fulfillment_status else v_order.fulfillment_status end
     where id = v_order.id;
    insert into public.order_events (order_id, kind, message, actor_id)
    values (v_order.id, 'payment',
            case when v_paid >= v_order.total then 'Payment verified. Thank you! Your order is being prepared.'
                 else 'Payment received (₱' || v_sub.amount || '). Remaining balance: ₱' || (v_order.total - v_paid) || '.' end,
            p_actor);
  else
    update public.orders
       set payment_status = case when v_paid > 0 then 'balance_due'::public.payment_status else 'rejected'::public.payment_status end
     where id = v_order.id;
    insert into public.order_events (order_id, kind, message, actor_id)
    values (v_order.id, 'payment',
            'Payment proof was not accepted' || coalesce(': ' || nullif(trim(p_reason), ''), '.') || ' Please submit a new one.',
            p_actor);
  end if;
end $$;

-- Lock the RPCs down: only the server (service role) may call them.
revoke all on function public.place_order(uuid, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.review_payment(uuid, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.place_order(uuid, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.cancel_order(uuid, text, uuid) to service_role;
grant execute on function public.review_payment(uuid, boolean, text, uuid) to service_role;

-- ---------------------------------------------------------------------
-- Sleeping history: anything untouched for 7 days goes to sleep.
--  * Finished orders (completed / cancelled) → sleeping_at set; they leave
--    the hot partial indexes and default lists, and wake on any update.
--  * Admin activity logs older than 7 days → moved to the cold table.
-- ---------------------------------------------------------------------
create or replace function public.put_history_to_sleep()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_orders int;
  v_logs int;
begin
  update public.orders
     set sleeping_at = now()
   where sleeping_at is null
     and last_activity_at < now() - interval '7 days'
     and (fulfillment_status in ('completed', 'cancelled')
          or (payment_status in ('unpaid', 'rejected') and fulfillment_status = 'pending'));
  get diagnostics v_orders = row_count;

  with moved as (
    delete from public.admin_activity_logs
     where created_at < now() - interval '7 days'
     returning *
  )
  insert into public.admin_activity_logs_sleeping select * from moved;
  get diagnostics v_logs = row_count;

  return jsonb_build_object('orders', v_orders, 'logs', v_logs);
end $$;
revoke all on function public.put_history_to_sleep() from public, anon, authenticated;
grant execute on function public.put_history_to_sleep() to service_role;

-- Daily at 03:00 Asia/Manila (19:00 UTC)
select cron.schedule('hya-sleep-history', '0 19 * * *', $$select public.put_history_to_sleep()$$);

-- ---------------------------------------------------------------------
-- Reporting views (security_invoker → RLS of the caller applies, so only
-- admins see store-wide numbers)
-- ---------------------------------------------------------------------
create view public.best_sellers with (security_invoker = true) as
select i.product_id,
       i.product_name,
       sum(i.quantity)::int as units,
       sum(i.line_total)::numeric(12, 2) as revenue
  from public.order_items i
  join public.orders o on o.id = i.order_id
 where o.fulfillment_status <> 'cancelled'
   and o.payment_status in ('verified', 'balance_due')
 group by i.product_id, i.product_name;

create view public.sales_daily with (security_invoker = true) as
select (o.created_at at time zone 'Asia/Manila')::date as day,
       count(*)::int as orders,
       sum(o.amount_paid)::numeric(12, 2) as collected
  from public.orders o
 where o.fulfillment_status <> 'cancelled'
 group by 1;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.store_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.order_events enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.admin_activity_logs_sleeping enable row level security;

-- profiles
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- catalog: public reads active rows, admins manage everything
create policy "public categories" on public.categories for select using (is_active or public.is_admin());
create policy "admin categories" on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy "public products" on public.products for select using (is_active or public.is_admin());
create policy "admin products" on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy "public variants" on public.product_variants for select using (
  public.is_admin() or (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active))
);
create policy "admin variants" on public.product_variants for all using (public.is_admin()) with check (public.is_admin());

create policy "public images" on public.product_images for select using (
  public.is_admin() or exists (select 1 from public.products p where p.id = product_id and p.is_active)
);
create policy "admin images" on public.product_images for all using (public.is_admin()) with check (public.is_admin());

create policy "public settings" on public.store_settings for select using (true);
create policy "admin settings" on public.store_settings for update using (public.is_admin()) with check (public.is_admin());

-- orders: customers read their own; writes go through server RPCs/actions
create policy "own orders" on public.orders for select using (customer_id = auth.uid() or public.is_admin());
create policy "admin orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());

create policy "own order items" on public.order_items for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
create policy "own payments" on public.payment_submissions for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
create policy "own events" on public.order_events for select using (
  public.is_admin() or (visible_to_customer and exists (
    select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()))
);
create policy "admin events" on public.order_events for insert with check (public.is_admin());

create policy "admin logs" on public.admin_activity_logs for select using (public.is_admin());
create policy "admin logs insert" on public.admin_activity_logs for insert with check (public.is_admin() and actor_id = auth.uid());
create policy "admin sleeping logs" on public.admin_activity_logs_sleeping for select using (public.is_admin());

-- ---------------------------------------------------------------------
-- Storage buckets
--  product-images   public read, admin write
--  store-assets     public read, admin write (GCash QR)
--  payment-receipts private; uploads + signed URLs go through the server
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('store-assets', 'store-assets', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('payment-receipts', 'payment-receipts', false, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "admin write product images" on storage.objects for all
  using (bucket_id in ('product-images', 'store-assets') and public.is_admin())
  with check (bucket_id in ('product-images', 'store-assets') and public.is_admin());
create policy "admin read receipts" on storage.objects for select
  using (bucket_id = 'payment-receipts' and public.is_admin());
