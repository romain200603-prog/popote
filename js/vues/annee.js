// Ta rétrospective de l'année, en plein écran : du 15 décembre au 31 janvier.
import { anneeAMontrer, phraseAnnee, imageAnnee } from '../annee.js';
import { chargerPassees } from '../historique.js';
import { envoyer } from '../toile.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { naviguer } from '../nav.js';
import { esc, euros, eurosRonds, baisse } from '../ui.js';

const tuile = (chiffre, titre, detail, jaune = false) => `<div class="t${jaune ? ' t-j' : ''}"><b>${chiffre}</b><span>${esc(titre)}</span><small>${esc(detail)}</small></div>`;
let menusLus = false; // les menus passés disent la meilleure promo : ils se relisent une fois par visite

export function annee(el, ctx) {
  const A = anneeAMontrer();
  if (!A) return naviguer('/economies', { remplacer: true });
  if (!menusLus) {
    menusLus = true;
    chargerPassees().then(() => { if (ctx.ici()) ctx.rerendre(); }, () => { menusLus = false; });
  }
  document.title = `Ton année ${A.annee} · PopoteMenu`;
  // L'image se dessine tout de suite : au toucher, elle est prête.
  const image = imageAnnee(A).catch(e => { console.error(e); return null; });
  el.innerHTML = `<div class="annee"><div class="w">
    <div class="entre-b"><p class="caps">PopoteMenu · Ton année ${A.annee}</p><a class="rond" href="economies" data-retour aria-label="Fermer">${icone('croix', 18, { trait: 2.4 })}</a></div>
    <h1 tabindex="-1">Cette année,<br>tu as économisé</h1>
    <p class="grosse">${euros(A.total)}</p>
    <p class="sous">${esc(phraseAnnee(A))}</p>
    ${A.diners || A.promo ? `<div class="tuiles-a">${A.diners ? tuile(A.diners.nombre, A.diners.titre, A.diners.detail) : ''}${A.promo ? tuile(baisse(A.promo.pct), 'ta meilleure promo', A.promo.nom, true) : ''}</div>` : ''}
    ${A.plat ? `<div class="t plat">${imagePlat(A.plat, { classe: 'v56' })}<p><span class="caps">Ton plat préféré</span><b>${esc(A.plat.nom)}</b></p></div>` : ''}
    ${A.parAn > 0 ? `<div class="r"><p class="caps">À ce rythme</p><b>environ ${eurosRonds(A.parAn)} sur un an</b></div>` : ''}
    <div class="annee-b"><button type="button" class="btn blanc" data-partager data-k="partager">${icone('partage', 19)}Partager mon année</button>
      <a class="lien" href="economies" data-retour>Fermer</a></div></div></div>`;
  el.onclick = async e => { if (e.target.closest('[data-partager]')) envoyer({ fichier: await image, mots: A.texte }); };
  return undefined;
}
