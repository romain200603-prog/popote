// Le menu « ⋯ » d'un repas : ce qu'on peut faire sans ouvrir sa recette.
import { estMidi, estRetire, estCuisine, remplacable, quelSoir, basculerCuisine, basculerRetire } from '../magasin.js';
import { proposerActions } from '../feuille.js';
import { imagePlat } from '../photos.js';
import { naviguer, rafraichir } from '../nav.js';
import { effacerPlat } from '../minuteurs.js';
import { ouvrirRemplacer } from './remplacer.js';

export function ouvrirRepas(p) {
  const midi = estMidi(p);
  const retire = estRetire(p);
  const cuisine = estCuisine(p);
  const faire = geste => () => { geste(p); rafraichir(); };
  proposerActions({
    titre: p.nom, detail: quelSoir(p), avant: imagePlat(p, { classe: 'v56' }),
    actions: [
      { texte: 'Ouvrir la recette', symbole: 'document', faire: () => naviguer(`/recette/${p.id}`) },
      !retire && { texte: cuisine ? 'Pas encore cuisiné' : 'Marquer comme cuisiné', symbole: cuisine ? 'annuler' : 'coche', faire: faire(x => { basculerCuisine(x); if (!cuisine) effacerPlat(x.id); }) },
      !retire && remplacable(p) && { texte: 'Remplacer ce dîner', symbole: 'echange', faire: () => ouvrirRemplacer(p) },
      !cuisine && { texte: retire ? `Remettre ce ${midi ? 'midi' : 'dîner'}` : `Sauter ce ${midi ? 'midi' : 'soir'}`, symbole: retire ? 'annuler' : 'sauter', faire: faire(basculerRetire) },
    ],
  });
}
