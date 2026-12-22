// Les feuilles : ce qui s'ouvre par-dessus la page. En bas de l'écran sur téléphone, au centre sur ordinateur.
import { $, esc } from './ui.js';
import { icone } from './icones.js';

let ouverte = null; // { dialogue, fermer }
export const feuilleOuverte = () => !!ouverte;

/** Ouvre une feuille à la place de celle qui serait ouverte.
 *  vue(el, ctx) la dessine comme une page : ctx.rerendre() la redessine, ctx.fermer() la ferme.
 *  Un élément qui porte data-fermer la ferme aussi. */
export function ouvrirFeuille(vue, { classe = '', surFermeture = null } = {}) {
  ouverte?.fermer(true);
  const d = document.createElement('dialog');
  d.className = `feuille ${classe}`.trim();
  d.innerHTML = '<div class="f-poignee" aria-hidden="true"></div><div class="f-corps"></div>';
  const el = $('.f-corps', d);
  let nettoyer = null;
  let finie = false;

  const fermer = (vite = false) => {
    if (finie) return;
    finie = true;
    if (ouverte?.dialogue === d) ouverte = null;
    nettoyer?.();
    const fin = () => { d.close(); d.remove(); surFermeture?.(); };
    if (vite) return fin();
    d.classList.add('part');
    Promise.allSettled(d.getAnimations({ subtree: false }).map(a => a.finished)).then(fin);
  };
  const ctx = { fermer: () => fermer(), rerendre: () => dessiner(true) };

  function dessiner(garder) {
    const k = garder ? document.activeElement?.dataset?.k : null;
    const y = $('.f-milieu', el)?.scrollTop || 0;
    nettoyer?.();
    el.onclick = el.onchange = el.oninput = el.onsubmit = el.onkeydown = null;
    const suite = vue(el, ctx);
    nettoyer = typeof suite === 'function' ? suite : null;
    if (!garder) return;
    const milieu = $('.f-milieu', el);
    if (milieu) milieu.scrollTop = y;
    if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  }

  // Dehors, sur la croix, avec Échap ou en tirant la poignée vers le bas.
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fermer]')) fermer(); });
  d.addEventListener('cancel', e => { e.preventDefault(); fermer(); });
  d.addEventListener('close', () => fermer(true));
  tirer(d, fermer);

  document.body.append(d);
  ouverte = { dialogue: d, fermer };
  dessiner(false);
  d.showModal();
  return ctx;
}

export const fermerFeuille = () => ouverte?.fermer(true);

/** Sur téléphone, la feuille suit le doigt posé sur sa poignée ou son titre, et se ferme si on la descend assez. */
function tirer(d, fermer) {
  let depart = null;
  let y = 0;
  d.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.target.closest('.f-poignee, .f-tete') || e.target.closest('button, a, input')) return;
    depart = e.clientY;
    y = 0;
    d.setPointerCapture(e.pointerId);
  });
  d.addEventListener('pointermove', e => {
    if (depart == null) return;
    y = Math.max(0, e.clientY - depart);
    d.classList.add('tire');
    d.style.translate = `0 ${y}px`;
  });
  const lacher = () => {
    if (depart == null) return;
    depart = null;
    d.classList.remove('tire');
    d.style.translate = '';
    if (y > 90) fermer();
  };
  d.addEventListener('pointerup', lacher);
  d.addEventListener('pointercancel', lacher);
}

/** Une petite feuille d'actions : { titre, detail, actions: [{ texte, detail, symbole, danger, faire }] }. */
export function proposerActions({ titre, detail = '', avant = '', actions }) {
  const utiles = actions.filter(Boolean);
  ouvrirFeuille((el, ctx) => {
    el.innerHTML = `<header class="f-tete">${avant}<div><h2 tabindex="-1" autofocus>${esc(titre)}</h2>${detail ? `<p>${esc(detail)}</p>` : ''}</div>
      <button type="button" class="rond" data-fermer aria-label="Fermer">${icone('croix', 18, { trait: 2.4 })}</button></header>
      <ul class="f-milieu f-actions">${utiles.map((a, k) => `<li><button type="button" data-rang="${k}"${a.danger ? ' class="danger"' : ''}><span class="tuile">${icone(a.symbole, 20)}</span><span class="lm-t"><b>${esc(a.texte)}</b>${a.detail ? `<small>${esc(a.detail)}</small>` : ''}</span></button></li>`).join('')}</ul>`;
    el.onclick = e => {
      const b = e.target.closest('[data-rang]');
      if (!b) return;
      ctx.fermer();
      utiles[Number(b.dataset.rang)].faire();
    };
  }, { classe: 'petite' });
}
