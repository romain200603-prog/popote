// Le bandeau du bas après un geste : ce qui vient de changer, et « Annuler » pendant quelques secondes.
import { $, esc } from './ui.js';
import { icone } from './icones.js';

const DUREE = 6000;
let courant = null; // { annuler, surListe, minuteur, reste, depart }

/** Montre le bandeau. surListe : un autre changement de la liste le retire, car annuler l'effacerait. */
export function proposer({ texte, detail = '', symbole = 'annuler', surListe = false, annuler }) {
  retirer();
  const el = $('#annulation');
  el.innerHTML = `<span class="an-i">${icone(symbole, 18)}</span>
    <span class="an-t"><b>${esc(texte)}</b>${detail ? `<small>${esc(detail)}</small>` : ''}</span>
    <button type="button" class="an-b">${icone('annuler', 16)}Annuler</button><i class="an-p"></i>`;
  el.hidden = false;
  courant = { annuler, surListe, reste: DUREE };
  lancer();
}

function lancer() {
  if (!courant) return;
  courant.depart = Date.now();
  courant.minuteur = setTimeout(retirer, courant.reste);
  $('#annulation').classList.remove('fige');
}

/** Le temps s'arrête tant que le pointeur ou le clavier est sur le bandeau. */
function figer() {
  if (!courant?.minuteur) return;
  clearTimeout(courant.minuteur);
  courant.minuteur = null;
  courant.reste = Math.max(1200, courant.reste - (Date.now() - courant.depart));
  $('#annulation').classList.add('fige');
}

export function retirer() {
  if (!courant) return;
  clearTimeout(courant.minuteur);
  courant = null;
  const el = $('#annulation');
  el.hidden = true;
  el.replaceChildren();
}

export const suitLaListe = () => !!courant?.surListe;

export function brancherBandeau() {
  const el = $('#annulation');
  el.addEventListener('click', e => {
    if (!e.target.closest('.an-b')) return;
    const annuler = courant?.annuler;
    retirer();
    annuler?.();
  });
  el.addEventListener('pointerenter', figer);
  el.addEventListener('pointerleave', lancer);
  el.addEventListener('focusin', figer);
  el.addEventListener('focusout', lancer);
}
