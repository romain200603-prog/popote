// État partagé du site et accès aux données Supabase.
import { supa } from './supa.js';
import { toast } from './ui.js';
import { ceJour } from './dates.js';
import { indexer, base, EXTRAS_VIDES } from './calc.js';
import { prefs, regler, lire, ecrire, cles } from './prefs.js';

export const etat = {
  user: null,         // compte connecté (Supabase Auth)
  profil: null,       // { prenom, personnes, exclusions }
  admin: false,
  semaine: null,      // { id, enseigne, debut, fin, statut, contenu }
  erreurSemaine: false,
  liste: null,        // { personnes, coches, retires, terminee_le, total, economie }
  extras: structuredClone(EXTRAS_VIDES), // ce que la personne change dans sa semaine (calc.js)
  favoris: new Map(), // recette_id → copie de la recette
  economies: [],      // semaines terminées gardées sur le compte
};

/** Change une valeur de l'état. Une relecture qui redonne la même chose laisse l'objet en place : la page affichée s'en sert. */
const poser = (cle, valeur) => { if (JSON.stringify(etat[cle]) !== JSON.stringify(valeur)) etat[cle] = valeur; };

// Ce qui suit la liste et les extras : la pastille de l'onglet Courses, le bandeau d'annulation.
const ecouteurs = new Set();
export const surChangement = f => { ecouteurs.add(f); };
const prevenir = () => { for (const f of ecouteurs) f(); };

// ---------------------------------------------------------------- Semaine
export const COLS = 'id, enseigne, debut, fin, statut, contenu';
const CLE_SEMAINE = 'popote:semaine';

let suivante; // le menu qui attend que la personne ait fini avec celui qu'elle lit ; undefined : rien n'attend

/** La semaine en cours ou la prochaine ; à défaut, la dernière publiée. Sans réseau, celle de la dernière visite :
 *  la fonction renvoie alors false.
 *  Si attendre() dit que la personne est au milieu du menu affiché, un autre menu est mis de côté : prendreSuivante() y passe. */
export async function chargerSemaine(attendre = () => false) {
  let lue = true;
  try {
    let r = await supa.from('semaines').select(COLS).eq('statut', 'publiee')
      .gte('fin', ceJour()).order('debut', { ascending: true }).limit(1);
    if (!r.error && !r.data.length) {
      r = await supa.from('semaines').select(COLS).eq('statut', 'publiee').order('debut', { ascending: false }).limit(1);
    }
    if (r.error) throw r.error;
    const semaine = r.data[0] || null;
    const attend = !!etat.semaine && semaine?.id !== etat.semaine.id && attendre();
    suivante = attend ? semaine : undefined;
    if (!attend) {
      poser('semaine', semaine);
      ecrire(CLE_SEMAINE, etat.semaine);
    }
  } catch (e) {
    const gardee = lire(CLE_SEMAINE);
    if (!gardee?.contenu) throw e;
    poser('semaine', gardee);
    lue = false;
  }
  etat.erreurSemaine = false;
  return lue;
}

/** Passe au menu mis de côté, avec la liste que l'appareil en a. Renvoie false si rien n'attendait. */
export function prendreSuivante() {
  if (suivante === undefined) return false;
  etat.semaine = suivante;
  suivante = undefined;
  ecrire(CLE_SEMAINE, etat.semaine);
  poserListe();
  prevenir();
  return true;
}

// ---------------------------------------------------------------- Extras de la semaine
const cleExtras = id => `popote:extras:${id}`;

/** Les extras gardés pour une semaine. Un champ absent ou mal écrit prend sa valeur vide. */
export function lireExtras(id) {
  const x = structuredClone(EXTRAS_VIDES);
  const gardes = lire(cleExtras(id), {});
  for (const [k, vide] of Object.entries(x)) {
    const v = gardes[k];
    if (v == null) continue;
    if (vide === null || (typeof v === typeof vide && Array.isArray(v) === Array.isArray(vide))) x[k] = v;
  }
  return x;
}

/** Change les extras de la semaine affichée et les garde dans le navigateur. */
export function modifierExtras(patch) {
  if (!etat.semaine) return;
  Object.assign(etat.extras, patch);
  const utiles = Object.fromEntries(Object.entries(etat.extras).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(EXTRAS_VIDES[k])));
  ecrire(cleExtras(etat.semaine.id), Object.keys(utiles).length ? utiles : null);
  prevenir();
}

// ---------------------------------------------------------------- Liste de courses
// Toujours gardée sur l'appareil. Avec un compte, elle part aussi sur le compte ; tant qu'elle n'est pas arrivée
// (pas de réseau dans le magasin…), une marque reste posée et l'appareil a raison.
const cleListe = id => `popote:liste:${id}`;
const ATTENTE = 'popote:attente:';
const enAttente = id => !!lire(ATTENTE + id);
const noterAttente = (id, oui) => ecrire(ATTENTE + id, oui ? 1 : null);

const neuve = n => ({ personnes: n, coches: {}, retires: [], terminee_le: null, total: null, economie: null });
/** Les coches s'écrivent « true », comme dans l'app iPhone, qui ne lit pas autre chose. */
const cochesPropres = c => Object.fromEntries(Object.entries(c || {}).filter(([, v]) => v).map(([k]) => [k, true]));
const enListe = (l, n) => (l ? { ...neuve(n), ...l, coches: cochesPropres(l.coches), retires: Array.isArray(l.retires) ? l.retires : [] } : null);

export const lireListe = id => enListe(lire(cleListe(id)), prefs.personnes);
const ecrireListe = () => ecrire(cleListe(etat.semaine.id), etat.liste);

/** La liste et les changements que l'appareil garde pour la semaine affichée. */
function poserListe() {
  const s = etat.semaine;
  poser('extras', s ? lireExtras(s.id) : structuredClone(EXTRAS_VIDES));
  poser('liste', s && (lireListe(s.id) || neuve(prefs.personnes || base(s.contenu))));
}

export async function chargerListe() {
  const s = etat.semaine;
  poserListe();
  if (s && etat.user) {
    try {
      let distante = null;
      if (!enAttente(s.id)) {
        const { data, error } = await supa.from('listes')
          .select('personnes, coches, retires, terminee_le, total, economie').eq('semaine_id', s.id).maybeSingle();
        if (error) throw error;
        distante = data;
      }
      if (distante && !enAttente(s.id)) {
        poser('liste', enListe(distante, prefs.personnes));
        ecrireListe();
      } else {
        // Première visite connectée pour cette semaine, ou liste pas encore partie : celle de l'appareil s'enregistre.
        await envoyer(etat.liste, s.id);
      }
    } catch (e) {
      // Sans réseau, la liste de l'appareil reste affichée.
      console.warn('Liste du compte indisponible', e);
    }
    envoyerAnciennes();
  }
  prevenir();
}

async function envoyer(l, semaine) {
  const { error } = await supa.from('listes').upsert({
    user_id: etat.user.id, semaine_id: semaine, personnes: l.personnes, coches: l.coches,
    retires: l.retires, terminee_le: l.terminee_le, total: l.total, economie: l.economie,
  }, { onConflict: 'user_id,semaine_id' });
  if (error) throw error;
}

let minuteur = null;
/** Modifie la liste ; l'enregistrement sur le compte part une demi-seconde après. */
export function majListe(patch) {
  Object.assign(etat.liste, patch);
  ecrireListe();
  prevenir();
  if (!etat.user) return;
  noterAttente(etat.semaine.id, true);
  clearTimeout(minuteur);
  minuteur = setTimeout(() => sauverListe(), 500);
}

/** Envoie la liste sur le compte. discret : sans message si le réseau manque. */
export async function sauverListe({ discret = false } = {}) {
  clearTimeout(minuteur);
  minuteur = null;
  if (!etat.user || !etat.semaine || !etat.liste || !enAttente(etat.semaine.id)) return;
  const id = etat.semaine.id;
  const copie = structuredClone(etat.liste);
  try {
    await envoyer(copie, id);
    // Entre-temps, la liste a pu changer encore : la marque reste alors posée.
    if (etat.semaine?.id === id && JSON.stringify(copie) === JSON.stringify(etat.liste)) noterAttente(id, false);
  } catch (e) {
    console.warn('Liste non envoyée', e);
    if (!discret) toast('Ta liste n’a pas pu être enregistrée sur ton compte. Elle reste sur cet appareil.');
  }
}

/** Les listes des semaines passées qui n'étaient pas parties. */
async function envoyerAnciennes() {
  for (const cle of cles(ATTENTE)) {
    const id = cle.slice(ATTENTE.length);
    if (id === etat.semaine?.id || !etat.user) continue;
    const l = lireListe(id);
    try {
      if (l) await envoyer(l, id);
      noterAttente(id, false);
    } catch { /* elle repartira la prochaine fois */ }
  }
}

// La page se ferme ou le réseau revient : ce qui attend part tout de suite.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && minuteur) sauverListe({ discret: true }); });
addEventListener('online', () => sauverListe({ discret: true }));

// ---------------------------------------------------------------- Compte
// Une copie du compte reste dans le navigateur, pour l'afficher tout de suite et sans réseau. Elle part avec la déconnexion.
const CLE_COMPTE = 'popote:compte';
function garderCompte() {
  const { user, profil, admin, favoris, economies } = etat;
  if (user) ecrire(CLE_COMPTE, { id: user.id, profil, admin, favoris: [...favoris], economies });
}

/** Le compte dont la connexion est gardée sur cet appareil. */
export const compteGarde = () => lire(supa.auth.storageKey)?.user || null;

export async function chargerCompte() {
  if (!etat.user) { etat.profil = null; etat.admin = false; etat.favoris = new Map(); etat.economies = []; ecrire(CLE_COMPTE, null); return; }
  // Connexion pas renouvelée, faute de réseau : la base répondrait « rien » à la place du compte. On garde ce qu'on sait.
  if (!(await supa.auth.getSession()).data.session) return;
  const id = etat.user?.id;
  if (!id) return;
  const [p, a, f, e] = await Promise.all([
    supa.from('profils').select('prenom, personnes, exclusions, created_at, updated_at').eq('id', id).maybeSingle(),
    supa.from('admins').select('user_id').eq('user_id', id).maybeSingle(),
    supa.from('favoris').select('recette_id, recette, created_at').order('created_at', { ascending: false }),
    supa.from('listes').select('semaine_id, personnes, total, economie, terminee_le, semaines(debut, fin)').not('terminee_le', 'is', null).order('semaine_id'),
  ]);
  if (etat.user?.id !== id) return; // déconnexion pendant la lecture
  // Sans réseau, ce qu'on savait du compte reste affiché.
  const { created_at: cree, updated_at: modifie, ...profil } = p.data || {};
  if (!p.error || !etat.profil) {
    etat.profil = p.data ? profil : { prenom: etat.user.user_metadata?.prenom || null, personnes: prefs.personnes, exclusions: prefs.exclusions };
    etat.profil.exclusions ||= [];
  }
  if (cree && cree === modifie && (prefs.personnes !== profil.personnes || prefs.exclusions.length)) {
    // Compte jamais réglé : ce que la personne a choisi avant de le créer y part, au lieu d'être remplacé par les valeurs de départ.
    await sauverProfil({ personnes: prefs.personnes, exclusions: [...prefs.exclusions] }).catch(err => console.warn('Réglages pas encore sur le compte', err));
  } else if (p.data) {
    regler({ personnes: profil.personnes || 4, exclusions: etat.profil.exclusions });
  }
  if (!a.error) etat.admin = !!a.data;
  if (!f.error) etat.favoris = new Map(f.data.map(x => [x.recette_id, x.recette]));
  if (!e.error) etat.economies = e.data;
  if (![p, a, f, e].some(r => r.error)) garderCompte();
}

/** Au démarrage : la semaine, la liste et le compte tels que l'appareil les a gardés. Renvoie true s'il y a de quoi
 *  afficher la page sans attendre le réseau. */
export function reprendre() {
  const semaine = lire(CLE_SEMAINE);
  if (!semaine?.contenu || (semaine.fin < ceJour() && navigator.onLine)) return false;
  const user = compteGarde();
  if (user) {
    const compte = lire(CLE_COMPTE);
    if (compte?.id !== user.id) return false;
    Object.assign(etat, { user, profil: compte.profil, admin: compte.admin, favoris: new Map(compte.favoris), economies: compte.economies });
  }
  etat.semaine = semaine;
  poserListe();
  prevenir();
  return true;
}

/** À appeler quand la personne se connecte ou se déconnecte. Renvoie true si le compte a changé.
 *  Deux appels pour le même compte (la page de connexion et le signal de Supabase) partagent le même chargement. */
let chargement = { id: undefined, promesse: Promise.resolve() };
export async function definirUtilisateur(user) {
  const id = user?.id || null;
  etat.user = user || null;
  if (chargement.id === id) { await chargement.promesse; return false; }
  // Déconnexion : ce qui attendait pour l'ancien compte ne partira pas sur le suivant.
  if (chargement.id && !id) for (const cle of cles(ATTENTE)) ecrire(cle, null);
  const promesse = (async () => { await chargerCompte(); await chargerListe(); })();
  chargement = { id, promesse };
  await promesse;
  return true;
}

/** Enregistre les réglages du foyer : sur l'appareil, et sur le compte s'il y en a un. */
export async function sauverProfil(p) {
  const { prenom, ...foyer } = p;
  if (Object.keys(foyer).length) regler(foyer);
  if (!etat.user) return;
  Object.assign(etat.profil, p);
  const { error } = await supa.from('profils').upsert({ id: etat.user.id, prenom: etat.profil.prenom, personnes: etat.profil.personnes, exclusions: etat.profil.exclusions });
  if (error) throw error;
  garderCompte();
}

// ---------------------------------------------------------------- Favoris
/** Copie d'un plat pour les favoris : sans les prix, qui changent chaque semaine. */
export function copieRecette(c, p) {
  const A = indexer(c);
  return {
    id: idRecette(p.id), nom: p.nom, minutes: p.minutes, image: p.image, teinte: p.teinte, tags: p.tags || [],
    ...(p.photo ? { photo: p.photo } : {}),
    personnes_base: base(c), placard: p.placard || [], etapes: p.etapes || [],
    ingredients: (p.ingredients || []).map(i => ({ nom: i.nom || A[i.article]?.nom || '', q: i.q, u: i.u })),
  };
}

/** L'identifiant de la recette d'un plat : un favori refait garde celui de sa recette. */
export const idRecette = id => String(id).replace(/^favori-/, '');
export const estFavori = id => etat.favoris.has(idRecette(id));

/** Ajoute ou retire un favori. Renvoie true s'il est maintenant dans les favoris. */
export async function basculerFavori(c, p) {
  const id = idRecette(p.id);
  if (etat.favoris.has(id)) {
    await retirerFavori(id);
    return false;
  }
  await ajouterFavori(copieRecette(c, p));
  return true;
}

export async function ajouterFavori(recette, rang = 0) {
  const { error } = await supa.from('favoris').insert({ user_id: etat.user.id, recette_id: recette.id, recette });
  if (error) throw error;
  const suite = [...etat.favoris];
  suite.splice(rang, 0, [recette.id, recette]);
  etat.favoris = new Map(suite);
  garderCompte();
}

/** Retire un favori et renvoie sa copie et sa place, de quoi le remettre. */
export async function retirerFavori(id) {
  const rang = [...etat.favoris.keys()].indexOf(id);
  const recette = etat.favoris.get(id);
  const { error } = await supa.from('favoris').delete().eq('user_id', etat.user.id).eq('recette_id', id);
  if (error) throw error;
  etat.favoris.delete(id);
  garderCompte();
  return { recette, rang };
}
