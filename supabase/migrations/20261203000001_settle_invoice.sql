
alter table public.payments add column if not exists withheld_amount numeric;
alter table public.payments add column if not exists withheld_section text;

-- Record the remaining balance once, together with its receipt and reminder changes.
create or replace function public.settle_invoice(p_invoice_id uuid, p_method text, p_paid_at timestamptz,
  p_withheld numeric default 0, p_section text default null)
returns public.payments
language plpgsql security invoker set search_path = ''
as $$
declare
  bill public.invoices;
  receipt public.payments;
begin
  select * into strict bill from public.invoices
    where id = p_invoice_id and user_id = auth.uid() for update;
  if bill.status = 'paid' then
    select * into strict receipt from public.payments
      where invoice_id = bill.id and user_id = auth.uid() order by created_at desc, id desc limit 1;
    return receipt;
  end if;
  if bill.status in ('draft','cancelled') or bill.amount_due <= 0
    or p_withheld is null or p_withheld < 0 or p_withheld >= bill.amount_due or p_withheld <> round(p_withheld,2)
    or (p_withheld > 0 and (p_section is null or p_section not in ('194J','194C')))
    or p_method is null or p_method not in ('upi','bank_transfer','cash','cheque','other') or p_paid_at is null then
    raise exception 'An issued invoice with a balance, payment date and valid method is required';
  end if;
  insert into public.payments(user_id, invoice_id, amount, method, payment_method, paid_at, payment_date, withheld_amount, withheld_section)
    values (bill.user_id, bill.id, bill.amount_due - p_withheld, p_method, p_method, p_paid_at,
            (p_paid_at at time zone 'Asia/Kolkata')::date, p_withheld, case when p_withheld > 0 then p_section end) returning * into receipt;
  update public.invoices set status = 'paid', paid_at = p_paid_at, amount_due = 0,
    amount_paid = coalesce(bill.amount_paid,0) + bill.amount_due where id = bill.id;
  update public.reminders set status = 'skipped'
    where invoice_id = bill.id and user_id = bill.user_id and status = 'scheduled';
  return receipt;
end;
$$;
revoke all on function public.settle_invoice(uuid,text,timestamptz,numeric,text) from public, anon;
grant execute on function public.settle_invoice(uuid,text,timestamptz,numeric,text) to authenticated;
