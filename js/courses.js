// Ce qu'on fait sur la liste de courses : cocher, ajouter, sortir un article du total, corriger un prix, terminer.
import { etat, majListe, modifierExtras } from './store.js';
import { prefs, regler } from './prefs.js';
import { besoins, RAYONS, ordonner, parRayon, placard, nomCourt, assiettesAffichees, enPromo } from './calc.js';
import { annulable, contenu, detailPrix, retires, repas, totauxListe, cochesDe, estCuisine, estRetire, estMidi, jourDe, avecMidis } from './magasin.js';
import { simplifier, minuscule, phraseManque, suitArticle } from './mots.js';
import { restes } from './restes.js';
import { ceJour, nomDuJour } from './dates.js';
import { pluriel, arrondi, NB } from './ui.js';
import { proposer } from './bandeau.js';
import { rafraichir } from './nav.js';

const X = () => etat.extras;
const basculer = (liste, id) => (liste.includes(id) ? liste.filter(x => x !== id) : [...liste, id]);
const ligneDe = id => totauxListe().enRayon.find(l => l.a.id === id);
const nomDe = id => minuscule(ligneDe(id)?.a.nom || 'un article');

// ---------------------------------------------------------------- Cocher
const noterCoche = () => { if (X().derniereCoche !== ceJour()) modifierExtras({ derniereCoche: ceJour() }); };
export const estCoche = id => !!etat.liste.coches[id];

export function basculerCoche(id) {
  const coches = { ...etat.liste.coches };
  if (coches[id]) delete coches[id]; else coches[id] = true;
  majListe({ coches });
  if (coches[id]) noterCoche();
}
export function basculerCocheAjout(id) {
  modifierExtras({ ajouts: X().ajouts.map(j => (j.id === id ? { ...j, coche: j.coche ? undefined : true } : j)) });
  if (X().ajouts.find(j => j.id === id)?.coche) noterCoche();
}
export function toutDecocher() {
  const n = cochesDe(totauxListe());
  annulable('annuler', () => {
    majListe({ coches: {} });
    modifierExtras({ ajouts: X().ajouts.map(({ coche, ...j }) => j) });
  }, () => [`${pluriel(n, 'article')} ${n > 1 ? 'décochés' : 'décoché'}`, 'Liste de courses']);
}

// ---------------------------------------------------------------- Déjà à la maison, pas trouvé, prix corrigé
/** L'article est déjà à la maison : il sort de la liste. Ou l'inverse. */
export function basculerMaison(id) {
  if (X().dejaMaison.includes(id)) return modifierExtras({ dejaMaison: X().dejaMaison.filter(x => x !== id) });
  marquerMaison([id]);
}
/** Plusieurs articles déjà à la maison d'un coup, avec un seul bandeau d'annulation. */
export function marquerMaison(ids) {
  const nouveaux = ids.filter(id => !X().dejaMaison.includes(id));
  if (!nouveaux.length) return;
  const noms = nouveaux.map(nomDe);
  annulable('maison', () => modifierExtras({ dejaMaison: [...X().dejaMaison, ...nouveaux] }),
    (avant, apres) => [`${noms.length > 1 ? 'Retirés' : 'Retiré'}${NB}: ${noms.join(', ')}`, detailPrix('Déjà à la maison', avant - apres)]);
}

/** L'article n'est pas en rayon : il sort du total et n'est plus coché. Ou l'inverse. */
export function basculerPasTrouve(id) {
  const ailleurs = X().ailleurs.filter(x => x !== id);
  if (X().pasTrouves.includes(id)) return modifierExtras({ ailleurs, pasTrouves: X().pasTrouves.filter(x => x !== id) });
  const nom = nomDe(id);
  annulable('croix', () => {
    modifierExtras({ ailleurs, pasTrouves: [...X().pasTrouves, id] });
    if (estCoche(id)) basculerCoche(id);
  }, (avant, apres) => [`Retiré${NB}: ${nom}`, detailPrix('Pas trouvé', avant - apres)]);
}
/** Pas trouvé ici, mais le repas reste : la personne achètera l'article ailleurs. */
export const prendreAilleurs = id => { if (!X().ailleurs.includes(id)) modifierExtras({ ailleurs: [...X().ailleurs, id] }); };
/** Les repas gardés, pas encore cuisinés, qui ont besoin de cet article. */
export const repasTouches = id => repas().filter(p => !estRetire(p) && !estCuisine(p) && (p.ingredients || []).some(i => i.article === id));
/** Vrai tant que la personne n'a pas dit quoi faire d'un article pas trouvé dont un repas a besoin. */
export const aDecider = id => X().pasTrouves.includes(id) && !X().ailleurs.includes(id) && repasTouches(id).length > 0;
export const textePasTrouve = id => (X().ailleurs.includes(id) ? 'À prendre ailleurs · sorti du total' : 'Pas trouvé · sorti du total');
/** « Sans cet article, pas de penne au saumon samedi. » */
export const consequence = id => phraseManque(repasTouches(id).map(p => ({
  nom: nomCourt(p), quand: `${nomDuJour(jourDe(p))}${avecMidis() ? (estMidi(p) ? ' midi' : ' soir') : ''}`,
})), avecMidis() ? 'repas' : 'dîners');

/** Le prix d'un paquet lu en magasin. Sans prix, on revient au prix relevé. */
export function corrigerPrix(a, prix) {
  const prixCorriges = { ...X().prixCorriges };
  if (prix == null || prix === Number(a.prix)) delete prixCorriges[a.id]; else prixCorriges[a.id] = prix;
  modifierExtras({ prixCorriges });
}

// ---------------------------------------------------------------- Ajouts à la main
const poser = ajout => modifierExtras({ ajouts: [...X().ajouts, ajout] });
const nouvelId = () => `ajout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const ajouter = (nom, plus = {}) => poser({ id: nouvelId(), nom, ...plus });
const ajoutPromo = a => ({
  id: `promo-${a.id}`, nom: a.nom, precision: a.format, prix: Number(a.prix), prixNormal: a.prix_normal ?? undefined, article: a.id,
});
export const estAjoute = a => X().ajouts.some(j => j.article === a.id);
/** Une promo hors menu entre dans la liste, ou en sort. */
export const basculerAjout = a => (estAjoute(a) ? modifierExtras({ ajouts: X().ajouts.filter(j => j.article !== a.id) }) : poser(ajoutPromo(a)));
export const modifierAjout = ajout => modifierExtras({ ajouts: X().ajouts.map(j => (j.id === ajout.id ? ajout : j)) });
export function supprimerAjout(id) {
  const ajout = X().ajouts.find(j => j.id === id);
  if (ajout) annulable('corbeille', () => modifierExtras({ ajouts: X().ajouts.filter(j => j.id !== id) }), () => [`Supprimé${NB}: ${minuscule(ajout.nom)}`, 'Tes ajouts']);
}
/** « 2 kg · promo hors menu » */
export const detailAjout = j => [j.precision, j.article ? 'promo hors menu' : ''].filter(Boolean).join(' · ');

// ---------------------------------------------------------------- Le placard
export const produitsPlacard = () => (contenu() ? placard(contenu(), retires()) : []);
const idPlacard = nom => `placard-${simplifier(nom).replace(/[^a-z0-9]+/g, '-')}`;
export const manque = nom => X().ajouts.some(j => j.id === idPlacard(nom));
/** Ce produit du placard manque : il passe dans les ajouts, sans prix. Ou il en sort. */
export function basculerPlacard(nom) {
  const id = idPlacard(nom);
  if (manque(nom)) return modifierExtras({ ajouts: X().ajouts.filter(j => j.id !== id) });
  const p = produitsPlacard().find(x => x.nom === nom);
  const n = p?.repas.length || 0;
  poser({ id, nom, precision: n === 1 ? `Pour${NB}: ${minuscule(p.repas[0])}` : n > 1 ? `Pour ${n}${NB}${avecMidis() ? 'repas' : 'dîners'}` : undefined });
}

// ---------------------------------------------------------------- Rayons et restes
const tousLesRayons = () => [...new Set([...RAYONS, ...(contenu()?.articles || []).map(a => a.rayon || 'Autres')])];
/** Tous les rayons connus et ceux que la semaine apporte en plus, dans l'ordre du magasin. */
export const rayons = () => ordonner(tousLesRayons(), prefs.ordreRayons);
const rayonsDepart = () => ordonner(tousLesRayons(), null);
export const rayonsRanges = () => rayons().join() !== rayonsDepart().join();
/** Sans ordre, ou revenu à celui de départ : rien n'est gardé. */
export const rangerRayons = ordre => regler({ ordreRayons: !ordre || ordre.join() === rayonsDepart().join() ? null : ordre });
export const lignesParRayon = lignes => parRayon(lignes, prefs.ordreRayons);
export const articlesParRayon = articles => parRayon(articles, prefs.ordreRayons, a => a);

/** Ce que les repas gardés ne finiront pas. */
export const mesRestes = () => (contenu()
  ? restes(totauxListe().lignes, besoins(contenu(), etat.liste.personnes, retires(), assiettesAffichees(X()))) : []);

// ---------------------------------------------------------------- Produits suivis
export const SUIVIS_MAX = 20;
export function suivre(nom) {
  if (prefs.suivis.length >= SUIVIS_MAX || prefs.suivis.some(s => simplifier(s) === simplifier(nom))) return;
  // Les promos de cette semaine sont sous ses yeux : l'annonce commence à la suivante.
  regler({ suivis: [...prefs.suivis, nom], ...(prefs.suivis.length ? {} : { suivisSemaine: etat.semaine?.id || null }) });
}
export function nePlusSuivre(noms) {
  const avant = { suivis: prefs.suivis, suivisSemaine: prefs.suivisSemaine };
  const partis = prefs.suivis.filter(s => noms.includes(s));
  if (!partis.length) return;
  regler({ suivis: prefs.suivis.filter(s => !noms.includes(s)) });
  proposer({
    texte: partis.length === 1 ? `Tu ne suis plus «${NB}${partis[0]}${NB}»` : `Tu ne suis plus ${partis.length}${NB}produits`,
    detail: 'Produits suivis', symbole: 'cloche',
    annuler() { regler(avant); rafraichir(); },
  });
}
/** Les produits suivis en promo cette semaine : l'article et les noms suivis qui le trouvent. */
export const suivisEnPromo = () => (contenu()?.articles || []).filter(enPromo)
  .map(a => ({ a, noms: prefs.suivis.filter(s => suitArticle(s, a)) })).filter(x => x.noms.length);

// ---------------------------------------------------------------- Fin des courses
let historique = { inscrire() {}, oublier() {} };
export const brancherFin = h => { historique = h; };

export function terminer() {
  const T = totauxListe();
  majListe({ terminee_le: new Date().toISOString(), total: arrondi(T.total), economie: arrondi(T.economie) });
  historique.inscrire(T);
}
export function rouvrir() {
  majListe({ terminee_le: null, total: null, economie: null });
  historique.oublier();
}
