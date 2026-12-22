// Les semaines de courses : celles terminées, gardées sur l'appareil et complétées par le compte, et les menus passés à revoir.
import { supa } from './supa.js';
import { etat, COLS, lireExtras, lireListe, majListe } from './store.js';
import { lire, ecrire, prefs } from './prefs.js';
import { platsTries, midisDe, rangerMidis, assiettesAffichees } from './calc.js';
import { ranger, repas, repasGardes, midisActifs, estMidi, totauxListe, retiresAffiches, brancherHistorique } from './magasin.js';
import { brancherFin } from './courses.js';
import { ceJour, semainesEntre } from './dates.js';
import { arrondi, euros, pluriel, NB } from './ui.js';

const CLE = 'popote:historique';
const CLE_PASSEES = 'popote:semaines-passees';
const parDate = (a, b) => (a.debut < b.debut ? 1 : a.debut > b.debut ? -1 : 0);
const lues = () => { const h = lire(CLE, []); return Array.isArray(h) ? h : []; };
const garder = h => ecrire(CLE, h.length ? h : null);

/** Ce qu'on garde d'un repas : de quoi le montrer, même quand son menu ne se charge plus. */
const resume = p => ({ id: p.id, nom: p.nom, image: p.image, teinte: p.teinte, ...(p.photo ? { photo: p.photo } : {}), ...(estMidi(p) ? { midi: true } : {}) });

// ---------------------------------------------------------------- Semaines terminées
/** Ajoute la semaine affichée, avec les montants enregistrés dans la liste. */
function inscrire(T) {
  const { semaine: s, liste } = etat;
  if (!s) return;
  garder([...lues().filter(h => h.id !== s.id), {
    id: s.id, debut: s.debut, fin: s.fin, total: liste.total ?? arrondi(T.total), economie: liste.economie ?? arrondi(T.economie),
    normal: arrondi(T.normal), personnes: liste.personnes, articles: T.articles, promos: T.promos, plats: repasGardes().map(resume),
  }]);
}
const oublier = () => garder(lues().filter(h => h.id !== etat.semaine?.id));

/** La liste a pu être terminée, rouverte ou changée ailleurs : l'historique de l'appareil suit. */
export function accorder() {
  const { semaine: s, liste } = etat;
  if (!s || !liste) return;
  const gardee = lues().find(h => h.id === s.id);
  if (!liste.terminee_le) { if (gardee) oublier(); return; }
  if (!gardee) return inscrire(totauxListe());
  const plats = repasGardes().map(resume);
  if (JSON.stringify(plats) !== JSON.stringify(gardee.plats)) garder(lues().map(h => (h.id === s.id ? { ...h, plats } : h)));
}
brancherFin({ inscrire, oublier });
brancherHistorique(accorder);

/** De la plus récente à la plus ancienne. Pour le total et l'économie, le compte gagne ; pour la semaine affichée, la liste fait foi. */
export function semainesTerminees() {
  const lignes = lues().map(h => ({ ...h }));
  for (const e of etat.economies) {
    if (e.semaine_id === etat.semaine?.id) continue;
    const l = lignes.find(x => x.id === e.semaine_id);
    if (l) Object.assign(l, { total: e.total ?? l.total, economie: e.economie ?? l.economie });
    else if (e.semaines) {
      lignes.push({ id: e.semaine_id, ...e.semaines, total: Number(e.total) || 0, economie: Number(e.economie) || 0, personnes: e.personnes, plats: [] });
    }
  }
  const ici = lignes.find(l => l.id === etat.semaine?.id);
  if (ici) Object.assign(ici, { total: etat.liste?.total ?? ici.total, economie: etat.liste?.economie ?? ici.economie });
  return lignes.sort(parDate);
}

/** La semaine affichée, si ses courses sont terminées. */
export const semaineTerminee = () => (etat.liste?.terminee_le ? semainesTerminees().find(s => s.id === etat.semaine?.id) || null : null);

/** Le ticket de caisse dit autre chose : on garde ce qui a vraiment été payé. */
export function corrigerTotal(paye) {
  const s = semaineTerminee();
  if (!s) return;
  const montants = { total: arrondi(paye), economie: arrondi(Math.max(0, (s.normal ?? s.total + s.economie) - paye)) };
  majListe(montants);
  garder(lues().map(h => (h.id === s.id ? { ...h, ...montants } : h)));
}

/** Ce que la personne a économisé depuis sa première semaine de courses terminée. */
export function bilan() {
  const semaines = semainesTerminees();
  const total = semaines.reduce((x, s) => x + s.economie, 0);
  const parSemaine = semaines.length ? total / semaines.length : 0;
  const an = Math.round((parSemaine * 52) / 10) * 10;
  return {
    semaines, total, parSemaine,
    depuis: semaines.at(-1)?.debut || null,
    parAn: semaines.length > 1 && an > 0 ? an : null, // à partir de deux semaines
    palier: [25, 50, 100, 250, 500, 1000].find(p => total < p) ?? (Math.floor(total / 500) + 1) * 500,
    texte: `J’ai économisé ${euros(total)} en ${pluriel(semaines.length, 'semaine')} de courses avec PopoteMenu.`,
  };
}

// ---------------------------------------------------------------- Menus passés
let gardees = null;
const passees = () => (gardees ??= lire(CLE_PASSEES, []));

export async function chargerPassees() {
  const { data, error } = await supa.from('semaines').select(COLS).eq('statut', 'publiee')
    .lt('fin', ceJour()).order('debut', { ascending: false }).limit(12);
  if (error) throw error;
  gardees = data;
  ecrire(CLE_PASSEES, data);
}
/** Un plat d'un menu, même s'il a été remplacé : un dîner, un midi ou une recette de rechange. */
const platDuMenu = (s, id) => {
  const midi = midisDe(s).find(m => m.id === id);
  const plat = midi || [...s.contenu.plats, ...(s.contenu.rechanges || [])].find(p => p.id === id);
  return plat ? { plat, jour: plat.jour || null, midi: !!midi } : null;
};
/** Le dernier menu passé, parmi ceux que l'appareil connaît, où l'on trouve ce plat. */
export const semaineDuPlat = id => passees().find(s => platDuMenu(s, id)) || null;
export const semaineConnue = id => (etat.semaine?.id === id ? etat.semaine : passees().find(s => s.id === id)) || null;

const extrasDe = id => (etat.semaine?.id === id ? etat.extras : lireExtras(id));
const listeDe = id => (etat.semaine?.id === id ? etat.liste : lireListe(id));

/** La semaine affichée puis les précédentes : { id, debut, fin, menu, terminee, plats }.
 *  menu : on peut la revoir ; sans lui, il n'en reste que les courses. */
export function mesSemaines() {
  const terminees = semainesTerminees();
  const s = etat.semaine;
  const menus = [...(s ? [s] : []), ...passees().filter(p => p.id !== s?.id)].map(m => {
    const terminee = terminees.find(t => t.id === m.id) || null;
    const plats = terminee?.plats?.length ? terminee.plats : (m.id === s?.id ? repas() : ranger(m.contenu, lireExtras(m.id))).map(resume);
    return { id: m.id, debut: m.debut, fin: m.fin, menu: true, terminee, plats };
  });
  const seules = terminees.filter(t => !menus.some(m => m.id === t.id))
    .map(t => ({ id: t.id, debut: t.debut, fin: t.fin, menu: false, terminee: t, plats: t.plats || [] }));
  return [...menus, ...seules].sort(parDate);
}

/** Les repas d'une semaine à revoir, dans l'ordre du temps : ses dîners, et les midis gardés en terminant les courses. */
export function repasDe(s) {
  const x = extrasDe(s.id);
  const gardes = new Set((lues().find(h => h.id === s.id)?.plats || []).filter(p => p.midi).map(p => p.id));
  if (s.id === etat.semaine?.id) for (const m of midisActifs()) gardes.add(m.id);
  const soirs = platsTries(s.contenu).map(p => p.jour);
  return [
    ...rangerMidis(midisDe(s), x.ordreMidis).filter(m => gardes.has(m.id)).map(plat => ({ plat, jour: plat.jour, midi: true })),
    ...ranger(s.contenu, x).map((plat, k) => ({ plat, jour: soirs[k], midi: false })),
  ].sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : b.midi - a.midi));
}
/** Un repas de cette semaine : tel que la personne l'avait rangé, ou à sa place d'origine. */
export const repasDuMenu = (s, id) => repasDe(s).find(r => r.plat.id === id) || platDuMenu(s, id);
export const retiresDe = s => retiresAffiches(listeDe(s.id)?.retires || [], s.contenu, extrasDe(s.id));
export const noteDuRepas = (s, p) => extrasDe(s.id).notes[p.id] || null;
/** Les assiettes d'un repas d'une semaine passée. */
export const assiettesDe = (s, p) => assiettesAffichees(extrasDe(s.id))[p.id] ?? listeDe(s.id)?.personnes
  ?? semainesTerminees().find(t => t.id === s.id)?.personnes ?? prefs.personnes;

/** « Cette semaine », « Semaine dernière », « Il y a 2 semaines » */
export function quand(debut) {
  const n = semainesEntre(debut, etat.semaine?.debut ?? ceJour());
  if (n < 1) return 'Cette semaine';
  return n === 1 ? 'Semaine dernière' : `Il y a ${n}${NB}semaines`;
}
