// Le récap, quand les courses sont terminées. Le haut garde les mêmes couleurs en clair et en sombre : encre sur jaune.
import { enseigne } from '../magasin.js';
import { mesRestes } from '../courses.js';
import { semaineTerminee, bilan } from '../historique.js';
import { preparerScore } from '../score.js';
import { ouvrirTotal } from '../feuilles/total.js';
import { jourMois } from '../dates.js';
import { tag } from '../pieces.js';
import { icone } from '../icones.js';
import { naviguer } from '../nav.js';
import { esc, euros, moins, image, pluriel, NB } from '../ui.js';

const ligne = (titre, valeur) => `<div class="recap-l"><dt>${titre}</dt><dd>${valeur}</dd></div>`;

export function recap(el, ctx) {
  const s = semaineTerminee();
  if (!s) return naviguer('/liste', { remplacer: true });
  document.title = 'Courses terminées · PopoteMenu';
  const economise = s.economie > 0.005;
  const montant = economise ? moins(s.economie) : euros(s.total);
  const legende = `${economise ? 'économisés' : 'dépensés'} cette semaine chez ${enseigne()}`;
  const mots = economise ? `J’ai économisé ${euros(s.economie)} cette semaine chez ${enseigne()} avec PopoteMenu.`
    : `J’ai fait mes courses de la semaine pour ${euros(s.total)} avec PopoteMenu.`;
  const partager = preparerScore(montant, legende, mots);
  const { semaines, depuis, total } = bilan();
  const restes = mesRestes().length;
  const decor = [s.plats?.[0], s.plats?.length > 1 ? s.plats.at(-1) : null].filter(Boolean);

  el.innerHTML = `<div class="recap">
    <header class="recap-h">${decor.map(p => `<img src="${esc(image(p.image))}" alt="" width="170" height="170">`).join('')}
      <p class="caps">Courses terminées</p><h1 tabindex="-1"${ctx.garder ? '' : ' class="pose"'}>${montant}</h1><p>${esc(legende)}</p>
      <a class="rond" href="liste" data-retour aria-label="Fermer">${icone('croix', 19, { trait: 2.4 })}</a></header>
    <div class="recap-b"><div class="w"><dl>
      ${ligne('Payé', `<b>${euros(s.total)}</b>`)}
      ${economise ? ligne('Sans les promos', `<s>${euros(s.normal ?? s.total + s.economie)}</s>`) : ''}
      ${s.articles ? ligne('Articles en promo', `<b>${s.promos} sur ${s.articles}</b>`) : ''}
      ${semaines.length > 1 ? ligne(`Depuis le ${esc(jourMois(depuis))}`, tag(euros(total))) : ''}
      ${restes ? ligne('Ce qu’il te restera', `<a class="avec-ico" href="restes"><b>${pluriel(restes, 'paquet')}</b>${icone('chevron', 16)}</a>`) : ''}</dl>
      <button type="button" class="lien" data-total data-k="total">Le ticket dit autre chose${NB}? Corriger le total</button>
      <div class="deux-b"><button type="button" class="btn sec" data-partager data-k="partager">${icone('partage', 19)}Partager</button>
        <a class="btn" href="liste" data-retour>Fermer</a></div></div></div></div>`;
  el.onclick = e => {
    if (e.target.closest('[data-total]')) ouvrirTotal();
    if (e.target.closest('[data-partager]')) partager();
  };
  return undefined;
}
