-- Phase 41 — atomic wallet credit/debit (idempotent, safe to re-run).
-- One transaction: row-lock the user, check funds, update balance,
-- insert the ledger row. Called via PostgREST RPC saas_wallet_apply.
create or replace function public.saas_wallet_apply(
  p_user_id uuid,
  p_delta integer,
  p_type text,
  p_note text default '',
  p_ref_id uuid default null
) returns table (balance_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  select wallet_balance into v_balance
    from public.saas_users
   where id = p_user_id
     for update;
  if not found then
    raise exception 'user not found';
  end if;
  if p_delta < 0 and v_balance < -p_delta then
    raise exception 'insufficient balance';
  end if;
  v_balance := v_balance + p_delta;
  update public.saas_users set wallet_balance = v_balance where id = p_user_id;
  insert into public.saas_ledger (id, user_id, type, amount, balance_after, note, ref_id)
  values (gen_random_uuid(), p_user_id, p_type, p_delta, v_balance,
          coalesce(p_note, ''), p_ref_id);
  return query select v_balance;
end;
$$;
revoke all on function public.saas_wallet_apply(uuid, integer, text, text, uuid) from public, anon, authenticated;
grant execute on function public.saas_wallet_apply(uuid, integer, text, text, uuid) to service_role;
