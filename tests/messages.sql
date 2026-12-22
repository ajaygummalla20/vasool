-- Disposable database with stub FK targets only.
begin;
do $$
declare
 u uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); i uuid:=gen_random_uuid();
 m uuid:=gen_random_uuid(); n integer;
begin
 insert into auth.users(id) values(u);
 insert into clients(id) values(c);
 insert into invoices(id) values(i);
 if has_table_privilege('anon','public.client_messages','select') or
 has_table_privilege('authenticated','public.client_messages','insert') then raise exception 'unexpected access'; end if;
 for n in 1..50 loop
 if not message_budget(u) then raise exception 'quota too early'; end if;
 end loop;
 if message_budget(u) then raise exception 'quota missing'; end if;
 insert into client_messages(id,owner,client,invoice,subject,recipient,action,body,state)
 values(m,u,c,i,'INV','x@example.invalid','email','test','accepted');
 insert into client_messages(parent,owner,client,invoice,subject,recipient,action,body,state)
 values(m,u,c,i,'INV','x@example.invalid','reminder','later','queued');
 insert into client_messages(parent,owner,client,invoice,subject,recipient,action,body)
 values(m,u,c,i,'INV','x@example.invalid','dispute','wrong amount');
 if not exists(select from client_messages where parent=m and state='paused') then raise exception 'not paused'; end if;
 begin
 insert into client_messages(parent,owner,client,invoice,subject,recipient,action,body)
 values(m,u,c,i,'INV','x@example.invalid','reply','duplicate');
 raise exception 'duplicate accepted';
 exception when unique_violation then null;
 end;
 delete from invoices where id=i;
 if exists(select from client_messages where owner=u) then raise exception 'cascade failed'; end if;
end $$;
rollback;
