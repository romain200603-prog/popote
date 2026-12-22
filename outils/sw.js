// Le site sans réseau. Modèle de sw.js, fabriqué par outils/pages.py.
// À la première visite, le navigateur garde une copie du site. Ensuite le réseau passe toujours en premier :
// la copie ne sert que s'il manque ou s'il traîne, au fond du magasin par exemple.
const BASE = '{{BASE}}';
const CACHE = 'popote-{{VERSION}}'; // change avec les fichiers : chaque version du site a sa copie, complète
const FICHIERS = {{FICHIERS}};
const PATIENCE = 3000; // au-delà, la copie (en millisecondes)

// Les photos des plats envoyées depuis l'admin : gardées une fois vues, les plus récentes seulement.
const PHOTOS = '{{PHOTOS}}';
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
