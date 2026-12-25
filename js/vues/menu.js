// L'accueil : le prochain repas en grand, puis la suite de la semaine.
import { etat } from '../store.js';
import {
  enseigne, periodeSemaine, semaineFinie, repasGardes, dinersGardes, diners, midisActifs, avecMidis, compter, repartir, jourDe, moitie,
  estMidi, estCuisine, estRetire, contientInterdit, prixAssiette, alerteFragile, limiteFragiles, totauxListe, depassement,
  midisAProposer, ajoutMidis, ajouterMidis, midisPlusTard, platDeLaSemaine,
} from '../magasin.js';
import { ceJour, lendemain, nomDuJour, jourAbrege } from '../dates.js';
import { entete, titre2, tag, bande } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { texteContient } from '../mots.js';
import { ouvrirRepas } from '../feuilles/repas.js';
import { ouvrirBudget } from '../feuilles/budget.js';
import { ouvrirPartage } from '../feuilles/partage.js';
import { attente } from './attente.js';
import { esc, euros, parPersonne, pers, pluriel, cap, vide, NB } from '../ui.js';

const fait = `<span class="fait">${icone('coche', 12, { trait: 4 })}<span class="lu">Cuisiné</span></span>`;
const actions = p => `<button type="button" class="rond nu" data-repas="${esc(p.id)}" data-k="repas-${esc(p.id)}" aria-label="Que faire de ${esc(p.nom)}${NB}?">${icone('points', 20)}</button>`;
const lien = p => `<a href="recette/${esc(p.id)}">${esc(p.nom)}</a>`;
const temps = p => (p.minutes ? `<span>${icone('horloge', 14)}${esc(p.minutes)}${NB}min</span>` : '');

export function menu(el, ctx) {
  document.title = 'PopoteMenu · Le menu de la semaine selon les promos';
  if (!etat.semaine && etat.erreurSemaine) {
    el.innerHTML = vide('Le menu n’a pas pu se charger', 'Vérifie ta connexion à internet, puis réessaie.', '<button type="button" class="btn">Réessayer</button>');
    el.onclick = e => { if (e.target.closest('.btn')) location.reload(); };
    return undefined;
  }
  if (!etat.semaine || semaineFinie()) return attente(el, ctx);

  const T = totauxListe();
  const { grand, suite, passes } = repartir();
  const gardes = suite.filter(p => !estRetire(p)).length;
  const midis = midisAProposer();
  const exemple = etat.semaine.contenu.exemple;
  const G = repasGardes();
  const moyenne = G.length ? G.reduce((x, p) => x + prixAssiette(p), 0) / G.length : 0;

  el.innerHTML = `<div class="w page"><div class="deux">
    <div class="pile">
      ${entete(`${enseigne()} · promos ${periodeSemaine()}`, 'Menu de la semaine', {
        action: `<a class="pilule" href="organiser">${icone('calendrier', 16)}Organiser</a>`,
        droite: `<button type="button" class="rond" data-partage data-k="partage" aria-label="Partager ma semaine">${icone('partage', 19)}</button>`,
        sous: etat.user ? '' : `<p class="sub">${esc(`${compter(G.length)} construits avec les promos de la semaine, à ${euros(moyenne)} par personne en moyenne.`)}</p>`,
      })}
      ${bande(T, `${compter(G.length)} · ${pers(etat.liste.personnes)}`, budget())}
      ${avecMidis() ? grille(grand) : frise()}
      ${grand ? enGrand(grand) : ''}
    </div>
    <div class="pile">
      ${suite.length ? section(grand ? 'La suite' : 'À venir', gardes ? compter(gardes) : '', suite) : ''}
      ${midis.length ? invitation(midis) : ''}
      ${passes.length ? section('Déjà passés', '', passes) : ''}
      ${exemple ? `<p class="note avec-ico">${icone('info', 16)}Démonstration${NB}: prix fictifs</p>` : ''}
      <a class="btn" href="liste">${icone('panier', 20)}Liste de courses · ${pluriel(T.articles, 'article')}</a>
      ${etat.user ? '' : inviter()}
    </div>
  </div></div>`;

  surAujourdhui(el.querySelector('.grille'));
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.repas) ouvrirRepas(platDeLaSemaine(b.dataset.repas));
    else if ('partage' in b.dataset) ouvrirPartage();
    else if ('budget' in b.dataset) ouvrirBudget();
    else if (b.dataset.midis === 'oui') { ajouterMidis(); ctx.rerendre(); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b.dataset.midis) { midisPlusTard(); ctx.rerendre(); }
  };
  return undefined;
}

/** « 2,53 € au-dessus de ton budget » : un bouton, ou un simple texte une fois les courses terminées. */
function budget() {
  const trop = depassement();
  if (!trop) return '';
  const texte = `${euros(trop)} au-dessus de ton budget`;
  return etat.liste.terminee_le ? `<p class="au-dessus">${texte}</p>`
    : `<button type="button" class="au-dessus" data-budget data-k="budget" aria-label="${texte}. Voir comment y rentrer.">${texte}${icone('chevron', 15, { trait: 2.6 })}</button>`;
}

/** Une vignette par dîner gardé. */
function frise() {
  const auj = ceJour();
  const D = dinersGardes();
  return D.length ? `<nav class="frise" aria-label="Les dîners de la semaine">${D.map(p => {
    const soir = jourDe(p) === auj;
    const cuit = estCuisine(p);
    return `<a href="recette/${esc(p.id)}" class="${[soir && 'actuel', cuit && 'cuisine'].filter(Boolean).join(' ')}" aria-label="${esc(`${soir ? 'Ce soir' : cap(nomDuJour(jourDe(p)))}, ${p.nom}${cuit ? ', cuisiné' : ''}`)}">
      <span class="cadre">${imagePlat(p)}${cuit ? fait : ''}</span>${soir ? 'Ce soir' : esc(jourAbrege(jourDe(p)))}</a>`;
  }).join('')}</nav>` : '';
}

/** Avec les midis : une colonne par jour, le midi au-dessus du soir. */
function grille(prochain) {
  const auj = ceJour();
  const parJour = L => new Map(L.map(p => [jourDe(p), p]));
  const [M, S] = [parJour(midisActifs()), parJour(diners())];
  const jours = [...new Set([...M.keys(), ...S.keys()])].sort();
  const case_ = (p, sorte) => {
    if (!p) return '<span class="case"></span>';
    if (estRetire(p)) return `<span class="case sans" title="Pas de ${sorte === 'midi' ? 'midi' : 'dîner'}"><i></i></span>`;
    const cuit = estCuisine(p);
    return `<a class="case${p.id === prochain?.id ? ' prochain' : ''}${cuit ? ' cuisine' : ''}" href="recette/${esc(p.id)}" aria-label="${esc(`${cap(nomDuJour(jourDe(p)))} ${sorte}, ${p.nom}${cuit ? ', cuisiné' : ''}`)}">${imagePlat(p, { classe: 'v42' })}${cuit ? fait : ''}</a>`;
  };
  return `<nav class="grille" aria-label="Les repas de la semaine">
    <div class="cote" aria-hidden="true"><span></span><span class="caps">Midi</span><span class="caps">Soir</span></div>
    ${jours.map(j => `<div class="${j === auj ? 'auj' : ''}"><span class="jour" aria-hidden="true">${j === auj ? 'Auj.' : esc(jourAbrege(j))}</span>${case_(M.get(j), 'midi')}${case_(S.get(j), 'soir')}</div>`).join('')}</nav>`;
}

/** Quand les jours ne tiennent pas tous, la grille s'ouvre sur aujourd'hui. */
function surAujourdhui(g) {
  const auj = g?.querySelector('.auj');
  if (!auj || g.scrollWidth <= g.clientWidth) return;
  const [a, b] = [auj.getBoundingClientRect(), g.getBoundingClientRect()];
  g.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
}

/** Le repas du moment, ou le prochain, sur toute la largeur. */
function enGrand(p) {
  const auj = jourDe(p) === ceJour();
  const quand = auj ? `Ce ${moitie(p)}` : avecMidis() ? `Prochain repas · ${nomDuJour(jourDe(p))} ${moitie(p)}` : `Prochain dîner · ${nomDuJour(jourDe(p))}`;
  const suite = estCuisine(p) ? ' · cuisiné' : auj && p.minutes ? ` · ${p.minutes}${NB}min` : '';
  const interdits = contientInterdit(p);
  return `<article class="grand up${avecMidis() ? ' bas-2' : ''}">
    ${imagePlat(p, { grande: true, prioritaire: true })}
    <button type="button" class="rond" data-repas="${esc(p.id)}" data-k="repas-${esc(p.id)}" aria-label="Que faire de ${esc(p.nom)}${NB}?">${icone('points', 20)}</button>
    <div class="grand-t"><p class="caps">${esc(quand + suite)}</p><h2>${lien(p)}</h2>
      ${interdits.length ? `<p class="att avec-ico">${icone('alerte', 15)}${esc(texteContient(interdits))}</p>` : ''}
      <div class="grand-p">${p.etapes?.length ? `<a class="btn blanc petit" href="cuisine/${esc(p.id)}">${icone('lecture', 16, { plein: true })}Cuisiner</a>` : ''}${tag(parPersonne(prixAssiette(p)))}</div></div>
  </article>`;
}

/** Ce qu'il faut savoir d'un repas : retiré, à cuisiner vite, ou avec quelque chose que la personne ne mange pas. */
function alerte(p) {
  if (estRetire(p)) return '<p class="etat">Retiré de ta liste</p>';
  const f = alerteFragile(p);
  if (f) return `<p class="etat att">${icone('alerte', 15)}${esc(`${f.nom}${NB}: à cuisiner d’ici ${nomDuJour(limiteFragiles())}`)}</p>`;
  const interdits = contientInterdit(p);
  return interdits.length ? `<p class="etat att">${icone('alerte', 15)}${esc(texteContient(interdits))}</p>` : '';
}

const etats = p => `${estRetire(p) ? ' saute' : ''}${estCuisine(p) ? ' cuisine' : ''}`;

function section(titre, detail, plats) {
  const lignes = avecMidis() ? parJours(plats) : plats.map(ligne).join('');
  return `<section class="pile">${titre2(titre, detail)}<div class="rangs">${lignes}</div></section>`;
}

/** « Ce soir · dimanche », « Demain · lundi », « mardi » */
function ligne(p, k) {
  const j = jourDe(p);
  const nom = nomDuJour(j);
  const quand = j === ceJour() ? `Ce soir · ${nom}` : j === lendemain(ceJour()) ? `Demain · ${nom}` : nom;
  return `<article class="rang up${etats(p)}" data-delai="${k * 40}">
    <span class="rang-v">${imagePlat(p, { classe: 'v64' })}${estCuisine(p) ? fait : ''}</span>
    <div class="rang-t"><p class="caps">${esc(quand)}</p><h3>${lien(p)}</h3><p class="meta">${temps(p)}${tag(parPersonne(prixAssiette(p)), 'sm')}</p>${alerte(p)}</div>
    ${actions(p)}</article>`;
}

/** Avec les midis : une carte par jour. */
function parJours(plats) {
  const auj = ceJour();
  const jours = [...new Set(plats.map(jourDe))];
  return jours.map((j, k) => {
    const L = plats.filter(p => jourDe(p) === j);
    const nom = nomDuJour(j);
    const quand = j === auj ? `${L.length > 1 ? 'Aujourd’hui' : `Ce ${moitie(L[0])}`} · ${nom}`
      : j === lendemain(auj) ? `Demain · ${nom}` : lendemain(j) === auj ? `Hier · ${nom}` : nom;
    return `<article class="jour-c up" data-delai="${k * 40}"><p class="caps">${esc(quand)}</p>${L.map(p => `<div class="jour-l${etats(p)}">
      <span class="rang-v">${imagePlat(p, { classe: 'v56' })}${estCuisine(p) ? fait : ''}</span>
      <div class="rang-t"><h3>${lien(p)}</h3><p class="meta"><span><b>${estMidi(p) ? 'Midi' : 'Soir'}</b>${p.minutes ? `${NB}· ${esc(p.minutes)}${NB}min` : ''}</span>${tag(parPersonne(prixAssiette(p)), 'sm')}</p>${alerte(p)}</div>
      ${actions(p)}</div>`).join('')}</article>`;
  }).join('');
}

/** « Et le midi ? » : l'option, proposée une fois ou deux. */
function invitation(midis) {
  const { rapides, montant } = ajoutMidis();
  const un = midis.length === 1;
  const effet = montant > 0.005
    ? `Pour ${etat.liste.personnes}, ${un ? 'il ajoute' : 'ils ajoutent'} ${euros(montant)} à ta liste.`
    : `Pour ${etat.liste.personnes}, ${un ? 'il ne coûte' : 'ils ne coûtent'} rien de plus${NB}: tout est déjà sur ta liste.`;
  return `<section class="invite">
    <div class="invite-h"><span class="empile">${midis.slice(0, 5).map(p => imagePlat(p, { classe: 'v44' })).join('')}</span>${tag(`dès ${parPersonne(Math.min(...midis.map(prixAssiette)))}`, 'penche')}</div>
    <h2>Et le midi${NB}?</h2>
    <p>${esc(`${pluriel(midis.length, 'plat')}${rapides ? (un ? ' rapide' : ' rapides') : ''} cette semaine, ${un ? 'fait' : 'faits'} avec les mêmes promos. ${effet}`)}</p>
    <div class="invite-b"><button type="button" class="btn petit" data-midis="oui" data-k="midis">${icone('plus', 18, { trait: 2.6 })}Ajouter les midis</button>
      <button type="button" class="lien" data-midis="non">Plus tard</button></div>
    <p class="note">Tu peux aussi l’allumer dans Profil, Réglages.</p></section>`;
}

export const inviter = () => `<section class="inviter"><h2>Crée ton compte gratuit</h2>
  <p>Retrouve ta liste sur tous tes appareils, garde tes recettes préférées et suis ce que tu économises.</p>
  <a class="btn jaune petit" href="inscription">Créer un compte</a><a class="lien" href="connexion">J’ai déjà un compte</a></section>`;
