-- Run in a disposable Supabase database after applying the migrations.
begin;
insert into auth.users(id,email) values ('00000000-0000-4000-a000-000000000001','receipt-test@example.test');
select set_config('request.jwt.claim.sub','00000000-0000-4000-a000-000000000001',true);
insert into public.invoices(id,user_id,invoice_number,due_date,status,total_amount,amount_paid,amount_due)
values ('00000000-0000-4000-a000-000000000002',auth.uid(),'SETTLEMENT-TEST',current_date,'partially_paid',1000,100,900);
insert into public.reminders(user_id,invoice_id,channel,scheduled_at)
values (auth.uid(),'00000000-0000-4000-a000-000000000002','email',now());

do $$
declare
  bill uuid := '00000000-0000-4000-a000-000000000002';
  receipt public.payments;
  retry public.payments;
begin
  begin
    perform public.settle_invoice(bill,'other',now(),901,'194J');
    raise exception 'Invalid withholding was accepted' using errcode='22000';
  exception when raise_exception then null;
  end;
  if exists(select from public.payments where invoice_id=bill) then raise exception 'Invalid receipt persisted'; end if;
  receipt := public.settle_invoice(bill,'upi',now(),90,'194J');
  retry := public.settle_invoice(bill,'upi',now(),90,'194J');
  if receipt.id <> retry.id or receipt.amount <> 810 or receipt.withheld_amount <> 90 then raise exception 'Incorrect receipt'; end if;
  if (select count(*) from public.payments where invoice_id=bill) <> 1 then raise exception 'Duplicate settlement'; end if;
  if not exists(select from public.invoices where id=bill and amount_due=0 and amount_paid=1000 and status='paid') then raise exception 'Balance mismatch'; end if;
  if not exists(select from public.reminders where invoice_id=bill and status='skipped') then raise exception 'Reminder still scheduled'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-a000-000000000099',true);
  begin
    perform public.settle_invoice(bill,'upi',now());
    raise exception 'Another account accessed settlement';
  exception when no_data_found then null;
  end;
end;
$$;
rollback;
