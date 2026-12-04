alter table public.invoices add column if not exists issue_request uuid,
  add column if not exists promised_on date, add column if not exists collection_blocker text;
create unique index if not exists invoices_issue_request on public.invoices(user_id,issue_request);
alter table public.reminders add column if not exists last_opened_at timestamptz,
  add column if not exists open_count integer not null default 0;

create or replace function public.issue_invoice(p_request uuid,p_details jsonb,p_items jsonb)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  owner_id uuid := auth.uid();
  bill public.invoices;
  reference text;
  kind text := p_details->>'kind';
  net numeric;
  reduction numeric;
begin
  if owner_id is null or p_request is null then raise exception 'Missing account or request'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || p_request::text,0));
  select id into bill.id from public.invoices where user_id=owner_id and issue_request=p_request;
  if found then return bill.id; end if;
  bill := jsonb_populate_record(null::public.invoices,p_details);
  if bill.status is null or bill.status not in ('draft','sent') or kind is null or kind not in ('tax_invoice','credit_note','proforma')
     or bill.client_id is null or bill.issue_date is null or bill.due_date is null or bill.due_date < bill.issue_date
     or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)=0 then raise exception 'Check client, dates and line items'; end if;
  if not exists(select from public.clients where id=bill.client_id and user_id=owner_id) or
     (bill.contract_id is not null and not exists(select from public.contracts where id=bill.contract_id and user_id=owner_id and client_id=bill.client_id))
     then raise exception 'Invalid client or contract'; end if;
  if exists(select from jsonb_to_recordset(p_items) i(description text,qty numeric,rate numeric)
            where nullif(trim(description),'') is null or qty is null or qty<=0 or rate is null or rate<0)
     then raise exception 'Check item description, quantity and rate'; end if;
  select sum(round(i.qty*i.rate,2)) into net from jsonb_to_recordset(p_items) i(qty numeric,rate numeric);
  if bill.discount_pct not between 0 and 100 or bill.discount_amount not between 0 and net
    or bill.cgst_pct not between 0 and 100 or bill.sgst_pct not between 0 and 100 or bill.igst_pct not between 0 and 100
    then raise exception 'Check discount and tax rates'; end if;
  reduction := case when bill.discount_pct>0 then round(net*bill.discount_pct/100,2) else round(coalesce(bill.discount_amount,0),2) end;
  bill.taxable_amount := net-reduction;
  bill.cgst_amount := round(bill.taxable_amount*coalesce(bill.cgst_pct,0)/100,2);
  bill.sgst_amount := round(bill.taxable_amount*coalesce(bill.sgst_pct,0)/100,2);
  bill.igst_amount := round(bill.taxable_amount*coalesce(bill.igst_pct,0)/100,2);
  bill.total_amount := bill.taxable_amount+bill.cgst_amount+bill.sgst_amount+bill.igst_amount;
  if bill.total_amount<=0 then raise exception 'Invoice total must be positive'; end if;
  reference := public.generate_invoice_number(owner_id);
  if kind<>'tax_invoice' then reference := (case when kind='proforma' then 'PI-' else 'CN-' end)||regexp_replace(reference,'^[A-Z]+-',''); end if;
  insert into public.invoices(user_id,issue_request,invoice_number,client_id,contract_id,issue_date,due_date,payment_terms,late_fee_terms,
    notes,client_notes,subtotal,discount_pct,discount_amount,taxable_amount,cgst_pct,sgst_pct,igst_pct,cgst_amount,sgst_amount,igst_amount,
    total_amount,amount_due,status,reminders_enabled,sent_at)
  values(owner_id,p_request,reference,bill.client_id,bill.contract_id,bill.issue_date,bill.due_date,bill.payment_terms,bill.late_fee_terms,
    bill.notes,bill.notes,net,coalesce(bill.discount_pct,0),reduction,bill.taxable_amount,coalesce(bill.cgst_pct,0),coalesce(bill.sgst_pct,0),coalesce(bill.igst_pct,0),
    bill.cgst_amount,bill.sgst_amount,bill.igst_amount,bill.total_amount,bill.total_amount,bill.status,bill.status='sent',case when bill.status='sent' then now() end)
  returning id into bill.id;
  insert into public.invoice_items(invoice_id,description,quantity,unit,unit_price,sort_order)
    select bill.id,trim(item->>'description'),(item->>'qty')::numeric,item->>'unit',(item->>'rate')::numeric,position-1
    from jsonb_array_elements(p_items) with ordinality as lines(item,position);
  if bill.status='sent' then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select owner_id,bill.id,'whatsapp','scheduled',(bill.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,bill.contract_id is not null
      from unnest(array[7,14,30]) days;
  end if;
  return bill.id;
end;
$$;

create or replace function public.record_whatsapp_open(p_invoice uuid,p_reminder uuid default null)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.invoices where id=p_invoice and user_id=auth.uid() and amount_due>0
    and status not in ('paid','draft','cancelled') for update;
  if not found then raise exception 'Invoice is no longer outstanding'; end if;
  if p_reminder is not null then
    update public.reminders set last_opened_at=now(), open_count=open_count+1
      where id=p_reminder and invoice_id=p_invoice and user_id=auth.uid() and channel='whatsapp';
    if not found then raise exception 'Reminder unavailable'; end if;
  else
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,last_opened_at,open_count)
      values(auth.uid(),p_invoice,'whatsapp','opened',now(),now(),1);
  end if;
end;
$$;
alter table public.reminders drop constraint if exists reminders_status_check;
alter table public.reminders add constraint reminders_status_check check(status in ('scheduled','sent','skipped','failed','opened','delivered'));
revoke all on function public.issue_invoice(uuid,jsonb,jsonb),public.record_whatsapp_open(uuid,uuid) from public, anon;
grant execute on function public.issue_invoice(uuid,jsonb,jsonb),public.record_whatsapp_open(uuid,uuid) to authenticated;
