-- Signaler un prix (proposition 38) : l'app iPhone envoie le prix vu en magasin quand il n'est pas celui de la semaine.
-- Seuls le produit, le prix et le magasin (facultatif) partent : ni compte, ni appareil.
-- Tout le monde peut signaler un article d'une semaine publiée et réelle ; seuls les admins lisent et traitent.
create table public.signalements (
  id uuid primary key default gen_random_uuid(),
  semaine_id uuid not null references public.semaines (id) on delete cascade,
  article_id text not null check (char_length(article_id) between 1 and 80),
  article_nom text not null check (char_length(article_nom) between 1 and 120),
  format text check (char_length(format) <= 60),
  prix_releve numeric(6, 2) not null check (prix_releve > 0 and prix_releve < 1000),
  prix_vu numeric(6, 2) not null check (prix_vu > 0 and prix_vu < 1000),
  magasin text check (char_length(magasin) between 1 and 80),
  statut text not null default 'nouveau' check (statut in ('nouveau', 'corrige', 'ignore')),
  traite_le timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.signalements is 'Prix vus en magasin, envoyés depuis l''app iPhone (proposition 38). Lus et traités dans l''admin du site.';

create index signalements_semaine_statut on public.signalements (semaine_id, statut);

alter table public.signalements enable row level security;

-- L'app n'écrit que ces colonnes : l'identifiant, le statut et les dates restent ceux de la base.
revoke all on public.signalements from anon, authenticated;
grant insert (semaine_id, article_id, article_nom, format, prix_releve, prix_vu, magasin) on public.signalements to anon, authenticated;
grant select, delete on public.signalements to authenticated;
grant update (statut, traite_le) on public.signalements to authenticated;

-- Un article qui existe dans une semaine publiée, sans prix d'exemple.
create policy "tout le monde signale un prix de la semaine" on public.signalements
  for insert to anon, authenticated
  with check (
    signalements.statut = 'nouveau' and signalements.traite_le is null
    and exists (
      select 1 from public.semaines s
      where s.id = signalements.semaine_id
        and s.statut = 'publiee'
        and coalesce((s.contenu ->> 'exemple')::boolean, false) = false
        and s.contenu -> 'articles' @> jsonb_build_array(jsonb_build_object('id', signalements.article_id))
    )
  );

create policy "les admins lisent les signalements" on public.signalements
  for select to authenticated
  using ((select prive.est_admin()));

create policy "les admins traitent les signalements" on public.signalements
  for update to authenticated
  using ((select prive.est_admin()))
  with check ((select prive.est_admin()));

create policy "les admins effacent les signalements" on public.signalements
  for delete to authenticated
  using ((select prive.est_admin()));

-- Garde-fou : au plus 500 signalements en attente par semaine, pour que la table ne grossisse pas sans fin.
create function prive.limiter_signalements() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.signalements where semaine_id = new.semaine_id and statut = 'nouveau') >= 500 then
    raise exception 'Trop de signalements en attente pour cette semaine.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function prive.limiter_signalements() from public, anon, authenticated;

create trigger limiter_signalements before insert on public.signalements
  for each row execute function prive.limiter_signalements();
