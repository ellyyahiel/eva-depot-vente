-- Eva · Dépôt-vente : l'Excel mis à jour chaque nuit dans le Drive (30 déc.)
-- Ces tableaux ne sont lisibles que par la fonction « excel », jamais depuis l'appli.
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- 1. Un fichier par année, et ce qui s'est passé la dernière nuit
create table if not exists public.excel_fichiers (
  annee int primary key,
  fichier text,
  md5 text,
  empreinte text,
  mois text,
  maj timestamptz,
  vu timestamptz not null default now(),
  etat text not null default 'souci',
  souci text,
  deposantes int,
  articles int
);
-- 2. Les codes à usage unique donnés par l'horloge à la fonction (10 minutes)
create table if not exists public.excel_appels (
  code text primary key,
  cree timestamptz not null default now()
);
alter table public.excel_fichiers enable row level security;
alter table public.excel_appels enable row level security;
revoke all on public.excel_fichiers, public.excel_appels from anon, authenticated;
grant select, insert, update, delete on public.excel_fichiers, public.excel_appels to service_role;
-- les droits donnés par Google au moment de « Relier » (e-mails, Drive)
alter table public.emails_compte add column if not exists droits text;

-- 3. L'horloge appelle la fonction avec un code neuf
create or replace function public.appeler_excel(demande jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  c text := gen_random_uuid()::text || gen_random_uuid()::text;
begin
  delete from public.excel_appels where cree < now() - interval '1 hour';
  insert into public.excel_appels (code) values (c);
  return net.http_post(
    url := 'https://yupirzcpnryfuuxmmpwm.supabase.co/functions/v1/excel',
    body := demande || jsonb_build_object('code', c),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 120000
  );
end;
$$;
revoke all on function public.appeler_excel(jsonb) from public, anon, authenticated;

-- 4. Chaque nuit à minuit passé, heure d'Israël (21 h ou 22 h en temps universel, selon l'été ou l'hiver)
select cron.schedule('excel-nuit', '5 21,22 * * *',
  $$select public.appeler_excel('{"action":"maj"}') where extract(hour from now() at time zone 'Asia/Jerusalem') = 0$$);
select cron.schedule('excel-annee-avant', '15 21,22 * * *',
  $$select public.appeler_excel('{"action":"maj","avant":true}') where extract(hour from now() at time zone 'Asia/Jerusalem') = 0$$);
