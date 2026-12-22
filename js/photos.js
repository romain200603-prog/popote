// Photos des plats. Dans l'ordre : la photo envoyée depuis l'admin, la photo du site, l'illustration.
// Provenance et licences des photos du site : page « Mentions légales ».
import { esc, image } from './ui.js';

const PHOTOS = {
  'penne-saumon-poireaux': 'penne',
  'poulet-roti-carottes-pdt': 'poulet',
  'hachis-parmentier': 'hachis',
  'quiche-poireaux-lardons': 'quiche',
  'riz-saute-oeufs-brocoli': 'riz',
  'spaghetti-bolognaise': 'bolo',
  'curry-poulet-riz': 'curry',
  'tortilla-pommes-de-terre': 'tortilla',
  'omelette-champignons': 'omelette',
  'veloute-carottes': 'veloute',
  'salade-riz-oeufs': 'salade-riz',
  'penne-tomate-emmental': 'penne-tomate',
  'spaghetti-carbonara': 'carbonara',
};

const idRecette = id => String(id || '').replace(/^favori-/, '');

/** Adresse de la photo d'un plat, ou null s'il n'en a pas. grande : pour une bannière, sinon pour une vignette. */
export function adressePhoto(p, grande = false) {
  if (p?.photo) return p.photo;
  const nom = PHOTOS[idRecette(p?.id)];
  return nom ? `img/photos/${nom}${grande ? '' : '-carre'}.webp` : null;
}

/** L'image d'un plat, pour une vignette ou une bannière. Si la photo ne se charge pas, l'illustration prend sa place. */
export function imagePlat(p, { grande = false, prioritaire = false, classe = '' } = {}) {
  const src = adressePhoto(p, grande);
  const ph = classe ? `ph ${classe}` : 'ph';
  const secours = esc(image(p?.image));
  const teinte = esc(p?.teinte || '#F2F4EF');
  if (!src) return `<span class="${ph} illu" data-teinte="${teinte}"><img src="${secours}" alt="" width="400" height="400"></span>`;
  const [w, h] = grande ? [1200, 800] : [360, 360];
  return `<span class="${ph}" data-teinte="${teinte}"><img src="${esc(src)}" data-secours="${secours}" alt="" width="${w}" height="${h}" decoding="async"${prioritaire ? ' fetchpriority="high"' : ' loading="lazy"'}></span>`;
}

// Une photo introuvable : l'illustration, sur la couleur du plat.
document.addEventListener('error', e => {
  const i = e.target;
  if (i?.tagName !== 'IMG' || !i.dataset.secours) return;
  i.src = i.dataset.secours;
  delete i.dataset.secours;
  i.closest('.ph')?.classList.add('illu');
}, true);
