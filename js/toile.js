// Dessiner une image à envoyer (le menu, le score, l'année), et l'envoyer. Tout se fait dans le navigateur.
import { toast } from './ui.js';

export const titre = (taille, graisse = 800) => `${graisse} ${taille}px "Bricolage Grotesque", "Arial Narrow", sans-serif`;
export const texte = (taille, graisse = 400) => `${graisse} ${taille}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
export const JAUNE = '#ffd338';
export const ENCRE = '#10231b';
export const SUR_BANDE = '#b9c6be';

/** Une image chargée, ou null. Une photo de Supabase demande l'accord du serveur (crossOrigin) pour ressortir du dessin. */
export const charger = src => new Promise(fin => {
  if (!src) return fin(null);
  const i = new Image();
  i.crossOrigin = 'anonymous';
  i.onload = () => fin(i);
  i.onerror = () => fin(null);
  i.src = src;
});

/** Un dessin de cette taille (en points), trois fois plus fin à l'arrivée. */
export async function toile(largeur, hauteur, dessiner, echelle = 3) {
  await Promise.allSettled([document.fonts.load(titre(26)), document.fonts.load(titre(20, 700))]);
  const c = document.createElement('canvas');
  c.width = Math.round(largeur * echelle);
  c.height = Math.round(hauteur * echelle);
  const x = c.getContext('2d');
  x.scale(echelle, echelle);
  x.textBaseline = 'alphabetic';
  dessiner(x);
  return c;
}

export function boite(x, gauche, haut, largeur, hauteur, rayon, couleur) {
  x.beginPath();
  x.roundRect(gauche, haut, largeur, hauteur, rayon);
  x.fillStyle = couleur;
  x.fill();
}

/** L'image d'un plat dans un carré aux coins ronds. La photo remplit ; l'illustration garde une marge, sur du blanc. */
export function vignette(x, image, gauche, haut, cote, rayon, photo) {
  x.save();
  boite(x, gauche, haut, cote, cote, rayon, '#fff');
  if (image) {
    x.clip();
    const [l, h] = [image.naturalWidth || 1, image.naturalHeight || 1];
    const k = photo ? Math.max(cote / l, cote / h) : ((cote - 6) / Math.max(l, h));
    x.drawImage(image, gauche + (cote - l * k) / 2, haut + (cote - h * k) / 2, l * k, h * k);
  }
  x.restore();
}

/** Des capitales espacées. Renvoie leur largeur. */
export function capitales(x, mots, gauche, base, espace = 0.6) {
  let ici = gauche;
  for (const lettre of mots.toUpperCase()) {
    x.fillText(lettre, ici, base);
    ici += x.measureText(lettre).width + espace;
  }
  return ici - gauche - espace;
}

/** Coupe un texte en lignes, avec la police déjà choisie. La dernière permise finit par « … » s'il en reste. */
export function couper(x, mots, largeur, maximum = 2) {
  const lignes = [];
  let ligne = '';
  for (const mot of mots.split(' ')) {
    const essai = ligne ? `${ligne} ${mot}` : mot;
    if (!ligne || x.measureText(essai).width <= largeur) { ligne = essai; continue; }
    lignes.push(ligne);
    ligne = mot;
  }
  lignes.push(ligne);
  if (lignes.length <= maximum) return lignes;
  let fin = lignes[maximum - 1];
  while (fin && x.measureText(`${fin}…`).width > largeur) fin = fin.slice(0, -1).trimEnd();
  return [...lignes.slice(0, maximum - 1), `${fin}…`];
}

/** Une étiquette de prix, un peu penchée, calée sur son bord droit. */
export function etiquette(x, mots, droite, milieu, { taille = 13, angle = -4, police = texte(taille, 700) } = {}) {
  x.save();
  x.font = police;
  const l = x.measureText(mots).width + taille * 1.1;
  const h = taille * 1.75;
  x.translate(droite - l / 2, milieu);
  x.rotate((angle * Math.PI) / 180);
  boite(x, -l / 2, -h / 2, l, h, taille * 0.55, JAUNE);
  x.fillStyle = ENCRE;
  x.textAlign = 'center';
  x.fillText(mots, 0, taille * 0.36);
  x.restore();
  return l;
}

/** L'image du dessin, prête à être envoyée comme un fichier. */
export const enFichier = (c, nom) => new Promise((fin, rate) => {
  c.toBlob(b => (b ? fin(new File([b], nom, { type: 'image/png' })) : rate(new Error('image vide'))), 'image/png');
});

// ---------------------------------------------------------------- Envoyer
/** Le navigateur sait-il ouvrir la feuille de partage de l'appareil, avec cette image ou avec du texte ? */
export const peutEnvoyer = (fichier = null) => {
  try { return !!navigator.share && (!fichier || !!navigator.canShare?.({ files: [fichier] })); } catch { return false; }
};

/** Envoie l'image, avec ses mots s'il y en a, par la feuille de partage de l'appareil.
 *  Sans elle, l'image s'enregistre ; un texte seul se copie. */
export async function envoyer({ fichier = null, mots = '', copie = 'Copié. Colle-le où tu veux.' }) {
  if (peutEnvoyer(fichier)) {
    try { return await navigator.share({ ...(fichier ? { files: [fichier] } : {}), ...(mots ? { text: mots } : {}) }); } catch (e) {
      if (e.name === 'AbortError') return undefined; // la personne a refermé la feuille de partage
    }
  }
  if (fichier) return enregistrer(fichier);
  try {
    await navigator.clipboard.writeText(mots);
    toast(copie);
  } catch { toast('Le texte n’a pas pu être copié.'); }
  return undefined;
}

function enregistrer(fichier) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichier);
  a.download = fichier.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Image enregistrée dans tes téléchargements.');
}
