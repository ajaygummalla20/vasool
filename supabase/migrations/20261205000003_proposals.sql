-- Lock the accepted proposal until its issued invoice and back-reference commit together.
create or replace function public.convert_proposal_invoice(p_proposal uuid, p_details jsonb, p_items jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  quote public.proposals;
  invoice_id uuid;
begin
  select * into strict quote from public.proposals
    where id = p_proposal and user_id = auth.uid() for update;
  if quote.status <> 'accepted' then
    raise exception 'Accept this proposal before converting it.';
  end if;
  if quote.converted_invoice_id is not null then
    return quote.converted_invoice_id;
  end if;
  if p_details->>'kind' is distinct from 'tax_invoice' or p_details->>'status' is distinct from 'sent' then
    raise exception 'Conversion requires an issued invoice.';
  end if;
  if quote.client_id is not null and (p_details->>'client_id')::uuid is distinct from quote.client_id then
    raise exception 'The invoice must use the client on the accepted proposal.';
  end if;
  invoice_id := public.issue_invoice(gen_random_uuid(), p_details, p_items);
  update public.proposals set converted_invoice_id = invoice_id where id = quote.id;
  return invoice_id;
end;
$$;
revoke all on function public.convert_proposal_invoice(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.convert_proposal_invoice(uuid,jsonb,jsonb) to authenticated;
