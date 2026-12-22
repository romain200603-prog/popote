// Garder une recette, ou la retirer de ses favoris : il faut un compte.
import { etat, idRecette, basculerFavori, retirerFavori, ajouterFavori } from './store.js';
import { nomCourt } from './calc.js';
import { proposer } from './bandeau.js';
import { naviguer, rafraichir } from './nav.js';
import { toast, traduire } from './ui.js';

const retourIci = () => `/${location.pathname.slice(new URL(document.baseURI).pathname.length).replace(/\/+$/, '')}`;

/** Ajoute ou retire un plat des favoris. c : la semaine du plat, pour les noms de ses ingrédients. */
export async function toucherFavori(p, c) {
  if (!etat.user) {
    toast('Connecte-toi pour garder tes recettes préférées.');
    return naviguer(`/connexion?retour=${encodeURIComponent(retourIci())}`);
  }
  try {
    if (etat.favoris.has(idRecette(p.id))) return await oterFavori(idRecette(p.id));
    await basculerFavori(c, p);
    toast('Ajouté à tes favoris.');
  } catch (e) { toast(traduire(e)); }
  return rafraichir();
}

/** Retire un favori, avec de quoi le remettre à sa place. */
export async function oterFavori(id) {
  try {
    const { recette, rang } = await retirerFavori(id);
    proposer({
      texte: 'Favori retiré', detail: nomCourt(recette), symbole: 'coeur',
      async annuler() {
        try { if (!etat.favoris.has(id)) await ajouterFavori(recette, rang); } catch (e) { toast(traduire(e)); }
        rafraichir();
      },
    });
  } catch (e) { toast(traduire(e)); }
  return rafraichir();
}
