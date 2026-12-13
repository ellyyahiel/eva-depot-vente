-- Copie de référence. Les vraies adresses autorisées sont seulement dans Supabase.
-- Eva · Dépôt-vente : création de la base (à coller une seule fois dans SQL Editor, puis « Run »)

-- 1. Les adresses autorisées à entrer dans l'appli
create table if not exists public.autorisees (
  email text primary key
);
alter table public.autorisees enable row level security;
insert into public.autorisees (email) values
  ('adresse-1@exemple.com'),
  ('adresse-2@exemple.com')
on conflict do nothing;

-- Vrai seulement si la personne connectée a une adresse autorisée
create or replace function public.est_autorisee()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.autorisees
    where email = lower(auth.jwt() ->> 'email')
  );
$$;
revoke all on function public.est_autorisee() from public, anon;
grant execute on function public.est_autorisee() to authenticated;

-- 2. Les données de l'appli : une ligne par déposante, article, achat, paiement, réglage
create table if not exists public.elements (
  sorte text not null,
  id text not null,
  contenu jsonb,
  supprime boolean not null default false,
  maj timestamptz not null default now(),
  maj_par text default (auth.jwt() ->> 'email'),
  primary key (sorte, id)
);
alter table public.elements enable row level security;

-- 3. Le verrou : seules les personnes connectées ET autorisées lisent et écrivent
drop policy if exists "lire" on public.elements;
drop policy if exists "ajouter" on public.elements;
drop policy if exists "modifier" on public.elements;
create policy "lire" on public.elements
  for select to authenticated using (public.est_autorisee());
create policy "ajouter" on public.elements
  for insert to authenticated with check (public.est_autorisee());
create policy "modifier" on public.elements
  for update to authenticated using (public.est_autorisee()) with check (public.est_autorisee());
-- pas de suppression définitive depuis l'appli : on marque « supprime »

revoke all on public.elements from anon, authenticated;
grant select, insert, update on public.elements to authenticated;
revoke all on public.autorisees from anon, authenticated;

-- Eva · Dépôt-vente : 2ᵉ partie (à coller une seule fois, puis « Run »)
-- La base note elle-même l'heure de chaque changement : c'est ce qui permet
-- au téléphone et à l'ordinateur de savoir ce qui est nouveau.
create or replace function public.maj_auto()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.maj := now();
  new.maj_par := auth.jwt() ->> 'email';
  return new;
end;
$$;
drop trigger if exists maj_auto on public.elements;
create trigger maj_auto
  before insert or update on public.elements
  for each row execute function public.maj_auto();
create index if not exists elements_maj on public.elements (maj);
