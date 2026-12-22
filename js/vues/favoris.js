// Les recettes gardées en favoris, même quand elles ne sont plus au menu.
import { etat, basculerFavori } from '../store.js';
import { esc, ICO, NB, vide, toast, traduire, image } from '../ui.js';

export function favoris(el, ctx) {
  document.title = 'Mes favoris · PopoteMenu';
  if (!etat.user) {
    el.innerHTML = vide('Tes recettes préférées', 'Connecte-toi pour garder les dîners que tu aimes et les retrouver quand ils reviennent au menu.',
      '<div class="acts"><a class="btn" href="connexion?retour=%2Ffavoris">Me connecter</a><a class="btn sec" href="inscription">Créer un compte</a></div>');
    return;
  }
  const items = [...etat.favoris.values()];
  if (!items.length) {
    el.innerHTML = vide('Pas encore de favoris', 'Sur une recette, appuie sur « Ajouter aux favoris » pour la garder ici.', '<a class="btn" href="./">Voir le menu</a>');
    return;
  }
  const auMenu = new Set((etat.semaine?.contenu?.plats || []).map(p => p.id));
  el.innerHTML = `<div class="w page">
    <div class="tete"><h1 tabindex="-1">Mes favoris</h1><p class="sub">${items.length} recette${items.length > 1 ? 's' : ''} gardée${items.length > 1 ? 's' : ''}. Quand l’une revient au menu, elle est signalée ici.</p></div>
    <div class="grid">${items.map((r, k) => `<div class="fav-carte">
      <a class="card up" data-delai="${k * 40}" href="recette/${esc(r.id)}">
        <div class="pic" data-teinte="${esc(r.teinte || '#F2F4EF')}"><img src="${esc(image(r.image))}" alt="" width="400" height="400"></div>
        <div>${auMenu.has(r.id) ? '<span class="badge ok">Au menu cette semaine</span>' : ''}<h3 class="mt6">${esc(r.nom)}</h3>
        <div class="meta"><span>${ICO.horloge}${esc(r.minutes)}${NB}min</span></div></div>
      </a>
      <button type="button" class="x" data-id="${esc(r.id)}" aria-label="Retirer ${esc(r.nom)} des favoris">${ICO.croix}</button>
    </div>`).join('')}</div>
  </div>`;
  el.onclick = async e => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    b.disabled = true;
    try { await basculerFavori(null, { id: b.dataset.id }); toast('Retiré de tes favoris.'); }
    catch (err) { toast(traduire(err)); }
    ctx.rerendre();
  };
}
