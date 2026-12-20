// Démarrage du site : connexion, chargement de la semaine et navigation entre les pages.
import { supa } from './supa.js';
import { etat, chargerSemaine, chargerListe, definirUtilisateur } from './store.js';
import { $, $$, esc, toast, ICO, BASE } from './ui.js';
import { brancher, naviguer, peutQuitter, libererQuitter } from './nav.js';

// Chaque adresse : [motif, module de la vue, fonction à appeler, rubrique du menu, réservé]
const ROUTES = [
  [/^\/$/, () => import('./vues/menu.js'), 'menu', 'menu'],
  [/^\/promos$/, () => import('./vues/promos.js'), 'promos', 'promos'],
  [/^\/recette\/([a-z0-9-]+)$/, () => import('./vues/recette.js'), 'recette', 'menu'],
  [/^\/liste$/, () => import('./vues/liste.js'), 'liste', 'liste'],
  [/^\/favoris$/, () => import('./vues/favoris.js'), 'favoris', 'favoris'],
  [/^\/compte$/, () => import('./vues/compte.js'), 'compte', 'compte', 'connecte'],
  [/^\/economies$/, () => import('./vues/economies.js'), 'economies', 'compte', 'connecte'],
  [/^\/connexion$/, () => import('./vues/auth.js'), 'connexion', 'compte'],
  [/^\/inscription$/, () => import('./vues/auth.js'), 'inscription', 'compte'],
  [/^\/mot-de-passe-oublie$/, () => import('./vues/auth.js'), 'oubli', 'compte'],
  [/^\/nouveau-mot-de-passe$/, () => import('./vues/auth.js'), 'nouveauMdp', 'compte'],
  [/^\/prix$/, () => import('./vues/pages.js'), 'prix', ''],
  [/^\/mentions-legales$/, () => import('./vues/pages.js'), 'mentions', ''],
  [/^\/confidentialite$/, () => import('./vues/pages.js'), 'confidentialite', ''],
  [/^\/conditions$/, () => import('./vues/pages.js'), 'conditions', ''],
  [/^\/admin$/, () => import('./vues/admin.js'), 'semaines', 'admin', 'admin'],
  [/^\/admin\/semaine\/([0-9a-f-]{36})$/, () => import('./vues/admin.js'), 'editeur', 'admin', 'admin'],
];

const vue = $('#vue');
let tour = 0;
let nettoyer = null;

// Couleurs de fond, délais d'animation et largeurs calculés : posés par le script, car la politique
// de sécurité du site interdit les styles écrits dans le HTML.
new MutationObserver(() => {
  for (const n of vue.querySelectorAll('[data-teinte],[data-delai],[data-largeur]')) {
    if (n.dataset.teinte) n.style.background = n.dataset.teinte;
    if (n.dataset.delai) n.style.animationDelay = `${n.dataset.delai}ms`;
    if (n.dataset.largeur) n.style.width = `${n.dataset.largeur}%`;
  }
}).observe(vue, { childList: true, subtree: true });

/** Chemin de la page dans le site, sans l'adresse de base : « / », « /promos », « /recette/hachis-parmentier ».
 *  GitHub Pages ajoute une barre finale (« /promos/ ») : on l'ignore. */
function routeDe(pathname) {
  if (`${pathname}/` === BASE) return '/';
  if (!pathname.startsWith(BASE)) return null;
  return `/${pathname.slice(BASE.length).replace(/\/+$/, '')}`;
}
const chemin = () => routeDe(location.pathname) ?? '/introuvable';

function trouver(chemin) {
  for (const [motif, charger, fn, rubrique, acces] of ROUTES) {
    const m = chemin.match(motif);
    if (m) return { charger, fn, rubrique, acces, params: m.slice(1) };
  }
  return { charger: () => import('./vues/pages.js'), fn: 'introuvable', rubrique: '', params: [] };
}

/** Affiche la page de l'adresse actuelle. garder = même page redessinée (focus et défilement gardés). */
async function afficher({ garder = false } = {}) {
  const t = ++tour;
  const r = trouver(chemin());
  if (r.acces && !etat.user) {
    return naviguer(`/connexion?retour=${encodeURIComponent(chemin())}`, { remplacer: true });
  }
  const mod = await r.charger();
  if (t !== tour) return;
  const k = garder ? document.activeElement?.dataset?.k : null;
  const y = scrollY;
  nettoyer?.();
  nettoyer = null;
  if (!garder) libererQuitter();
  vue.onclick = vue.onchange = vue.oninput = vue.onsubmit = vue.onfocusout = null;
  marquer(r.rubrique);
  const ctx = { params: r.params, query: new URLSearchParams(location.search), rerendre: () => afficher({ garder: true }) };
  const fin = await mod[r.fn](vue, ctx);
  if (typeof fin === 'function') nettoyer = fin;
  if (garder) {
    scrollTo(0, y);
    if (k) vue.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  }
}

async function aller(chemin, { remplacer = false } = {}) {
  if (!(await peutQuitter())) return;
  history[remplacer ? 'replaceState' : 'pushState'](null, '', BASE + chemin.replace(/^\/+/, ''));
  await afficher();
  scrollTo(0, 0);
  vue.querySelector('h1')?.focus({ preventScroll: true });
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
    l.innerHTML = `${ICO.profil}<span>${esc(etat.profil?.prenom || 'Mon compte')}</span>`;
  } else {
    l.href = 'connexion';
    l.textContent = 'Connexion';
  }
  for (const a of $$('[data-admin]')) a.hidden = !etat.admin;
}

// Les liens internes changent de page sans recharger le site.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.target || a.hasAttribute('download')) return;
  // Ancre de la page (lien d'évitement) : avec la balise <base>, le navigateur changerait de page.
  const brut = a.getAttribute('href');
  if (brut.startsWith('#')) {
    e.preventDefault();
    document.getElementById(brut.slice(1))?.focus();
    return;
  }
  const url = new URL(a.href);
  const route = url.origin === location.origin ? routeDe(url.pathname) : null;
  if (!route || /^\/(img|assets|js)\//.test(route)) return;
  e.preventDefault();
  naviguer(route + url.search);
});

addEventListener('popstate', async () => {
  await afficher();
  scrollTo(0, 0);
});

async function demarrer() {
  brancher(aller);
  // Retour d'un lien reçu par e-mail : confirmation d'inscription, nouveau mot de passe, ou lien expiré.
  const h = new URLSearchParams(location.hash.slice(1));
  const lien = { type: h.get('type'), erreur: h.get('error_description') };

  let premier = true;
  const pret = new Promise(resoudre => {
    supa.auth.onAuthStateChange((evenement, session) => {
      // On sort du rappel avant d'appeler Supabase, comme le recommande sa documentation.
      setTimeout(async () => {
        let change = false;
        try { change = await definirUtilisateur(session?.user || null); } catch (e) { console.error(e); }
        majEntete();
        if (premier) { premier = false; resoudre(); return; }
        if (evenement === 'PASSWORD_RECOVERY') return naviguer('/nouveau-mot-de-passe', { remplacer: true });
        if (change) afficher({ garder: true });
      }, 0);
    });
  });

  try { await chargerSemaine(); } catch (e) { console.error(e); etat.erreurSemaine = true; }
  await pret;
  if (!etat.liste && etat.semaine) await chargerListe().catch(console.error);

  if (lien.type || lien.erreur) history.replaceState(null, '', location.pathname + location.search);
  if (lien.erreur) {
    toast('Ce lien a expiré ou a déjà servi. Demande-en un nouveau.');
    return aller('/connexion', { remplacer: true });
  }
  if (lien.type === 'recovery') return aller('/nouveau-mot-de-passe', { remplacer: true });
  if (lien.type === 'signup' && etat.user) toast('Ton adresse est confirmée. Bienvenue sur PopoteMenu !');
  await afficher();
}

demarrer();
