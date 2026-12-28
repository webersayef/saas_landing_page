-- Landing SaaS — Supabase (Postgres) schema for the real free deploy.
-- Idempotent: safe to run more than once in the SQL editor.
-- The app's local dev/test mode uses data/store.json instead; these
-- tables mirror lib/store.js collections 1:1 for the Phase-2 swap.

create table if not exists saas_users (
  id uuid primary key,
  name text not null default '',
  email text not null unique,
  password_hash text not null,
  shop_name text not null default '',
  wallet_balance integer not null default 0,
  paid_through timestamptz not null,
  suspended boolean not null default false,
  pixel_id text not null default '',
  courier jsonb not null default '{}'::jsonb,
  modules jsonb not null default '{}'::jsonb, -- per-tenant module settings (Phase 6A: order protection)
  billing_warn_for timestamptz,
  billing_fail_for timestamptz,
  email_verified boolean not null default true,
  status text not null default 'active', -- active | pending (email not yet verified)
  verify_code_hash text, -- SHA-256 of the 6-digit code; never the plain code
  verify_code_expires_at timestamptz,
  verify_attempts integer not null default 0,
  verify_sent_at timestamptz,
  failed_logins integer not null default 0,
  lock_until timestamptz,
  created_at timestamptz not null default now()
);

-- Auth upgrade columns for databases created before they existed
-- (idempotent — safe to re-run the whole file).
alter table saas_users add column if not exists email_verified boolean not null default true;
alter table saas_users add column if not exists status text not null default 'active';
alter table saas_users add column if not exists verify_code_hash text;
alter table saas_users add column if not exists verify_code_expires_at timestamptz;
alter table saas_users add column if not exists verify_attempts integer not null default 0;
alter table saas_users add column if not exists verify_sent_at timestamptz;
alter table saas_users add column if not exists failed_logins integer not null default 0;
alter table saas_users add column if not exists lock_until timestamptz;

create table if not exists saas_pages (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  title text not null default '',
  slug text not null unique,
  template_id text not null default 'classic-sales',
  product_id uuid,
  product_ids jsonb not null default '[]'::jsonb, -- Phase 9: attached products, in attach order
  sections jsonb not null default '[]'::jsonb,
  custom_domain jsonb, -- Phase 7: {hostname, status, addedAt, lastCheckedAt} or null
  delivery jsonb, -- Phase 10: {inside, outside, freeDelivery:{enabled, type, threshold, productIds}} or null
  design jsonb, -- Phase 17: {font, buttonStyle, buttonAnimation} or null (defaults)
  created_at timestamptz not null default now()
);
create index if not exists saas_pages_user_idx on saas_pages(user_id);
alter table saas_pages add column if not exists product_ids jsonb not null default '[]'::jsonb;
alter table saas_pages add column if not exists design jsonb;

create table if not exists saas_products (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  name text not null default '',
  subtitle text not null default '', -- Phase 9
  description text not null default '', -- Phase 9
  price integer not null default 0, -- Phase 9: the OFFER price
  regular_price integer not null default 0, -- Phase 9: struck-through price (0 = none)
  image_url text not null default '', -- mirror of images[0]
  images jsonb not null default '[]'::jsonb, -- Phase 9: gallery; [0] is the main image
  variants jsonb not null default '[]'::jsonb, -- Phase 9: [{name, options:[{label, price_delta, sku}]}]
  stock integer, -- Phase 9: null = untracked/unlimited
  status text not null default 'active', -- Phase 9: active | hidden
  sort integer not null default 0, -- Phase 9
  created_at timestamptz not null default now()
);
create index if not exists saas_products_user_idx on saas_products(user_id);
alter table saas_products add column if not exists subtitle text not null default '';
alter table saas_products add column if not exists description text not null default '';
alter table saas_products add column if not exists regular_price integer not null default 0;
alter table saas_products add column if not exists images jsonb not null default '[]'::jsonb;
alter table saas_products add column if not exists variants jsonb not null default '[]'::jsonb;
alter table saas_products add column if not exists stock integer;
alter table saas_products add column if not exists status text not null default 'active';
alter table saas_products add column if not exists sort integer not null default 0;

-- Phase 9: media library — one row per uploaded file; the bytes
-- live in the "saas-media" Storage bucket under "<user_id>/…".
create table if not exists saas_media (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  name text not null default '',
  url text not null default '',
  storage_path text not null default '',
  size integer not null default 0,
  content_type text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists saas_media_user_idx on saas_media(user_id);

-- Phase 9: the public Storage bucket for tenant uploads. The app
-- degrades gracefully until this has run (uploads answer with a
-- clear "storage not enabled yet" message; nothing else breaks).
insert into storage.buckets (id, name, public)
values ('saas-media', 'saas-media', true)
on conflict (id) do nothing;

create table if not exists saas_orders (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  page_id uuid references saas_pages(id) on delete set null,
  product_id uuid references saas_products(id) on delete set null,
  customer_name text not null default '',
  phone text not null default '',
  address text not null default '',
  quantity integer not null default 1,
  total integer not null default 0,
  status text not null default 'pending',
  items jsonb, -- Phase 6A: [{productId, name, price, quantity}] snapshot
  custom_fields jsonb, -- Phase 29: [{id, label, value}] custom checkout fields
  subtotal integer, -- Phase 6A: total − delivery_charge at order time
  delivery_charge integer not null default 0, -- Phase 6A (no per-page delivery model yet, stays 0)
  ip text, -- Phase 6A: requester IP (order-protection audit)
  courier_provider text, -- Phase 6A: steadfast | pathao (courier write-back)
  courier_consignment_id text, -- Phase 6A
  courier_status text, -- Phase 6A: sent | failed
  courier_error text, -- Phase 6A (≤500 chars)
  created_at timestamptz not null default now()
);
create index if not exists saas_orders_user_idx on saas_orders(user_id);

-- Phase 6A columns for databases created before they existed
-- (idempotent — safe to re-run the whole file).
alter table saas_users add column if not exists modules jsonb not null default '{}'::jsonb;
alter table saas_orders add column if not exists items jsonb;
alter table saas_orders add column if not exists custom_fields jsonb; -- Phase 29
alter table saas_orders add column if not exists subtotal integer;
alter table saas_orders add column if not exists delivery_charge integer not null default 0;
alter table saas_orders add column if not exists ip text;
alter table saas_orders add column if not exists courier_provider text;
alter table saas_orders add column if not exists courier_consignment_id text;
alter table saas_orders add column if not exists courier_status text;
alter table saas_orders add column if not exists courier_error text;

-- Wallet ledger: every balance change is one row; saas_users.wallet_balance
-- is the running total and ledger.balance_after mirrors it per entry.
create table if not exists saas_ledger (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  type text not null, -- deposit | subscription | adjustment
  amount integer not null, -- signed: + credit, - debit
  balance_after integer not null,
  note text not null default '',
  ref_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists saas_ledger_user_idx on saas_ledger(user_id);

create table if not exists saas_deposits (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  method text not null default '',
  trx_id text not null default '',
  amount integer not null default 0,
  status text not null default 'pending', -- pending | approved | rejected
  created_at timestamptz not null default now()
);
create index if not exists saas_deposits_status_idx on saas_deposits(status);

create table if not exists saas_email_outbox (
  id uuid primary key,
  user_id uuid references saas_users(id) on delete set null,
  to_email text not null default '',
  kind text not null default '', -- due_warning | payment_failed | subscription_paid | verify
  subject text not null default '',
  body text not null default '',
  status text not null default 'queued', -- queued | sent
  created_at timestamptz not null default now()
);

-- Incomplete-order leads (Phase 6B): silent checkout captures, one
-- row per (tenant, browser session). Written by the public capture
-- endpoint, read/recovered from the tenant dashboard. A lead whose
-- customer later completes an order flips to 'converted' with the
-- order id; 'discarded' is the tenant throwing it away.
create table if not exists saas_incomplete_leads (
  id uuid primary key,
  user_id uuid not null references saas_users(id) on delete cascade,
  page_id uuid references saas_pages(id) on delete set null,
  page_slug text,
  session_id text not null,
  customer_name text not null default '',
  phone text not null default '',
  address text not null default '',
  items jsonb not null default '[]'::jsonb, -- [{productId, name, price, quantity}] snapshot
  subtotal integer not null default 0, -- recomputed server-side at capture time
  status text not null default 'pending', -- pending | converted | discarded
  converted_order_id uuid references saas_orders(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists saas_incomplete_leads_user_idx on saas_incomplete_leads(user_id);
create unique index if not exists saas_incomplete_leads_session_idx
  on saas_incomplete_leads(user_id, session_id);

-- Site settings (Phase 5): ONE row, id = 'global'. The whole settings
-- record (pricing override, support contacts, announcement,
-- registration switch) lives in the `data` jsonb so new keys never
-- need a migration. Written/read by lib/store.js (getSiteSettings /
-- updateSiteSettings); semantics + defaults in lib/settings.js.
create table if not exists saas_settings (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Custom domain (Phase 7) for databases created before it existed
-- (idempotent — safe to re-run the whole file). The jsonb holds
-- {hostname, status: 'pending'|'active', addedAt, lastCheckedAt};
-- one domain may belong to only ONE page platform-wide — the app
-- checks before attaching, and this partial unique index on the
-- stored hostname is the database-level backstop.
alter table saas_pages add column if not exists custom_domain jsonb;
alter table saas_pages add column if not exists delivery jsonb;
create unique index if not exists saas_pages_custom_domain_idx
  on saas_pages ((custom_domain->>'hostname'))
  where custom_domain is not null;

-- Super admins (Phase 8): named staff accounts for the /super area —
-- the master login (env SUPER_ADMIN_PASSWORD) stays as-is; these are
-- the additional per-person logins with limited permissions
-- (lib/admins.js). failed_logins / lock_until mirror the tenant
-- login throttling (5 fails → 10-minute lock).
create table if not exists saas_admins (
  id uuid primary key,
  name text not null default '',
  email text not null unique,
  password_hash text not null,
  role text not null default 'custom', -- full | support | accountant | custom
  permissions jsonb not null default '[]'::jsonb, -- permission keys (lib/admins.js)
  status text not null default 'active', -- active | disabled
  failed_logins integer not null default 0,
  lock_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

-- Super-admin activity log (Phase 8): who did what in /super
-- (actor_kind 'master' = the env-password login, actor_id null then).
create table if not exists saas_admin_activity (
  id uuid primary key,
  actor_kind text not null default 'admin', -- master | admin
  actor_id uuid,
  actor_name text not null default '',
  action text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists saas_admin_activity_created_idx on saas_admin_activity(created_at);

-- The app connects with the service_role key (server-side only), so RLS
-- stays disabled here exactly like the existing SHERA IT projects.

-- Phase 22: Meta identifiers captured at order time (_fbp/_fbc cookies
-- + user agent) and the once-only CAPI Purchase flag/error, for the
-- professional pixel system (confirmed-purchase mode). Idempotent.
alter table saas_orders add column if not exists fbp text;
alter table saas_orders add column if not exists fbc text;
alter table saas_orders add column if not exists user_agent text;
alter table saas_orders add column if not exists purchase_sent_at timestamptz;
alter table saas_orders add column if not exists purchase_error text;

-- Phase 23: TikTok Events API once-only flag/error (server
-- CompletePayment twin). Idempotent; run before Phase 22+23 push.
alter table saas_orders add column if not exists tiktok_purchase_sent_at timestamptz;
alter table saas_orders add column if not exists tiktok_purchase_error text;
alter table saas_products add column if not exists category text not null default '';
alter table saas_products add column if not exists brand text not null default '';
alter table saas_products add column if not exists slug text not null default ''; -- Phase 53: English product link name, unique per shop (app-enforced)
