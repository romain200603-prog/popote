// Ce qu'il te restera : les paquets que les repas de la semaine ne finissent pas, et de quoi les finir.
import { etat } from '../store.js';
import { mesRestes } from '../courses.js';
import { repasGardes, compter } from '../magasin.js';
import { presse, idees } from '../restes.js';
import { enteteRetour, titre2 } from '../pieces.js';
import { icone } from '../icones.js';
import { naviguer } from '../nav.js';
import { esc, NB } from '../ui.js';

/** « Après tes 5 dîners, 7 paquets ne seront pas finis. Voilà quoi en faire. » */
function annonce(n) {
  const G = repasGardes().length;
  const apres = G > 1 ? `Après tes ${compter(G)}` : `Après ton ${compter(1).slice(2)}`;
  if (!n) return `${apres}, il ne devrait rien te rester.`;
  return `${apres}, ${n > 1 ? `${n}${NB}paquets ne seront pas finis` : 'un paquet ne sera pas fini'}. Voilà quoi en faire.`;
}

export function restes(el) {
  if (!etat.semaine) return naviguer('/', { remplacer: true });
  document.title = 'Ce qu’il te restera · PopoteMenu';
  const R = mesRestes();
  const vite = R.filter(presse);
  const garde = R.filter(r => !presse(r));
  const I = idees(R);
  el.innerHTML = `<div class="w page"><div class="col pile-22">
    ${enteteRetour('liste', 'Courses', 'Ce qu’il te restera')}
    <p class="annonce"><span>${icone('feuille', 20)}</span>${esc(annonce(R.length))}</p>
    ${vite.length ? `<section>${titre2('À finir vite')}<ul>${vite.map(r => `<li class="reste"><span>${esc(r.a.nom)}${r.fraction ? ` <small>${esc(r.fraction)}</small>` : ''}</span>
      ${r.quantite ? `<b>${esc(r.quantite)}</b>` : ''}</li>`).join('')}</ul></section>` : ''}
    ${garde.length ? `<section class="pile">${titre2('Ça se garde')}<ul class="puces">${garde.map(r => `<li class="etiq">${esc(r.a.nom)} · ${esc(r.quantite || r.fraction || 'un reste')}</li>`).join('')}</ul></section>` : ''}
    ${I.length ? `<section class="pile">${titre2('Idées pour les finir')}<ul class="rangs">${I.map(i => `<li class="rang"><span class="tuile verte">${icone('feuille', 20)}</span>
      <div class="rang-t"><h3>${esc(i.titre)}</h3><p class="meta">${esc(i.detail)}</p></div></li>`).join('')}</ul></section>` : ''}
  </div></div>`;
  return undefined;
}
