// Réglages gardés dans le navigateur, et lecture ou écriture du stockage local sans jamais planter.

export function lire(cle, defaut = null) {
  try { return JSON.parse(localStorage.getItem(cle) || 'null') ?? defaut; } catch { return defaut; }
}
export function ecrire(cle, valeur) {
  try {
    if (valeur == null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(valeur));
    return true;
  } catch { return false; } // navigation privée ou stockage plein
}
export function cles(prefixe) {
  try { return Object.keys(localStorage).filter(k => k.startsWith(prefixe)); } catch { return []; }
}

const CLE = 'popote:preferences';
const VIDES = {
  personnes: 4,
  exclusions: [],
  diners: null,          // dîners voulus par semaine ; null : tous ceux du menu
  budget: null,          // budget des courses, en euros
  semaineCourte: false,  // les plats de plus de 30 minutes passent au week-end
  ordreRayons: null,     // rayons dans l'ordre du magasin ; null : l'ordre de départ
  suivis: [],            // produits suivis, par leur nom
  suivisSemaine: null,   // dernière semaine dont les promos ont été comparées aux produits suivis
  lectureVoix: false,    // le mode cuisine lit chaque étape à voix haute
  toucheVue: false,      // la personne sait qu'on avance en touchant la page
  midis: false,          // prévoir aussi les midis
  joursMidis: null,      // jours de midi voulus (0 dimanche … 6 samedi) ; null : tous
  refusMidis: 0,         // semaines où la carte « Et le midi ? » a été remise à plus tard
  signalerPrix: true,    // un prix corrigé est aussi signalé à PopoteMenu
  magasin: '',           // ville ou code postal écrit dans le dernier signalement de prix
};

export const prefs = { ...VIDES, ...lire(CLE, {}) };

/** Change des réglages et les garde. */
export function regler(patch) {
  Object.assign(prefs, patch);
  const utiles = Object.fromEntries(Object.entries(prefs).filter(([k, v]) => k in VIDES && JSON.stringify(v) !== JSON.stringify(VIDES[k])));
  ecrire(CLE, Object.keys(utiles).length ? utiles : null);
}
