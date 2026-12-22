// Petits outils d'interface partagés par toutes les vues.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const NB = '\u00a0';

// Adresse de base du site (balise <base> de la page) : « / » sur un domaine à soi, « /popote/ » sur GitHub Pages.
export const BASE = new URL(document.baseURI).pathname;
export const adresse = chemin => new URL(chemin.replace(/^\/+/, ''), document.baseURI).href;
/** Illustration d'un plat, en chemin relatif au site. */
export const image = s => String(s || 'img/plats/assiette.svg').replace(/^\/+/, '');

/** Échappe une valeur avant de l'insérer dans du HTML. */
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtEuro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const euros = x => fmtEuro.format(Number(x) || 0);
export const arrondi = x => Math.round((Number(x) || 0) * 100) / 100;

/** Lit un nombre tapé à la française (« 1,29 »). Renvoie null si vide ou invalide. */
export function nombre(v) {
  const s = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Dates : les « 2027-01-14 » sont lues en heure locale, jamais en UTC. Le jour d'aujourd'hui est celui de Paris (dates.js).
export function dateLocale(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const versISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ajouterJours = (s, n) => { const d = dateLocale(s); d.setDate(d.getDate() + n); return versISO(d); };
export const fmtDate = (s, o) => new Intl.DateTimeFormat('fr-FR', o).format(dateLocale(s));
export const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const jourLong = s => cap(fmtDate(s, { weekday: 'long', day: 'numeric', month: 'long' }));
export const periode = (debut, fin) =>
  `du ${fmtDate(debut, { weekday: 'long', day: 'numeric' })} au ${fmtDate(fin, { weekday: 'long', day: 'numeric', month: 'long' })}`;
export const gens = n => `${n}${NB}${n > 1 ? 'personnes' : 'personne'}`;
/** « 5 dîners ». Sans pluriel donné, un « s » s'ajoute. */
export const pluriel = (n, un, plusieurs = `${un}s`) => `${n}${NB}${n > 1 ? plusieurs : un}`;
/** « 4 pers. » */
export const pers = n => `${n}${NB}pers.`;
/** « −10,28 € », avec un vrai signe moins */
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
/** « 540 € », sans centimes. */
export const eurosRonds = x => `${entier.format(x)}${NB}€`;
export const moins = x => `\u2212${euros(Math.abs(x))}`;
/** « −27 % » */
export const baisse = p => `\u2212${p}${NB}%`;
/** « 1,34 € / pers. » */
export const parPersonne = x => `${euros(x)}${NB}/${NB}pers.`;

/** « Penne au saumon » → « penne-au-saumon » */
export function slug(s) {
  return String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

// Message bref en bas de l'écran
let minuteurToast = null;
export function toast(msg, duree = 3400) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => t.classList.remove('on'), duree);
}

/** Boîte de confirmation dans la page. Renvoie true si la personne confirme. */
export function confirmer({ titre, texte = '', ok = 'Confirmer', danger = false }) {
  const d = $('#dialogue');
  d.innerHTML = `<form method="dialog"><h2>${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ''}
    <div class="acts"><button class="btn sec" value="non">Annuler</button><button class="btn${danger ? ' danger' : ''}" value="oui">${esc(ok)}</button></div></form>`;
  d.returnValue = '';
  return new Promise(res => {
    d.addEventListener('close', () => res(d.returnValue === 'oui'), { once: true });
    d.showModal();
  });
}

// Icônes au trait, dessinées en SVG
const svg = (p, w = 22, extra = '') =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${p}</svg>`;
const COEUR = '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>';
export const ICO = {
  horloge: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 16),
  coeur: svg(COEUR),
  coeurPlein: svg(COEUR, 22, ' fill="currentColor"'),
  coche: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16, ' stroke-width="3"'),
  croix: svg('<path d="M6 6l12 12M18 6L6 18"/>', 20),
  alerte: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>', 17),
  menu: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>'),
  tag: svg('<path d="M3.5 12.2V5A1.5 1.5 0 0 1 5 3.5h7.2a1.5 1.5 0 0 1 1.06.44l7.3 7.3a1.5 1.5 0 0 1 0 2.12l-7.2 7.2a1.5 1.5 0 0 1-2.12 0l-7.3-7.3a1.5 1.5 0 0 1-.44-1.06z"/><circle cx="8" cy="8" r="1.3"/>'),
  panier: svg('<path d="M3.5 5h2.2l2.1 10h9.4l2.3-7.5H7"/><circle cx="10" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>'),
  profil: svg('<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>', 20),
  fleche: svg('<path d="M9 6l6 6-6 6"/>', 18),
};

/** Réglage « Pour N personnes », de 1 à 8. */
export const stepper = (n, k = 'n') =>
  `<div class="step" role="group" aria-label="Nombre de personnes"><button type="button" data-step="-1" data-k="${k}-moins" aria-label="Une personne de moins"${n <= 1 ? ' disabled' : ''}>−</button><output aria-live="polite">${gens(n)}</output><button type="button" data-step="1" data-k="${k}-plus" aria-label="Une personne de plus"${n >= 8 ? ' disabled' : ''}>+</button></div>`;

/** Page vide avec un titre, un texte et un lien éventuel. */
export const vide = (titre, texte, suite = '') =>
  `<div class="w page"><div class="vide"><h1 tabindex="-1">${esc(titre)}</h1><p class="sub">${esc(texte)}</p>${suite}</div></div>`;

/** Messages d'erreur de Supabase, en français. */
export function traduire(err) {
  const m = String(err?.message || err || '');
  const s = err?.status;
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse : clique sur le lien reçu par e-mail.';
  if (/already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cette adresse.';
  if (/password should be at least|weak password/i.test(m)) return 'Choisis un mot de passe plus long ou plus varié (8 caractères au moins).';
  if (/same password|different from the old/i.test(m)) return 'Choisis un mot de passe différent de l’ancien.';
  if (/not authorized/i.test(m)) return 'L’envoi d’e-mails n’est pas encore ouvert à cette adresse sur PopoteMenu.';
  if (/rate limit|too many/i.test(m) || s === 429) return 'Trop de tentatives d’un coup : réessaie dans quelques minutes.';
  if (/unable to validate email|invalid email|valid email/i.test(m)) return 'Cette adresse e-mail n’est pas valide.';
  if (/failed to fetch|network|load failed/i.test(m)) return 'Connexion impossible : vérifie ton accès à internet.';
  if (/session.*missing|jwt|expired/i.test(m)) return 'Ta session a expiré : reconnecte-toi.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
}
