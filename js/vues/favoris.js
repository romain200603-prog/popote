// Les recettes gardées en favoris, même quand elles ne sont plus au menu.
import { etat } from '../store.js';
import { platDuFavori } from '../refaire.js';
import { oterFavori } from '../favori.js';
import { enteteRetour, rien } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { esc } from '../ui.js';

function ligne([id, r]) {
  const plat = platDuFavori(id);
  return `<article class="rang fav"><span class="rang-v">${imagePlat(r, { classe: 'v72' })}</span>
    <div class="rang-t"><h3><a href="${plat ? `recette/${esc(plat.id)}` : `favoris/${esc(id)}`}">${esc(r.nom)}</a></h3>
      <p class="meta">${plat ? `<b class="vert avec-ico">${icone('tag', 14)}Au menu cette semaine</b>` : 'Pas au menu cette semaine'}</p></div>
    <button type="button" class="rond nu" data-oter="${esc(id)}" data-k="oter-${esc(id)}" aria-label="Retirer ${esc(r.nom)} des favoris">${icone('coeur', 21, { plein: true })}</button></article>`;
}

export function favoris(el) {
  document.title = 'Mes favoris · PopoteMenu';
  const F = [...etat.favoris];
  const corps = F.length ? `<div class="rangs">${F.map(ligne).join('')}</div>`
    : etat.user ? rien('coeur', 'Pas encore de favori', 'Touche le cœur en haut d’une recette pour la garder ici.', '<a class="btn" href="./">Voir le menu de la semaine</a>')
      : rien('coeur', 'Garde tes recettes préférées', 'Avec un compte gratuit, tes favoris te suivent sur tous tes appareils, même quand le plat n’est plus au menu.',
        '<a class="btn" href="inscription?retour=/favoris">Créer un compte</a><a class="lien" href="connexion?retour=/favoris">J’ai déjà un compte</a>');
  el.innerHTML = `<div class="w page"><div class="col pile-22">
    ${enteteRetour('profil', 'Profil', 'Favoris', { sous: F.length ? '<p class="sub">Les recettes que tu gardes, même quand elles ne sont plus au menu.</p>' : '' })}
    ${corps}</div></div>`;
  el.onclick = e => {
    const b = e.target.closest('[data-oter]');
    if (b) { b.disabled = true; oterFavori(b.dataset.oter); }
  };
}
