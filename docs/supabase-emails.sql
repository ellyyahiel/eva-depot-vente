-- Eva · Dépôt-vente : envoi des e-mails (à coller une seule fois dans SQL Editor, puis « Run »)
-- Ces trois tableaux ne sont lisibles que par la fonction « emails », jamais depuis l'appli.

-- 1. Le compte Google relié (une seule ligne)
create table if not exists public.emails_compte (
  id int primary key check (id = 1),
  adresse text not null,
  jeton text not null,
  maj timestamptz not null default now()
);
-- 2. Les demandes « relier Gmail » en attente (15 minutes, une seule fois)
create table if not exists public.emails_liens (
  code text primary key,
  qui text not null,
  cree timestamptz not null default now()
);
-- 3. Le journal des envois
create table if not exists public.emails_envois (
  id bigint generated always as identity primary key,
  deposante text not null,
  mois text not null,
  adresse text not null,
  qui text not null,
  statut text not null check (statut in ('en_cours', 'envoye', 'rate', 'incertain')),
  quand timestamptz not null default now()
);
create unique index if not exists emails_un_seul_a_la_fois
  on public.emails_envois (deposante, mois) where statut = 'en_cours';
create index if not exists emails_quand on public.emails_envois (quand);

alter table public.emails_compte enable row level security;
alter table public.emails_liens enable row level security;
alter table public.emails_envois enable row level security;
revoke all on public.emails_compte, public.emails_liens, public.emails_envois from anon, authenticated;
grant select, insert, update, delete on public.emails_compte, public.emails_liens, public.emails_envois to service_role;
grant select on public.elements, public.autorisees to service_role;
