begin;
insert into auth.users(id,email) values
('5bec0000-0000-4000-a000-000000000001','client-metrics@example.test'),
('5bec0000-0000-4000-a000-000000000002','client-isolation@example.test');
select set_config('request.jwt.claim.sub','5bec0000-0000-4000-a000-000000000001',true);
insert into public.clients(id,user_id,name) values ('5bec0000-0000-4000-a000-000000000003',auth.uid(),'Metric test');
do $$
declare
  cust uuid := '5bec0000-0000-4000-a000-000000000003';
  invoice uuid;
  m record;
begin
  insert into public.invoices(user_id,client_id,invoice_number,due_date,status,total_amount,amount_due,credited_amount)
  values (auth.uid(),cust,'METRIC-1',current_date-2,'partially_paid',1000,400,200) returning id into invoice;
  insert into public.payments(user_id,invoice_id,amount,withheld_amount) values
    (auth.uid(),invoice,100,null), (auth.uid(),invoice,280,20);
  insert into public.invoices(user_id,client_id,invoice_number,due_date,status,document_kind,total_amount,amount_due,reminders_enabled) values
    (auth.uid(),cust,'METRIC-DRAFT',current_date,'draft','tax_invoice',777,777,false),
    (auth.uid(),cust,'METRIC-PROFORMA',current_date,'sent','proforma',777,0,false),
    (auth.uid(),cust,'METRIC-CREDIT',current_date,'draft','credit_note',200,0,false),
    (auth.uid(),cust,'METRIC-VOID',current_date,'cancelled','tax_invoice',777,777,false);
  select * into strict m from public.client_balances(cust);
  if (m.invoice_count,m.net_invoiced,m.credits_applied,m.cash_received,m.outstanding,m.overdue_count)
      is distinct from (1::bigint,800::numeric,200::numeric,380::numeric,400::numeric,1::bigint)
  then raise exception 'Unexpected client figures: %',row_to_json(m); end if;
  update public.clients set is_archived=true where id=cust;
  if exists(select from public.client_balances() where id=cust) then raise exception 'Archived client listed'; end if;
  if not exists(select from public.client_balances(cust)) then raise exception 'Archived detail missing'; end if;
  perform set_config('request.jwt.claim.sub','5bec0000-0000-4000-a000-000000000002',true);
  if exists(select from public.client_balances(cust)) then raise exception 'Cross-account client'; end if;
end;
$$;
rollback;
