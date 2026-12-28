-- Phase 52: product category + brand (future e-commerce catalogue).
-- Run BEFORE pushing Phase 52 code live.
alter table saas_products add column if not exists category text not null default '';
alter table saas_products add column if not exists brand text not null default '';
