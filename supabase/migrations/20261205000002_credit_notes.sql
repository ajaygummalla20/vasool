-- Linked credit documents reduce the original receivable and never create a cash receipt.
alter table public.invoices
  add column if not exists document_kind text not null default 'tax_invoice'
    check (document_kind in ('tax_invoice','proforma','credit_note')),
  add column if not exists original_invoice_id uuid references public.invoices(id) deferrable initially deferred,
  add column if not exists credit_applied_at timestamptz,
  add column if not exists credited_amount numeric not null default 0 check (credited_amount >= 0);
create index if not exists invoices_original_invoice_idx on public.invoices(original_invoice_id);

-- Preserve historical receipts and original balances. An operator can link and apply an old note
-- after confirming the adjustment has not already been accounted for outside Settlr.
update public.invoices set document_kind='proforma', amount_due=0, reminders_enabled=false
where document_kind='tax_invoice' and invoice_number like 'PI-%'
  and coalesce(notes,'') like 'PROFORMA INVOICE:%';
update public.invoices set document_kind='credit_note', amount_due=0, reminders_enabled=false
where document_kind='tax_invoice' and invoice_number like 'CN-%'
  and (coalesce(notes,'') like '[Credit Note for Invoice #%' or coalesce(notes,'') like 'GST CREDIT NOTE%');
update public.reminders r set status='skipped'
from public.invoices i where i.id=r.invoice_id and i.document_kind in ('credit_note','proforma') and r.status='scheduled';

alter table public.invoices drop constraint if exists invoices_noncollectible_balance;
alter table public.invoices add constraint invoices_noncollectible_balance
  check(document_kind='tax_invoice' or (amount_due=0 and not coalesce(reminders_enabled,false)));

-- Estimates become collectible only on conversion. Preserve receipts on historical estimates.
create or replace function public.convert_proforma(p_invoice uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  estimate public.invoices;
  reference text;
  balance numeric;
begin
  select * into strict estimate from public.invoices
    where id=p_invoice and user_id=auth.uid() for update;
  if estimate.document_kind='tax_invoice' then return estimate.invoice_number; end if;
  if estimate.document_kind<>'proforma' or estimate.status='cancelled' then
    raise exception 'Choose a current proforma invoice';
  end if;
  reference := public.generate_invoice_number(estimate.user_id);
  balance := case when estimate.status='paid' then 0 else greatest(estimate.total_amount -
    greatest(coalesce(estimate.amount_paid,0),(select coalesce(sum(amount+coalesce(withheld_amount,0)),0)
      from public.payments where invoice_id=estimate.id)),0) end;
  update public.invoices set document_kind='tax_invoice',invoice_number=reference,amount_due=balance,
    status=case when status='draft' then 'sent' else status end,sent_at=coalesce(sent_at,now()),
    reminders_enabled=balance>0,notes=regexp_replace(notes,'^PROFORMA INVOICE:[^\n]*(\n|$)','')
    where id=estimate.id;
  if balance>0 then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select estimate.user_id,estimate.id,'whatsapp','scheduled',
             (estimate.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,estimate.contract_id is not null
      from unnest(array[7,14,30]) days
      where not exists(select from public.reminders where invoice_id=estimate.id and days_overdue=days
        and status in ('scheduled','sent','delivered'));
  end if;
  return reference;
end;
$$;
revoke all on function public.convert_proforma(uuid) from public, anon;
grant execute on function public.convert_proforma(uuid) to authenticated;

-- Posting, including a saved draft, is serialized against both other credits and payment settlement.
create or replace function public.post_credit_note(p_credit uuid,p_original_number text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  credit public.invoices;
  original public.invoices;
begin
  select * into strict credit from public.invoices
    where id=p_credit and user_id=auth.uid() and document_kind='credit_note' for update;
  if credit.credit_applied_at is not null then return credit.id; end if;
  if credit.status in ('cancelled','paid','partially_paid') or credit.total_amount<=0
    or exists(select from public.payments where invoice_id=credit.id) then
    raise exception 'Only an unsettled credit note can be applied';
  end if;
  select * into original from public.invoices
    where user_id=auth.uid() and client_id=credit.client_id and document_kind='tax_invoice'
      and ((credit.original_invoice_id is not null and id=credit.original_invoice_id)
        or (credit.original_invoice_id is null and invoice_number=trim(p_original_number))) for update;
  if not found or original.status in ('draft','cancelled','paid') then
    raise exception 'Choose an issued invoice for the same client';
  end if;
  if credit.total_amount>original.amount_due then
    raise exception 'Credit exceeds the outstanding balance on %',original.invoice_number;
  end if;
  update public.invoices set amount_due=amount_due-credit.total_amount,
    credited_amount=credited_amount+credit.total_amount,
    reminders_enabled=case when amount_due=credit.total_amount then false else reminders_enabled end where id=original.id;
  update public.invoices set original_invoice_id=original.id,credit_applied_at=now(),
    status='sent',sent_at=coalesce(sent_at,now()),amount_due=0,reminders_enabled=false where id=credit.id;
  if original.amount_due=credit.total_amount then
    update public.reminders set status='skipped' where invoice_id=original.id and status='scheduled';
  end if;
  return credit.id;
end;
$$;

create or replace function public.issue_invoice(p_request uuid,p_details jsonb,p_items jsonb)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  owner_id uuid := auth.uid();
  bill public.invoices;
  reference text;
  kind text := p_details->>'kind';
  net numeric;
  reduction numeric;
  original_id uuid;
  original_number text;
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
  if kind='credit_note' then
    -- Older clients included the invoice number in the note prefix.
    original_number := coalesce(nullif(trim(p_details->>'original_number'),''),
      substring(bill.notes from '^\[Credit Note for Invoice #([^|]+) \| Reason:'));
    select i.id into original_id from public.invoices i
      where i.user_id=owner_id and i.client_id=bill.client_id and i.invoice_number=trim(original_number)
        and i.document_kind='tax_invoice' and i.status not in ('draft','cancelled','paid') and i.amount_due>0;
    if not found then raise exception 'Select an outstanding invoice for the same client'; end if;
  end if;
  reference := public.generate_invoice_number(owner_id);
  if kind<>'tax_invoice' then reference := (case when kind='proforma' then 'PI-' else 'CN-' end)||regexp_replace(reference,'^[A-Z]+-',''); end if;
  insert into public.invoices(document_kind,original_invoice_id,user_id,issue_request,invoice_number,client_id,contract_id,issue_date,due_date,payment_terms,late_fee_terms,
    notes,client_notes,subtotal,discount_pct,discount_amount,taxable_amount,cgst_pct,sgst_pct,igst_pct,cgst_amount,sgst_amount,igst_amount,
    total_amount,amount_due,status,reminders_enabled,sent_at)
  values(kind,original_id,owner_id,p_request,reference,bill.client_id,bill.contract_id,bill.issue_date,bill.due_date,bill.payment_terms,bill.late_fee_terms,
    bill.notes,bill.notes,net,coalesce(bill.discount_pct,0),reduction,bill.taxable_amount,coalesce(bill.cgst_pct,0),coalesce(bill.sgst_pct,0),coalesce(bill.igst_pct,0),
    bill.cgst_amount,bill.sgst_amount,bill.igst_amount,bill.total_amount,case when kind='tax_invoice' then bill.total_amount else 0 end,bill.status,bill.status='sent' and kind='tax_invoice',case when bill.status='sent' then now() end)
  returning id into bill.id;
  insert into public.invoice_items(invoice_id,description,quantity,unit,unit_price,sort_order)
    select bill.id,trim(item->>'description'),(item->>'qty')::numeric,item->>'unit',(item->>'rate')::numeric,position-1
    from jsonb_array_elements(p_items) with ordinality as lines(item,position);
  if bill.status='sent' and kind='credit_note' then
    perform public.post_credit_note(bill.id,original_number);
  elsif bill.status='sent' and kind='tax_invoice' then
    insert into public.reminders(user_id,invoice_id,channel,status,scheduled_at,days_overdue,used_contract_context)
      select owner_id,bill.id,'whatsapp','scheduled',(bill.due_date+days+time '09:00') at time zone 'Asia/Kolkata',days,bill.contract_id is not null
      from unnest(array[7,14,30]) days;
  end if;
  return bill.id;
end;
$$;

revoke all on function public.post_credit_note(uuid,text) from public, anon;
grant execute on function public.post_credit_note(uuid,text) to authenticated;

CREATE OR REPLACE FUNCTION public.get_public_invoice_by_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invoice RECORD;
  v_items JSONB;
  v_sender RECORD;
  v_client JSONB;
  v_result JSONB;
BEGIN
  IF p_token IS NULL OR trim(p_token) = '' THEN
    RETURN NULL;
  END IF;

  -- Look up invoice strictly matching unique payment_token
  SELECT * INTO v_invoice
  FROM public.invoices
  WHERE payment_token = trim(p_token)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Fetch line items for this specific invoice
  SELECT COALESCE(jsonb_agg(to_jsonb(it) ORDER BY it.sort_order), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT id, description, quantity, unit, unit_price, sort_order
    FROM public.invoice_items
    WHERE invoice_id = v_invoice.id
  ) it;

  -- Fetch sender business profile (safe public fields only)
  SELECT
    COALESCE(business_name, full_name, 'Business') AS name,
    COALESCE(gst_number, '') AS gst,
    TRIM(CONCAT_WS(', ', NULLIF(address, ''), NULLIF(city, ''), NULLIF(state, ''))) AS address,
    COALESCE(phone, '') AS phone,
    COALESCE(upi_id, '') AS "upiId",
    COALESCE(bank_name, '') AS "bankName",
    COALESCE(bank_account, '') AS "bankAccount",
    COALESCE(bank_ifsc, '') AS "bankIfsc",
    COALESCE(msme_udyam_number, '') AS "msmeUdyam"
  INTO v_sender
  FROM public.profiles
  WHERE id = v_invoice.user_id;

  -- Fetch client details if attached
  IF v_invoice.client_id IS NOT NULL THEN
    SELECT to_jsonb(c) INTO v_client
    FROM (
      SELECT name, company_name, email, gst_number, city, state, address
      FROM public.clients
      WHERE id = v_invoice.client_id
    ) c;
  ELSE
    v_client := NULL;
  END IF;

  v_result := jsonb_build_object(
    'invoice', jsonb_build_object(
      'id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'document_kind', v_invoice.document_kind,
      'credited_amount', v_invoice.credited_amount,
      'credit_applied_at', v_invoice.credit_applied_at,
      'status', v_invoice.status,
      'total_amount', v_invoice.total_amount,
      'amount_due', v_invoice.amount_due,
      'discount_amount', v_invoice.discount_amount,
      'cgst_pct', v_invoice.cgst_pct,
      'sgst_pct', v_invoice.sgst_pct,
      'igst_pct', v_invoice.igst_pct,
      'issue_date', v_invoice.issue_date,
      'due_date', v_invoice.due_date,
      'paid_at', v_invoice.paid_at,
      'payment_terms', v_invoice.payment_terms,
      'late_fee_terms', v_invoice.late_fee_terms,
      'notes', v_invoice.notes
    ),
    'items', v_items,
    'sender', to_jsonb(v_sender),
    'client', v_client
  );

  RETURN v_result;
END;
$$;
