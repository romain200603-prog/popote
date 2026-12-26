// Les fruits et légumes de saison, en France métropolitaine. Mois de 1 à 12.
// D'après l'affiche « Le bon fruit, le bon légume, à la bonne saison » de la Fondation pour la Nature et l'Homme.
import { motsDe } from './mots.js';
import { ceJour } from './dates.js';

const SAISONS = {
  // Légumes
  artichaut: '6-10', asperge: '3-7', aubergine: '5-9', betterave: '1-12', blette: '4-10', brocoli: '1-6 8-11', cardon: '12',
  carotte: '1-12', céleri: '1-2 5-12', chou: '1-3 9-12', 'chou de Bruxelles': '1-2 9-12', 'chou-fleur': '1-12', concombre: '5-8',
  courge: '10-12', butternut: '10-12', courgette: '5-9', crosne: '3 11', endive: '1-4 11-12', épinard: '4-12', fenouil: '2 6-11', fève: '5-8',
  frisée: '2-5 9-12', 'haricot vert': '6-10', 'feuille de chêne': '6-9', laitue: '3-6 8-9 11', mâche: '1-5 12', maïs: '7-10',
  navet: '1-5 7 11-12', oignon: '1-12', panais: '1 9-12', 'petit pois': '4-7', poireau: '1-3 6-12', poivron: '6-9',
  'pomme de terre': '1-12', potiron: '1 8-12', radis: '4-10', rutabaga: '1-2 11-12', salsifis: '1-2 12', scarole: '1-2 9-12',
  tomate: '5-10', topinambour: '1-2 10-12',
  // Fruits
  abricot: '6-8', brugnon: '7', cassis: '6-8', cerise: '6-8', châtaigne: '10-12', citron: '1-3', clémentine: '1 12', coing: '10-11',
  figue: '7-10', fraise: '5-8', framboise: '6-10', groseille: '7-8', kiwi: '1-4 12', mandarine: '1-2 11-12', melon: '6-9',
  mirabelle: '8-9', mûre: '6-10', myrtille: '7-10', nectarine: '7-8', noisette: '8-10', noix: '1 10-12', orange: '1-3 12',
  pastèque: '7', pêche: '7-10', poire: '1-4 8-12', pomme: '1-4 9-12', prune: '6-8 10', raisin: '9-11', rhubarbe: '4-6',
  // Un nom de la table dans celui d'un autre produit
  'noix de coco': '', 'patate douce': '',
};

const moisDe = texte => new Set(texte.split(' ').filter(Boolean).flatMap(t => {
  const [debut, fin = debut] = t.split('-').map(Number);
  return Array.from({ length: fin - debut + 1 }, (_, k) => debut + k);
}));
/** La clé la plus longue d'abord : « pommes de terre » n'est pas une pomme, « chou-fleur » n'est pas un chou. */
const TABLE = Object.entries(SAISONS).map(([nom, mois]) => ({ mots: motsDe(nom), long: nom.length, mois: moisDe(mois) }));

const meme = (mot, cle) => mot === cle || mot === `${cle}x`; // poireau, poireaux
/** Où la clé se trouve dans le nom, en mots. −1 si elle n'y est pas. */
const place = (mots, cle) => mots.findIndex((_, k) => cle.every((c, j) => mots[k + j] && meme(mots[k + j], c)));

/** Vrai pour un fruit ou un légume de saison ce mois-ci. */
export function deSaison(a, mois = Number(ceJour().slice(5, 7))) {
  if (a.rayon !== 'Fruits & légumes') return false;
  const mots = motsDe(a.nom);
  const [trouve] = TABLE.map(t => ({ ...t, place: place(mots, t.mots) })).filter(t => t.place >= 0)
    .sort((x, y) => y.mots.length - x.mots.length || x.place - y.place || y.long - x.long);
  return !!trouve?.mois.has(mois);
}
