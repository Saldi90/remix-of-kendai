-- Run ONLY in the new owner-controlled Supabase project.
-- Intentionally not IF NOT EXISTS: conflicts roll back rather than overwrite prior data.
begin;
create table public.kendai_ai_settings (
 id text primary key check(id='global'),
 revision uuid not null,
 config jsonb not null check(jsonb_typeof(config)='object' and octet_length(config::text)<=40000),
 instructions text not null check(char_length(instructions) between 1 and 8000),
 updated_at timestamptz not null default now(),
 updated_by uuid not null
);
create table public.kendai_ai_providers (
 id text primary key check(id in ('gateway','gateway2','gateway3','gateway4','gateway5')),
 label text not null check(char_length(label) between 1 and 50),
 base_url text not null unique check(base_url like 'https://%' and char_length(base_url)<=250),
 protocol text not null check(protocol in ('responses','chat_completions')),
 approved_models text[] not null default '{}' check(cardinality(approved_models)<=300),
 free_models text[] not null default '{}' check(cardinality(free_models)<=300 and free_models <@ approved_models),
 updated_at timestamptz not null default now(),
 updated_by uuid not null
);
create table public.kendai_ai_credentials (
 provider_id text primary key references public.kendai_ai_providers(id) on delete restrict,
 key_ciphertext text not null check(char_length(key_ciphertext) between 24 and 5600),
 key_iv text not null check(char_length(key_iv)=16),
 key_version integer not null default 1 check(key_version=1),
 updated_at timestamptz not null default now(),
 updated_by uuid not null
);
create table public.kendai_ai_audit (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 action text not null check(char_length(action)<=180),
 created_at timestamptz not null default now()
);
alter table public.kendai_ai_settings enable row level security;
alter table public.kendai_ai_providers enable row level security;
alter table public.kendai_ai_credentials enable row level security;
alter table public.kendai_ai_audit enable row level security;
revoke all on public.kendai_ai_settings,public.kendai_ai_providers,public.kendai_ai_credentials,public.kendai_ai_audit from public,anon,authenticated,service_role;
grant select on public.kendai_ai_settings,public.kendai_ai_providers,public.kendai_ai_credentials,public.kendai_ai_audit to service_role;
-- SECURITY DEFINER, callable only by the service role. Fixed empty search_path.
create function public.kendai_register_provider(p_id text,p_label text,p_base_url text,p_protocol text,p_approved_models text[],p_free_models text[],p_ciphertext text,p_iv text,p_actor uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 insert into public.kendai_ai_providers(id,label,base_url,protocol,approved_models,free_models,updated_by)
 values(p_id,p_label,p_base_url,p_protocol,p_approved_models,p_free_models,p_actor);
 insert into public.kendai_ai_credentials(provider_id,key_ciphertext,key_iv,updated_by)
 values(p_id,p_ciphertext,p_iv,p_actor);
 insert into public.kendai_ai_audit(actor_id,action) values(p_actor,'ai_provider_add:'||p_id);
end;
$$;
revoke all on function public.kendai_register_provider(text,text,text,text,text[],text[],text,text,uuid) from public,anon,authenticated;
grant execute on function public.kendai_register_provider(text,text,text,text,text[],text[],text,text,uuid) to service_role;
create function public.kendai_save_ai_settings(p_expected uuid,p_revision uuid,p_config jsonb,p_instructions text,p_actor uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 if p_expected is null then
  insert into public.kendai_ai_settings(id,revision,config,instructions,updated_by)
  values('global',p_revision,p_config,p_instructions,p_actor)
  on conflict(id) do nothing returning revision into saved;
 else
  update public.kendai_ai_settings set revision=p_revision,config=p_config,instructions=p_instructions,updated_at=now(),updated_by=p_actor
  where id='global' and revision=p_expected returning revision into saved;
 end if;
 if saved is null then raise exception 'Configuration revision conflict'; end if;
 insert into public.kendai_ai_audit(actor_id,action) values(p_actor,'ai_config_update:'||saved::text);
 return saved;
end;
$$;
revoke all on function public.kendai_save_ai_settings(uuid,uuid,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.kendai_save_ai_settings(uuid,uuid,jsonb,text,uuid) to service_role;
commit;
-- Verify RLS and grants in SQL editor without reading credential values:
select relname,relrowsecurity from pg_class join pg_namespace n on n.oid=relnamespace where n.nspname='public' and relname in ('kendai_ai_settings','kendai_ai_providers','kendai_ai_credentials','kendai_ai_audit');
select table_name,grantee,privilege_type from information_schema.role_table_grants where table_schema='public' and table_name in ('kendai_ai_settings','kendai_ai_providers','kendai_ai_credentials','kendai_ai_audit') and grantee in ('anon','authenticated','service_role');
