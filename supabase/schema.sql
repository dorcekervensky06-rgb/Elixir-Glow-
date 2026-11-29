-- Elixir Glow Bijoux: schema initiale Supabase
-- À exécuter dans Supabase SQL Editor. Aucun secret ne doit être ajouté ici.

create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Femme','Homme')),
  description text not null default '',
  image_url text not null default '',
  price_htg integer not null check (price_htg >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  phone text not null,
  address text not null,
  area text not null,
  payment_method text not null default 'Paiement à la livraison',
  notes text not null default '',
  subtotal_htg integer not null check (subtotal_htg >= 0),
  delivery_fee_htg integer not null default 0 check (delivery_fee_htg >= 0),
  total_htg integer not null check (total_htg >= 0),
  status text not null default 'Nouvelle'
    check (status in ('Nouvelle','Confirmée','En préparation','Livrée','Annulée')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_htg integer not null check (unit_price_htg >= 0),
  line_total_htg integer not null check (line_total_htg >= 0)
);

alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Catalogue visible au public; seuls les administrateurs gèrent les produits.
drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products" on public.products
  for select to anon, authenticated using (active = true);

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
  for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Les visiteurs peuvent créer une commande, mais ne peuvent lire aucune commande.
drop policy if exists "Public creates orders" on public.orders;
create policy "Public creates orders" on public.orders
  for insert to anon, authenticated with check (true);

drop policy if exists "Admins read and manage orders" on public.orders;
create policy "Admins read and manage orders" on public.orders
  for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "Public adds order items" on public.order_items;
create policy "Public adds order items" on public.order_items
  for insert to anon, authenticated
  with check (exists (select 1 from public.orders o where o.id = order_id));

drop policy if exists "Admins read and manage order items" on public.order_items;
create policy "Admins read and manage order items" on public.order_items
  for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Important : après création du compte administrateur Supabase,
-- insérer son UUID dans public.admins depuis le SQL Editor :
-- insert into public.admins (user_id) values ('UUID_DU_COMPTE_ADMIN');
