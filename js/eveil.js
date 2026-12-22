// L'écran reste allumé au magasin et en cuisine, quand le navigateur sait le faire.
import { $$ } from './ui.js';

let verrou = null;
let pages = 0; // les pages ouvertes qui le demandent

export const ecranAllume = () => !!verrou;
/** Les mentions « Écran allumé » ne se montrent que quand c'est vrai. */
const dire = () => { for (const n of $$('[data-eveil]')) n.hidden = !verrou; };

async function prendre() {
  if (!pages || verrou || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
  try {
    const v = await navigator.wakeLock.request('screen');
    if (!pages || verrou) { v.release(); return; }
    verrou = v;
    v.addEventListener('release', () => { if (verrou === v) verrou = null; dire(); });
    dire();
  } catch { /* refusé, par exemple quand la batterie est faible */ }
}
// Le navigateur le relâche quand la page passe derrière : on le reprend au retour.
document.addEventListener('visibilitychange', prendre);

/** À appeler en ouvrant la page. Ce qu'elle renvoie s'appelle en la quittant. */
export function garderAllume() {
  pages += 1;
  prendre();
  return () => {
    pages -= 1;
    // Une page redessinée le redemande aussitôt : on ne le rend que si personne n'en veut plus.
    setTimeout(() => { if (!pages) verrou?.release(); }, 400);
  };
}
