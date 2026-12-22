// Noter un repas qui vient d'être cuisiné. La note reste sur l'appareil, avec la semaine.
import { etat, estFavori, basculerFavori } from '../store.js';
import { noter, noteDe, jourDe, contenu } from '../magasin.js';
import { ouvrirFeuille } from '../feuille.js';
import { puce, bascule } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { rafraichir } from '../nav.js';
import { esc, jourLong, toast, traduire, NB } from '../ui.js';

export const AVIS = { bof: 'Bof', bien: 'Bien', adore: 'Adoré' };
const TEMPS = { court: 'Plus court', juste: 'Juste', long: 'Plus long' };

/** « Ta note : Adoré », avec son visage. */
export const noteDonnee = (note, taille = 18) =>
  `<span class="avec-ico">${icone(note.avis, taille)}Ta note${NB}: ${esc(AVIS[note.avis] || '')}</span>`;

/** surFermeture : appelée une fois la note donnée, ou remise à plus tard. */
export function ouvrirNote(p, surFermeture = rafraichir) {
  let { avis = null, duree = null } = noteDe(p) || {};
  let favori = estFavori(p.id);
  ouvrirFeuille((el, ctx) => {
    el.innerHTML = `<div class="note-photo">${imagePlat(p, { grande: true })}<button type="button" class="rond" data-fermer aria-label="Fermer">${icone('croix', 18, { trait: 2.4 })}</button></div>
      <div class="f-milieu note-m">
        <div class="pile"><div><p class="caps">${esc(jourLong(jourDe(p)))}</p>
          <h2 tabindex="-1" autofocus>Alors, c’était bon${NB}?</h2><p class="sub">${esc(p.nom)}</p></div>
        <div class="avis" role="group" aria-label="Ton avis">${Object.entries(AVIS).map(([v, t]) =>
          `<button type="button" data-avis="${v}" data-k="avis-${v}" aria-pressed="${avis === v}">${icone(v, 34)}${t}</button>`).join('')}</div>
        ${p.minutes ? `<div class="pile-8"><h3>Les ${esc(p.minutes)}${NB}min annoncées, c’était…</h3>
          <div class="puces">${Object.entries(TEMPS).map(([v, t]) => puce('temps', v, t, duree === v)).join('')}</div></div>` : ''}
        ${etat.user ? `<label class="ligne-bascule carte"><span class="tuile">${icone('coeur', 20)}</span><span><b>Garder dans mes favoris</b></span>${bascule('favori', favori, 'Garder dans mes favoris')}</label>` : ''}
        <p class="note">Tu retrouveras ta note dans tes semaines passées.</p></div>
      </div>
      <footer class="f-pied"><button type="button" class="btn" data-ok data-k="ok"${avis ? '' : ' disabled'}>Enregistrer</button>
        <button type="button" class="lien" data-fermer>Plus tard</button></footer>`;
    el.onclick = e => {
      const a = e.target.closest('[data-avis]');
      if (a) { avis = a.dataset.avis; return ctx.rerendre(); }
      const t = e.target.closest('[data-temps]');
      if (t) { duree = duree === t.dataset.temps ? null : t.dataset.temps; return ctx.rerendre(); }
      if (!e.target.closest('[data-ok]') || !avis) return undefined;
      noter(p, avis, duree);
      if (etat.user && favori !== estFavori(p.id)) basculerFavori(contenu(), p).catch(err => toast(traduire(err)));
      return ctx.fermer();
    };
    el.onchange = e => { if (e.target.dataset.bascule === 'favori') favori = e.target.checked; };
  }, { classe: 'noter', surFermeture });
}
