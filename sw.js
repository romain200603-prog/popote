// Le site sans réseau. Fabriqué par outils/pages.py : ne pas modifier à la main.
// À la première visite, le navigateur garde une copie du site. Ensuite le réseau passe toujours en premier :
// la copie ne sert que s'il manque ou s'il traîne, au fond du magasin par exemple.
const BASE = '/popote/';
const CACHE = 'popote-d346fc393929'; // change avec les fichiers : chaque version du site a sa copie, complète
const FICHIERS = [
  "",
  "manifest.webmanifest",
  "js/annee.js",
  "js/app.js",
  "js/bandeau.js",
  "js/budget.js",
  "js/calc.js",
  "js/config.js",
  "js/courses.js",
  "js/dates.js",
  "js/eveil.js",
  "js/externe/supabase.js",
  "js/favori.js",
  "js/feuille.js",
  "js/feuilles/article.js",
  "js/feuilles/budget.js",
  "js/feuilles/note.js",
  "js/feuilles/partage.js",
  "js/feuilles/refaire.js",
  "js/feuilles/remplacer.js",
  "js/feuilles/repas.js",
  "js/feuilles/suivre.js",
  "js/feuilles/total.js",
  "js/glisser.js",
  "js/historique.js",
  "js/icones.js",
  "js/magasin.js",
  "js/minuteurs.js",
  "js/mots.js",
  "js/nav.js",
  "js/partage.js",
  "js/photos.js",
  "js/pieces.js",
  "js/prefs.js",
  "js/refaire.js",
  "js/restes.js",
  "js/saisons.js",
  "js/score.js",
  "js/signaler.js",
  "js/store.js",
  "js/supa.js",
  "js/toile.js",
  "js/ui.js",
  "js/voix.js",
  "js/vues/annee.js",
  "js/vues/attente.js",
  "js/vues/auth.js",
  "js/vues/compte.js",
  "js/vues/cuisine.js",
  "js/vues/economies.js",
  "js/vues/favoris.js",
  "js/vues/liste.js",
  "js/vues/magasin.js",
  "js/vues/menu.js",
  "js/vues/organiser.js",
  "js/vues/pages.js",
  "js/vues/profil.js",
  "js/vues/promos.js",
  "js/vues/rayons.js",
  "js/vues/recap.js",
  "js/vues/recette.js",
  "js/vues/reglages.js",
  "js/vues/restes.js",
  "js/vues/semaines.js",
  "assets/styles.css",
  "assets/polices/bricolage-grotesque.woff2",
  "img/favicon.svg",
  "img/plats/assiette.svg",
  "img/plats/bolo.svg",
  "img/plats/carbonara.svg",
  "img/plats/curry.svg",
  "img/plats/hachis.svg",
  "img/plats/omelette.svg",
  "img/plats/penne-tomate.svg",
  "img/plats/penne.svg",
  "img/plats/poulet.svg",
  "img/plats/quiche.svg",
  "img/plats/riz.svg",
  "img/plats/salade-riz.svg",
  "img/plats/tortilla.svg",
  "img/plats/veloute.svg",
  "img/photos/bolo-carre.webp",
  "img/photos/carbonara-carre.webp",
  "img/photos/curry-carre.webp",
  "img/photos/hachis-carre.webp",
  "img/photos/omelette-carre.webp",
  "img/photos/penne-carre.webp",
  "img/photos/penne-tomate-carre.webp",
  "img/photos/poulet-carre.webp",
  "img/photos/quiche-carre.webp",
  "img/photos/riz-carre.webp",
  "img/photos/salade-riz-carre.webp",
  "img/photos/tortilla-carre.webp",
  "img/photos/veloute-carre.webp"
];
const PATIENCE = 3000; // au-delà, la copie (en millisecondes)

// Les photos des plats envoyées depuis l'admin : gardées une fois vues, les plus récentes seulement.
const PHOTOS = 'https://nxzrwxvvkpcciofojymg.supabase.co/storage/v1/object/public/plats/';
const CACHE_PHOTOS = 'popote-photos';
const PHOTOS_MAX = 40;

// Les pages ouvertes depuis la copie : leurs scripts en viennent aussi, pour ne pas mélanger deux versions du site.
const surCopie = new Set();

self.addEventListener('install', e => e.waitUntil((async () => {
  const copie = await caches.open(CACHE);
  await copie.addAll(FICHIERS.map(f => new Request(BASE + f, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const anciens = (await caches.keys()).filter(n => n.startsWith('popote-') && n !== CACHE && n !== CACHE_PHOTOS);
  await Promise.all(anciens.map(n => caches.delete(n)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  if (request.url.startsWith(PHOTOS)) {
    if (request.destination === 'image') e.respondWith(photo(e));
    return;
  }
  // Les données passent à côté : le site garde lui-même la dernière semaine et la liste.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  e.respondWith(request.destination === 'image' ? image(e) : fichier(e));
});

/** Une image du site ne change pas sans changer de version : la copie d'abord. Les grandes photos y entrent quand on les voit. */
async function image(e) {
  const copie = await caches.open(CACHE);
  const gardee = await copie.match(e.request);
  if (gardee) return gardee;
  const reponse = await fetch(e.request);
  if (reponse.ok) e.waitUntil(copie.put(e.request, reponse.clone()));
  return reponse;
}

/** Une photo de l'admin : chaque envoi a son adresse, la copie est donc toujours la bonne. */
async function photo(e) {
  const copie = await caches.open(CACHE_PHOTOS);
  const gardee = await copie.match(e.request.url);
  if (gardee) return gardee;
  // Demandée en « cors » : on sait alors si elle est bonne, et elle peut servir aux images à partager.
  const reponse = await fetch(e.request.url, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(e.request));
  if (reponse.ok) {
    e.waitUntil((async () => {
      await copie.put(e.request.url, reponse.clone());
      const toutes = await copie.keys();
      await Promise.all(toutes.slice(0, Math.max(0, toutes.length - PHOTOS_MAX)).map(r => copie.delete(r)));
    })());
  }
  return reponse;
}

/** Une page, un script, un style. Toutes les pages du site partagent le même HTML : hors ligne, l'accueil les sert toutes. */
async function fichier(e) {
  const { request } = e;
  const page = request.mode === 'navigate';
  const client = page ? e.resultingClientId : e.clientId;
  const garde = async () => (await caches.open(CACHE)).match(page ? BASE : request, { ignoreSearch: true });
  let reseau = null;
  if (navigator.onLine && !surCopie.has(client)) {
    reseau = page ? fetch(request) : fetch(request, { cache: 'no-cache' });
    try {
      const reponse = await Promise.race([reseau, new Promise((_, trop) => { setTimeout(trop, PATIENCE); })]);
      if (reponse.status < 500) return reponse;
    } catch { /* pas de réseau, ou trop lent : la copie */ }
  }
  const copie = await garde();
  if (!copie) return reseau ?? fetch(request);
  if (client) surCopie.add(client);
  return copie;
}
