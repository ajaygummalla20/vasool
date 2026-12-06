-- All fixture data is rolled back.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id,email) values(auth.uid(),auth.uid()::text || '@example.invalid');
set local role authenticated;
do $$
declare
  client uuid;
  other_client uuid;
  bill uuid;
  ref text;
  request uuid := gen_random_uuid();
  credit uuid;
  draft uuid;
  estimate uuid;
  header jsonb;
  original jsonb;
  line jsonb := '[{"description":"Design","qty":1,"rate":100,"unit":"job"}]';
  adjustment jsonb := '[{"description":"Scope reduction","qty":1,"rate":30,"unit":"job"}]';
begin
  insert into public.clients(user_id,name) values(auth.uid(),'Credit test') returning id into client;
  insert into public.clients(user_id,name) values(auth.uid(),'Other client') returning id into other_client;
  header := jsonb_build_object('client_id',client,'kind','tax_invoice','status','sent','issue_date',current_date,'due_date',current_date);
  bill := public.issue_invoice(gen_random_uuid(),header,line);
  select invoice_number into ref from public.invoices where id=bill;
  original := header || jsonb_build_object('kind','credit_note','original_number',ref);
  begin
    perform public.issue_invoice(gen_random_uuid(),original || jsonb_build_object('client_id',other_client),adjustment);
    raise exception 'Cross-client credit was issued';
  exception when raise_exception then
    if sqlerrm not like 'Select an outstanding invoice%' then raise; end if;
  end;
  credit := public.issue_invoice(request,original,adjustment);
  if credit<>public.issue_invoice(request,original,adjustment) or credit<>public.post_credit_note(credit,null)
     or not exists(select from public.invoices where id=credit and amount_due=0 and credit_applied_at is not null and original_invoice_id=bill)
     or not exists(select from public.invoices where id=bill and amount_due=70 and credited_amount=30 and amount_paid=0)
     or exists(select from public.reminders where invoice_id=credit)
     or exists(select from public.payments where invoice_id in (credit,bill)) then
     raise exception 'Credit posting or replay failed'; end if;
  begin
    perform public.issue_invoice(gen_random_uuid(),original,line);
    raise exception 'Excess credit was issued';
  exception when raise_exception then
    if sqlerrm not like 'Credit exceeds%' then raise; end if;
  end;
  draft := public.issue_invoice(gen_random_uuid(),original || '{"status":"draft"}',
    '[{"description":"Balance adjustment","qty":1,"rate":70,"unit":"job"}]');
  if not exists(select from public.invoices where id=bill and amount_due=70) then
    raise exception 'Draft reduced original balance'; end if;
  perform public.post_credit_note(draft,null);
  if not exists(select from public.invoices where id=bill and credited_amount=100 and amount_due=0 and paid_at is null and not reminders_enabled)
     or exists(select from public.reminders where invoice_id=bill and status='scheduled')
     or exists(select from public.payments where invoice_id=bill) then raise exception 'Full credit left outstanding collections'; end if;
  if (public.get_public_invoice_by_token((select payment_token from public.invoices where id=credit))->'invoice'->>'credit_applied_at') is null then
    raise exception 'Shared note lacks posting date'; end if;
  estimate := public.issue_invoice(gen_random_uuid(),header || '{"kind":"proforma"}',line);
  if not exists(select from public.invoices where id=estimate and amount_due=0 and not reminders_enabled)
     or exists(select from public.reminders where invoice_id=estimate) then raise exception 'Proforma entered collections'; end if;
  ref := public.convert_proforma(estimate);
  if public.convert_proforma(estimate)<>ref or not exists(select from public.invoices where id=estimate and amount_due=100 and document_kind='tax_invoice')
     or (select count(*) from public.reminders where invoice_id=estimate and status='scheduled')<>3 then
    raise exception 'Proforma conversion or retry failed'; end if;
end;
$$;
rollback;
