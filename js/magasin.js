// La semaine telle que la personne l'a choisie : repas, soirs, midis, remplacements, assiettes.
// Même logique que l'app iPhone (Magasin.swift). Les vues appellent ces fonctions et ne calculent rien elles-mêmes.
import { etat, majListe, modifierExtras } from './store.js';
import { prefs, regler } from './prefs.js';
import {
  platsTries, midisDe, rangerMidis, replacer, longsAuWeekend, retraitsOffice, effectif, assiettesAffichees,
  totaux, usages, contient, indexer, nomCourt, enPromo, prixParPersonne,
} from './calc.js';
import { ceJour, passe, moment, lendemain, numeroDuJour, weekend, nomDuJour, quandFait, periodeCourte, jourCible } from './dates.js';
import { cap, euros, moins, pluriel, NB } from './ui.js';
import { minuscule, fragileDe } from './mots.js';
import { proposer, retirer, suitLaListe } from './bandeau.js';
import { rafraichir } from './nav.js';

const X = () => etat.extras;

// ---------------------------------------------------------------- Les repas de la semaine
/** Les plats qui peuvent prendre un soir : les recettes de rechange, puis les favoris refaits cette semaine. */
const rechanges = (c, x = X()) => [...(c.rechanges || []), ...x.platsFavoris];

/** Les dîners choisis d'une semaine, dans l'ordre de ses extras ou des réglages.
 *  L'ordre porte sur les dîners d'origine : un remplaçant reste au soir du dîner qu'il remplace. */
export function ranger(c, x = X()) {
  const origine = platsTries(c);
  const choisis = x.ordre.map(id => origine.find(p => p.id === id)).filter(Boolean);
  let ranges = [...choisis, ...origine.filter(p => !choisis.includes(p))];
  if (!x.ordre.length && prefs.semaineCourte) ranges = longsAuWeekend(origine, weekend);
  const idees = rechanges(c, x);
  return ranges.map(p => idees.find(r => r.id === x.remplacements[p.id]) || p);
}

export const diners = () => (etat.semaine ? ranger(etat.semaine.contenu) : []);
/** Les soirs de la semaine. Ils ne bougent pas : ce sont les plats qui changent de soir. */
export const soirs = () => (etat.semaine ? platsTries(etat.semaine.contenu).map(p => p.jour) : []);

/** Tous les midis de la semaine, sur leurs cases, que l'option soit allumée ou non. */
export const midisSemaine = () => (etat.semaine ? rangerMidis(midisDe(etat.semaine), X().ordreMidis) : []);
const voulu = jour => !prefs.joursMidis || prefs.joursMidis.includes(numeroDuJour(jour));
/** Ceux des jours voulus, même l'option éteinte. */
export const midisVoulus = () => midisSemaine().filter(m => voulu(m.jour));
export const midisActifs = () => (prefs.midis ? midisVoulus() : []);
/** Vrai si des midis sont au menu : le site parle alors de repas. */
export const avecMidis = () => midisActifs().length > 0;

/** Le menu tel que la personne l'a choisi. Tout ce qui s'affiche ou se calcule part de lui. */
export const contenu = () => (etat.semaine
  ? effectif(etat.semaine.contenu, X().remplacements, { midis: midisActifs(), favoris: X().platsFavoris }) : null);

export const estMidi = p => midisSemaine().some(m => m.id === p.id);
/** « midi » ou « soir » */
export const moitie = p => (estMidi(p) ? 'midi' : 'soir');

/** Le jour où un plat est vraiment prévu. Seule source pour afficher un jour ou le comparer à aujourd'hui. */
export function jourDe(p) {
  const midi = midisSemaine().find(m => m.id === p.id);
  if (midi) return midi.jour;
  const rang = diners().findIndex(d => d.id === p.id);
  return rang < 0 ? p.jour : soirs()[rang];
}

/** Les dîners et les midis actifs, dans l'ordre du temps : le midi avant le soir du même jour. */
export function repas() {
  const S = soirs();
  return [
    ...midisActifs().map(plat => ({ plat, jour: plat.jour, rang: 0 })),
    ...diners().map((plat, k) => ({ plat, jour: S[k], rang: 1 })),
  ].sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : a.rang - b.rang)).map(r => r.plat);
}
export const repasGardes = () => repas().filter(p => !estRetire(p));
export const dinersGardes = () => diners().filter(p => !estRetire(p));
export const platDeLaSemaine = id => contenu()?.plats.find(p => p.id === id) || null;

/** « 10 repas », ou « 5 dîners » sans les midis. */
export const compter = n => (avecMidis() ? `${n}${NB}repas` : pluriel(n, 'dîner'));

export const estCuisine = p => X().cuisines.includes(p.id);
export const estRetire = p => retires().includes(p.id);
export const estPasse = p => passe(jourDe(p), { midi: estMidi(p), cuisine: estCuisine(p) });
/** Le nombre d'assiettes d'un repas : son réglage, sinon celui de la liste. */
export const assiettes = p => assiettesAffichees(X())[p.id] ?? etat.liste.personnes;

/** Le prochain repas, la suite et ce qui est passé. */
export function repartir() {
  const tous = repas();
  const aVenir = tous.filter(p => !estPasse(p));
  const grand = aVenir.find(p => !estRetire(p)) || null;
  return { grand, suite: aVenir.filter(p => p !== grand), passes: tous.filter(estPasse) };
}

export const enseigne = () => etat.semaine?.contenu.enseigne || 'Lidl';
export const periodeSemaine = () => (etat.semaine ? periodeCourte(etat.semaine.debut, etat.semaine.fin) : '');
/** « Mardi soir », « Dimanche midi » */
export const quelSoir = p => `${cap(nomDuJour(jourDe(p)))} ${moitie(p)}`;

// ---------------------------------------------------------------- Liste et totaux
/** Les repas retirés, sous l'identifiant du plat affiché. La liste du compte garde celui du dîner d'origine. */
export const retiresAffiches = (r, c, x) => r.map(id => rechanges(c, x).find(p => p.id === x.remplacements[id])?.id ?? id);
export const retires = () => (etat.semaine ? retiresAffiches(etat.liste.retires, etat.semaine.contenu, X()) : []);

export const totauxListe = () => totaux(contenu() || {}, etat.liste?.personnes ?? 4, retires(), X());

/** La liste avec d'autres extras et d'autres repas retirés (identifiants d'origine). */
export function totauxSi(x, r = etat.liste.retires, midis = midisActifs()) {
  const c = etat.semaine.contenu;
  return totaux(effectif(c, x.remplacements, { midis, favoris: x.platsFavoris }), etat.liste.personnes, retiresAffiches(r, c, x), x);
}

/** Les articles déjà cochés, ceux du menu et ceux ajoutés à la main. */
export const cochesDe = T => T.lignes.filter(l => etat.liste.coches[l.a.id]).length + T.ajouts.filter(j => j.coche).length;

/** Ce qu'il reste à acheter. Zéro une fois les courses terminées, ou la semaine finie. */
export function articlesRestants() {
  if (!etat.liste || etat.liste.terminee_le || semaineFinie()) return 0;
  const T = totauxListe();
  return Math.max(0, T.articles - cochesDe(T));
}

/** Les promos qu'aucun repas gardé n'utilise. */
export function promosHorsMenu() {
  const c = contenu();
  if (!c) return [];
  const U = usages(c, retires());
  return c.articles.filter(a => enPromo(a) && U[a.id] == null);
}
/** Vrai si un repas gardé utilise déjà cet article. */
export const dansLeMenu = a => usages(contenu(), retires())[a.id] != null;

/** Les ingrédients de ce que la personne ne mange pas, parmi ceux du plat. */
export const contientInterdit = p => contient(p, prefs.exclusions);
export const prixAssiette = p => prixParPersonne(contenu() || {}, p);

// ---------------------------------------------------------------- Annuler le dernier geste
let enGeste = false;
/** La liste a changé autrement que par le geste à annuler : la reposer effacerait ce changement. */
export const listeChangee = () => { if (!enGeste && suitLaListe()) retirer(); };

/** Fait un geste sur la liste ou les extras, en gardant de quoi revenir exactement en arrière.
 *  message reçoit le total d'avant et celui d'après, et renvoie [texte, détail]. */
export function annulable(symbole, geste, message) {
  const id = etat.semaine?.id;
  const photo = () => JSON.stringify([etat.liste, etat.extras]);
  const avant = photo();
  const total = totauxListe().total;
  enGeste = true;
  try { geste(); accorderHistorique(); } finally { enGeste = false; }
  if (photo() === avant) return;
  const [texte, detail] = message(total, totauxListe().total);
  proposer({
    texte, detail, symbole, surListe: true,
    annuler() {
      if (etat.semaine?.id !== id) return;
      const [liste, extras] = JSON.parse(avant);
      modifierExtras(extras);
      majListe(liste);
      accorderHistorique();
      rafraichir();
    },
  });
}
// historique.js y branche la mise à jour des plats d'une semaine déjà terminée.
let accorderHistorique = () => {};
export const brancherHistorique = f => { accorderHistorique = f; };

/** « Déjà à la maison · −1,19 € » */
export const detailPrix = (raison, prix) => (prix > 0.005 ? `${raison} · ${moins(prix)}` : raison);

// ---------------------------------------------------------------- Remplacer un dîner
/** Le dîner d'origine d'un plat affiché : c'est lui que connaissent la liste du compte et l'ordre des soirs. */
export function origine(id) {
  if (!etat.semaine || !rechanges(etat.semaine.contenu).some(p => p.id === id)) return id;
  return Object.keys(X().remplacements).find(o => X().remplacements[o] === id) ?? id;
}
/** Le plat affiché pour un dîner d'origine. */
export const platDuSoir = o => diners().find(p => origine(p.id) === o) || null;
/** Le dîner d'origine, si ce plat le remplace. */
export function platOrigine(p) {
  const id = origine(p.id);
  return id === p.id ? null : etat.semaine.contenu.plats.find(o => o.id === id) || null;
}

/** Les recettes de rechange proposées : pas celles d'un autre soir, et en dernier celles que la personne ne mange pas. */
export function idees() {
  const prises = diners().map(p => p.id);
  const libres = (etat.semaine?.contenu.rechanges || []).filter(p => !prises.includes(p.id));
  return [...libres.filter(p => !contientInterdit(p).length), ...libres.filter(p => contientInterdit(p).length)];
}
export const remplacable = p => !estCuisine(p) && diners().some(d => d.id === p.id) && (idees().length > 0 || !!platOrigine(p));

/** Le total de la liste si cette recette prenait la place du dîner. */
export const totalAvec = (rechange, p) => totauxSi({ ...X(), remplacements: { ...X().remplacements, [origine(p.id)]: rechange } }).total;

/** Un plat de favori qui ne remplace plus rien s'en va, avec les ajouts faits pour lui, sauf ceux déjà cochés. */
export function nettoyerFavoris(x) {
  const poses = Object.values(x.remplacements);
  const partis = x.platsFavoris.filter(p => !poses.includes(p.id)).map(p => p.id);
  return {
    ...x,
    platsFavoris: x.platsFavoris.filter(p => !partis.includes(p.id)),
    ajouts: x.ajouts.filter(j => !partis.includes(j.pour) || j.coche),
  };
}

/** Sans recette, le dîner d'origine revient. */
export function remplacer(p, rechange) {
  const id = origine(p.id);
  annulable('echange', () => {
    const remplacements = { ...X().remplacements };
    if (rechange) remplacements[id] = rechange; else delete remplacements[id];
    modifierExtras(nettoyerFavoris({ ...X(), remplacements }));
  }, () => {
    const pose = platDuSoir(id);
    return [rechange ? 'Dîner remplacé' : 'Plat d’origine remis', pose ? `${quelSoir(pose)} · ${nomCourt(pose)}` : ''];
  });
}

// ---------------------------------------------------------------- Sauter un repas, le réglage « Dîners par semaine »
/** Ces repas ont été retirés ou remis à la main : le réglage n'y touche plus. */
export const choisirMain = ids => modifierExtras({
  retiresOffice: X().retiresOffice.filter(id => !ids.includes(id)),
  choisisMain: [...new Set([...X().choisisMain, ...ids])],
});

export function basculerRetire(p) {
  const id = origine(p.id);
  if (etat.liste.retires.includes(id)) {
    majListe({ retires: etat.liste.retires.filter(r => r !== id) });
    return choisirMain([id]);
  }
  annulable('sauter', () => {
    majListe({ retires: [...etat.liste.retires, id] });
    choisirMain([id]);
  }, (avant, apres) => [`Retiré${NB}: ${minuscule(nomCourt(p))}`,
    // Courses terminées : le montant payé ne bouge plus.
    etat.liste.terminee_le ? quelSoir(p) : detailPrix(quelSoir(p), avant - apres)]);
}

export function remettreTous() {
  // Un midi sauté puis caché, option éteinte, reste sauté.
  const actifs = midisActifs().map(m => m.id);
  const caches = midisSemaine().map(m => m.id).filter(id => !actifs.includes(id));
  const remis = etat.liste.retires.filter(id => !caches.includes(id));
  majListe({ retires: etat.liste.retires.filter(id => !remis.includes(id)) });
  choisirMain(remis);
}

/** Retire d'office les derniers dîners quand la personne en veut moins que le menu.
 *  Une fois par semaine et par valeur du réglage, jamais une fois les courses terminées. */
export function appliquerDiners() {
  if (!etat.semaine || !etat.liste || etat.liste.terminee_le) return;
  const tous = diners().map(p => origine(p.id));
  const voulus = Math.min(prefs.diners ?? tous.length, tous.length);
  if (voulus === (X().dinersAppliques ?? tous.length)) return;
  const mains = etat.liste.retires.filter(id => !X().retiresOffice.includes(id));
  const office = retraitsOffice(tous, mains, [...X().choisisMain, ...X().cuisines.map(origine)], voulus);
  if ([...etat.liste.retires].sort().join() !== [...mains, ...office].sort().join()) majListe({ retires: [...mains, ...office] });
  modifierExtras({ retiresOffice: office, dinersAppliques: voulus });
}
export function reglerDiners(n) {
  regler({ diners: n >= diners().length ? null : n });
  appliquerDiners();
}

// ---------------------------------------------------------------- Assiettes, ordre, cuisiné
/** Règle les assiettes d'un seul repas. Revenu au nombre de la liste, il la suit de nouveau. */
export function reglerAssiettes(p, n) {
  const valeur = Math.min(12, Math.max(1, n));
  const a = { ...X().assiettes };
  if (valeur === etat.liste.personnes) delete a[origine(p.id)]; else a[origine(p.id)] = valeur;
  modifierExtras({ assiettes: a });
}
/** Ce que les assiettes d'un repas ajoutent à la liste (ou retirent), par rapport au nombre de la liste. */
export function ecartAssiettes(p) {
  if (assiettesAffichees(X())[p.id] == null) return 0;
  const a = { ...X().assiettes };
  delete a[origine(p.id)];
  return totauxListe().total - totauxSi({ ...X(), assiettes: a }).total;
}

export const changerPersonnes = n => majListe({ personnes: Math.min(8, Math.max(1, n)) });

/** L'ordre des dîners choisi à la main (identifiants affichés). */
export const changerOrdre = ids => modifierExtras({ ordre: ids.map(origine) });
/** L'ordre des midis montrés à l'écran. Ceux des jours pas voulus gardent leur case. */
export const changerOrdreMidis = ids => modifierExtras({ ordreMidis: replacer(midisSemaine().map(m => m.id), ids) });

/** Échange deux repas du même côté de la journée, avec le bandeau d'annulation. */
export function echanger(p, autre) {
  const midi = estMidi(p);
  const ids = (midi ? midisActifs() : diners()).map(x => x.id);
  const a = ids.indexOf(p.id);
  const b = ids.indexOf(autre.id);
  if (a < 0 || b < 0) return;
  [ids[a], ids[b]] = [ids[b], ids[a]];
  const quand = quelSoir(autre);
  annulable('echange', () => (midi ? changerOrdreMidis(ids) : changerOrdre(ids)), () => [`${nomCourt(p)} avancé`, quand]);
}

export function basculerCuisine(p) {
  const c = X().cuisines;
  modifierExtras({ cuisines: c.includes(p.id) ? c.filter(id => id !== p.id) : [...c, p.id] });
}
export const marquerCuisine = p => { if (!estCuisine(p)) basculerCuisine(p); };

/** avis : bof, bien, adore ; temps : court, juste, long */
export const noter = (p, avis, duree = null) => modifierExtras({ notes: { ...X().notes, [p.id]: { avis, ...(duree ? { duree } : {}) } } });
export const noteDe = p => X().notes[p.id] || null;

// ---------------------------------------------------------------- Repas du midi
/** Ce que les midis des jours voulus ajoutent à la liste, avec les réglages du moment. */
export function ajoutMidis() {
  const gardes = midisVoulus().filter(p => !etat.liste.retires.includes(p.id));
  const total = midis => totauxSi(X(), etat.liste.retires, midis).total;
  return { nombre: gardes.length, rapides: gardes.every(p => p.minutes && p.minutes <= 30), montant: total(gardes) - total([]) };
}

/** L'option s'applique tout de suite. L'éteindre ne perd rien : midis sautés, cuisinés et notés restent dans les extras. */
export const reglerMidis = actifs => { regler({ midis: actifs }); listeChangee(); };

/** Ajoute ou retire un jour de midi. Le dernier ne se retire pas ; tous choisis, il n'y a plus rien à garder. */
export function basculerJourMidi(jour) {
  const n = numeroDuJour(jour);
  const cases = midisSemaine().map(m => numeroDuJour(m.jour));
  let jours = prefs.joursMidis || cases;
  if (jours.includes(n)) {
    if (cases.filter(j => jours.includes(j)).length < 2) return;
    jours = jours.filter(j => j !== n);
  } else jours = [...jours, n];
  regler({ joursMidis: cases.every(j => jours.includes(j)) ? null : jours });
}

/** La carte « Et le midi ? » : option éteinte, des midis à proposer, et pas déjà refusée deux fois. */
export function midisAProposer() {
  if (prefs.midis || etat.liste.terminee_le || X().plusTardMidis || prefs.refusMidis >= 2) return [];
  return midisVoulus().filter(p => !etat.liste.retires.includes(p.id));
}

/** Le bouton du menu : l'option s'allume, et « Annuler » l'éteint. */
export function ajouterMidis() {
  const { nombre, montant } = ajoutMidis();
  regler({ midis: true });
  proposer({
    texte: 'Midis ajoutés', symbole: 'soleil',
    detail: `${pluriel(nombre, 'midi')} · ${montant > 0.005 ? `+${euros(montant)}` : 'rien de plus sur ta liste'}`,
    annuler() { regler({ midis: false }); rafraichir(); },
  });
}
/** La carte se range pour la semaine. Au bout de deux semaines, elle ne revient plus. */
export function midisPlusTard() {
  if (X().plusTardMidis) return;
  modifierExtras({ plusTardMidis: true });
  regler({ refusMidis: prefs.refusMidis + 1 });
}

// ---------------------------------------------------------------- Budget
/** Ce que coûte la semaine : le montant payé une fois les courses terminées, sinon le total de la liste. */
export const coutSemaine = () => (etat.liste.terminee_le ? etat.liste.total ?? totauxListe().total : totauxListe().total);
/** De combien la semaine dépasse le budget. Rien sans budget ou si elle y tient. */
export const depassement = () => (prefs.budget && coutSemaine() - prefs.budget > 0.005 ? coutSemaine() - prefs.budget : null);

// ---------------------------------------------------------------- Ce qui se garde peu
/** Le jour des courses : celui où la liste a été terminée, sinon celui de la dernière coche. */
export function jourCourses() {
  const fin = etat.liste?.terminee_le && new Date(etat.liste.terminee_le);
  return fin && !Number.isNaN(fin.getTime()) ? moment(fin).jour : X().derniereCoche;
}
/** Deux jours après les courses. */
export const limiteFragiles = () => (jourCourses() ? lendemain(lendemain(jourCourses())) : null);
const fragile = p => fragileDe(p, indexer(etat.semaine?.contenu));
export const estCongele = p => X().congeles.includes(origine(p.id));

/** L'alerte d'un repas à cuisiner vite, posé après la limite, ni cuisiné, ni congelé, ni sauté. */
export function alerteFragile(p) {
  const limite = limiteFragiles();
  return limite && !estCuisine(p) && !estCongele(p) && !estRetire(p) && jourDe(p) > limite ? fragile(p) : null;
}

/** « Courses faites samedi. Le poisson et la viande hachée passent en premier. » Rien sans repas qui se garde peu. */
export function texteFragiles() {
  const achat = jourCourses();
  const sujets = achat ? new Set(repasGardes().map(p => fragile(p)?.sujet).filter(Boolean)) : new Set();
  if (!sujets.size) return null;
  const viande = sujets.has('boeuf') || sujets.has('viande');
  const suite = viande && sujets.has('poisson') ? 'Le poisson et la viande hachée passent en premier.'
    : viande ? 'La viande hachée passe en premier.' : 'Le poisson passe en premier.';
  return `Courses faites ${quandFait(achat)}. ${suite}`;
}

/** Le repas avec lequel échanger celui-ci pour le cuisiner à temps : le dernier possible avant la limite, sinon celui de ce soir. */
export function avancement(p) {
  const limite = limiteFragiles();
  if (!limite) return null;
  const auj = ceJour();
  const midi = estMidi(p);
  const candidats = (midi ? midisActifs() : diners())
    .filter(x => x.id !== p.id && jourDe(x) >= auj && jourDe(x) <= limite && !estPasse(x) && !estCuisine(x));
  if (candidats.length) return candidats.reduce((a, b) => (jourDe(b) > jourDe(a) ? b : a));
  return (!midi && diners().find(x => jourDe(x) === auj && !estCuisine(x) && x.id !== p.id)) || null;
}
/** « Avancer à lundi », « Avancer à demain », « Le faire ce soir » */
export function texteAvancement(vers) {
  const j = jourDe(vers);
  if (j === ceJour()) return `Le faire ce ${moitie(vers)}`;
  return j === lendemain(ceJour()) ? 'Avancer à demain' : `Avancer à ${nomDuJour(j)}`;
}

/** Le repas est congelé : son alerte disparaît. Ou l'inverse. */
export function basculerCongele(p) {
  const id = origine(p.id);
  const congele = X().congeles.includes(id);
  annulable('flocon', () => modifierExtras({ congeles: congele ? X().congeles.filter(x => x !== id) : [...X().congeles, id] }),
    () => [congele ? `${nomCourt(p)} n’est plus congelé` : `${nomCourt(p)} congelé`, quelSoir(p)]);
}

// ---------------------------------------------------------------- La semaine finie
/** Après le dernier jour, ou ce jour-là une fois tous les repas gardés cuisinés. Jamais à heure fixe. */
export function semaineFinie() {
  if (!etat.semaine) return false;
  const auj = ceJour();
  return auj > etat.semaine.fin || (auj === etat.semaine.fin && repasGardes().every(estCuisine));
}
/** « Le nouveau menu arrive jeudi », « … aujourd’hui ». Sans semaine : « Le menu arrive jeudi ». */
export function titreAttente() {
  const jour = jourCible(etat.semaine?.fin);
  const quand = jour === ceJour() ? 'aujourd’hui' : nomDuJour(jour);
  return `${etat.semaine ? 'Le nouveau menu' : 'Le menu'} arrive ${jour < ceJour() ? 'bientôt' : quand}`;
}
