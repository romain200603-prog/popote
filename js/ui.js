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
/** « du jeudi 17 au mercredi 23 décembre », « du lundi 28 décembre au dimanche 3 janvier » */
export const periode = (debut, fin) => {
  const memeMois = debut.slice(0, 7) === fin.slice(0, 7);
  return `du ${fmtDate(debut, { weekday: 'long', day: 'numeric', ...(memeMois ? {} : { month: 'long' }) })} au ${fmtDate(fin, { weekday: 'long', day: 'numeric', month: 'long' })}`;
};
export const gens = n => `${n}${NB}${n > 1 ? 'personnes' : 'personne'}`;
/** « 5 dîners ». Sans pluriel donné, un « s » s'ajoute. */
export const pluriel = (n, un, plusieurs = `${un}s`) => `${n}${NB}${n > 1 ? plusieurs : un}`;
/** « 2 × 500 g ». Quand le format compte déjà : « 2 lots de 2 × 130 g », « 2 × 12 » pour des œufs, « 2 pièces ». */
export function enPaquets(n, format) {
  const f = format || '';
  if (!(n > 1)) return f;
  if (!f) return `×${NB}${n}`;
  if (f.startsWith('×')) return `${n}${NB}${f}`;
  const unite = f.match(/^(?:la|le) (\p{L}+)(.*)$/u);
  if (unite) return pluriel(n, unite[1]) + unite[2];
  return f.includes('×') ? `${n}${NB}lots de ${f}` : `${n}${NB}× ${f}`;
}
/** « 4 pers. » */
export const pers = n => `${n}${NB}pers.`;
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
/** « 540 € », sans centimes. */
export const eurosRonds = x => `${entier.format(x)}${NB}€`;
/** « −10,28 € », avec un vrai signe moins */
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
