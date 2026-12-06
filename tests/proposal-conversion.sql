-- Exercise the accepted proposal through cash collection with an isolated account.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id,email) values(auth.uid(),auth.uid()::text || '@example.invalid');
set local role authenticated;

do $$
declare
  customer uuid;
  other_customer uuid;
  quote uuid;
  bill uuid;
  credit uuid;
  receipt public.payments;
  header jsonb;
  lines jsonb := '[{"description":"Discovery","qty":2,"rate":1500,"unit":"hrs"},{"description":"Delivery","qty":1,"rate":7000,"unit":"job"}]';
begin
  insert into public.clients(user_id,name) values(auth.uid(),'Proposal smoke') returning id into customer;
  insert into public.clients(user_id,name) values(auth.uid(),'Different client') returning id into other_customer;
  insert into public.proposals(user_id,client_id,title,total_amount,items,status)
    values(auth.uid(),customer,'Studio work',10000,lines,'sent') returning id into quote;
  header := jsonb_build_object('kind','tax_invoice','status','sent','client_id',customer,
    'issue_date',current_date,'due_date',current_date+7,'payment_terms','Net 7','notes','Two deliverables');
  begin
    perform public.convert_proposal_invoice(quote,header,lines);
    raise exception 'A sent proposal was converted' using errcode='22000';
  exception when raise_exception then null;
  end;
  update public.proposals set status='accepted' where id=quote;
  begin
    perform public.convert_proposal_invoice(quote,header || jsonb_build_object('client_id',other_customer),lines);
    raise exception 'A proposal was converted for the wrong client' using errcode='22000';
  exception when raise_exception then null;
  end;
  begin
    perform public.convert_proposal_invoice(quote,header,'[]');
    raise exception 'A proposal was converted without line items' using errcode='22000';
  exception when raise_exception then null;
  end;
  if exists(select from public.invoices) or exists(select from public.proposals where id=quote and converted_invoice_id is not null)
    then raise exception 'Failed conversion persisted'; end if;

  bill := public.convert_proposal_invoice(quote,header,lines);
  if public.convert_proposal_invoice(quote,header,lines) <> bill
    or (select count(*) from public.invoices) <> 1
    or not exists(select from public.proposals where id=quote and converted_invoice_id=bill)
    or not exists(select from public.invoices where id=bill and total_amount=10000 and amount_due=10000
        and client_id=customer and notes='Two deliverables' and payment_terms='Net 7')
    or (select array_agg(description order by sort_order) from public.invoice_items where invoice_id=bill)
        is distinct from array['Discovery','Delivery']
    or (select count(*) from public.reminders where invoice_id=bill and status='scheduled') <> 3
    then raise exception 'Proposal conversion, line items or retry failed'; end if;

  credit := public.issue_invoice(gen_random_uuid(),header || jsonb_build_object('kind','credit_note',
    'original_number',(select invoice_number from public.invoices where id=bill)),
    '[{"description":"Agreed reduction","qty":1,"rate":2000,"unit":"job"}]');
  if (select outstanding from public.receivable_summary()) <> 8000
    or (select collected from public.receivable_summary()) <> 0
    or exists(select from public.reminders where invoice_id=credit)
    then raise exception 'Credit distorted outstanding, receipts or reminders'; end if;

  receipt := public.settle_invoice(bill,'upi',now());
  if receipt.amount <> 8000 or (public.settle_invoice(bill,'upi',now())).id <> receipt.id
    or (select count(*) from public.payments where invoice_id=bill) <> 1
    or (select collected from public.receivable_summary()) <> 8000
    or (select outstanding from public.receivable_summary()) <> 0
    or exists(select from public.reminders where invoice_id=bill and status='scheduled')
    then raise exception 'Credited proposal did not settle to the correct receipt and balance'; end if;
end;
$$;
rollback;
