// Des mots pour parler des plats et des produits, et la recherche sans accents.
import { nomCourt, EXCLUSIONS } from './calc.js';

const NB = '\u00a0';
export const minuscule = s => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');

/** Sans accents, sans majuscules, avec des apostrophes et des ligatures simples. */
export const simplifier = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/’/g, "'")
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Vrai si un des mots du nom commence par la recherche. */
export function correspond(nom, cherche) {
  const n = simplifier(nom);
  return n.startsWith(cherche) || [' ', '-', "'"].some(s => n.includes(s + cherche));
}

// ---------------------------------------------------------------- « le hachis », « la tortilla », « l’omelette », « les penne »
// Le genre se lit sur le premier mot du nom. Un mot absent de la table ne donne rien : jamais d'article deviné.
const FEMININS = 'blanquette brandade choucroute crème daube dinde escalope fondue frittata galette laitue lasagne omelette paella pâte pizza poêlée polenta potée pulpe purée quiche raclette ratatouille salade soupe tarte tartiflette terrine tortilla truite';
const PLURIELS = 'boulettes brochettes carottes champignons courgettes crêpes crevettes croquettes cuisses endives fajitas falafels gnocchis gnocchi haricots lardons lasagnes lentilles macaronis moules nems nouilles œufs oignons pâtes pavés penne pennes poireaux poivrons pommes quenelles raviolis spaghetti spaghettis tacos tagliatelles tomates wraps';
const MASCULINS = 'bœuf brocoli burger cabillaud canard cassoulet chili chou clafoutis colin couscous croque-monsieur curry dahl émincé emmental filet gratin hachis hamburger jambon lapin merlu minestrone parmentier porc pot-au-feu potage poulet ragoût riz risotto rôti sandwich saumon steak tajine taboulé thon velouté veau wok';
const GENRES = new Map([[FEMININS, 'f'], [PLURIELS, 'p'], [MASCULINS, 'm']].flatMap(([mots, g]) => mots.split(' ').map(m => [simplifier(m), g])));
const H_ASPIRES = new Set(['hachis', 'hamburger', 'haricots']);

const premierMot = s => simplifier(s).split(' ')[0] || '';
export const premierMotEcrit = s => String(s ?? '').trim().split(' ')[0] || '';
export const genre = s => GENRES.get(premierMot(s)) || null;
const elision = s => { const m = premierMot(s); return !H_ASPIRES.has(m) && /^[aeiouyh]/.test(m); };

/** « le hachis parmentier », « l’omelette », « les penne au saumon ». Rien si le premier mot n'est pas dans la table. */
export function le(s) {
  const g = genre(s);
  if (!g) return null;
  const t = minuscule(s);
  if (g === 'p') return `les ${t}`;
  if (elision(s)) return `l’${t}`;
  return `${g === 'f' ? 'la' : 'le'} ${t}`;
}

/** « du hachis », « de la quiche poireaux-lardons », « de l’omelette », « des penne ». Rien si le premier mot n'est pas dans la table. */
export function du(s) {
  const nom = le(s);
  return nom && nom.replace(/^les /, 'des ').replace(/^le /, 'du ').replace(/^(la |l’)/, 'de $1');
}

/** « de penne au saumon », « d’omelette ». Devant un h, « de » : « hachis » est le cas courant. */
export const de = s => `${/^[aeiou]/.test(simplifier(s)) ? 'd’' : 'de '}${minuscule(s)}`;

/** « Contient du porc et du poisson » */
export const texteContient = tags => `Contient ${tags.map(t => EXCLUSIONS[t]).join(' et ')}`;

/** Ce qu'un article pas trouvé change : « Sans cet article, pas de penne au saumon samedi. » */
export function phraseManque(repas, mot = 'dîners') {
  if (repas.length === 1) return `Sans cet article, pas ${de(repas[0].nom)} ${repas[0].quand}.`;
  const noms = repas.map(r => minuscule(r.nom));
  return `Sans cet article, ${repas.length}${NB}${mot} sont touchés${NB}: ${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}.`;
}

// ---------------------------------------------------------------- Ajouter un article
const COURANTS = ['Baguette', 'Pain de mie', 'Pain complet', 'Lait', 'Beurre', 'Café', 'Œufs', 'Farine', 'Sucre', 'Huile d’olive',
  'Eau', 'Jus d’orange', 'Yaourts', 'Fromage râpé', 'Jambon', 'Bananes', 'Pommes', 'Tomates', 'Salade', 'Oignons',
  'Ail', 'Riz', 'Pâtes', 'Céréales', 'Chocolat', 'Essuie-tout', 'Papier toilette', 'Lessive', 'Liquide vaisselle',
  'Éponges', 'Sacs-poubelle', 'Dentifrice', 'Gel douche', 'Shampoing'];
// Ce qu'on peut taper pour trouver un produit dont le nom ne le dit pas.
const AUTRES_NOMS = { Baguette: 'pain' };

/** Trois suggestions au plus : promos hors menu d'abord, puis produits courants. presents : ce qui est déjà ajouté. */
export function suggestions(texte, promos, presents = []) {
  const cherche = simplifier(texte);
  if (!cherche) return [];
  const vus = new Set(presents.map(simplifier));
  const parNom = COURANTS.filter(n => correspond(n, cherche));
  const parAutreNom = COURANTS.filter(n => !parNom.includes(n) && AUTRES_NOMS[n] && correspond(AUTRES_NOMS[n], cherche));
  return [...promos.filter(a => correspond(a.nom, cherche)).map(a => ({ nom: a.nom, promo: a })), ...[...parNom, ...parAutreNom].map(nom => ({ nom }))]
    .filter(x => !vus.has(simplifier(x.nom)) && vus.add(simplifier(x.nom))).slice(0, 3);
}

// ---------------------------------------------------------------- Produits de tous les jours, souvent déjà à la maison
/** nom : comme un ingrédient, pour le relier à un article ; partitif : « des oignons » ; g : genre et nombre (m, f, mp, fp) */
export const PRODUITS_COURANTS = [
  ['Oignon', 'des oignons', 'mp'], ['Œufs', 'des œufs', 'mp'], ['Ail', 'de l’ail', 'm'], ['Échalote', 'des échalotes', 'fp'],
  ['Beurre', 'du beurre', 'm'], ['Lait', 'du lait', 'm'], ['Farine', 'de la farine', 'f'], ['Sucre', 'du sucre', 'm'],
  ['Huile d’olive', 'de l’huile d’olive', 'f'], ['Huile', 'de l’huile', 'f'], ['Moutarde', 'de la moutarde', 'f'],
].map(([nom, partitif, g]) => ({ nom, partitif, g }));

/** Les mots d'un nom, au singulier, sans les mots de liaison : « Pavés de saumon » → pave, saumon. */
const LIAISONS = new Set(['de', 'du', 'des', 'd', 'l', 'la', 'le', 'les', 'a', 'au', 'aux', 'en', 'et', 'mg']);
export const motsDe = s => simplifier(s).split(/[^a-z0-9%]+/).filter(m => m && !LIAISONS.has(m))
  .map(m => (m.length > 3 && /[sx]$/.test(m) && !/(ss|ux|ix)$/.test(m) ? m.slice(0, -1) : m));

// Un ingrédient relié à un article par son nom : même premier mot, tous ses mots dans le nom de l'article, et rien
// après « de », « à »… que l'ingrédient ne dise pas. « Oignon jaune » trouve les oignons jaunes, « Lait » ne trouve pas
// le lait de coco. Mieux vaut un article sans prix qu'un mauvais article.
const PRECISE = new Set(['de', 'd', 'a', 'au', 'aux']);
const MESURES = new Set(['g', 'kg', 'cl', 'l', 'ml', 'piece', 'pieces']);
export function articleDe(nom, articles) {
  const voulus = motsDe(nom).filter(m => !/[\d%]/.test(m) && !MESURES.has(m));
  if (!voulus.length) return null;
  const convient = a => {
    const mots = motsDe(a.nom);
    if (mots[0] !== voulus[0] || !voulus.every(m => mots.includes(m))) return false;
    const bruts = simplifier(a.nom).split(/[^a-z0-9%]+/).filter(Boolean);
    return bruts.every((m, k) => !PRECISE.has(bruts[k - 1]) || voulus.includes(motsDe(m)[0]));
  };
  return articles.filter(convient).sort((a, b) => a.nom.length - b.nom.length)[0] || null;
}

/** Un produit suivi correspond à un article quand tous ses mots se retrouvent au début d'un mot du nom de l'article. */
export const suitArticle = (suivi, a) => {
  const mots = motsDe(a.nom);
  const voulus = motsDe(suivi);
  return voulus.length > 0 && voulus.every(v => mots.some(m => m.startsWith(v)));
};

// ---------------------------------------------------------------- Ce qui se garde peu
const POISSONS = ['saumon', 'cabillaud', 'colin', 'merlu', 'lieu', 'truite', 'dorade', 'maquereau', 'sardine', 'crevette', 'moule', 'poisson'];
const FRAGILES = {
  boeuf: { titre: 'Le bœuf haché se garde peu.', nom: 'Bœuf haché', achat: 'Acheté', pronom: 'le' },
  viande: { titre: 'La viande hachée se garde peu.', nom: 'Viande hachée', achat: 'Achetée', pronom: 'la' },
  poisson: { titre: 'Le poisson frais se garde peu.', nom: 'Poisson frais', achat: 'Acheté', pronom: 'le' },
};

/** Viande hachée ou poisson frais d'un plat, à cuisiner dans les deux jours qui suivent les courses. */
export function fragileDe(plat, A) {
  const rayon = (plat.ingredients || []).map(i => A[i.article]).filter(a => a?.rayon === 'Boucherie & poisson');
  const hache = rayon.find(a => simplifier(a.nom).includes('hache'));
  if (hache) { const s = simplifier(hache.nom).startsWith('boeuf hache') ? 'boeuf' : 'viande'; return { sujet: s, ...FRAGILES[s] }; }
  const poisson = ((plat.tags || []).includes('poisson') && rayon.length) || rayon.some(a => motsDe(a.nom).some(m => POISSONS.includes(m)));
  return poisson ? { sujet: 'poisson', ...FRAGILES.poisson } : null;
}

export { nomCourt };
