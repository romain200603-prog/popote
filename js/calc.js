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

// ---------------------------------------------------------------- Le menu choisi par la personne
/** Ce que la personne change dans sa semaine, en plus de sa liste. Reste dans le navigateur (magasin.js). */
export const EXTRAS_VIDES = {
  cuisines: [],         // plats déjà cuisinés
  assiettes: {},        // assiettes d'un soir, sous l'identifiant du dîner d'origine
  remplacements: {},    // dîner d'origine → recette de rechange
  ordre: [],            // dîners d'origine dans l'ordre des soirs
  ordreMidis: [],       // midis dans l'ordre des jours qui en ont un
  retiresOffice: [],    // dîners retirés par le réglage « Dîners par semaine »
  choisisMain: [],      // dîners retirés ou remis à la main : le réglage n'y touche plus
  dinersAppliques: null, // le réglage déjà appliqué à cette semaine
  ajouts: [],           // articles ajoutés à la main
  dejaMaison: [],       // articles du menu déjà à la maison
  pasTrouves: [],       // articles du menu pas trouvés en rayon
  ailleurs: [],         // parmi eux, ceux que la personne prendra ailleurs
  prixCorriges: {},     // prix lus en magasin, par article
  signales: {},         // prix envoyés à PopoteMenu, par article : { prix, jour }
  notes: {},            // notes des repas, par plat
  derniereCoche: null,  // dernier jour où un article a été coché
  platsFavoris: [],     // favoris refaits cette semaine, sous forme de plats
  congeles: [],         // repas à cuisiner vite que la personne a congelés
};

/** Assiettes par plat affiché : un dîner remplacé garde ses invités. */
export function assiettesAffichees(x) {
  const a = { ...x.assiettes };
  for (const [origine, rechange] of Object.entries(x.remplacements)) {
    if (x.assiettes[origine] == null) delete a[rechange]; else a[rechange] = x.assiettes[origine];
  }
  return a;
}

/** Le menu tel que la personne l'a choisi : un dîner remplacé laisse son jour à sa recette de rechange,
 *  et les midis actifs s'ajoutent aux dîners. */
export function effectif(c, remplacements = {}, { midis = [], favoris = [] } = {}) {
  const idees = [...(c.rechanges || []), ...favoris];
  const plats = (c.plats || []).map(p => {
    const r = remplacements[p.id] && idees.find(x => x.id === remplacements[p.id]);
    return r ? { ...r, jour: p.jour } : p;
  });
  return { ...c, plats: [...plats, ...midis] };
}

// Repas du midi --------------------------------------------------------------
/** Les midis d'une semaine, un par jour au plus, dans l'ordre des jours.
 *  Un midi hors de la semaine, ou dont l'identifiant est déjà pris, ne compte pas. */
export function midisDe(s) {
  const c = s?.contenu || {};
  const pris = new Set([...(c.plats || []), ...(c.rechanges || [])].map(p => p.id));
  const jours = new Set();
  return (c.midis || []).filter(m => {
    if (!m.jour || m.jour < s.debut || m.jour > s.fin || pris.has(m.id) || jours.has(m.jour)) return false;
    pris.add(m.id);
    jours.add(m.jour);
    return true;
  }).sort((a, b) => (a.jour < b.jour ? -1 : 1));
}

/** Les midis dans l'ordre choisi par la personne. Chacun prend le jour de sa case. */
export function rangerMidis(midis, ordre = []) {
  const choisis = ordre.map(id => midis.find(m => m.id === id)).filter(Boolean);
  const ranges = [...choisis, ...midis.filter(m => !choisis.includes(m))];
  return ranges.map((m, k) => ({ ...m, jour: midis[k].jour }));
}

/** L'ordre de tous les midis quand seuls certains, montrés à l'écran, ont changé de place entre eux. */
export function replacer(tous, montres) {
  const suivants = [...montres];
  return tous.map(id => (montres.includes(id) ? suivants.shift() ?? id : id));
}

// Menu sur mesure ------------------------------------------------------------
/** Les plats de plus de 30 minutes échangent leur soir avec un plat court du week-end, tant qu'il y en a. */
export function longsAuWeekend(plats, weekend) {
  const soirs = plats.map(p => p.jour);
  const long = p => (p.minutes || 0) > 30;
  const ordre = plats.slice();
  for (let k = 0; k < plats.length; k++) {
    if (weekend(soirs[k]) || !long(plats[k])) continue;
    const libre = soirs.findIndex((j, i) => weekend(j) && !long(ordre[i]));
    if (libre < 0) break;
    [ordre[k], ordre[libre]] = [ordre[libre], ordre[k]];
  }
  return ordre;
}

/** Les dîners à retirer pour n'en garder que n : les derniers de la semaine, jamais un choix fait à la main ni un dîner cuisiné. */
export function retraitsOffice(ordre, retires, intouchables, n) {
  const gardes = ordre.filter(id => !retires.includes(id));
  const enTrop = Math.max(0, gardes.length - n);
  return gardes.reverse().filter(id => !intouchables.includes(id)).slice(0, enTrop);
}

// ---------------------------------------------------------------- La liste et ses totaux
/** Part de chaque article utilisée par les repas gardés (1 = un paquet entier). */
export function usages(c, retires = []) {
  const U = {};
  for (const p of c?.plats || []) {
    if (retires.includes(p.id)) continue;
    for (const i of p.ingredients || []) U[i.article] = (U[i.article] || 0) + (Number(i.part) || 0);
  }
  return U;
}

/** Besoin de chaque article, en paquets : la somme, sur les repas gardés, de part × assiettes / base. */
export function besoins(c, n, retires = [], assiettes = {}) {
  const b = base(c);
  const B = {};
  for (const p of c?.plats || []) {
    if (retires.includes(p.id)) continue;
    const k = assiettes[p.id] ?? n;
    for (const i of p.ingredients || []) B[i.article] = (B[i.article] || 0) + ((Number(i.part) || 0) * k) / b;
  }
  return B;
}

/** Paquets à acheter : arrondi au paquet supérieur, jamais moins d'un. */
export const paquets = besoin => Math.max(1, Math.ceil(besoin - 1e-9));

/** Un article ajouté à la main, quand il vient d'une promo. */
export const ajoutEnPromo = x => x.prix != null && x.prixNormal != null && x.prixNormal > x.prix;

/** La liste et ses totaux. Sans extras, c'est le menu tel quel. Le calcul est le même que dans l'app iPhone. */
export function totaux(c, n, retires = [], extras = null) {
  const x = extras || EXTRAS_VIDES;
  const B = besoins(c, n, retires, assiettesAffichees(x));
  const T = { lignes: [], ajouts: [], maison: [], pasTrouves: [], enRayon: [], total: 0, normal: 0, economie: 0, promos: 0, articles: 0 };
  for (const a of c?.articles || []) {
    if (!(B[a.id] > 0)) continue;
    const k = paquets(B[a.id]);
    const promo = enPromo(a);
    const ligne = { a, k, promo, prix: k * (x.prixCorriges[a.id] ?? a.prix), normal: k * (promo ? a.prix_normal : a.prix), corrige: x.prixCorriges[a.id] != null };
    if (x.dejaMaison.includes(a.id)) { T.maison.push(ligne); continue; }
    T.enRayon.push(ligne);
    (x.pasTrouves.includes(a.id) ? T.pasTrouves : T.lignes).push(ligne);
  }
  // Une promo ajoutée à la main puis demandée par un repas n'est pas comptée deux fois.
  T.ajouts = x.ajouts.filter(j => !j.article || B[j.article] == null);
  for (const l of T.lignes) {
    T.total += l.prix;
    T.normal += l.normal;
    T.economie += Math.max(0, l.normal - l.prix);
  }
  for (const j of T.ajouts) {
    if (j.prix == null) continue;
    const normal = ajoutEnPromo(j) ? j.prixNormal : j.prix;
    T.total += j.prix;
    T.normal += normal;
    T.economie += normal - j.prix;
  }
  T.promos = T.lignes.filter(l => l.promo).length + T.ajouts.filter(ajoutEnPromo).length;
  T.articles = T.lignes.length + T.ajouts.length;
  return T;
}

/** Les articles en promo d'un plat, sans doublon. */
export function promosDuPlat(c, p) {
  const A = indexer(c);
  const vus = new Set();
  return (p.ingredients || []).map(i => A[i.article]).filter(a => a && enPromo(a) && !vus.has(a.id) && vus.add(a.id));
}

/** Prix d'une assiette : la part des paquets réellement utilisée, divisée par le nombre de personnes. */
export function prixParPersonne(c, p) {
  const A = indexer(c);
  return (p.ingredients || []).reduce((s, i) => s + (Number(i.part) || 0) * (A[i.article]?.prix || 0), 0) / base(c);
}

// ---------------------------------------------------------------- Rayons
/** La seule règle d'ordre des rayons : celui de la personne s'il existe, sinon RAYONS.
 *  Un rayon que cet ordre ne connaît pas va à la fin, par ordre alphabétique. */
export function ordonner(noms, ordre) {
  const chemin = ordre || RAYONS;
  const tous = [...new Set(noms)];
  return [...chemin.filter(r => tous.includes(r)), ...tous.filter(r => !chemin.includes(r)).sort((a, b) => a.localeCompare(b, 'fr'))];
}

/** Regroupe par rayon, dans l'ordre du magasin. article : comment lire l'article d'un élément. */
export function parRayon(elements, ordre, article = l => l.a) {
  const G = {};
  for (const e of elements) (G[article(e).rayon || 'Autres'] ||= []).push(e);
  return ordonner(Object.keys(G), ordre).map(rayon => ({ rayon, lignes: G[rayon] }));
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

/** « Poulet rôti » : le nom d'un plat jusqu'à la première virgule. */
export const nomCourt = p => String(p?.nom ?? p ?? '').split(',')[0].trim();

/** Produits du placard, avec les noms courts des repas gardés qui les utilisent. */
export function placard(c, retires = []) {
  const P = new Map();
  for (const p of c?.plats || []) {
    if (retires.includes(p.id)) continue;
    for (const x of p.placard || []) P.set(x, [...(P.get(x) || []), nomCourt(p)]);
  }
  return [...P].map(([nom, repas]) => ({ nom, repas })).sort((x, y) => y.repas.length - x.repas.length);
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
  // Dîners, midis (facultatifs) et plats de rechange (sans jour).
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
  // Un dîner et un midi par jour : une case vide se voit tout de suite dans le menu.
  if (debut && fin && fin >= debut) {
    const jours = Math.round((new Date(fin) - new Date(debut)) / 86400000) + 1;
    const sansDiner = jours - new Set(c.plats.map(p => p.jour)).size;
    const sansMidi = jours - joursMidis.size;
    if (sansDiner > 0) alertes.push(`${sansDiner} soir${sansDiner > 1 ? 's' : ''} sans dîner.`);
    if (sansMidi > 0) alertes.push(`${sansMidi} jour${sansMidi > 1 ? 's' : ''} sans midi.`);
  }
  const U = usages({ plats: [...c.plats, ...midis, ...rechanges] });
  const hors = c.articles.filter(a => !(U[a.id] > 0)).length;
  if (hors) alertes.push(`${hors} article${hors > 1 ? 's' : ''} hors menu : visible${hors > 1 ? 's' : ''} seulement dans les promos.`);
  return { erreurs, alertes };
}
