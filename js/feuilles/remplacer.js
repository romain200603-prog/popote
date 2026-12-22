// « Remplacer ce dîner » : les recettes de rechange de la semaine, et l'effet sur la liste.
import { etat } from '../store.js';
import { prixParPersonne, promosDuPlat } from '../calc.js';
import { idees, platOrigine, quelSoir, contenu, contientInterdit, totalAvec, totauxListe, estRetire, remplacer } from '../magasin.js';
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { rafraichir } from '../nav.js';
import { texteContient } from '../mots.js';
import { esc, euros, moins, parPersonne, pluriel, NB } from '../ui.js';

/** « Avec ce plat : 29,23 €, soit −3,30 € sur ta liste. » */
function phrase(total) {
  const ecart = total - totauxListe().total;
  const debut = `Avec ce plat${NB}: ${euros(total)}`;
  if (Math.abs(ecart) < 0.005) return `${debut}, comme maintenant.`;
  return `${debut}, soit ${ecart < 0 ? moins(ecart) : `+${euros(ecart)}`} sur ta liste.`;
}

export function ouvrirRemplacer(p) {
  // Fixées à l'ouverture : elles ne bougent pas pendant que la feuille se ferme.
  const choix = idees();
  const avant = platOrigine(p);
  const soir = quelSoir(p);
  const c = contenu();
  let choisi = null;

  const carte = r => {
    const n = promosDuPlat(c, r).length;
    const detail = r.accroche || (n ? `${pluriel(n, 'produit')} en promo` : '');
    const interdits = contientInterdit(r);
    return `<button type="button" class="choix" data-plat="${esc(r.id)}" data-k="plat-${esc(r.id)}" aria-pressed="${choisi === r.id}">
      ${imagePlat(r, { classe: 'v64' })}
      <span class="choix-t"><b>${esc(r.nom)}</b>
        <span class="meta">${r.minutes ? `<span>${esc(r.minutes)}${NB}min</span>` : ''}${tag(parPersonne(prixParPersonne(c, r)), 'sm')}</span>
        ${detail ? `<small>${esc(detail)}</small>` : ''}
        ${interdits.length ? `<span class="etat att">${icone('alerte', 15)}${esc(texteContient(interdits))}</span>` : ''}</span>
      <span class="rond-c">${icone('coche', 16, { trait: 3 })}</span></button>`;
  };

  ouvrirFeuille((el, ctx) => {
    const ouvertes = !etat.liste.terminee_le; // courses terminées : la liste et le total payé ne bougent plus
    el.innerHTML = `${teteFeuille('Remplacer ce dîner', `<p>${esc(`${soir} · ${p.nom}`)}</p>${choix.length ? `<p>${pluriel(choix.length, 'idée')} avec les promos de la semaine</p>` : ''}`)}
      <div class="f-milieu">
        ${avant ? `<div class="fond rappel"><p>À l’origine${NB}: ${esc(avant.nom)}</p><button type="button" class="lien" data-origine data-k="origine">Revenir au plat d’origine</button></div>` : ''}
        ${choix.map(carte).join('')}
      </div>
      ${choix.length ? `<footer class="f-pied">
        ${ouvertes ? `<p class="note">Ta liste de courses et le total se recalculent tout seuls.${choisi && !estRetire(p) ? `<br><b>${esc(phrase(totalAvec(choisi, p)))}</b>` : ''}</p>` : ''}
        <button type="button" class="btn" data-ok data-k="ok"${choisi ? '' : ' disabled'}>Choisir ce plat</button></footer>` : ''}`;
    el.onclick = e => {
      const b = e.target.closest('[data-plat]');
      if (b) { choisi = choisi === b.dataset.plat ? null : b.dataset.plat; return ctx.rerendre(); }
      const origine = e.target.closest('[data-origine]');
      if (!origine && !e.target.closest('[data-ok]')) return undefined;
      ctx.fermer();
      remplacer(p, origine ? null : choisi);
      return rafraichir();
    };
  });
}
