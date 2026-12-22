// « Refaire ce dîner » : poser un favori sur un soir de la semaine.
import { etat } from '../store.js';
import { nomCourt } from '../calc.js';
import { totauxListe } from '../magasin.js';
import { favoriRefait, soirsRefaire, soirParDefaut, lignesRefaire, totauxRefaire, refaire } from '../refaire.js';
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { du, minuscule } from '../mots.js';
import { ceJour, lendemain, nomDuJour, jourAbrege } from '../dates.js';
import { rafraichir } from '../nav.js';
import { esc, euros, baisse, cap, gens, pluriel, NB } from '../ui.js';

const quand = j => (j === ceJour() ? 'ce soir' : j === lendemain(ceJour()) ? 'demain soir' : `${nomDuJour(j)} soir`);

/** « Mardi, à la place de la quiche poireaux-lardons. » */
function phrase({ jour, plat, retire }) {
  const nom = cap(nomDuJour(jour));
  if (retire) return `${nom} soir, qui n’avait plus de dîner.`;
  const de = du(nomCourt(plat));
  return de ? `${nom}, à la place ${de}.` : `${nom} soir, prévu jusqu’ici${NB}: ${minuscule(nomCourt(plat))}.`;
}

const ligne = l => {
  const droite = {
    ajoute: () => `${l.baisse ? `<span class="note">en promo, ${baisse(l.baisse)}</span> ` : ''}${tag(euros(l.prix), l.baisse ? '' : 'neutre')}`,
    deja: () => `<span class="vert avec-ico">${icone('coche', 16, { trait: 2.6 })}Déjà dans ta liste</span>`,
    sansPrix: () => '<span class="note">sans prix cette semaine</span>',
  }[l.etat]();
  return `<li class="promo-l"><span>${esc(l.nom)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</span><span>${droite}</span></li>`;
};

export function ouvrirRefaire(id, recette) {
  const f = favoriRefait(id, recette);
  let soir = soirParDefaut();
  if (!soir) return;
  ouvrirFeuille((el, ctx) => {
    const lignes = lignesRefaire(f, soir.origine);
    const sans = lignes.filter(l => l.etat === 'sansPrix').length;
    const ouvertes = !etat.liste.terminee_le;
    el.innerHTML = `${teteFeuille('Refaire ce dîner', `<p>${esc(f.plat.nom)}</p><p>${[f.plat.minutes && `${f.plat.minutes}${NB}min`, `pour ${gens(etat.liste.personnes)}`].filter(Boolean).join(`${NB}· `)}</p>`, { avant: imagePlat(f.plat, { classe: 'v56' }) })}
      <div class="f-milieu">
        <h3>Quel soir${NB}?</h3>
        <div class="puces egales" role="group" aria-label="Quel soir ?">${soirsRefaire().map(s =>
          `<button type="button" class="puce" data-soir="${esc(s.origine)}" data-k="soir-${esc(s.origine)}" aria-pressed="${s.origine === soir.origine}"${s.libre ? '' : ' disabled'} aria-label="${esc(nomDuJour(s.jour))}${s.libre ? '' : ', déjà passé'}">${esc(jourAbrege(s.jour))}</button>`).join('')}</div>
        <p class="sub">${esc(phrase(soir))}</p>
        <h3 class="mt10">Ce qu’il te faut</h3>
        <ul>${lignes.map(ligne).join('')}</ul>
      </div>
      <footer class="f-pied">
        ${ouvertes ? `<p class="note">Ta liste passe de ${euros(totauxListe().total)} à ${euros(totauxRefaire(f, soir.origine).total)}${sans ? `, plus ${sans > 1 ? pluriel(sans, 'article') : 'un article'} sans prix` : ''}.</p>` : ''}
        <button type="button" class="btn" data-ok data-k="ok">Mettre ${esc(quand(soir.jour))}</button>
      </footer>`;
    el.onclick = e => {
      const b = e.target.closest('[data-soir]');
      if (b) { soir = soirsRefaire().find(s => s.origine === b.dataset.soir); return ctx.rerendre(); }
      if (!e.target.closest('[data-ok]')) return undefined;
      ctx.fermer();
      refaire(f, soir.origine);
      return rafraichir();
    };
  });
}
