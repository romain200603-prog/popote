// Les réglages : le menu sur mesure, les rayons, le compte. Chaque réglage s'applique tout de suite.
import { etat, sauverProfil } from '../store.js';
import { prefs, regler } from '../prefs.js';
import { EXCLUSIONS } from '../calc.js';
import {
  diners, reglerDiners, midisSemaine, midisVoulus, reglerMidis, basculerJourMidi, ajoutMidis, coutSemaine, depassement, changerPersonnes,
} from '../magasin.js';
import { rayonsRanges } from '../courses.js';
import { numeroDuJour, jourAbrege, nomDuJour } from '../dates.js';
import { enteteRetour, compteur, pasDe, segments, puce, bascule, barre, ligneMenu } from '../pieces.js';
import { icone } from '../icones.js';
import { ouvrirBudget } from '../feuilles/budget.js';
import { esc, euros, pers, pluriel, toast, traduire, NB } from '../ui.js';

const PAS = 5;
const [MINI, MAXI] = [15, 150];
const REGIMES = { porc: 'Sans porc', boeuf: 'Sans bœuf', volaille: 'Sans volaille', poisson: 'Sans poisson' };
const TOUS = Object.keys(EXCLUSIONS);

/** Un réglage : son titre, et ce qui se touche à droite. */
const reglage = (titre, droite) => `<div class="reglage"><h2>${esc(titre)}</h2>${droite}</div>`;

function parSemaine() {
  const tous = diners().length;
  if (tous < 4) return '';
  const choisi = Math.min(prefs.diners ?? tous, tous);
  const choix = Array.from({ length: tous - 2 }, (_, k) => [k + 3, String(k + 3)]);
  return `<section class="pile-8"><h2>Dîners par semaine</h2>${segments('diners', choix, choisi, 'Dîners par semaine')}
    ${choisi < tous ? '<p class="note">Les derniers dîners de la semaine sortent de ta liste. Tu peux toujours les remettre.</p>' : ''}</section>`;
}

function phraseMidis() {
  if (!midisVoulus().length) return '<p class="note">Aucun midi cette semaine les jours choisis.</p>';
  const { nombre, rapides, montant } = ajoutMidis();
  const coche = icone('coche', 17, { trait: 2.6 });
  const debut = `${pluriel(nombre, 'midi')} cette semaine`;
  if (etat.liste.terminee_le) return `<p class="avec-coche">${coche}<span>${debut}. Tes courses sont faites${NB}: rouvre ta liste pour ajouter ce qui manque.</span></p>`;
  return `<p class="avec-coche">${coche}<span><b>${debut}${NB}: ${montant > 0.005 ? `+${euros(montant)}` : 'rien de plus'} sur ta liste.</b>
    Des plats${rapides ? ' rapides,' : ''} faits avec les promos de la semaine.</span></p>`;
}

function midis() {
  if (!etat.semaine) return '';
  const cases = midisSemaine();
  const jours = prefs.joursMidis || cases.map(m => numeroDuJour(m.jour));
  const suite = !cases.length ? '<p class="note">Le menu de cette semaine n’a pas de midis. Ils s’ajouteront dès qu’un menu en proposera.</p>'
    : `<p class="caps">Quels midis${NB}?</p><div class="puces egales" role="group" aria-label="Quels midis ?">${cases.map(m =>
      puce('jour', m.jour, jourAbrege(m.jour), jours.includes(numeroDuJour(m.jour)), { lu: nomDuJour(m.jour) })).join('')}</div><hr>${phraseMidis()}`;
  return `<section class="pile-8"><h2>Repas du midi</h2><div class="fond pile">
    <label class="ligne-bascule"><span class="tuile">${icone('soleil', 21)}</span><span><b>Prévoir aussi les midis</b><small>Les jours que tu veux</small></span>
      ${bascule('midis', prefs.midis, 'Prévoir aussi les midis')}</label>${prefs.midis ? suite : ''}</div></section>`;
}

function budget() {
  const b = prefs.budget;
  const haut = reglage('Budget des courses', compteur('budget', b ?? MINI - PAS, b ? `${b}${NB}€` : 'Aucun', { min: MINI - PAS, max: MAXI, quoi: 'Budget des courses' }));
  if (!b || !etat.semaine) return `<section>${haut}</section>`;
  const cout = coutSemaine();
  const trop = depassement();
  return `<section class="pile-8">${haut}${barre(cout / b, `haute${trop ? ' att' : ''}`)}
    <p class="avec-coche${trop ? ' att' : ''}">${icone(trop ? 'alerte' : 'coche', 17, { trait: trop ? 2 : 2.6 })}<span>Cette semaine${NB}: ${euros(cout)}, ${trop ? `${euros(trop)} au-dessus de ton budget` : 'dans ton budget'}.</span></p>
    ${trop && !etat.liste.terminee_le ? '<button type="button" class="lien" data-act="budget" data-k="voir-budget">Voir comment y rentrer</button>' : ''}</section>`;
}

const regimes = () => `<section class="pile-8"><h2>Régimes et goûts</h2><div class="puces" role="group" aria-label="Régimes et goûts">
  ${TOUS.map(t => puce('regime', t, REGIMES[t], prefs.exclusions.includes(t))).join('')}
  ${puce('regime', 'tous', 'Végétarien', TOUS.every(t => prefs.exclusions.includes(t)))}</div>
  <p class="note">Facultatif. Ce choix ${etat.user ? 'est gardé sur ton compte' : 'reste sur cet appareil'}, seulement pour signaler les dîners concernés.</p></section>`;

const compte = () => (etat.user
  ? `<div class="fond menu-lignes"><p class="lm"><span class="lm-t"><b>E-mail</b></span><span class="lm-v">${esc(etat.user.email)}</span></p>${ligneMenu('profil', 'Mon compte', { href: 'compte', detail: 'Prénom, mot de passe, déconnexion' })}</div>`
  : `<div class="fond pile"><p class="sub">Sans compte, ta liste et tes réglages restent sur cet appareil.</p>
    <a class="btn" href="inscription?retour=/reglages">Créer un compte</a><a class="lien centre-l" href="connexion?retour=/reglages">J’ai déjà un compte</a></div>`);

let minuteur = null;
/** Le foyer s'enregistre sur l'appareil tout de suite, et sur le compte une fois les réglages posés. */
function foyer(patch) {
  regler(patch);
  clearTimeout(minuteur);
  minuteur = setTimeout(() => sauverProfil({ personnes: prefs.personnes, exclusions: prefs.exclusions }).catch(e => toast(traduire(e))), 600);
}

export function reglages(el, ctx) {
  document.title = 'Réglages · PopoteMenu';
  el.innerHTML = `<div class="w page"><div class="col pile-26">
    ${enteteRetour('profil', 'Profil', 'Mon menu sur mesure')}
    ${reglage('À table', compteur('personnes', prefs.personnes, pers(prefs.personnes), { quoi: 'Nombre de personnes à table' }))}
    ${parSemaine()}${midis()}${budget()}${regimes()}
    <section class="pile-8"><label class="ligne-bascule carte"><span class="tuile">${icone('horloge', 21)}</span><span><b>30${NB}min maximum en semaine</b><small>Les plats longs passent au week-end</small></span>
      ${bascule('courte', prefs.semaineCourte, '30 minutes maximum en semaine')}</label>
      ${prefs.semaineCourte && etat.extras.ordre.length ? '<p class="note">Cette semaine garde l’ordre que tu as choisi.</p>' : ''}</section>
    <a class="carte-l" href="rayons"><span class="tuile">${icone('rayons', 21)}</span><span class="lm-t"><b>Ordre des rayons</b><small>${rayonsRanges() ? 'Rangés à ta façon' : 'Comme dans ton magasin'}</small></span>${icone('chevron', 18)}</a>
    <section class="pile-8"><h2 class="caps">Ton compte</h2>${compte()}</section>
    <section class="pile-8"><h2 class="caps">À propos</h2><nav class="fond menu-lignes" aria-label="À propos">
      ${ligneMenu('document', 'Conditions d’utilisation', { href: 'conditions' })}
      ${ligneMenu('main', 'Confidentialité', { href: 'confidentialite' })}
      ${ligneMenu('banque', 'Mentions légales', { href: 'mentions-legales' })}</nav></section>
  </div></div>`;

  el.onclick = e => {
    const pas = pasDe(e);
    if (pas?.nom === 'personnes') {
      foyer({ personnes: Math.min(8, Math.max(1, prefs.personnes + pas.pas)) });
      if (etat.liste && !etat.liste.terminee_le) changerPersonnes(prefs.personnes);
    } else if (pas?.nom === 'budget') {
      const b = (prefs.budget ?? MINI - PAS) + pas.pas * PAS;
      regler({ budget: b < MINI ? null : Math.min(MAXI, b) });
    } else if (e.target.closest('[data-segment=diners]')) reglerDiners(Number(e.target.closest('[data-segment]').dataset.v));
    else if (e.target.closest('[data-jour]')) {
      const avant = prefs.joursMidis;
      basculerJourMidi(e.target.closest('[data-jour]').dataset.jour);
      if (prefs.joursMidis === avant) return toast('Garde au moins un midi, ou éteins l’option.');
    } else if (e.target.closest('[data-regime]')) {
      const t = e.target.closest('[data-regime]').dataset.regime;
      const X = prefs.exclusions;
      const tous = TOUS.every(x => X.includes(x));
      foyer({ exclusions: t === 'tous' ? (tous ? [] : TOUS) : TOUS.filter(x => (x === t ? !X.includes(x) : X.includes(x))) });
    } else if (e.target.closest('[data-act=budget]')) return ouvrirBudget();
    else return undefined;
    return ctx.rerendre();
  };
  el.onchange = e => {
    if (e.target.dataset.bascule === 'midis') reglerMidis(e.target.checked);
    else if (e.target.dataset.bascule === 'courte') regler({ semaineCourte: e.target.checked });
    else return;
    ctx.rerendre();
  };
}
