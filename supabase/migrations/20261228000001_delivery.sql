alter table public.client_messages
 add column if not exists channel text not null default 'email' check(channel in ('email','whatsapp')),
 add column if not exists delivery text check(delivery in ('delivered','bounced','failed','complained','delayed')),
 add column if not exists seen_at timestamptz;
create index if not exists messages_provider on public.client_messages(provider_id) where provider_id is not null;
create index if not exists messages_unread on public.client_messages(owner,created desc)
 where parent is not null and state='received' and seen_at is null;
alter table public.client_messages drop constraint if exists client_messages_action_check;
alter table public.client_messages add constraint client_messages_action_check check(action in ('email','reminder','note','reply','promise','dispute','extension','accept','reject','counter','whatsapp'));
