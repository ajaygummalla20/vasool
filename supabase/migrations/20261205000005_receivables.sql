-- Calculate totals before PostgREST limits the number of returned rows.
create or replace function public.receivable_summary()
returns table (outstanding numeric, overdue numeric, collected numeric)
language sql stable security invoker set search_path = '' as $$
  with clock as (select now() at time zone 'Asia/Kolkata' as local_now),
  open_invoices as (
    select i.amount_due, i.status, i.due_date from public.invoices i
    where i.user_id = auth.uid() and i.document_kind = 'tax_invoice'
      and i.status not in ('paid','cancelled','draft') and i.amount_due > 0
  )
  select
    coalesce((select sum(amount_due) from open_invoices),0),
    coalesce((select sum(amount_due) from open_invoices where status = 'overdue' or due_date < local_now::date),0),
    coalesce((select sum(amount) from public.payments where user_id = auth.uid()
      and paid_at >= date_trunc('month',local_now) at time zone 'Asia/Kolkata' and paid_at <= now()),0)
  from clock;
$$;
revoke all on function public.receivable_summary() from public, anon;
grant execute on function public.receivable_summary() to authenticated;
