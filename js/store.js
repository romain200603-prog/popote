// État partagé du site et accès aux données Supabase.
import { supa } from './supa.js';
import { aujourdhui, toast } from './ui.js';
import { indexer, base } from './calc.js';

export const etat = {
  user: null,         // compte connecté (Supabase Auth)
  profil: null,       // { prenom, personnes, exclusions }
  admin: false,
  semaine: null,      // { id, enseigne, debut, fin, statut, contenu }
  erreurSemaine: false,
  liste: null,        // { personnes, coches, retires, terminee_le, total, economie }
  favoris: new Map(), // recette_id → copie de la recette
};

// ---------------------------------------------------------------- Semaine
const COLS = 'id, enseigne, debut, fin, statut, contenu';

/** La semaine en cours ou la prochaine ; à défaut, la dernière publiée. */
export async function chargerSemaine() {
  let r = await supa.from('semaines').select(COLS).eq('statut', 'publiee')
    .gte('fin', aujourdhui()).order('debut', { ascending: true }).limit(1);
  if (!r.error && !r.data.length) {
    r = await supa.from('semaines').select(COLS).eq('statut', 'publiee').order('debut', { ascending: false }).limit(1);
  }
  if (r.error) throw r.error;
  etat.semaine = r.data[0] || null;
  etat.erreurSemaine = false;
}

// ---------------------------------------------------------------- Liste de courses
// Connecté : la liste vit sur le compte. Sinon : sur cet appareil (localStorage).
const cle = id => `popote:liste:${id}`;
function lireLocal(id) {
  try { return JSON.parse(localStorage.getItem(cle(id)) || 'null'); } catch { return null; }
}
function ecrireLocal(id, l) {
  try { localStorage.setItem(cle(id), JSON.stringify({ personnes: l.personnes, coches: l.coches, retires: l.retires })); } catch { /* stockage indisponible */ }
}
const neuve = n => ({ personnes: n, coches: {}, retires: [], terminee_le: null, total: null, economie: null });

export async function chargerListe() {
  const s = etat.semaine;
  if (!s) { etat.liste = null; return; }
  const locale = lireLocal(s.id);
  if (!etat.user) {
    etat.liste = { ...neuve(base(s.contenu)), ...(locale || {}) };
    return;
  }
  const { data, error } = await supa.from('listes')
    .select('personnes, coches, retires, terminee_le, total, economie').eq('semaine_id', s.id).maybeSingle();
  if (error) throw error;
  if (data) {
    etat.liste = { ...neuve(4), ...data, coches: data.coches || {}, retires: data.retires || [] };
  } else {
    // Première visite connectée pour cette semaine : on reprend ce qui a été fait sur l'appareil.
    etat.liste = { ...neuve(etat.profil?.personnes || base(s.contenu)), ...(locale || {}) };
    await sauverListe();
  }
}

let minuteur = null;
/** Modifie la liste ; l'enregistrement sur le compte part une demi-seconde après. */
export function majListe(patch) {
  Object.assign(etat.liste, patch);
  if (!etat.user) { ecrireLocal(etat.semaine.id, etat.liste); return; }
  clearTimeout(minuteur);
  minuteur = setTimeout(() => sauverListe().catch(() => toast('Liste non enregistrée : vérifie ta connexion.')), 500);
}

export async function sauverListe() {
  clearTimeout(minuteur);
  if (!etat.user || !etat.semaine || !etat.liste) return;
  const L = etat.liste;
  const { error } = await supa.from('listes').upsert({
    user_id: etat.user.id, semaine_id: etat.semaine.id, personnes: L.personnes, coches: L.coches,
    retires: L.retires, terminee_le: L.terminee_le, total: L.total, economie: L.economie,
  }, { onConflict: 'user_id,semaine_id' });
  if (error) throw error;
}

// ---------------------------------------------------------------- Compte
export async function chargerCompte() {
  if (!etat.user) { etat.profil = null; etat.admin = false; etat.favoris = new Map(); return; }
  const id = etat.user.id;
  const [p, a, f] = await Promise.all([
    supa.from('profils').select('prenom, personnes, exclusions').eq('id', id).maybeSingle(),
    supa.from('admins').select('user_id').eq('user_id', id).maybeSingle(),
    supa.from('favoris').select('recette_id, recette, created_at').order('created_at', { ascending: false }),
  ]);
  etat.profil = p.data || { prenom: etat.user.user_metadata?.prenom || null, personnes: 4, exclusions: [] };
  etat.profil.exclusions ||= [];
  etat.admin = !!a.data;
  etat.favoris = new Map((f.data || []).map(x => [x.recette_id, x.recette]));
}

/** À appeler quand la personne se connecte ou se déconnecte. Renvoie true si le compte a changé.
 *  Deux appels pour le même compte (la page de connexion et le signal de Supabase) partagent le même chargement. */
let chargement = { id: undefined, promesse: Promise.resolve() };
export async function definirUtilisateur(user) {
  const id = user?.id || null;
  etat.user = user || null;
  if (chargement.id === id) { await chargement.promesse; return false; }
  const promesse = (async () => { await chargerCompte(); await chargerListe(); })();
  chargement = { id, promesse };
  await promesse;
  return true;
}

export async function sauverProfil(p) {
  const { error } = await supa.from('profils').upsert({ id: etat.user.id, ...p });
  if (error) throw error;
  Object.assign(etat.profil, p);
}

// ---------------------------------------------------------------- Favoris
/** Copie d'un plat pour les favoris : sans les prix, qui changent chaque semaine. */
export function copieRecette(c, p) {
  const A = indexer(c);
  return {
    id: p.id, nom: p.nom, minutes: p.minutes, image: p.image, teinte: p.teinte, tags: p.tags || [],
    personnes_base: base(c), placard: p.placard || [], etapes: p.etapes || [],
    ingredients: (p.ingredients || []).map(i => ({ nom: i.nom || A[i.article]?.nom || '', q: i.q, u: i.u })),
  };
}

/** Ajoute ou retire un favori. Renvoie true s'il est maintenant dans les favoris. */
export async function basculerFavori(c, p) {
  if (etat.favoris.has(p.id)) {
    const { error } = await supa.from('favoris').delete().eq('user_id', etat.user.id).eq('recette_id', p.id);
    if (error) throw error;
    etat.favoris.delete(p.id);
    return false;
  }
  const recette = copieRecette(c, p);
  const { error } = await supa.from('favoris').insert({ user_id: etat.user.id, recette_id: p.id, recette });
  if (error) throw error;
  etat.favoris = new Map([[p.id, recette], ...etat.favoris]);
  return true;
}

// ---------------------------------------------------------------- Économies
export async function chargerEconomies() {
  const { data, error } = await supa.from('listes')
    .select('semaine_id, personnes, total, economie, terminee_le, semaines(debut, fin)')
    .not('terminee_le', 'is', null).order('terminee_le', { ascending: false });
  if (error) throw error;
  return data || [];
}
