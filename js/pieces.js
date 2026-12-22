// Morceaux d'interface communs aux pages : en-têtes, étiquettes, compteurs, lignes, réglages.
import { esc, euros, moins, NB } from './ui.js';
import { icone } from './icones.js';

/** L'en-tête d'une page : un petit texte, le titre, et ce qui se pose à droite de chacun. */
export const entete = (sur, titre, { action = '', droite = '', sous = '' } = {}) => `<header class="tete">
  <div class="tete-l"><p class="sur">${esc(sur)}</p>${action}</div>
  <div class="tete-l"><h1 tabindex="-1">${esc(titre)}</h1>${droite}</div>${sous}</header>`;

/** L'en-tête d'une page ouverte depuis une autre. */
export const enteteRetour = (href, vers, titre, { droite = '', sous = '' } = {}) => `<header class="tete">
  <a class="retour" href="${esc(href)}">${icone('retour', 20)}${esc(vers)}</a>
  <div class="tete-l"><h1 tabindex="-1">${esc(titre)}</h1>${droite}</div>${sous}</header>`;

/** Titre d'une section, avec un petit texte à droite (« La suite », « 3 dîners »). */
export const titre2 = (titre, detail = '', classe = '') =>
  `<div class="titre${classe ? ` ${classe}` : ''}"><h2>${esc(titre)}</h2>${detail ? `<span>${esc(detail)}</span>` : ''}</div>`;

/** Étiquette jaune. Le texte est déjà prêt pour le HTML. */
export const tag = (texte, classe = '') => `<span class="tag${classe ? ` ${classe}` : ''}">${texte}</span>`;
/** Le prix d'un article : en étiquette pour une promo, en gras sinon. */
export const prix = (x, promo = true, classe = '') => (promo ? tag(euros(x), classe) : `<b class="prix">${euros(x)}</b>`);

/** La bande sombre du haut (menu, courses) : le total et l'économie. */
export const bande = (T, detail, sous = '') => `<div class="bande"><div class="bande-t"><p><b>${euros(T.total)}</b> <span>${esc(detail)}</span></p>${sous}</div>
  ${T.economie > 0.005 ? `<span class="tag penche"><span class="lu">Économie${NB}: </span>${moins(T.economie)}</span>` : ''}</div>`;

/** « − 4 pers. + ». nom dit de quel réglage il s'agit ; le bouton porte data-pas (−1 ou 1). */
export const compteur = (nom, valeur, texte, { min = 1, max = 8, quoi = 'Nombre de personnes' } = {}) =>
  `<div class="compteur" role="group" aria-label="${esc(quoi)}" data-compteur="${esc(nom)}">
    <button type="button" class="rond" data-pas="-1" data-k="${esc(nom)}-moins" aria-label="Moins"${valeur <= min ? ' disabled' : ''}>${icone('moins', 18, { trait: 2.4 })}</button>
    <output aria-live="polite">${texte}</output>
    <button type="button" class="rond" data-pas="1" data-k="${esc(nom)}-plus" aria-label="Plus"${valeur >= max ? ' disabled' : ''}>${icone('plus', 18, { trait: 2.4 })}</button></div>`;

/** Le compteur touché : { nom, pas }, ou null. */
export function pasDe(e) {
  const b = e.target.closest('[data-pas]');
  return b && !b.disabled ? { nom: b.closest('[data-compteur]').dataset.compteur, pas: Number(b.dataset.pas) } : null;
}

/** Interrupteur. libelle : lu par les lecteurs d'écran. */
export const bascule = (nom, actif, libelle) =>
  `<input type="checkbox" role="switch" class="bascule" data-bascule="${esc(nom)}" data-k="b-${esc(nom)}" aria-label="${esc(libelle)}"${actif ? ' checked' : ''}>`;

/** Choix entre quelques valeurs, côte à côte : [valeur, texte, petit texte]. */
export const segments = (nom, choix, actuel, quoi) => `<div class="segments" role="group" aria-label="${esc(quoi)}">${choix.map(([v, t, n]) =>
  `<button type="button" data-segment="${esc(nom)}" data-v="${esc(v)}" data-k="s-${esc(nom)}-${esc(v)}" aria-pressed="${v === actuel}">${esc(t)}${n != null ? `<small>${esc(n)}</small>` : ''}</button>`).join('')}</div>`;

/** Une puce à toucher, choisie ou non. */
export const puce = (donnee, valeur, texte, choisie, { avant = '', lu = '' } = {}) =>
  `<button type="button" class="puce" data-${donnee}="${esc(valeur)}" data-k="${donnee}-${esc(valeur)}" aria-pressed="${!!choisie}"${lu ? ` aria-label="${esc(lu)}"` : ''}>${avant}${esc(texte)}</button>`;

/** Ligne d'un menu : icône, titre, détail, valeur, chevron. Un lien (href) ou un bouton (act). */
export function ligneMenu(symbole, titre, { href, act, detail = '', valeur = '', cible = '' } = {}) {
  const dedans = `<span class="tuile">${icone(symbole, 20)}</span><span class="lm-t"><b>${esc(titre)}</b>${detail ? `<small>${esc(detail)}</small>` : ''}</span>${valeur ? `<span class="lm-v">${esc(valeur)}</span>` : ''}${icone('chevron', 18)}`;
  return href ? `<a class="lm" href="${esc(href)}"${cible}>${dedans}</a>` : `<button type="button" class="lm" data-act="${esc(act)}" data-k="lm-${esc(act)}">${dedans}</button>`;
}

/** Barre d'avancement, de 0 à 1. */
export const barre = (part, classe = '') => `<div class="bar${classe ? ` ${classe}` : ''}"><i data-largeur="${Math.min(100, Math.max(0, part * 100)).toFixed(1)}"></i></div>`;

/** Un champ de prix prend la largeur de ce qui s'y écrit : l'« € » le suit. */
export const ajuster = champ => {
  const large = [...champ.value].reduce((x, c) => x + (/\d/.test(c) ? 1 : 0.45), 0.2);
  champ.style.width = `${Math.max(1.2, large)}ch`;
};

/** Une page qui n'a encore rien à montrer : une icône, un titre, un texte, et par où commencer. */
export const rien = (symbole, titre, texte, suite = '') =>
  `<div class="vide centre"><span class="tuile ronde grande">${icone(symbole, 28)}</span><h2>${esc(titre)}</h2><p class="sub">${esc(texte)}</p>${suite}</div>`;

/** Tête d'une feuille : titre, texte, croix. */
export const teteFeuille = (titre, sous = '', { avant = '' } = {}) => `<header class="f-tete">${avant}<div><h2 tabindex="-1" autofocus>${esc(titre)}</h2>${sous}</div>
  <button type="button" class="rond" data-fermer aria-label="Fermer">${icone('croix', 18, { trait: 2.4 })}</button></header>`;
