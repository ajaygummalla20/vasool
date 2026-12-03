-- All fixture writes, including scheduled reminders, roll back before other sessions can see them.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id,email) values(auth.uid(),auth.uid()::text || '@example.invalid');
set local role authenticated;
do $$
declare
  customer uuid;
  request uuid := gen_random_uuid();
  bill uuid;
  reminder uuid;
  draft uuid;
  header jsonb;
  lines jsonb := '[{"description":"Design","qty":1.5,"rate":100,"unit":"hrs"},{"description":"Review","qty":1,"rate":50,"unit":"job"}]';
begin
  insert into public.clients(user_id,name) values(auth.uid(),'Smoke fixture') returning id into customer;
  header := jsonb_build_object('client_id',customer,'kind','tax_invoice','status','sent','issue_date',current_date,'due_date',current_date+7,'cgst_pct',9,'sgst_pct',9);
  bill := public.issue_invoice(request,header,lines);
  if public.issue_invoice(request,header,lines) <> bill or
     (select count(*) from public.invoice_items where invoice_id=bill) <> 2 or
     (select count(*) from public.reminders where invoice_id=bill) <> 3 or
     (select amount_due from public.invoices where id=bill) <> 236 then raise exception 'Issue or retry mismatch'; end if;
  draft := public.issue_invoice(gen_random_uuid(),header || '{"status":"draft","kind":"proforma"}',lines);
  if exists(select from public.reminders where invoice_id=draft) then raise exception 'Draft scheduled reminders'; end if;
  select id into reminder from public.reminders where invoice_id=bill limit 1;
  perform public.record_whatsapp_open(bill,reminder);
  if not exists(select from public.reminders where id=reminder and status='scheduled' and open_count=1 and last_opened_at is not null) then raise exception 'Manual handoff not recorded'; end if;
  update public.invoices set promised_on=current_date+2,collection_blocker='Send PO' where id=bill;
  perform public.settle_invoice(bill,'other',now());
  if exists(select from public.reminders where invoice_id=bill and status='scheduled') or
    not exists(select from public.invoices where id=bill and status='paid' and amount_due=0)
    then raise exception 'Settlement failed to close collections'; end if;
end;
$$;
rollback;
