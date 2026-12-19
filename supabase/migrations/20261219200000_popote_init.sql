-- Popote : schéma initial.
-- Semaines de menus (publiques une fois publiées), profils, favoris,
-- listes de courses (privées, une par personne et par semaine) et administrateurs.
-- Toutes les tables ont la sécurité par ligne (RLS) activée.

-- 0. Schéma privé --------------------------------------------------------------
-- Fonctions internes (règles d'accès, déclencheurs) : ce schéma n'est pas exposé par l'API,
-- elles ne peuvent donc pas être appelées depuis le site.
create schema if not exists prive;
revoke all on schema prive from public;
grant usage on schema prive to anon, authenticated;

-- 1. Administrateurs -----------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.admins is 'Comptes qui peuvent préparer et publier les semaines. À remplir en SQL.';
alter table public.admins enable row level security;
create policy "un admin voit sa propre ligne" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function prive.est_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function prive.est_admin() from public;
grant execute on function prive.est_admin() to anon, authenticated;

-- Mise à jour automatique de updated_at
create or replace function prive.maj_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function prive.maj_updated_at() from public, anon, authenticated;

-- 2. Semaines ------------------------------------------------------------------
-- contenu : { enseigne, zone, exemple, personnes_base, releve {date, source},
--             articles [ {id, nom, format, rayon, prix, prix_normal} ],
--             plats [ {id, jour, nom, minutes, image, teinte, tags, ingredients [ {article, nom, q, u, part} ], placard, etapes} ] }
create table public.semaines (
  id uuid primary key default gen_random_uuid(),
  enseigne text not null default 'lidl' check (enseigne ~ '^[a-z0-9-]{2,30}$'),
  debut date not null,
  fin date not null,
  statut text not null default 'brouillon' check (statut in ('brouillon', 'publiee')),
  contenu jsonb not null default '{}'::jsonb check (jsonb_typeof(contenu) = 'object'),
  publiee_le timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint semaines_dates check (fin >= debut and fin - debut <= 13),
  constraint semaines_unique unique (enseigne, debut)
);
comment on table public.semaines is 'Une semaine de menus par enseigne. Visible par tous une fois publiée.';
create index semaines_statut_debut_idx on public.semaines (statut, debut);
create trigger semaines_updated_at before update on public.semaines
  for each row execute function prive.maj_updated_at();
alter table public.semaines enable row level security;
create policy "tout le monde lit les semaines publiées" on public.semaines
  for select to anon, authenticated using (statut = 'publiee' or (select prive.est_admin()));
create policy "les admins créent les semaines" on public.semaines
  for insert to authenticated with check ((select prive.est_admin()));
create policy "les admins modifient les semaines" on public.semaines
  for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy "les admins suppriment les semaines" on public.semaines
  for delete to authenticated using ((select prive.est_admin()));

-- 3. Profils -------------------------------------------------------------------
create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  prenom text check (char_length(prenom) <= 60),
  personnes smallint not null default 4 check (personnes between 1 and 8),
  exclusions text[] not null default '{}' check (exclusions <@ array['porc', 'boeuf', 'volaille', 'poisson']::text[]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profils_updated_at before update on public.profils
  for each row execute function prive.maj_updated_at();
alter table public.profils enable row level security;
create policy "chacun lit son profil" on public.profils
  for select to authenticated using (id = (select auth.uid()));
create policy "chacun crée son profil" on public.profils
  for insert to authenticated with check (id = (select auth.uid()));
create policy "chacun modifie son profil" on public.profils
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Un profil est créé à chaque inscription, avec le prénom donné au formulaire.
create or replace function prive.creer_profil()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profils (id, prenom)
  values (new.id, nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'prenom', '')), 60), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function prive.creer_profil() from public, anon, authenticated;
create trigger creer_profil_apres_inscription after insert on auth.users
  for each row execute function prive.creer_profil();

-- 4. Favoris -------------------------------------------------------------------
-- recette : copie du plat (nom, ingrédients, étapes), pour le garder après la semaine.
create table public.favoris (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recette_id text not null check (char_length(recette_id) between 1 and 80),
  recette jsonb not null check (jsonb_typeof(recette) = 'object' and pg_column_size(recette) < 20000),
  created_at timestamptz not null default now(),
  primary key (user_id, recette_id)
);
alter table public.favoris enable row level security;
create policy "chacun lit ses favoris" on public.favoris
  for select to authenticated using (user_id = (select auth.uid()));
create policy "chacun ajoute ses favoris" on public.favoris
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "chacun retire ses favoris" on public.favoris
  for delete to authenticated using (user_id = (select auth.uid()));

-- 5. Listes de courses ---------------------------------------------------------
create table public.listes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  semaine_id uuid not null references public.semaines (id) on delete cascade,
  personnes smallint not null default 4 check (personnes between 1 and 8),
  coches jsonb not null default '{}'::jsonb check (jsonb_typeof(coches) = 'object' and pg_column_size(coches) < 10000),
  retires text[] not null default '{}' check (cardinality(retires) <= 20),
  terminee_le timestamptz,
  total numeric(8, 2) check (total >= 0),
  economie numeric(8, 2) check (economie >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, semaine_id)
);
create index listes_semaine_id_idx on public.listes (semaine_id);
create trigger listes_updated_at before update on public.listes
  for each row execute function prive.maj_updated_at();
alter table public.listes enable row level security;
create policy "chacun lit ses listes" on public.listes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "chacun crée ses listes" on public.listes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "chacun modifie ses listes" on public.listes
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "chacun supprime ses listes" on public.listes
  for delete to authenticated using (user_id = (select auth.uid()));

-- 6. Suppression de compte (droit à l'effacement) -----------------------------
-- Supprime l'utilisateur connecté ; profil, favoris et listes partent en cascade.
create or replace function public.supprimer_mon_compte()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Non connecté';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;

-- 7. Droits de l'API (la RLS filtre ensuite ligne par ligne) -------------------
revoke all on public.admins, public.semaines, public.profils, public.favoris, public.listes from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.semaines to anon, authenticated;
grant insert, update, delete on public.semaines to authenticated;
grant select, insert, update on public.profils to authenticated;
grant select, insert, delete on public.favoris to authenticated;
grant select, insert, update, delete on public.listes to authenticated;
grant select on public.admins to authenticated;
