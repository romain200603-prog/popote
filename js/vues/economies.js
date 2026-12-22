// Mes économies : ce que les promos ont fait gagner depuis la première semaine de courses terminée.
import { etat } from '../store.js';
import { bilan } from '../historique.js';
import { anneeAMontrer } from '../annee.js';
import { preparerScore } from '../score.js';
import { enteteRetour, titre2, barre, tag, rien } from '../pieces.js';
import { icone } from '../icones.js';
import { jourMois, jourMoisAbrege } from '../dates.js';
import { esc, euros, eurosRonds, moins, gens, pluriel, NB } from '../ui.js';

const decimales = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const HAUT = 96; // la plus haute barre, en pixels

/** Une barre par semaine terminée, six au plus ; la semaine en cours est en jaune. */
function graphe(semaines) {
  const L = semaines.slice(0, 6).reverse();
  const plus = Math.max(...L.map(s => s.economie), 0.01);
  return `<section class="fond graphe"><h2>Économie par semaine, en euros</h2><ul class="colonnes">${L.map(s => `<li${s.id === etat.semaine?.id ? ' class="ici"' : ''}>
    <span class="lu">Semaine du ${esc(jourMois(s.debut))}${NB}: ${euros(s.economie)}</span><span aria-hidden="true">${decimales.format(s.economie)}</span>
    <i data-hauteur="${Math.max(6, Math.round((s.economie / plus) * HAUT))}"></i><small aria-hidden="true">${esc(jourMoisAbrege(s.debut))}</small></li>`).join('')}</ul></section>`;
}

const ligne = s => `<li class="pro"><div class="pro-n"><b>Semaine du ${esc(jourMoisAbrege(s.debut))}</b>
  <small>${[s.personnes ? gens(s.personnes) : '', euros(s.total)].filter(Boolean).join(`${NB}· `)}</small></div>${tag(moins(s.economie))}</li>`;

export function economies(el) {
  document.title = 'Mes économies · PopoteMenu';
  const B = bilan();
  if (!B.semaines.length) {
    el.innerHTML = `<div class="w page"><div class="col pile-22">${enteteRetour('profil', 'Profil', 'Mes économies')}
      ${rien('barres', 'Pas encore d’économies', `Quand tes courses sont faites, appuie sur «${NB}J’ai fini mes courses${NB}»${NB}: PopoteMenu garde l’économie de la semaine ici.`, '<a class="btn" href="liste">Ouvrir ma liste</a>')}</div></div>`;
    return;
  }
  const semaines = pluriel(B.semaines.length, 'semaine');
  const annee = anneeAMontrer();
  const partager = preparerScore(euros(B.total), `économisés en ${semaines} de courses`, B.texte);
  el.innerHTML = `<div class="w page">
    ${enteteRetour('profil', 'Profil', 'Mes économies', { droite: `<button type="button" class="rond" data-score data-k="score" aria-label="Partager mon score">${icone('partage', 19)}</button>` })}
    <div class="deux mt20"><div class="pile">
      <p class="note-s">Depuis le ${esc(jourMois(B.depuis))}<b class="gros">${euros(B.total)}</b>économisés en ${semaines}, soit ${euros(B.parSemaine)} par semaine.</p>
      ${B.parAn ? `<div class="rythme"><p><small>À ce rythme</small><b>environ ${eurosRonds(B.parAn)} par${NB}an</b></p><span class="rond">${icone('barres', 21, { trait: 2.4 })}</span></div>` : ''}
      ${graphe(B.semaines)}
      <div class="carte palier"><p class="entre"><span class="avec-ico">${icone('medaille', 18)}Prochain palier${NB}: ${eurosRonds(B.palier)}</span><small>encore ${euros(B.palier - B.total)}</small></p>${barre(B.total / B.palier)}</div>
      <button type="button" class="btn sec" data-score data-k="score-2">${icone('partage', 19)}Partager mon score</button>
      ${annee ? `<a class="btn sec" href="annee">${icone('etincelles', 19)}Voir mon année ${annee.annee}</a>` : ''}</div>
    <section>${titre2('Semaine par semaine')}<ul>${B.semaines.map(ligne).join('')}</ul></section></div></div>`;
  el.onclick = e => { if (e.target.closest('[data-score]')) partager(); };
}
