-- Photos des plats : dossier public en lecture (par l'adresse publique), écriture réservée aux admins.
-- L'admin du site y envoie la photo d'un plat ; l'app iPhone la montre à la place de l'illustration.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plats', 'plats', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Pas de lecture générale : l'adresse publique suffit pour afficher une photo,
-- et seuls les admins peuvent lister le dossier.
create policy "les admins voient les photos des plats" on storage.objects
  for select to authenticated
  using (bucket_id = 'plats' and (select prive.est_admin()));

create policy "les admins envoient les photos des plats" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plats' and (select prive.est_admin()));

create policy "les admins remplacent les photos des plats" on storage.objects
  for update to authenticated
  using (bucket_id = 'plats' and (select prive.est_admin()))
  with check (bucket_id = 'plats' and (select prive.est_admin()));

create policy "les admins retirent les photos des plats" on storage.objects
  for delete to authenticated
  using (bucket_id = 'plats' and (select prive.est_admin()));
