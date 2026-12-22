// Les durées écrites dans les étapes, et les minuteurs de la cuisine : un par étape au plus.
// En marche, un minuteur garde son heure de fin : il reste juste même si la page se recharge.
import { lire, ecrire } from './prefs.js';
import { icone } from './icones.js';
import { $, esc, pluriel, toast, NB } from './ui.js';

// ---------------------------------------------------------------- Durées : « 20 minutes », « 40 à 45 min », « 1 h 30 »
const UNITE = String.raw`(?:minutes?|mins?|mn)\b`;
/** Le début d'une fourchette, avec ou sans unité : « 40 à », « 1 h à ». */
const DEBUT = String.raw`\d+(?:\s*(?:heures?|h|minutes?|mins?|mn)(?:\s*\d{1,2})?)?\s*(?:à|ou|-|–)\s*`;
const MOTIF = new RegExp(String.raw`(?:^|[^\d,.])(?:${DEBUT})?(?:(\d+)\s*(?:heures?|h)(?![a-zà-ÿ])(?:\s*(\d{1,2})(?!\d)(?:\s*${UNITE})?|\s+et\s+(demie))?|(\d+)\s*${UNITE})`, 'i');

/** La première durée du texte, en secondes. Pour une fourchette, la valeur haute. */
export function dureeDe(texte) {
  const m = texte.match(MOTIF);
  if (!m) return null;
  const minutes = m[1] ? Number(m[1]) * 60 + (m[3] ? 30 : Number(m[2] || 0)) : Number(m[4]);
  return minutes >= 1 && minutes <= 1440 ? minutes * 60 : null;
}
const deux = n => String(n).padStart(2, '0');
/** « 45 min », « 1 h », « 1 h 30 » */
export function enMots(secondes) {
  const m = Math.ceil(secondes / 60);
  if (m < 60) return `${m}${NB}min`;
  return `${Math.floor(m / 60)}${NB}h${m % 60 ? `${NB}${deux(m % 60)}` : ''}`;
}
/** « 38:12 », « 1:05:00 » */
export function enChiffres(secondes) {
  const s = Math.ceil(secondes);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return h ? `${h}:${deux(m)}:${deux(s % 60)}` : `${deux(m)}:${deux(s % 60)}`;
}
/** « 38 minutes et 12 secondes », pour les lecteurs d'écran. */
export function aDire(secondes) {
  const s = Math.ceil(secondes);
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return [h && pluriel(h, 'heure'), m && pluriel(m, 'minute'), !h && s % 60 && pluriel(s % 60, 'seconde')].filter(Boolean).join(' et ');
}

// ---------------------------------------------------------------- Minuteurs
const CLE = 'popote:minuteurs';
const OUBLI = 12 * 3600 * 1000;
/** { plat, nom, etape, duree, fin, restant, mi, change, sonne, miSonne }
 *  duree et restant en secondes ; fin et change en millisecondes ; fin : null en pause ; mi : prévenir à la moitié. */
let liste = (Array.isArray(lire(CLE)) ? lire(CLE) : []).filter(m => (m.fin ?? m.change) > Date.now() - OUBLI);

export const minuteurs = () => liste;
export const minuteur = (plat, etape) => liste.find(m => m.plat === plat && m.etape === etape) || null;
export const reste = m => Math.max(0, m.fin ? (m.fin - Date.now()) / 1000 : m.restant);
export const termine = m => reste(m) <= 0;
/** Un minuteur tourne, ou vient de sonner. */
export const enCuisson = () => liste.some(m => (m.fin ?? m.change) > Date.now() - 3600 * 1000);

const ecouteurs = new Set();
/** f est appelée quand un minuteur part, s'arrête ou sonne. Renvoie de quoi ne plus l'être. */
export const surMinuteurs = f => { ecouteurs.add(f); return () => ecouteurs.delete(f); };
const garder = () => { ecrire(CLE, liste.length ? liste : null); veiller(); for (const f of ecouteurs) f(); };
const changer = (m, patch) => { Object.assign(m, patch, { change: Date.now() }); garder(); };

export function lancer(plat, nom, etape, duree, mi) {
  preparerSon();
  liste = [...liste.filter(m => m.plat !== plat || m.etape !== etape),
    { plat, nom, etape, duree, fin: Date.now() + duree * 1000, restant: duree, mi, change: Date.now() }];
  garder();
}
export const pause = m => changer(m, { restant: reste(m), fin: null });
export function reprendre(m) { preparerSon(); changer(m, { fin: Date.now() + m.restant * 1000 }); }
export const reglerMi = (m, mi) => changer(m, { mi });
export function effacer(m) { liste = liste.filter(x => x !== m); garder(); }
/** Le plat est prêt : ses minuteurs n'ont plus lieu d'être. */
export function effacerPlat(plat) { if (liste.some(m => m.plat === plat)) { liste = liste.filter(m => m.plat !== plat); garder(); } }

// ---------------------------------------------------------------- Sonner
let veille = null;
/** Attend la prochaine échéance : une fin, ou une mi-cuisson. Une échéance passée pendant que la page dormait sonne au réveil. */
function veiller() {
  clearTimeout(veille);
  const ici = Date.now();
  let prochaine = Infinity;
  let sonne = false;
  for (const m of liste.filter(x => x.fin)) {
    const mi = m.fin - m.duree * 500;
    if (m.fin <= ici) {
      if (!m.sonne) { m.sonne = true; m.miSonne = true; sonne = true; annoncer(m, true); }
      continue;
    }
    if (m.mi && !m.miSonne && mi <= ici) { m.miSonne = true; sonne = true; annoncer(m, false); }
    prochaine = Math.min(prochaine, m.fin, m.mi && !m.miSonne ? mi : Infinity);
  }
  if (prochaine < Infinity) veille = setTimeout(veiller, Math.min(prochaine - ici + 20, 2 ** 31 - 1));
  if (sonne) { ecrire(CLE, liste); for (const f of ecouteurs) f(); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') veiller(); });

function annoncer(m, fin) {
  carillon(fin ? 4 : 1);
  navigator.vibrate?.(fin ? [400, 200, 400, 200, 400] : [300]);
  toast(fin ? `${m.nom}${NB}: c’est l’heure de vérifier la cuisson.` : `${m.nom}${NB}: la moitié du temps est passée.`, 9000);
}

let audio = null;
/** Un navigateur ne laisse sonner une page que si on l'a touchée : le son se prépare en lançant le minuteur. */
function preparerSon() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio ??= new Audio();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
/** Des séries de trois notes courtes. */
async function carillon(series) {
  if (!audio) return;
  try {
    // Sur iPhone, un minuteur doit s'entendre même avec le bouton silencieux.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    await audio.resume();
    const debut = audio.currentTime + 0.05;
    for (let k = 0; k < series * 3; k++) {
      const quand = debut + Math.floor(k / 3) * 1.1 + (k % 3) * 0.2;
      const [note, volume] = [audio.createOscillator(), audio.createGain()];
      note.frequency.value = k % 3 === 2 ? 1174.7 : 880;
      volume.gain.setValueAtTime(0, quand);
      volume.gain.linearRampToValueAtTime(0.5, quand + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.001, quand + 0.32);
      note.connect(volume).connect(audio.destination);
      note.start(quand);
      note.stop(quand + 0.35);
    }
    setTimeout(() => { if (navigator.audioSession) navigator.audioSession.type = 'auto'; }, series * 1100 + 600);
  } catch (e) { console.warn('Pas de son', e); }
}

// ---------------------------------------------------------------- La pastille des autres pages
/** Pendant qu'un minuteur tourne, il reste visible sur tout le site, et mène à la cuisine. */
export function brancherMinuteurs() {
  const el = $('#minuteur');
  let battement = null;
  const montrer = () => {
    const [m] = [...liste].sort((a, b) => reste(a) - reste(b));
    el.hidden = !m;
    if (!m) return;
    const fini = termine(m);
    el.href = `cuisine/${m.plat}`;
    el.classList.toggle('fini', fini);
    el.innerHTML = `${icone(fini ? 'cloche' : m.fin ? 'horloge' : 'pause', 17)}<span>${esc(m.nom)}</span><b>${fini ? 'Terminé' : enChiffres(reste(m))}</b>`;
  };
  const suivre = () => {
    clearInterval(battement);
    if (liste.length) battement = setInterval(montrer, 500);
    montrer();
  };
  surMinuteurs(suivre);
  suivre();
  veiller();
}
