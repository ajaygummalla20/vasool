create table public.client_messages (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users(id) on delete cascade,
 invoice uuid references public.invoices(id) on delete cascade,
 contract uuid references public.contracts(id) on delete cascade,
 client uuid not null references public.clients(id) on delete cascade,
 recipient text not null,
 subject text not null,
 body text not null check (length(body) between 1 and 12000),
 action text not null check(action in ('email','reminder','note','reply','promise','dispute','extension','accept','reject','counter')),
 parent uuid references public.client_messages(id) on delete cascade,
 promise date,
 balance numeric,
 state text not null default 'received' check(state in ('queued','sending','accepted','failed','paused','cancelled','received')),
 due timestamptz not null default now(),
 created timestamptz not null default now(),
 started timestamptz,
 token_hash text unique,
 expires timestamptz,
 provider_id text,
 check(num_nonnulls(invoice,contract)=1)
);
alter table public.client_messages enable row level security;
revoke all on public.client_messages from anon, authenticated;
grant select, insert, update on public.client_messages to service_role;
create index messages_owner on public.client_messages(owner,created desc);
create index messages_queue on public.client_messages(due) where state='queued';
create unique index messages_auto on public.client_messages(parent) where action='reminder';
create unique index messages_response on public.client_messages(parent) where action not in ('reminder','note');

-- A response and suppression of pending reminders commit together.
create function public.message_response() returns trigger language plpgsql set search_path='' as $$
begin
 if new.parent is not null and new.state='received' then
  update public.client_messages set state='paused'
   where owner=new.owner and client=new.client and (invoice=new.invoice or contract=new.contract)
    and state='queued' and action='reminder';
 end if;
 return new;
end $$;
create trigger message_pause after insert on public.client_messages for each row execute function public.message_response();

-- Only the server may consume this quota, after verifying the session.
create table public.message_usage (
 owner uuid references auth.users on delete cascade,
 day date not null default current_date,
 requests integer not null default 1,
 primary key(owner,day)
);
alter table public.message_usage enable row level security;
revoke all on public.message_usage from anon,authenticated;
grant select,insert,update on public.message_usage to service_role;
create function public.message_budget(account uuid) returns boolean language sql set search_path='' as $$
 insert into public.message_usage as usage(owner) values(account)
 on conflict(owner,day) do update set requests=usage.requests+1
 returning requests<=50
$$;
revoke execute on function public.message_budget(uuid) from public,anon,authenticated;
grant execute on function public.message_budget(uuid) to service_role;
