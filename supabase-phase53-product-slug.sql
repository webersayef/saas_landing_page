-- Phase 53: product slug (English link name, /product/<slug>).
-- Run BEFORE pushing Phase 53 code live (with the Phase 52 SQL if
-- that has not run yet). Uniqueness is per shop, enforced by the app.
alter table saas_products add column if not exists slug text not null default '';
create index if not exists saas_products_user_slug_idx on saas_products(user_id, slug);
