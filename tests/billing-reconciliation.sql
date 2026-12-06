-- Apply the billing migration before running this in a disposable database.
begin;
insert into auth.users(id,email)
values ('0e5b1684-dbcd-4fb5-86ae-f12a00000001','billing-review@example.test');

insert into public.billing_orders(user_id,order_id,plan_id,billing_cycle,amount,gateway,submitted_reference)
select '0e5b1684-dbcd-4fb5-86ae-f12a00000001', order_id,'pro','monthly',499,gateway,reference
from (values ('review-first','native_upi','123456789012'),('review-renewal','youpi',null),
             ('review-legacy',null,null),('review-duplicate','native_upi','123456789012')) t(order_id,gateway,reference);

set local role service_role;

do $$
declare
  first_end timestamptz;
  retry_end timestamptz;
  renewed_end timestamptz;
  bad record;
begin
  if has_function_privilege('authenticated','public.reconcile_billing_order(text,text,text,numeric,text)','execute')
     or has_function_privilege('anon','public.reconcile_billing_order(text,text,text,numeric,text)','execute') then
    raise exception 'Untrusted roles can reconcile orders';
  end if;
  if has_table_privilege('authenticated','public.subscriptions','insert,update,delete,truncate')
     or has_table_privilege('authenticated','public.billing_orders','insert,update,delete,truncate') then
    raise exception 'Billing tables can be modified by authenticated clients';
  end if;
  for bad in select * from (values
    ('review-first','native_upi','123456789012',498,'INR'),
    ('review-first','native_upi','123456789012',499,'USD'),
    ('review-first','native_upi','999999999999',499,'INR'),
    ('review-first','youpi','123456789012',499,'INR'),
    ('review-legacy','native_upi','123456789012',499,'INR')
  ) as attempts(order_id,gateway,reference,amount,currency)
  loop
    begin
      perform public.reconcile_billing_order(bad.order_id,bad.gateway,bad.reference,bad.amount,bad.currency);
      raise exception 'Unmatched settlement was accepted' using errcode='22000';
    exception when raise_exception then null;
    end;
  end loop;
  if exists(select from public.subscriptions where user_id='0e5b1684-dbcd-4fb5-86ae-f12a00000001' and plan_id='pro') then
    raise exception 'Unmatched order granted Pro';
  end if;
  first_end := public.reconcile_billing_order('review-first','native_upi','123456789012',499,'INR');
  retry_end := public.reconcile_billing_order('review-first','native_upi','123456789012',499,'INR');
  if first_end is distinct from now() + interval '30 days' or first_end is distinct from retry_end then
    raise exception 'First purchase or duplicate callback produced incorrect entitlement';
  end if;
  renewed_end := public.reconcile_billing_order('review-renewal','youpi','gateway-payment',499,'INR');
  if renewed_end is distinct from first_end + interval '30 days' then raise exception 'Renewal lost remaining entitlement'; end if;
  begin
    perform public.reconcile_billing_order('review-duplicate','native_upi','123456789012',499,'INR');
    raise exception 'Bank reference applied to another order' using errcode='22000';
  exception when raise_exception then null;
  end;
  if not exists(select from public.billing_orders where order_id='review-duplicate' and status='created' and reconciled_at is null) then
    raise exception 'Duplicate payment changed state';
  end if;
end;
$$;
rollback;
