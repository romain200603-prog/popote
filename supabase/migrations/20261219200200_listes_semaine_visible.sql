-- Une liste de courses ne peut viser qu'une semaine que la personne peut voir (publiée).
drop policy "chacun crée ses listes" on public.listes;
create policy "chacun crée ses listes" on public.listes
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.semaines s where s.id = semaine_id));

drop policy "chacun modifie ses listes" on public.listes;
create policy "chacun modifie ses listes" on public.listes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.semaines s where s.id = semaine_id));
