// Rentrer dans son budget : jusqu'à trois façons de faire baisser le total, chacune avec son effet sur la liste.
import { etat } from './store.js';
import { prefs } from './prefs.js';
import { nomCourt } from './calc.js';
import {
  repasGardes, estPasse, estCuisine, estMidi, remplacable, idees, contientInterdit, totalAvec, totauxListe, totauxSi,
  origine, compter, jourDe, quelSoir, remplacer, basculerRetire,
} from './magasin.js';
import { marquerMaison, estCoche } from './courses.js';
import { articleDe, le, premierMotEcrit, PRODUITS_COURANTS } from './mots.js';
import { ceJour, lendemain, nomDuJour } from './dates.js';
import { NB } from './ui.js';

const VIANDES = ['boeuf', 'porc', 'volaille', 'agneau', 'veau', 'poisson'];
const moinsCher = L => (L.length ? L.reduce((a, b) => (b.total < a.total - 0.005 ? b : a)) : null);

/** « de ce soir », « de demain », « de mercredi » */
function deQuand(p) {
  const j = jourDe(p);
  if (j === ceJour()) return `de ce ${estMidi(p) ? 'midi' : 'soir'}`;
  return j === lendemain(ceJour()) ? 'de demain' : `de ${nomDuJour(j)}`;
}
/** « ce soir », « mercredi », « lundi midi » */
function quand(p) {
  const j = jourDe(p);
  if (j === ceJour()) return `ce ${estMidi(p) ? 'midi' : 'soir'}`;
  return `${j === lendemain(ceJour()) ? 'demain' : nomDuJour(j)}${estMidi(p) ? ' midi' : ''}`;
}

function parRemplacement() {
  const plats = repasGardes().filter(p => !estMidi(p) && !estPasse(p) && remplacable(p));
  const libres = idees().filter(r => !contientInterdit(r).length);
  const mieux = moinsCher(plats.flatMap(p => libres.map(r => ({ p, r, total: totalAvec(r.id, p) }))));
  if (!mieux) return null;
  const { p, r, total } = mieux;
  const viande = x => (x.tags || []).some(t => VIANDES.includes(t));
  const gain = (p.minutes || 0) - (r.minutes || p.minutes || 0);
  const plus = viande(p) && !viande(r) ? 'sans viande' : gain >= 10 ? `${gain}${NB}min de moins` : '';
  const [mot, autre] = [premierMotEcrit(nomCourt(p)), premierMotEcrit(nomCourt(r))];
  const nomme = le(mot) && le(autre) && mot !== autre;
  return {
    id: 'remplacer', symbole: 'echange', plat: p, total,
    titre: nomme ? `Remplacer ${le(mot)} par ${le(autre)}` : `Remplacer le dîner ${deQuand(p)}`,
    detail: [nomme ? quelSoir(p) : nomCourt(r), plus].filter(Boolean).join(`${NB}·${NB}`),
    bouton: `Remplacer ${nomme ? le(mot) : quand(p)}`,
    faire: () => remplacer(p, r.id),
  };
}

function enSautant(sauf) {
  const gardes = repasGardes();
  const mieux = moinsCher(gardes.filter(p => p.id !== sauf?.id && !estPasse(p) && !estCuisine(p))
    .map(p => ({ p, total: totauxSi(etat.extras, [...etat.liste.retires, origine(p.id)]).total })));
  if (!mieux) return null;
  const { p, total } = mieux;
  const midi = estMidi(p);
  return {
    id: 'sauter', symbole: 'calendrier', total,
    titre: midi && jourDe(p) === ceJour() ? 'Sauter ce midi' : `Sauter le ${midi ? 'midi' : 'dîner'} ${deQuand(p)}`,
    detail: `${nomCourt(p)}${NB}·${NB}reste ${compter(gardes.length - 1)}`,
    bouton: `Sauter ${quand(p)}`,
    faire: () => basculerRetire(p),
  };
}

/** Les produits de tous les jours encore à acheter : les deux plus chers. */
function enSortant() {
  const lignes = totauxListe().lignes.filter(l => !estCoche(l.a.id));
  const trouves = PRODUITS_COURANTS.map((p, rang) => {
    const a = articleDe(p.nom, lignes.map(l => l.a));
    return a && { p, rang, ligne: lignes.find(l => l.a === a) };
  }).filter(Boolean).sort((x, y) => y.ligne.prix - x.ligne.prix).slice(0, 2).sort((x, y) => x.rang - y.rang);
  if (!trouves.length) return null;
  const ids = trouves.map(t => t.ligne.a.id);
  const feminin = trouves.every(t => t.p.g.startsWith('f'));
  const plusieurs = trouves.length > 1 || trouves[0].p.g.endsWith('p');
  return {
    id: 'maison', symbole: 'maison',
    total: totauxSi({ ...etat.extras, dejaMaison: [...etat.extras.dejaMaison, ...ids] }).total,
    titre: `Tu as déjà ${trouves.map(t => t.p.partitif).join(' et ')}${NB}?`,
    detail: `${feminin ? 'Elle' : 'Il'}${plusieurs ? 's' : ''} ${plusieurs ? 'sortent' : 'sort'} de ta liste`,
    bouton: 'Retirer de ma liste',
    faire: () => marquerMaison(ids),
  };
}

/** Les façons qui font vraiment baisser le total : { id, symbole, titre, detail, bouton, total, ecart, tient, faire }. */
export function facons() {
  const total = totauxListe().total;
  const remplacement = parRemplacement();
  return [remplacement, enSautant(remplacement?.plat), enSortant()].filter(f => f && f.total < total - 0.005)
    .map(f => ({ ...f, ecart: f.total - total, tient: f.total <= prefs.budget + 0.005 }));
}
/** Au départ : la première qui rentre dans le budget, sinon celle qui fait le plus baisser le total. */
export const faconDeDepart = F => F.find(f => f.tient) || moinsCher(F);
