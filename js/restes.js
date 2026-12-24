// Ce qu'il reste des paquets une fois les repas cuisinés, et trois idées pour les finir.
import { simplifier, minuscule } from './mots.js';

const NB = '\u00a0';
const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

/** Le contenu d'un paquet, lu dans son format : « 2,5 kg », « 50 cl », « boîte de 12 », « 2 × 100 g ». */
export function contenance(format) {
  const f = String(format ?? '').toLowerCase().replace(/\u00a0/g, ' ');
  const nombre = s => Number(String(s).replace(',', '.')) || 0;
  const m = f.match(/(?:(\d+)\s*[×x]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|cl|ml|l)(?![a-z])/);
  if (m) {
    const n = nombre(m[2]) * (m[1] ? nombre(m[1]) : 1);
    if (!(n > 0)) return null;
    return { kg: { nombre: n * 1000, unite: 'g' }, g: { nombre: n, unite: 'g' }, l: { nombre: n * 100, unite: 'cl' }, ml: { nombre: n / 10, unite: 'cl' }, cl: { nombre: n, unite: 'cl' } }[m[3]];
  }
  const p = Number((f.match(/\d+/) || [])[0]);
  return p > 1 ? { nombre: p, unite: 'pièce' } : null;
}

/** Le prix au kilo, au litre ou à la pièce, d'après le format : { montant, unite }. Rien si le format ne se lit pas. */
export function prixUnite(a) {
  const c = contenance(a.format);
  if (!c || !(a.prix > 0)) return null;
  if (c.unite === 'pièce') return { montant: a.prix / c.nombre, unite: 'la pièce' };
  return c.unite === 'g' ? { montant: (a.prix / c.nombre) * 1000, unite: 'le kilo' } : { montant: (a.prix / c.nombre) * 100, unite: 'le litre' };
}

/** « 1 kg », « 5 cl », « 5 » */
function quantiteReste(cont, reste) {
  if (!cont) return null;
  if (cont.unite === 'pièce') return String(Math.max(1, Math.round(reste)));
  if (cont.unite === 'cl') return reste >= 100 ? `${decimal.format(Math.round(reste / 10) / 10)}${NB}L` : `${Math.max(1, Math.round(reste))}${NB}cl`;
  const g = reste < 100 ? Math.max(5, Math.round(reste / 5) * 5) : Math.round(reste / 10) * 10;
  return g >= 1000 ? `${decimal.format(g / 1000)}${NB}kg` : `${g}${NB}g`;
}

function emballage(a, cont) {
  const nom = simplifier(a.nom);
  if (nom.includes('oignon') || nom.includes('pomme')) return 'du filet';
  if (cont?.unite === 'cl') return a.rayon === 'Crèmerie' ? 'du pot' : 'de la bouteille';
  return a.rayon === 'Fruits & légumes' ? 'du sachet' : 'du paquet';
}

/** « la moitié du sachet », « 5 sur 12 ». Vide quand elle n'apprend rien de plus que la quantité. */
function fraction(a, part, cont, quantite) {
  if (cont?.unite === 'pièce') return `${quantite} sur ${Math.round(cont.nombre)}`;
  if (part >= 0.9) return 'presque tout';
  if (part >= 0.71) return 'les trois quarts';
  if (part >= 0.6) return 'les deux tiers';
  if (part >= 0.43) return `la moitié ${emballage(a, cont)}`;
  if (part >= 0.29) return 'un tiers';
  if (part >= 0.2) return 'un quart';
  return !cont || cont.unite === 'cl' ? 'un fond' : null;
}

const FRAIS = new Set(['Fruits & légumes', 'Boucherie & poisson', 'Crèmerie', 'Boulangerie']);
/** À finir vite, par rayon. Le reste se garde. */
export const presse = r => FRAIS.has(r.a.rayon);

/** Les paquets achetés pour le menu et pas finis : plus de 5 % d'un paquet, du plus entamé au moins entamé. */
export function restes(lignes, besoins) {
  return lignes.map((l, rang) => {
    const part = Math.min(1, l.k - (besoins[l.a.id] || 0));
    const cont = contenance(l.a.format);
    const reste = cont ? cont.nombre * part : null;
    const quantite = quantiteReste(cont, reste);
    return { a: l.a, part, cont, reste, quantite, fraction: fraction(l.a, part, cont, quantite), rang };
  }).filter(r => r.part > 0.05 + 1e-9).sort((x, y) => (Math.abs(x.part - y.part) > 0.001 ? y.part - x.part : x.rang - y.rang));
}

/** Ce qui se prend aux fruits et légumes : une sauce tomate n'est pas une tomate, ni des pommes noisettes des pommes. */
const FRAICHEUR = new Set(['oignon', 'carotte', 'pommes de terre', 'poireau', 'champignon', 'courgette', 'tomate', 'chou-fleur', 'brocoli', 'pommes']);
// [titre, minutes, ce qu'il faut, ce qu'on y ajoute s'il en reste] ; un produit : [mot, minimum en g, cl ou pièces, texte]
const IDEES = [
  ['Omelette aux oignons', 15, [['oeuf', 4], ['oignon', 150, '2 oignons']], []],
  ['Soupe de carottes', 30, [['carotte', 400]], [['oignon', 80, '1 oignon']]],
  ['Pommes de terre sautées', 25, [['pommes de terre', 250]], [['oignon', 80, '1 oignon']]],
  ['Fondue de poireaux', 25, [['poireau', 250]], [['creme', 5, 'un peu de crème']]],
  ['Poêlée de champignons', 15, [['champignon', 150]], [['creme', 5, 'un peu de crème']]],
  ['Soupe de courgettes', 25, [['courgette', 300]], [['oignon', 80, '1 oignon']]],
  ['Sauce tomate maison', 30, [['tomate', 300]], [['oignon', 80, '1 oignon']]],
  ['Gratin de chou-fleur', 40, [['chou-fleur', 300]], [['creme', 10, 'un peu de crème']]],
  ['Soupe de brocoli', 25, [['brocoli', 250]], [['creme', 5, 'un peu de crème']]],
  ['Soupe à l’oignon', 40, [['oignon', 400]], []],
  ['Œufs brouillés', 10, [['oeuf', 2]], [['creme', 5, 'un peu de crème']]],
  ['Compote de pommes', 25, [['pommes', 400]], []],
  ['Salade de riz', 20, [['riz', 200, `200${NB}g de riz`], ['tomate', 150]], []],
];

/** « 1 kg de carottes », « 5 œufs » */
function enTexte(r) {
  const nom = minuscule(r.a.nom);
  if (!r.quantite) return nom;
  if (r.cont.unite === 'pièce') return `${r.quantite}${NB}${nom.split(' ')[0]}`;
  return `${r.quantite} ${/^[aeiouh]/.test(simplifier(nom)) ? 'd’' : 'de '}${nom}`;
}

/** Trois idées au plus, sans proposer deux fois de finir le même article. */
export function idees(R) {
  const trouver = ([mot, minimum]) => R.find(r => {
    const nom = simplifier(r.a.nom);
    // « Pommes de terre » n'est pas une pomme.
    if (mot === 'pommes' && nom.includes('pommes de terre')) return false;
    if (FRAICHEUR.has(mot) && r.a.rayon !== 'Fruits & légumes') return false;
    return nom.includes(mot) && (r.reste || 0) >= minimum - 0.01;
  });
  const finis = new Set();
  const choisies = [];
  for (const [titre, minutes, faut, avec] of IDEES) {
    const trouves = faut.map(p => [p, trouver(p)]);
    const principal = trouves[0][1];
    if (!principal || finis.has(principal.a.id) || trouves.some(([, r]) => !r)) continue;
    finis.add(principal.a.id);
    const textes = [...trouves, ...avec.map(p => [p, trouver(p)])].filter(([, r]) => r).map(([p, r]) => p[2] || enTexte(r));
    choisies.push({ titre, detail: `${textes.join(', ')} · ${minutes}${NB}min` });
    if (choisies.length === 3) break;
  }
  return choisies;
}
