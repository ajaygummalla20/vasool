-- Summarize documents and receipts separately so split payments never duplicate an invoice.
create or replace function public.client_balances(p_client_id uuid default null)
returns table (
  id uuid, name text, company_name text, email text, phone text, whatsapp text, city text,
  created_at timestamptz, invoice_count bigint, net_invoiced numeric, credits_applied numeric,
  cash_received numeric, outstanding numeric, overdue_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with issued as (
    select i.* from public.invoices i
    where i.user_id = auth.uid() and (p_client_id is null or i.client_id = p_client_id)
      and i.document_kind = 'tax_invoice' and i.status not in ('draft','cancelled')
  ), totals as (
    select i.client_id, count(*) as invoice_count, sum(i.total_amount - i.credited_amount) as net_invoiced,
      sum(i.credited_amount) as credits_applied,
      coalesce(sum(i.amount_due) filter (where i.status <> 'paid'), 0) as outstanding,
      count(*) filter (where i.status <> 'paid' and i.amount_due > 0
        and (i.status = 'overdue' or i.due_date < (now() at time zone 'Asia/Kolkata')::date)) as overdue_count
    from issued i group by i.client_id
  ), receipts as (
    select i.client_id, sum(p.amount) as cash_received
    from public.invoices i join public.payments p on p.invoice_id = i.id and p.user_id = i.user_id
    where i.user_id = auth.uid() and (p_client_id is null or i.client_id = p_client_id)
    group by i.client_id
  )
  select c.id, c.name, c.company_name, c.email, c.phone, c.whatsapp, c.city, c.created_at,
    coalesce(t.invoice_count, 0), coalesce(t.net_invoiced, 0), coalesce(t.credits_applied, 0),
    coalesce(r.cash_received, 0), coalesce(t.outstanding, 0), coalesce(t.overdue_count, 0)
  from public.clients c
  left join totals t on t.client_id = c.id left join receipts r on r.client_id = c.id
  where c.user_id = auth.uid() and ((p_client_id is null and c.is_archived is not true) or c.id = p_client_id);
$$;
revoke all on function public.client_balances(uuid) from public, anon;
grant execute on function public.client_balances(uuid) to authenticated;
