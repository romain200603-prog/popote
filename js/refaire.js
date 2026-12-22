// Refaire un favori un soir de la semaine : sa recette devient un dîner du menu, et ses articles rejoignent la liste.
import { etat, majListe, modifierExtras } from './store.js';
import { indexer, base, enPromo, pct, quantite, nomCourt } from './calc.js';
import {
  diners, soirs, origine, contenu, estCuisine, estRetire, semaineFinie, totauxListe, totauxSi, nettoyerFavoris,
  annulable, platDuSoir, quelSoir, choisirMain,
} from './magasin.js';
import { articleDe, minuscule } from './mots.js';
import { contenance } from './restes.js';
import { ceJour } from './dates.js';
import { slug, pluriel, NB } from './ui.js';

/** Le plat de ce favori s'il est au menu cette semaine, refait ou non. */
export const platDuFavori = id => contenu()?.plats.find(p => p.id === id || p.id === `favori-${id}`) || null;

/** Les soirs de la semaine : { jour, origine, plat, libre, retire }. libre : ni passé, ni déjà cuisiné. */
export const soirsRefaire = () => diners().map((plat, k) => ({
  jour: soirs()[k], origine: origine(plat.id), plat, libre: soirs()[k] >= ceJour() && !estCuisine(plat), retire: estRetire(plat),
}));
export const peutRefaire = () => !!etat.semaine && !!etat.liste && !semaineFinie() && soirsRefaire().some(s => s.libre);
/** Le premier soir possible à partir de demain ; s'il n'y en a pas, ce soir. */
export function soirParDefaut() {
  const libres = soirsRefaire().filter(s => s.libre);
  return libres.find(s => s.jour > ceJour()) || libres[0] || null;
}

/** La part d'un paquet pour une quantité. Sans unité commune : un paquet entier. */
function part(q, u, a) {
  const cont = contenance(a.format) || (u === 'pièce' && /pi[eè]ce/i.test(a.format || '') ? { nombre: 1, unite: 'pièce' } : null);
  return cont?.unite === u ? q / cont.nombre : 1;
}

/** Le dîner tiré d'un favori : { plat, ajouts }. Une recette de rechange de la semaine garde ses articles et ses parts.
 *  Sinon le plat se construit depuis la copie : chaque ingrédient cherche son article par son nom, et celui
 *  qui n'en trouve pas entre dans la liste comme un ajout sans prix. */
export function favoriRefait(id, recette) {
  const c = etat.semaine.contenu;
  const rechange = (c.rechanges || []).find(p => p.id === id);
  if (rechange) return { plat: rechange, ajouts: [] };
  const b = base(c);
  const ajouts = [];
  const ingredients = (recette.ingredients || []).map(i => {
    const q = (Number(i.q) * b) / (Number(recette.personnes_base) || 4);
    const a = articleDe(i.nom, c.articles);
    if (a) return { article: a.id, nom: i.nom, q, u: i.u, part: part(q, i.u, a) };
    const n = quantite({ q, u: i.u }, etat.liste.personnes, b);
    ajouts.push({
      id: `favori-${id}-${slug(i.nom)}`, nom: i.nom, pour: `favori-${id}`,
      precision: `${i.u === 'pièce' ? pluriel(Number(n), 'pièce') : n}, pour${NB}: ${minuscule(nomCourt(recette))}`,
    });
    return { article: `sans-prix-${slug(i.nom)}`, nom: i.nom, q, u: i.u, part: 1 };
  });
  const { nom, minutes, image, photo, teinte, tags, placard, etapes } = recette;
  return { plat: { id: `favori-${id}`, jour: '', nom, minutes, image, photo, teinte, tags, placard, etapes, ingredients }, ajouts };
}

/** Les extras une fois ce dîner posé sur un soir (identifiant du dîner d'origine). */
function poser(x, f, soir) {
  const construit = f.plat.id.startsWith('favori-');
  const y = nettoyerFavoris({
    ...x, remplacements: { ...x.remplacements, [soir]: f.plat.id },
    platsFavoris: construit ? [...x.platsFavoris.filter(p => p.id !== f.plat.id), f.plat] : x.platsFavoris,
  });
  return { ...y, ajouts: [...y.ajouts, ...f.ajouts.filter(j => !y.ajouts.some(z => z.id === j.id))] };
}

/** La liste si ce dîner prenait ce soir. */
export const totauxRefaire = (f, soir) => totauxSi(poser(etat.extras, f, soir), etat.liste.retires.filter(id => id !== soir));

/** « Ce qu'il te faut » : chaque article comparé entre la liste d'aujourd'hui et celle avec ce dîner à la place de l'autre.
 *  { nom, detail, etat: 'ajoute' | 'deja' | 'sansPrix', prix, baisse } */
export function lignesRefaire(f, soir) {
  const c = etat.semaine.contenu;
  const A = indexer(c);
  const avant = totauxListe();
  const apres = totauxRefaire(f, soir);
  const n = etat.extras.assiettes[soir] ?? etat.liste.personnes;
  const paquets = (T, id) => [...T.enRayon, ...T.maison].find(l => l.a.id === id)?.k || 0;
  const prix = (T, id) => T.lignes.find(l => l.a.id === id)?.prix || 0;
  const vus = new Set();
  const lignes = [];
  for (const i of f.plat.ingredients) {
    const q = quantite(i, n, base(c));
    const a = A[i.article];
    if (!a) { lignes.push({ nom: i.nom, detail: q, etat: 'sansPrix' }); continue; }
    if (vus.has(a.id)) continue;
    vus.add(a.id);
    const plus = paquets(apres, a.id) - paquets(avant, a.id);
    lignes.push(plus > 0
      ? { nom: i.nom || a.nom, detail: plus > 1 ? `${plus} × ${a.format || ''}` : a.format || '', etat: 'ajoute', prix: prix(apres, a.id) - prix(avant, a.id), baisse: enPromo(a) ? pct(a) : null }
      : { nom: i.nom || a.nom, detail: q, etat: 'deja' });
  }
  const rang = { ajoute: 0, deja: 1, sansPrix: 2 };
  return lignes.sort((x, y) => rang[x.etat] - rang[y.etat]);
}

/** Pose le dîner sur ce soir. Un soir qui n'avait plus de dîner en retrouve un. « Annuler » remet tout. */
export function refaire(f, soir) {
  annulable('echange', () => {
    modifierExtras(poser(etat.extras, f, soir));
    if (etat.liste.retires.includes(soir)) {
      majListe({ retires: etat.liste.retires.filter(id => id !== soir) });
      choisirMain([soir]);
    }
  }, () => [f.plat.nom, quelSoir(platDuSoir(soir))]);
}
