create schema if not exists nasru_assistant;
revoke all on schema nasru_assistant from public, anon, authenticated;
create table nasru_assistant.limits(bucket text primary key,n integer not null,expires timestamptz not null);
create table nasru_assistant.sessions(sid uuid primary key,started timestamptz default now(),converted boolean default false);
create table nasru_assistant.receipts(request_id uuid primary key, inquiry_id uuid not null,created timestamptz default now());
alter table nasru_assistant.limits enable row level security;
alter table nasru_assistant.sessions enable row level security;
alter table nasru_assistant.receipts enable row level security;

create function public.nasru_allow(p_client text,p_action text) returns boolean
language plpgsql security definer set search_path='' as $$
declare day_id text:=to_char(now() at time zone 'UTC','YYYYMMDD'); k text; cap int; used int;
begin
 if p_client is null or p_client !~ '^[a-f0-9]{64}$' or p_action is null or p_action not in ('chat','lead') then return false; end if;
 delete from nasru_assistant.limits where expires<now();
 delete from nasru_assistant.sessions where started<now()-interval '90 days';
 delete from nasru_assistant.receipts where created<now()-interval '7 days';
 begin
 for k,cap in select * from (values
 (p_action||p_client||floor(extract(epoch from now())/60)::text,case when p_action='chat' then 8 else 3 end),
 (p_action||p_client||day_id,case when p_action='chat' then 40 else 8 end),
 (p_action||day_id,case when p_action='chat' then 100 else 60 end),
 (p_action||left(day_id,6),case when p_action='chat' then 500 else 600 end)) v
 loop
 insert into nasru_assistant.limits as l values(k,1,now()+case when length(k)>40 then interval '2 days' else interval '33 days' end)
 on conflict(bucket) do update set n=l.n+1 where l.n<cap returning n into used;
 if not found then raise exception 'quota' using errcode='P5001'; end if;
 end loop;
 exception when sqlstate 'P5001' then return false;
 end;
 return true;
end $$;

create function public.nasru_chat_count(p_sid uuid) returns void
language sql security definer set search_path='' as $$
 insert into nasru_assistant.sessions(sid) values(p_sid) on conflict do nothing;
$$;

create function public.nasru_save_lead(p_request uuid,p_sid uuid,p_name text,p_email text,p_organization text,p_service text,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ref uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select inquiry_id into ref from nasru_assistant.receipts where request_id=p_request;
 if found then return ref; end if;
 ref:=public.submit_contact_inquiry(p_name,p_email,p_organization,'',p_service,p_message);
 insert into nasru_assistant.receipts(request_id,inquiry_id) values(p_request,ref);
 if p_sid is not null then
 insert into nasru_assistant.sessions(sid,converted) values(p_sid,true) on conflict(sid) do update set converted=true;
 end if;
 return ref;
end $$;

create function public.nasru_chat_stats(p_days int) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_days not in (7,30,90) or not exists(select 1 from public.admins where user_id=auth.uid()) then raise insufficient_privilege; end if;
 return (select jsonb_build_object('sessions',count(*),'converted',count(*) filter(where converted)) from nasru_assistant.sessions where started>=now()-p_days*interval '1 day');
end $$;
revoke all on function public.nasru_allow(text,text), public.nasru_chat_count(uuid), public.nasru_save_lead(uuid,uuid,text,text,text,text,text),public.nasru_chat_stats(int) from public,anon,authenticated;
grant execute on function public.nasru_allow(text,text), public.nasru_chat_count(uuid), public.nasru_save_lead(uuid,uuid,text,text,text,text,text) to service_role;
grant execute on function public.nasru_chat_stats(int) to authenticated;
