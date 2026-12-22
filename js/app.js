// Démarrage du site : connexion, chargement de la semaine et navigation entre les pages.
import { supa } from './supa.js';
import { etat, reprendre, chargerSemaine, prendreSuivante, chargerListe, chargerCompte, compteGarde, definirUtilisateur, surChangement } from './store.js';
import { $, $$, esc, toast, vide, BASE, NB } from './ui.js';
import { icone } from './icones.js';
import { ceJour } from './dates.js';
import { brancher, naviguer, peutQuitter, libererQuitter } from './nav.js';
import { brancherBandeau, retirer as retirerBandeau } from './bandeau.js';
import { feuilleOuverte, fermerFeuille } from './feuille.js';
import { appliquerDiners, articlesRestants, listeChangee } from './magasin.js';
import { accorder } from './historique.js';
import { renvoyer } from './signaler.js';
import { brancherMinuteurs, enCuisson } from './minuteurs.js';

// Chaque adresse : [motif, fichier de la vue, fonction, rubrique du menu, { acces, plein }]
// plein : la page se passe de l'en-tête, des onglets et du pied (« tout »), ou seulement sur téléphone
// (« tel »), avec parfois ses propres boutons en bas (« barre »).
const ROUTES = [
  [/^\/$/, 'menu', 'menu', 'menu'],
  [/^\/recette\/([a-z0-9-]+)$/, 'recette', 'recette', 'menu', { plein: 'barre' }],
  [/^\/cuisine\/([a-z0-9-]+)$/, 'cuisine', 'cuisine', 'menu', { plein: 'tout' }],
  [/^\/organiser$/, 'organiser', 'organiser', 'menu', { plein: 'tel' }],
  [/^\/liste$/, 'liste', 'liste', 'liste'],
  [/^\/magasin$/, 'magasin', 'magasin', 'liste', { plein: 'tout' }],
  [/^\/recap$/, 'recap', 'recap', 'liste', { plein: 'tout' }],
  [/^\/restes$/, 'restes', 'restes', 'liste'],
  [/^\/rayons$/, 'rayons', 'rayons', 'liste'],
  [/^\/promos$/, 'promos', 'promos', 'promos'],
  [/^\/profil$/, 'profil', 'profil', 'profil'],
  [/^\/reglages$/, 'reglages', 'reglages', 'profil'],
  [/^\/economies$/, 'economies', 'economies', 'profil'],
  [/^\/annee$/, 'annee', 'annee', 'profil', { plein: 'tout' }],
  [/^\/semaines$/, 'semaines', 'semaines', 'profil'],
  [/^\/semaines\/([0-9a-f-]{36})$/, 'semaines', 'semaine', 'profil'],
  [/^\/semaines\/([0-9a-f-]{36})\/([a-z0-9-]+)$/, 'recette', 'recettePassee', 'profil', { plein: 'tel' }],
  [/^\/favoris$/, 'favoris', 'favoris', 'profil'],
  [/^\/favoris\/([a-z0-9-]+)$/, 'recette', 'recetteFavorite', 'profil', { plein: 'barre', acces: 'connecte' }],
  [/^\/compte$/, 'compte', 'compte', 'compte', { acces: 'connecte' }],
  [/^\/connexion$/, 'auth', 'connexion', 'compte'],
  [/^\/inscription$/, 'auth', 'inscription', 'compte'],
  [/^\/mot-de-passe-oublie$/, 'auth', 'oubli', 'compte'],
  [/^\/nouveau-mot-de-passe$/, 'auth', 'nouveauMdp', 'compte'],
  [/^\/prix$/, 'pages', 'prix', ''],
  [/^\/aide$/, 'pages', 'aide', ''],
  [/^\/mentions-legales$/, 'pages', 'mentions', ''],
  [/^\/confidentialite$/, 'pages', 'confidentialite', ''],
  [/^\/conditions$/, 'pages', 'conditions', ''],
  [/^\/admin$/, 'admin', 'semaines', 'admin', { acces: 'admin' }],
  [/^\/admin\/semaine\/([0-9a-f-]{36})$/, 'admin', 'editeur', 'admin', { acces: 'admin' }],
];

const vue = $('#vue');
let tour = 0;
let nettoyer = null;

// Couleurs de fond, délais d'animation et largeurs calculés : posés par le script, car la politique
// de sécurité du site interdit les styles écrits dans le HTML.
function habiller(racine) {
  for (const n of racine.querySelectorAll('[data-teinte],[data-delai],[data-largeur],[data-hauteur]')) {
    const { teinte, delai, largeur, hauteur } = n.dataset;
    if (teinte) n.style.background = teinte;
    if (delai) n.style.animationDelay = `${delai}ms`;
    if (largeur) n.style.width = `${largeur}%`;
    if (hauteur) n.style.height = `${hauteur}px`;
  }
}

/** Typographie française : « : », « ? », « ! » et « » » ne passent jamais seuls à la ligne. Un texte à modifier, lui, reste tel quel. */
function insecables(racine) {
  const textes = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  while (textes.nextNode()) {
    const n = textes.currentNode;
    if (n.parentElement?.tagName === 'TEXTAREA') continue;
    const net = n.data.replace(/ (?=[:;?!»%€])/g, NB).replace(/« /g, `«${NB}`);
    if (net !== n.data) n.data = net;
  }
}

new MutationObserver(tous => {
  for (const n of new Set(tous.map(m => m.target))) { habiller(n); insecables(n); }
}).observe(document.body, { childList: true, subtree: true });
insecables(document.body);

/** Chemin de la page dans le site, sans l'adresse de base : « / », « /promos », « /recette/hachis-parmentier ».
 *  GitHub Pages ajoute une barre finale (« /promos/ ») : on l'ignore. */
function routeDe(pathname) {
  if (`${pathname}/` === BASE) return '/';
  if (!pathname.startsWith(BASE)) return null;
  return `/${pathname.slice(BASE.length).replace(/\/+$/, '')}`;
}
const chemin = () => routeDe(location.pathname) ?? '/introuvable';

function trouver(chemin) {
  for (const [motif, fichier, fn, rubrique, { acces, plein } = {}] of ROUTES) {
    const m = chemin.match(motif);
    if (m) return { fichier, fn, rubrique, acces, plein, params: m.slice(1) };
  }
  return { fichier: 'pages', fn: 'introuvable', rubrique: '', params: [] };
}

/** Affiche la page de l'adresse actuelle. garder : même page redessinée, focus et défilement gardés. */
async function afficher({ garder = false } = {}) {
  const t = ++tour;
  const r = trouver(chemin());
  if (r.acces && !etat.user) {
    return naviguer(`/connexion?retour=${encodeURIComponent(chemin())}`, { remplacer: true });
  }
  let mod = null;
  try { mod = await import(`./vues/${r.fichier}.js`); } catch (e) { console.error(e); }
  if (t !== tour) return;
  const k = garder ? document.activeElement?.dataset?.k : null;
  const y = scrollY;
  nettoyer?.();
  nettoyer = null;
  if (!garder) libererQuitter();
  vue.onclick = vue.onchange = vue.oninput = vue.onsubmit = vue.onfocusout = vue.onkeydown = null;
  document.body.className = { tout: 'plein', tel: 'plein-tel', barre: 'plein-tel barre-tel' }[r.plein] || '';
  marquer(r.rubrique);
  if (!mod) {
    vue.innerHTML = vide('Cette page n’a pas pu se charger', 'Vérifie ta connexion à internet, puis réessaie.', '<button type="button" class="btn">Réessayer</button>');
    vue.onclick = e => { if (e.target.closest('.btn')) location.reload(); };
    return;
  }
  // garder : la même page redessinée ; ici : la personne est encore sur cette page.
  const ctx = { params: r.params, query: new URLSearchParams(location.search), garder, ici: () => t === tour, rerendre: () => afficher({ garder: true }) };
  const fin = await mod[r.fn](vue, ctx);
  if (typeof fin === 'function') { if (t === tour) nettoyer = fin; else fin(); }
  if (garder && t === tour) {
    scrollTo(0, y);
    if (k) vue.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  }
}

// Le défilement de chaque page visitée, pour le retrouver en revenant en arrière.
history.scrollRestoration = 'manual';
const positions = new Map();
let entree = history.state?.entree ?? 0;
let derniere = entree;

async function aller(vers, { remplacer = false } = {}) {
  if (!(await peutQuitter())) return;
  fermerFeuille();
  const adresse = BASE + vers.replace(/^\/+/, '');
  if (remplacer) history.replaceState({ entree }, '', adresse);
  else {
    positions.set(entree, scrollY);
    entree = ++derniere;
    history.pushState({ entree }, '', adresse);
  }
  await arriver();
  vue.querySelector('h1')?.focus({ preventScroll: true });
}

addEventListener('popstate', async e => {
  fermerFeuille();
  positions.set(entree, scrollY);
  entree = e.state?.entree ?? 0;
  await arriver(positions.get(entree));
});

/** Affiche la page où l'on arrive. Si un nouveau menu attendait qu'on en ait fini avec l'ancien, il prend sa place. */
async function arriver(y = 0) {
  const nouveau = !surLeMenu() && prendreSuivante();
  if (nouveau) {
    toast(NOUVEAU);
    // Avec un compte, la liste gardée sur le compte passe d'abord : la compléter avant de l'avoir lue l'effacerait.
    if (!etat.user) mettreAJour();
  }
  await afficher();
  scrollTo(0, nouveau ? 0 : y);
  if (nouveau && etat.user) suivre(async () => { await chargerListe(); mettreAJour(); });
}

function marquer(rubrique) {
  for (const a of $$('[data-nav]')) {
    if (a.dataset.nav === rubrique) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

function majEntete() {
  const l = $('#lien-compte');
  if (etat.user) {
    l.href = 'compte';
    l.innerHTML = `${icone('profil', 18)}<span>${esc(etat.profil?.prenom || 'Mon compte')}</span>`;
  } else {
    l.href = 'connexion';
    l.textContent = 'Connexion';
  }
  for (const a of $$('[data-admin]')) a.hidden = !etat.admin;
}

/** La pastille de l'onglet Courses : ce qu'il reste à acheter. */
function majPastille() {
  const n = articlesRestants();
  for (const p of $$('[data-reste]')) { p.textContent = n; p.hidden = !n; }
}

// Les liens internes changent de page sans recharger le site.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.target || a.hasAttribute('download')) return;
  // « Retour » : la page d'où l'on vient, si elle est du site.
  if ('retour' in a.dataset && entree > 0) { e.preventDefault(); history.back(); return; }
  // Ancre de la page (lien d'évitement) : avec la balise <base>, le navigateur changerait de page.
  const brut = a.getAttribute('href');
  if (brut.startsWith('#')) {
    e.preventDefault();
    document.getElementById(brut.slice(1))?.focus();
    return;
  }
  const url = new URL(a.href);
  if (url.origin !== location.origin) return;
  const route = routeDe(url.pathname);
  if (!route || /^\/(img|assets|js)\//.test(route)) return;
  e.preventDefault();
  naviguer(route + url.search);
});

// ---------------------------------------------------------------- Rester à jour
const PERIME = 10 * 60 * 1000;
let charge = { quand: 0, jour: '' }; // quand : 0, rien n'est encore chargé ; 1, à relire dès que possible

/** Ce qui suit un chargement : le réglage « Dîners par semaine », la semaine terminée dans l'historique,
 *  et les prix signalés qui attendaient le réseau. */
const mettreAJour = () => { appliquerDiners(); accorder(); renvoyer(); };

/** Lit la semaine sur le réseau. Sans réponse, celle de l'appareil reste affichée et sera relue dès que possible. */
async function lireSemaine() {
  charge = { quand: Date.now(), jour: ceJour() };
  try {
    if (!(await chargerSemaine(auMilieu))) charge.quand = 1;
  } catch (e) {
    console.error(e);
    etat.erreurSemaine = !etat.semaine;
    charge.quand = 1;
  }
}

/** La semaine, la liste et le compte. */
async function charger() {
  await lireSemaine();
  await Promise.allSettled([chargerListe(), chargerCompte()]);
  mettreAJour();
}

/** Tout ce que les pages montrent : dit si une relecture a changé quelque chose. */
const photo = () => JSON.stringify([etat.semaine, etat.liste, etat.extras, etat.user?.id, etat.profil, etat.admin, [...etat.favoris], etat.economies, charge.jour]);

// La personne a touché la page depuis qu'elle l'a ouverte, ou depuis qu'elle y est revenue après une longue absence.
let touchee = false;
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touchee = true; }, { capture: true });
const enAdmin = () => chemin().startsWith('/admin');
const dansUnChamp = () => !!document.activeElement?.matches?.('input:not([type=checkbox]), textarea, select');
/** La personne est au milieu de quelque chose : une feuille ouverte, un champ, le magasin, la cuisine, l'admin. */
const occupe = () => touchee && (feuilleOuverte() || $('#dialogue').open || document.body.className === 'plein' || enAdmin() || dansUnChamp());

/** Les pages qui n'ont de sens qu'avec le menu affiché : un autre menu attend qu'on les quitte. */
const surLeMenu = () => /^\/(recette|cuisine|magasin|recap)(\/|$)/.test(chemin());
const auMilieu = () => occupe() || (touchee && surLeMenu());
const NOUVEAU = 'Le nouveau menu est arrivé.';

let relecture = null;
/** Relit sans bruit, puis redessine la page si quelque chose a changé et que la personne ne fait rien d'autre.
 *  retour : la personne revient sur la page ; un nouveau menu ferme alors ce qui montrait l'ancien. */
async function suivre(lecture, { retour = false } = {}) {
  const avant = photo();
  const semaine = etat.semaine?.id;
  relecture = lecture();
  try { await relecture; } finally { relecture = null; }
  majEntete();
  if (retour && semaine && etat.semaine?.id !== semaine) return nouveauMenu();
  if (photo() === avant || occupe()) return;
  retirerBandeau();
  await afficher({ garder: true });
}

async function nouveauMenu() {
  fermerFeuille();
  if ($('#dialogue').open) $('#dialogue').close('non');
  retirerBandeau();
  if (surLeMenu()) { toast(NOUVEAU); return aller('/'); }
  await afficher();
  scrollTo(0, 0);
}

/** La page revient au premier plan, ou le réseau revient : un nouveau menu a pu paraître, ou le jour changer. */
function relire() {
  if (document.visibilityState !== 'visible' || relecture || !charge.quand) return;
  if (Date.now() - charge.quand < PERIME && charge.jour === ceJour()) return;
  suivre(charger, { retour: true });
}

let partie = 0; // quand la page a quitté l'écran
/** Après une longue absence, plus rien n'est en cours, sauf un plat qui cuit, un champ à moitié rempli ou une semaine à saisir. */
function revenir() {
  if (partie && Date.now() - partie > PERIME && !enCuisson() && !dansUnChamp() && !enAdmin()) touchee = false;
  partie = 0;
  relire();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') partie = Date.now(); else revenir(); });
addEventListener('pageshow', e => { if (e.persisted) revenir(); });
addEventListener('online', relire);
// Une page laissée allumée passe minuit : « ce soir » n'est plus le même.
setInterval(() => { if (charge.jour !== ceJour()) relire(); }, 60 * 1000);
// La liste ou les réglages ont changé dans un autre onglet : on relira en revenant ici.
addEventListener('storage', e => { if (e.key?.startsWith('popote:')) charge.quand = 1; });

// ---------------------------------------------------------------- Démarrage
async function demarrer() {
  brancher(aller, () => afficher({ garder: true }));
  brancherBandeau();
  brancherMinuteurs();
  surChangement(() => { listeChangee(); majPastille(); });
  // Retour d'un lien reçu par e-mail : confirmation d'inscription, nouveau mot de passe, ou lien expiré.
  const h = new URLSearchParams(location.hash.slice(1));
  const lien = { type: h.get('type'), erreur: h.get('error_description') };

  let premier = true;
  const pret = new Promise(resoudre => {
    supa.auth.onAuthStateChange((evenement, session) => {
      // On sort du rappel avant d'appeler Supabase, comme le recommande sa documentation.
      setTimeout(async () => {
        let change = false;
        // Sans réseau, Supabase ne peut pas renouveler la connexion et annonce « personne », alors qu'elle est toujours
        // gardée sur l'appareil : l'affichage ne bouge pas, et elle repartira avec le réseau.
        if (session || !compteGarde()) {
          try { change = await definirUtilisateur(session?.user || null); } catch (e) { console.error(e); }
        }
        majEntete();
        if (premier) { premier = false; resoudre(); return; }
        if (evenement === 'PASSWORD_RECOVERY') return naviguer('/nouveau-mot-de-passe', { remplacer: true });
        if (change) { mettreAJour(); afficher({ garder: true }); }
      }, 0);
    });
  });

  // La semaine et la connexion se chargent ensemble ; la liste attend les deux.
  const premiereLecture = async () => {
    await Promise.all([lireSemaine(), pret]);
    if (etat.semaine) await chargerListe().catch(console.error);
    mettreAJour();
    majPastille();
  };
  // Déjà venu : la page s'ouvre tout de suite avec ce que l'appareil a gardé, et le réseau la met à jour.
  if (!lien.type && !lien.erreur && reprendre()) {
    majEntete();
    return suivre(async () => {
      const lecture = premiereLecture();
      await afficher();
      await lecture;
    });
  }
  await premiereLecture();

  if (lien.type || lien.erreur) history.replaceState({ entree }, '', location.pathname + location.search);
  if (lien.erreur) {
    toast('Ce lien a déjà servi ou a expiré. Tu peux te connecter, ou en demander un nouveau.', 8000);
    return aller('/connexion', { remplacer: true });
  }
  if (lien.type === 'recovery') return aller('/nouveau-mot-de-passe', { remplacer: true });
  if (lien.type === 'signup' && etat.user) toast('Ton adresse est confirmée. Bienvenue sur PopoteMenu !');
  await afficher();
}

// Une copie du site reste dans le navigateur, pour l'ouvrir sans réseau (sw.js). Pas en mode « économie de données ».
if (navigator.serviceWorker && !navigator.connection?.saveData) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(e => console.warn('Pas de copie hors ligne', e)));
}

demarrer();
