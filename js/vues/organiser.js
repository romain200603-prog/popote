// Organiser sa semaine : changer un repas de jour, régler ses assiettes, le sauter, et cuisiner d'abord ce qui se garde peu.
import { etat } from '../store.js';
import {
  diners, midisActifs, avecMidis, repasGardes, compter, periodeSemaine, jourDe, estRetire, estCuisine, estCongele, assiettes, reglerAssiettes,
  ecartAssiettes, remplacable, basculerRetire, changerOrdre, changerOrdreMidis, echanger, alerteFragile, limiteFragiles, jourCourses,
  avancement, texteAvancement, basculerCongele, texteFragiles, totauxListe, platDeLaSemaine,
} from '../magasin.js';
import { ceJour, jourNumero, nomDuJour } from '../dates.js';
import { ranger } from '../glisser.js';
import { entete, segments, compteur, pasDe, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { ouvrirRemplacer } from '../feuilles/remplacer.js';
import { naviguer } from '../nav.js';
import { $, esc, euros, moins, pers, pluriel, toast, NB } from '../ui.js';

let cote = 'soir';
let ouvert = null;

/** « 2 invités : + 5,98 € sur la liste » */
function ecart(p, n) {
  const plus = n - etat.liste.personnes;
  const qui = plus > 0 ? pluriel(plus, 'invité') : `${pluriel(-plus, 'assiette')} de moins`;
  const montant = ecartAssiettes(p);
  if (Math.abs(montant) < 0.005) return `${qui}${NB}: rien ne change sur la liste`;
  return `${qui}${NB}: ${montant > 0 ? '+' : '\u2212'}${NB}${euros(Math.abs(montant))} sur la liste`;
}

function reglages(p, midi, n) {
  if (estRetire(p)) return `<div class="soir-d"><button type="button" class="lien" data-sauter data-k="sauter">Remettre ce ${midi ? 'midi' : 'dîner'}</button></div>`;
  return `<div class="soir-d"><div class="reglage"><span>Assiettes</span>${compteur('assiettes', n, String(n), { max: 12, quoi: 'Assiettes' })}</div>
    <button type="button" class="lien" data-sauter data-k="sauter">Sauter ce ${midi ? 'midi' : 'soir'}</button>
    ${remplacable(p) ? '<button type="button" class="lien" data-remplacer data-k="remplacer">Remplacer ce dîner</button>' : ''}
    ${n === etat.liste.personnes ? '' : `<p class="ecart">${ecart(p, n)}</p>`}</div>`;
}

/** Viande hachée ou poisson frais posés trop loin des courses. */
function alerte(p, f) {
  const vers = avancement(p);
  return `<div class="soir-a"><div class="alerte"><p>${icone('alerte', 18)}<span><b>${esc(f.titre)}</b>
      <small>${esc(`${f.achat} ${nomDuJour(jourCourses())}${NB}: mieux vaut ${f.pronom} cuisiner d’ici ${nomDuJour(limiteFragiles())}. La date sur la barquette fait foi.`)}</small></span></p></div>
    <div>${vers ? `<button type="button" class="btn" data-avancer data-k="avancer">${esc(texteAvancement(vers))}</button>` : ''}
      <button type="button" class="btn sec" data-congeler data-k="congeler">${icone('flocon', 17)}Je ${f.pronom} congèle</button></div></div>`;
}

function carte(p, midi) {
  const jour = jourDe(p);
  const [saute, cuisine] = [estRetire(p), estCuisine(p)];
  const n = assiettes(p);
  const f = alerteFragile(p);
  const ouverte = ouvert === p.id && !cuisine;
  const [texte, jaune] = saute ? [`Pas de ${midi ? 'midi' : 'dîner'}`] : cuisine ? [`${icone('coche', 13, { trait: 3 })}Cuisiné`]
    : jour === ceJour() ? [`Ce ${midi ? 'midi' : 'soir'}`, true] : [pers(n), n !== etat.liste.personnes];
  const classes = ['soir', ouverte && 'ouverte', f && 'fragile', cuisine && 'cuisine', saute && 'saute'].filter(Boolean).join(' ');
  const quoi = midi ? 'jour' : 'soir';
  return `<article class="${classes}" data-id="${esc(p.id)}">
    <div class="soir-h">
      <button type="button" class="poignee" data-k="poignee-${esc(p.id)}" aria-label="${esc(`Déplacer ${p.nom}, avec les flèches haut et bas`)}"${cuisine ? ' disabled' : ''}>${icone('poignee', 18)}</button>
      <button type="button" class="soir-b" data-ouvrir data-k="ouvrir-${esc(p.id)}"${cuisine ? ' disabled' : ` aria-expanded="${ouverte}"`}>${imagePlat(p, { classe: 'v52' })}
        <span><span class="caps">${esc(jourNumero(jour))}${estCongele(p) ? ' · congelé' : ''}</span><b>${esc(p.nom)}</b></span>
        <span class="capsule${jaune ? ' jaune' : ''}">${texte}</span></button>
      ${cuisine ? '' : `<span class="lu"><button type="button" tabindex="-1" data-vers="-1">Avancer d’un ${quoi}</button><button type="button" tabindex="-1" data-vers="1">Reculer d’un ${quoi}</button></span>`}
    </div>
    ${ouverte ? reglages(p, midi, n) : ''}${f ? alerte(p, f) : ''}</article>`;
}

export function organiser(el, ctx) {
  if (!etat.semaine) return naviguer('/', { remplacer: true });
  document.title = 'Organiser ma semaine · PopoteMenu';
  if (!ctx.garder) { ouvert = null; cote = 'soir'; }
  if (!avecMidis()) cote = 'soir';
  const midi = cote === 'midi';
  const plats = midi ? midisActifs() : diners();
  const T = totauxListe();
  const G = repasGardes();
  const aide = texteFragiles() || (midi
    ? 'Glisse un midi pour le changer de jour. Touche-le pour régler les assiettes ou le sauter.'
    : 'Glisse un dîner pour le changer de soir. Touche-le pour régler les assiettes ou sauter un soir.');

  el.innerHTML = `<div class="w page"><div class="col org">
    ${entete(`Semaine ${periodeSemaine()}`, 'Organiser ma semaine')}
    ${avecMidis() ? segments('cote', [['soir', 'Soirs', diners().length], ['midi', 'Midis', midisActifs().length]], cote, 'Quels repas ?') : ''}
    <p class="note">${esc(aide)}</p>
    <div class="cartes">${plats.map(p => carte(p, midi)).join('')}</div>
  <div class="bande-bas"><div><div><small>${esc(compter(G.length))} · ${pluriel(G.reduce((x, p) => x + assiettes(p), 0), 'assiette')}</small>
    <p><b>${euros(T.total)}</b>${T.economie > 0.005 ? tag(`<span class="lu">Économie${NB}: </span>${moins(T.economie)}`, 'penche') : ''}</p></div>
    <a class="btn blanc" href="./" data-retour>Terminé</a></div></div></div></div>`;

  const poser = (ids, id, clavier = false) => {
    (midi ? changerOrdreMidis : changerOrdre)(ids);
    ctx.rerendre();
    const p = platDeLaSemaine(id);
    if (clavier && p) toast(`${p.nom}${NB}: ${jourNumero(jourDe(p))}`);
  };
  const debrancher = ranger($('.cartes', el), { tete: '.soir-h', fige: id => estCuisine({ id }), fini: poser });

  el.onclick = e => {
    const s = e.target.closest('[data-segment]');
    if (s) { cote = s.dataset.v; ouvert = null; return ctx.rerendre(); }
    const p = platDeLaSemaine(e.target.closest('[data-id]')?.dataset.id);
    if (!p) return undefined;
    const pas = pasDe(e);
    if (pas) reglerAssiettes(p, assiettes(p) + pas.pas);
    else if (e.target.closest('[data-ouvrir]')) ouvert = ouvert === p.id ? null : p.id;
    else if (e.target.closest('[data-sauter]')) basculerRetire(p);
    else if (e.target.closest('[data-remplacer]')) return ouvrirRemplacer(p);
    else if (e.target.closest('[data-avancer]')) echanger(p, avancement(p));
    else if (e.target.closest('[data-congeler]')) basculerCongele(p);
    else if (e.target.closest('[data-vers]')) {
      const ids = plats.map(x => x.id);
      const ici = ids.indexOf(p.id);
      const la = ici + Number(e.target.closest('[data-vers]').dataset.vers);
      if (!ids[la] || estCuisine({ id: ids[la] })) return undefined;
      [ids[ici], ids[la]] = [ids[la], ids[ici]];
      return poser(ids, p.id, true);
    } else return undefined;
    return ctx.rerendre();
  };
  return debrancher;
}
