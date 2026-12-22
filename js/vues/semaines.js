// Mes semaines : celle en cours et les précédentes, avec ce que les courses ont coûté, et de quoi revoir chaque menu.
import { etat } from '../store.js';
import {
  bilan, mesSemaines, chargerPassees, semaineConnue, semainesTerminees, repasDe, retiresDe, noteDuRepas, quand,
} from '../historique.js';
import { noteDonnee } from '../feuilles/note.js';
import { enteteRetour, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { periodeLongue, jourNumero } from '../dates.js';
import { esc, euros, moins, cap, pluriel, vide, NB } from '../ui.js';

const VIGNETTES = 7;
let lues = false; // les menus passés se relisent une fois par visite

function carte(l) {
  const ici = l.id === etat.semaine?.id;
  // Les dîners d'abord : une semaine avec ses midis a plus de repas que de places.
  const plats = [...l.plats.filter(p => !p.midi), ...l.plats.filter(p => p.midi)].slice(0, VIGNETTES);
  const t = l.terminee;
  const cout = t ? [euros(t.total), t.articles ? pluriel(t.articles, 'article') : ''].filter(Boolean).join(`${NB}· `) : 'Courses non terminées';
  const dedans = `<div class="entre-b"><div><p class="caps">${esc(quand(l.debut))}</p><h2>${esc(cap(periodeLongue(l.debut, l.fin)))}</h2></div>
      ${t?.economie > 0.005 ? `<span class="tag"><span class="lu">Économie${NB}: </span>${moins(t.economie)}</span>` : ''}</div>
    ${plats.length ? `<div class="sem-v" role="img" aria-label="${esc(l.plats.map(p => p.nom).join(', '))}">${plats.map(p => imagePlat(p)).join('')}</div>` : ''}
    <p class="entre"><span>${cout}</span>${l.menu ? `<b>Revoir${icone('chevron', 13, { trait: 2.6 })}</b>` : ''}</p>`;
  const classe = `sem${ici ? ' ici' : ''}`;
  return l.menu ? `<a class="${classe}" href="semaines/${esc(l.id)}">${dedans}</a>` : `<div class="${classe}">${dedans}</div>`;
}

export function semaines(el, ctx) {
  document.title = 'Mes semaines · PopoteMenu';
  if (!lues) {
    lues = true;
    // Sans réseau, on montre celles qu'on a déjà lues, et on réessaiera à la prochaine visite de la page.
    chargerPassees().then(() => { if (ctx.ici()) ctx.rerendre(); }, () => { lues = false; });
  }
  const B = bilan();
  const L = mesSemaines();
  const sous = B.semaines.length ? `<p class="sub">${pluriel(B.semaines.length, 'semaine')} de courses, ${euros(B.total)} économisés.</p>` : '';
  el.innerHTML = `<div class="w page">
    ${enteteRetour('profil', 'Profil', 'Mes semaines', { sous })}
    <div class="sems">${L.map(carte).join('')}</div>
    ${L.some(l => l.id !== etat.semaine?.id) ? '' : '<p class="aucun">Tes semaines passées s’afficheront ici.</p>'}</div>`;
}

/** Une semaine à revoir, sans rien y changer : ses repas, et les notes données. */
export async function semaine(el, ctx) {
  const [id] = ctx.params;
  if (!semaineConnue(id)) {
    el.innerHTML = '<div class="chargement">Chargement…</div>';
    try { await chargerPassees(); } catch (e) { console.error(e); }
    if (!ctx.ici()) return;
  }
  const s = semaineConnue(id);
  if (!s) {
    document.title = 'Semaine introuvable · PopoteMenu';
    el.innerHTML = vide('Semaine introuvable', 'Ce menu n’est plus disponible, ou ta connexion est coupée.', '<a class="btn" href="semaines">Voir mes semaines</a>');
    return;
  }
  document.title = `Menu ${periodeLongue(s.debut, s.fin)} · PopoteMenu`;
  const t = semainesTerminees().find(x => x.id === id);
  const retires = retiresDe(s);
  const repas = ({ plat, jour, midi }) => {
    const saute = retires.includes(plat.id);
    const note = noteDuRepas(s, plat);
    return `<article class="rang${saute ? ' saute' : ''}"><span class="rang-v">${imagePlat(plat, { classe: 'v56' })}</span>
      <div class="rang-t"><p class="caps">${esc(jourNumero(jour))}${midi ? ' · midi' : ''}</p>
        <h3><a href="semaines/${esc(id)}/${esc(plat.id)}">${esc(plat.nom)}</a></h3>
        ${saute ? '<p class="meta">Pas dans ta liste</p>' : note ? noteDonnee(note, 17) : ''}</div>${icone('chevron', 16)}</article>`;
  };
  el.innerHTML = `<div class="w page"><div class="col pile-22">
    <header class="tete"><a class="retour" href="semaines">${icone('retour', 20)}Mes semaines</a>
      <p class="caps">${esc(s.contenu.enseigne || 'Lidl')} · ${esc(quand(s.debut))}</p><h1 tabindex="-1">${esc(cap(periodeLongue(s.debut, s.fin)))}</h1>
      ${t ? `<p class="sub">${euros(t.total)} de courses, ${euros(t.economie)} économisés.</p>` : ''}</header>
    <div class="rangs">${repasDe(s).map(repas).join('')}</div>
    ${s.contenu.exemple ? `<p class="note avec-ico">${icone('info', 16)}Démonstration${NB}: prix fictifs</p>` : ''}</div></div>`;
}
