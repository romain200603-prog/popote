// Dates du menu, toujours à l'heure de Paris : le soir d'un dîner ne dépend pas du réglage de l'appareil.
import { fmtDate, cap, ajouterJours, dateLocale, NB } from './ui.js';

const PARIS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** Le jour, l'heure et la minute d'une date, à Paris. */
export function moment(date = new Date()) {
  const p = Object.fromEntries(PARIS.formatToParts(date).map(x => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: Number(p.minute) };
}
export const ceJour = () => moment().jour;

/** À partir de cette heure, le midi du jour est passé. */
const FIN_DU_MIDI = 15;
/** Un dîner est passé le lendemain. Un midi l'est à 15 h, ou dès qu'il est cuisiné. */
export function passe(jour, { midi = false, cuisine = false } = {}) {
  if (midi && cuisine) return true;
  const m = moment();
  return jour < m.jour || (midi && jour === m.jour && m.heure >= FIN_DU_MIDI);
}

export const lendemain = s => ajouterJours(s, 1);
/** 0 dimanche … 6 samedi */
export const numeroDuJour = s => dateLocale(s).getDay();
export const weekend = s => [0, 6].includes(numeroDuJour(s));

/** « samedi » */
export const nomDuJour = s => fmtDate(s, { weekday: 'long' });
/** « Sam » */
export const jourAbrege = s => cap(fmtDate(s, { weekday: 'short' }).replace('.', ''));
/** « sam. 19 » */
export const jourNumero = s => fmtDate(s, { weekday: 'short', day: 'numeric' });
/** « 19 décembre » */
export const jourMois = s => fmtDate(s, { day: 'numeric', month: 'long' }).replace(' ', NB);
/** « 19 déc. » */
export const jourMoisAbrege = s => fmtDate(s, { day: 'numeric', month: 'short' }).replace(' ', NB);
/** « du 17 au 23 déc. », « du 28 déc. au 3 janv. » : la ligne ne se coupe qu'avant « au ». */
export const periodeCourte = (debut, fin) =>
  `du${NB}${debut.slice(0, 7) === fin.slice(0, 7) ? fmtDate(debut, { day: 'numeric' }) : jourMoisAbrege(debut)} au${NB}${jourMoisAbrege(fin)}`;
/** « du 17 au 23 décembre », « du 26 nov. au 2 déc. » */
export const periodeLongue = (debut, fin) => (debut.slice(0, 7) === fin.slice(0, 7)
  ? `du ${fmtDate(debut, { day: 'numeric' })} au ${jourMois(fin)}`
  : `du ${jourMoisAbrege(debut)} au ${jourMoisAbrege(fin)}`);
/** « Du samedi au mercredi » */
export function joursDesDiners(jours) {
  const tries = [...jours].sort();
  return tries.length > 1 && tries[0] !== tries.at(-1) ? `Du ${nomDuJour(tries[0])} au ${nomDuJour(tries.at(-1))}` : '';
}
/** Nombre de semaines entre deux jours. */
export const semainesEntre = (debut, fin) => Math.round((dateLocale(fin) - dateLocale(debut)) / 604800000);

/** « aujourd’hui », « hier », « samedi » */
export function quandFait(jour) {
  const auj = ceJour();
  if (jour === auj) return 'aujourd’hui';
  return lendemain(jour) === auj ? 'hier' : nomDuJour(jour);
}

// ---------------------------------------------------------------- Le nouveau menu
/** Le nouveau menu arrive ce jour-là, à cette heure. */
export const HEURE_MENU = 9;

/** Le lendemain de la fin de la semaine ; sans semaine, le prochain jeudi (aujourd'hui si c'est jeudi). */
export function jourCible(fin) {
  if (fin) return lendemain(fin);
  let jour = ceJour();
  while (numeroDuJour(jour) !== 4) jour = lendemain(jour);
  return jour;
}

/** « dans 11 h », « dans 45 min », « dans 2 jours ». Rien une fois l'heure passée : le menu prend du retard. */
export function compteARebours(cible) {
  const m = moment();
  const jours = Math.round((dateLocale(cible) - dateLocale(m.jour)) / 86400000);
  const minutes = jours * 1440 + HEURE_MENU * 60 - (m.heure * 60 + m.minute);
  if (minutes <= 0) return null;
  if (minutes >= 48 * 60) return `dans ${Math.floor(minutes / 1440)}${NB}jours`;
  if (minutes >= 60) return `dans ${Math.round(minutes / 60)}${NB}h`;
  const pas = Math.max(5, Math.round(minutes / 5) * 5);
  return pas >= 60 ? `dans 1${NB}h` : `dans ${pas}${NB}min`;
}
