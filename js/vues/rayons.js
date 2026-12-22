// L'ordre des rayons : le chemin de ton magasin, suivi par la liste, le mode magasin et les promos.
import { etat } from '../store.js';
import { totauxListe } from '../magasin.js';
import { rayons as ordre, rayonsRanges, rangerRayons, lignesParRayon } from '../courses.js';
import { ranger } from '../glisser.js';
import { enteteRetour } from '../pieces.js';
import { icone } from '../icones.js';
import { $, $$, esc, pluriel, toast, NB } from '../ui.js';

export function rayons(el, ctx) {
  document.title = 'Ordre des rayons · PopoteMenu';
  const nombre = new Map(etat.semaine ? lignesParRayon(totauxListe().lignes).map(r => [r.rayon, r.lignes.length]) : []);
  const carte = (nom, k) => {
    const n = nombre.get(nom);
    return `<div class="rayon-c${n ? '' : ' vide-r'}" data-id="${esc(nom)}"><span class="num">${k + 1}</span><b>${esc(nom)}</b>
      <small>${n ? pluriel(n, 'article') : 'rien cette semaine'}</small>
      <button type="button" class="poignee" data-k="poignee-${esc(nom)}" aria-label="${esc(`Déplacer ${nom}, avec les flèches haut et bas`)}">${icone('poignee', 18)}</button>
      <span class="lu"><button type="button" tabindex="-1" data-vers="-1">Monter ${esc(nom)}</button><button type="button" tabindex="-1" data-vers="1">Descendre ${esc(nom)}</button></span></div>`;
  };
  const R = ordre();
  el.innerHTML = `<div class="w page"><div class="col pile">
    ${enteteRetour('liste', 'Retour', 'Ordre des rayons', { sous: '<p class="sub">Range les rayons comme dans ton magasin. Ta liste et le mode magasin suivront ce chemin.</p>' })}
    <p class="repere caps">Entrée du magasin</p>
    <div class="cartes">${R.map(carte).join('')}</div>
    <p class="repere caps">Caisses</p>
    ${rayonsRanges() ? '<button type="button" class="lien centre-l" data-origine>Remettre l’ordre d’origine</button>' : ''}
    <a class="btn" href="liste" data-retour>Terminé</a></div></div>`;

  const poser = (ids, id, clavier = false) => {
    rangerRayons(ids);
    ctx.rerendre();
    if (clavier) toast(`${id}${NB}: rayon ${ids.indexOf(id) + 1}`);
  };
  // Les numéros suivent la carte qu'on tient.
  const numeroter = ids => { for (const c of $$('.rayon-c', el)) $('.num', c).textContent = ids.indexOf(c.dataset.id) + 1; };
  const debrancher = ranger($('.cartes', el), { tete: '.rayon-c', pendant: numeroter, fini: poser });

  el.onclick = e => {
    if (e.target.closest('[data-origine]')) { rangerRayons(null); return ctx.rerendre(); }
    const b = e.target.closest('[data-vers]');
    if (!b) return undefined;
    const { id } = b.closest('[data-id]').dataset;
    const ids = [...R];
    const ici = ids.indexOf(id);
    const la = ici + Number(b.dataset.vers);
    if (!ids[la]) return undefined;
    [ids[ici], ids[la]] = [ids[la], ids[ici]];
    return poser(ids, id, true);
  };
  return debrancher;
}
