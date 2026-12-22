// Mes économies : ce que les promos ont fait gagner, semaine après semaine.
import { etat, chargerEconomies } from '../store.js';
import { esc, euros, fmtDate, pluriel, vide, traduire } from '../ui.js';

export async function economies(el) {
  document.title = 'Mes économies · PopoteMenu';
  el.innerHTML = '<div class="chargement">Chargement…</div>';
  let rows;
  try { rows = await chargerEconomies(); }
  catch (err) { el.innerHTML = vide('Tes économies n’ont pas pu se charger', traduire(err)); return; }
  if (!rows.length) {
    el.innerHTML = vide('Pas encore d’économies enregistrées', 'Quand tu as fini tes courses, appuie sur « J’ai fini mes courses » en bas de ta liste : PopoteMenu garde le compte ici.', '<a class="btn" href="liste">Ouvrir ma liste</a>');
    return;
  }
  const total = rows.reduce((s, r) => s + Number(r.economie || 0), 0);
  const max = Math.max(...rows.map(r => Number(r.economie || 0)), 1);
  const titre = r => r.semaines ? `Semaine du ${fmtDate(r.semaines.debut, { day: 'numeric', month: 'long' })}` : `Courses du ${fmtDate(r.terminee_le.slice(0, 10), { day: 'numeric', month: 'long' })}`;
  el.innerHTML = `<div class="w page">
    <p class="kick">${esc(etat.profil?.prenom ? `${etat.profil.prenom}, depuis ta première semaine` : 'Depuis ta première semaine')}</p>
    <p class="gros mt8">${euros(total)}</p>
    <h1 tabindex="-1" class="titre-petit">économisés grâce aux promos</h1>
    <p class="chiffres"><span><b>${pluriel(rows.length, 'semaine', 'semaines')}</b> de courses</span><span><b>${euros(total / rows.length)}</b> en moyenne par semaine</span></p>
    <ul class="barres">${rows.map(r => `<li><div class="l"><span>${esc(titre(r))} · ${esc(r.personnes)} pers.</span><b>${euros(r.economie)}</b></div>
      <div class="bar"><i data-largeur="${(Number(r.economie || 0) / max) * 100}"></i></div><span class="note">Courses : ${euros(r.total)}</span></li>`).join('')}</ul>
  </div>`;
}
