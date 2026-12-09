-- NULL gateway identifies orders created before exclusive server-side creation.
alter table public.billing_orders
  add column if not exists gateway text check (gateway in ('native_upi', 'youpi', 'razorpay')),
  add column if not exists submitted_reference text,
  add column if not exists reconciled_at timestamptz,
  add column if not exists fulfilled_period_end timestamptz;

drop policy if exists "Users can create own billing orders" on public.billing_orders;
revoke insert, update, delete, truncate on public.billing_orders, public.subscriptions from public, anon, authenticated;
grant select on public.billing_orders, public.subscriptions to authenticated;
grant select, insert, update on public.billing_orders, public.subscriptions to service_role;

-- Old releases could record duplicated references. Keep those records readable
-- while enforcing uniqueness for every newly reconciled order.
create unique index if not exists billing_orders_reconciled_reference
  on public.billing_orders (razorpay_payment_id) where reconciled_at is not null;

create or replace function public.reconcile_billing_order(
  p_order_id text, p_gateway text, p_reference text, p_received_amount numeric, p_currency text
) returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare
  purchase public.billing_orders;
  current_sub public.subscriptions;
  end_date timestamptz;
begin
  if nullif(btrim(p_reference), '') is null or p_reference <> btrim(p_reference) then
    raise exception 'A verified payment reference is required';
  end if;
  select * into strict purchase from public.billing_orders where order_id=p_order_id for update;
  if purchase.gateway is null or purchase.gateway is distinct from p_gateway then
    raise exception 'Payment gateway mismatch or legacy order requires review';
  end if;
  if p_received_amount is distinct from purchase.amount or p_received_amount <= 0
     or p_currency is distinct from purchase.currency or p_currency <> 'INR' then
    raise exception 'Payment amount or currency does not match the order';
  end if;
  if purchase.status='paid' and purchase.razorpay_payment_id=p_reference then
    return purchase.fulfilled_period_end;
  end if;
  if purchase.status <> 'created' then raise exception 'Order is already closed'; end if;
  if p_gateway='native_upi' and purchase.submitted_reference is distinct from p_reference then
    raise exception 'Reference does not match the submitted bank reference';
  end if;

  -- Serialize confirmations for one account and reject reuse including legacy receipts.
  perform 1 from public.profiles where id=purchase.user_id for update;
  if exists (select from public.billing_orders where status='paid' and razorpay_payment_id=p_reference)
     or exists (select from public.subscriptions where razorpay_payment_id=p_reference) then
    raise exception 'Payment already applied to an order';
  end if;
  select * into current_sub from public.subscriptions where user_id=purchase.user_id;
  end_date := (case when current_sub.plan_id=purchase.plan_id and current_sub.status='active'
                    then greatest(now(),current_sub.current_period_end) else now() end)
      + case when purchase.billing_cycle='yearly' then interval '365 days' else interval '30 days' end;
  insert into public.subscriptions(user_id,plan_id,status,billing_cycle,amount,currency,
    razorpay_order_id,razorpay_payment_id,current_period_start,current_period_end)
    values (purchase.user_id,purchase.plan_id,'active',purchase.billing_cycle,purchase.amount,
            purchase.currency,p_order_id,p_reference,now(),end_date)
    on conflict(user_id) do update set plan_id=excluded.plan_id,status=excluded.status,
      billing_cycle=excluded.billing_cycle,amount=excluded.amount,currency=excluded.currency,
      razorpay_order_id=excluded.razorpay_order_id,razorpay_payment_id=excluded.razorpay_payment_id,
      current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,updated_at=now();
  update public.billing_orders set status='paid',razorpay_payment_id=p_reference,
    reconciled_at=now(),fulfilled_period_end=end_date,updated_at=now() where id=purchase.id;
  return end_date;
end;
$$;
revoke all on function public.reconcile_billing_order(text,text,text,numeric,text) from public, anon, authenticated;
grant execute on function public.reconcile_billing_order(text,text,text,numeric,text) to service_role;
