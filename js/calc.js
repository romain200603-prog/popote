// Calculs du menu : paquets à acheter, totaux, quantités, contrôle d'une semaine.
// Fonctions pures : elles ne lisent que ce qu'on leur passe, ce qui les rend faciles à tester.

export const UNITES = ['g', 'cl', 'pièce'];
export const RAYONS = ['Fruits & légumes', 'Boucherie & poisson', 'Crèmerie', 'Épicerie', 'Surgelés', 'Boulangerie', 'Boissons'];
export const EXCLUSIONS = { porc: 'du porc', boeuf: 'du bœuf', volaille: 'de la volaille', poisson: 'du poisson' };

export const base = c => Number(c?.personnes_base) || 4;
export function indexer(c) {
  const A = {};
  for (const a of c?.articles || []) A[a.id] = a;
  return A;
}
export const enPromo = a => !!a && a.prix_normal != null && Number(a.prix_normal) > Number(a.prix);
export const pct = a => Math.round((1 - a.prix / a.prix_normal) * 100);
export const platsTries = c => (c?.plats || []).slice().sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : 0));

/** Part de chaque article utilisée par les dîners gardés (1 = un paquet entier). */
export function usages(c, retires = []) {
  const U = {};
  for (const p of c?.plats || []) {
    if (retires.includes(p.id)) continue;
    for (const i of p.ingredients || []) U[i.article] = (U[i.article] || 0) + (Number(i.part) || 0);
  }
  return U;
}

/** Paquets à acheter : arrondi au paquet supérieur, jamais moins d'un. */
export const paquets = (part, n, b) => Math.max(1, Math.ceil((part * n) / b - 1e-9));

/** Lignes de la liste de courses, dans l'ordre des articles de la semaine. */
export function lignes(c, n, retires = []) {
  const U = usages(c, retires);
  const b = base(c);
  const out = [];
  for (const a of c?.articles || []) {
    if (!(U[a.id] > 0)) continue;
    const k = paquets(U[a.id], n, b);
    const promo = enPromo(a);
    out.push({ a, k, promo, prix: k * a.prix, normal: k * (promo ? a.prix_normal : a.prix) });
  }
  return out;
}

export function totaux(c, n, retires = []) {
  const L = lignes(c, n, retires);
  const total = L.reduce((s, l) => s + l.prix, 0);
  const normal = L.reduce((s, l) => s + l.normal, 0);
  return { lignes: L, total, normal, economie: normal - total, promos: L.filter(l => l.promo).length, articles: L.length };
}

/** Prix d'une assiette : la part des paquets réellement utilisée, divisée par le nombre de personnes. */
export function prixParPersonne(c, p) {
  const A = indexer(c);
  return (p.ingredients || []).reduce((s, i) => s + (Number(i.part) || 0) * (A[i.article]?.prix || 0), 0) / base(c);
}

/** Quantité d'un ingrédient pour n personnes, arrondie pour rester lisible. */
export function quantite(i, n, b) {
  const x = (Number(i.q) * n) / b;
  const NB = '\u00a0';
  if (i.u === 'pièce') return String(Math.max(1, Math.round(x)));
  if (i.u === 'cl') return Math.max(1, Math.round(x)) + NB + 'cl';
  const g = x < 100 ? Math.max(5, Math.round(x / 5) * 5) : Math.round(x / 10) * 10;
  return g >= 1000 ? (g / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + NB + 'kg' : g + NB + 'g';
}

/** Ce que le plat contient parmi ce que la personne ne mange pas. */
export const contient = (p, exclusions = []) => (p.tags || []).filter(t => exclusions.includes(t));

/** Produits du placard, avec le nombre de dîners qui les utilisent. */
export function placard(c, retires = []) {
  const P = {};
  for (const p of c?.plats || []) {
    if (retires.includes(p.id)) continue;
    for (const x of p.placard || []) P[x] = (P[x] || 0) + 1;
  }
  return Object.entries(P).sort((a, b) => b[1] - a[1]);
}

/** Contrôle une semaine avant publication : erreurs bloquantes et simples alertes. */
export function valider(c, debut, fin) {
  const erreurs = [];
  const alertes = [];
  if (!Array.isArray(c?.articles)) erreurs.push('La liste des articles est absente.');
  if (!Array.isArray(c?.plats)) erreurs.push('La liste des dîners est absente.');
  if (erreurs.length) return { erreurs, alertes };
  const A = {};
  c.articles.forEach((a, k) => {
    const nom = a.nom || `l’article ${k + 1}`;
    if (!a.nom) erreurs.push(`L’article ${k + 1} n’a pas de nom.`);
    if (!a.id) erreurs.push(`« ${nom} » n’a pas d’identifiant.`);
    else if (A[a.id]) erreurs.push(`Deux articles ont le même identifiant « ${a.id} ».`);
    else A[a.id] = a;
    if (!(Number(a.prix) > 0)) erreurs.push(`« ${nom} » : le prix manque.`);
    if (a.prix_normal != null && !(Number(a.prix_normal) > Number(a.prix)))
      alertes.push(`« ${nom} » : le prix normal n’est pas plus élevé que le prix promo, il ne comptera pas comme promo.`);
  });
  // Dîners, midis (facultatifs, lus par l'app seulement) et plats de rechange (sans jour).
  const midis = Array.isArray(c.midis) ? c.midis : [];
  const rechanges = Array.isArray(c.rechanges) ? c.rechanges : [];
  const ids = new Set();
  const joursMidis = new Set();
  const controler = (sorte, avecJour) => (p, k) => {
    const nom = p.nom || `${sorte} ${k + 1}`;
    if (!p.nom) erreurs.push(`${sorte.charAt(0).toUpperCase() + sorte.slice(1)} ${k + 1} n’a pas de nom.`);
    if (!p.id) erreurs.push(`« ${nom} » n’a pas d’identifiant.`);
    else if (ids.has(p.id)) erreurs.push(`Deux plats de la semaine ont le même identifiant « ${p.id} ».`);
    else ids.add(p.id);
    if (avecJour) {
      if (!p.jour) erreurs.push(`« ${nom} » : le jour manque.`);
      else if (debut && fin && (p.jour < debut || p.jour > fin)) erreurs.push(`« ${nom} » : le jour tombe en dehors de la semaine.`);
    }
    if (!(Number(p.minutes) > 0)) alertes.push(`« ${nom} » : le temps de préparation manque.`);
    if (!(p.ingredients || []).length) erreurs.push(`« ${nom} » n’a aucun ingrédient.`);
    (p.ingredients || []).forEach((i, j) => {
      if (!A[i.article]) erreurs.push(`« ${nom} », ingrédient ${j + 1} : choisis un article de la semaine.`);
      if (!(Number(i.q) > 0)) erreurs.push(`« ${nom} », ingrédient ${j + 1} : la quantité manque.`);
      if (!UNITES.includes(i.u)) erreurs.push(`« ${nom} », ingrédient ${j + 1} : unité inconnue.`);
      if (!(Number(i.part) > 0 && Number(i.part) <= 10)) erreurs.push(`« ${nom} », ingrédient ${j + 1} : la part du paquet doit être entre 0 et 10.`);
    });
    if (!(p.etapes || []).length) alertes.push(`« ${nom} » n’a pas d’étapes de préparation.`);
  };
  c.plats.forEach(controler('le dîner', true));
  midis.forEach(controler('le midi', true));
  rechanges.forEach(controler('le plat de rechange', false));
  for (const m of midis) {
    if (!m.jour) continue;
    if (joursMidis.has(m.jour)) erreurs.push(`« ${m.nom || 'Un midi'} » tombe le même jour qu’un autre midi : un seul midi par jour.`);
    joursMidis.add(m.jour);
  }
  if (c.plats.length !== 5) alertes.push(`La semaine compte ${c.plats.length} dîner${c.plats.length > 1 ? 's' : ''} au lieu de 5.`);
  const U = usages({ plats: [...c.plats, ...midis, ...rechanges] });
  const hors = c.articles.filter(a => !(U[a.id] > 0)).length;
  if (hors) alertes.push(`${hors} article${hors > 1 ? 's' : ''} hors menu : visible${hors > 1 ? 's' : ''} seulement dans les promos.`);
  return { erreurs, alertes };
}
