// La recette d'un plat : de la semaine, d'une semaine passée, ou gardée en favori.
import { etat, estFavori, idRecette } from '../store.js';
import { prefs } from '../prefs.js';
import { base, indexer, quantite, enPromo, pct, prixParPersonne, promosDuPlat, contient } from '../calc.js';
import {
  contenu, platDeLaSemaine, platDuSoir, origine, midisSemaine, estMidi, estCuisine, estRetire, estCongele, assiettes, reglerAssiettes,
  remplacable, basculerRetire, basculerCuisine, noteDe, quelSoir, contientInterdit,
} from '../magasin.js';
import { semaineConnue, semaineDuPlat, chargerPassees, repasDuMenu, noteDuRepas, assiettesDe } from '../historique.js';
import { periodeLongue } from '../dates.js';
import { platDuFavori, peutRefaire } from '../refaire.js';
import { toucherFavori, oterFavori } from '../favori.js';
import { texteContient, minuscule } from '../mots.js';
import { envoyer } from '../toile.js';
import { compteur, pasDe, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { ouvrirRemplacer } from '../feuilles/remplacer.js';
import { ouvrirRefaire } from '../feuilles/refaire.js';
import { ouvrirNote, noteDonnee } from '../feuilles/note.js';
import { effacerPlat } from '../minuteurs.js';
import { naviguer } from '../nav.js';
import { esc, euros, baisse, parPersonne, pers, gens, pluriel, jourLong, adresse, vide, NB } from '../ui.js';

// ---------------------------------------------------------------- Morceaux
const mot = (texte, symbole = '', classe = '') => `<p class="mot${classe}">${symbole ? icone(symbole, 18) : ''}<span>${esc(texte)}</span></p>`;

const enTete = (sur, p, promos = 0) => `<header class="fiche-h"><p class="caps">${esc(sur)}</p><h1 tabindex="-1">${esc(p.nom)}</h1>
  <p class="meta">${p.minutes ? `<span>${icone('horloge', 16)}${esc(p.minutes)}${NB}min</span>` : ''}${promos ? `<span class="vert">${icone('tag', 16)}${pluriel(promos, 'produit')} en promo</span>` : ''}</p></header>`;

/** Les ingrédients pour n assiettes. A : les articles de la semaine, pour les noms et les promos. */
function ingredients(p, n, b, A, droite) {
  const placard = (p.placard || []).map(minuscule);
  return `<section class="partie"><div class="reglage"><h2>Ingrédients</h2>${droite}</div>
    <ul class="ingr">${(p.ingredients || []).map(i => {
    const a = A[i.article];
    return `<li><span>${esc(i.nom || a?.nom || '')}${enPromo(a) ? tag(baisse(pct(a)), 'sm') : ''}</span><span>${esc(quantite(i, n, b))}</span></li>`;
  }).join('')}</ul>${placard.length ? `<p class="note">Dans ton placard${NB}: ${esc(placard.join(', '))}.</p>` : ''}</section>`;
}

const preparation = p => (p.etapes?.length
  ? `<section class="partie"><h2>Préparation</h2><ol class="etapes">${p.etapes.map(e => `<li><p>${esc(e)}</p></li>`).join('')}</ol></section>` : '');

/** Le texte envoyé quand on partage une recette. */
const enTexte = (p, n, b, A) => [
  `${p.nom}${p.minutes ? ` (${p.minutes}${NB}min)` : ''}`, '', `Pour ${gens(n)}${NB}:`,
  ...(p.ingredients || []).map(i => `- ${i.nom || A[i.article]?.nom || ''}${NB}: ${quantite(i, n, b)}`),
  '', `Le menu de la semaine au prix des promos${NB}: ${adresse('')}`,
].join('\n');

/** La page : la photo et ses boutons, le texte à côté, et les boutons du bas s'il y en a. */
function fiche(el, { p, c = null, retour = './', favori = true, haut, barre = '', corps, partage }) {
  document.title = `${p.nom} · PopoteMenu`;
  document.body.classList.toggle('barre-tel', !!barre);
  const garde = estFavori(p.id);
  el.innerHTML = `<div class="w page fiche-page"><article class="fiche">
    <div class="fiche-photo">${imagePlat(p, { grande: true, prioritaire: true })}
      <div class="flotte"><a class="rond" href="${esc(retour)}" data-retour aria-label="Retour">${icone('retour', 22)}</a>
        <button type="button" class="rond" data-act="partager" data-k="partager" aria-label="Partager la recette">${icone('partage', 20)}</button>
        ${favori ? `<button type="button" class="rond" data-act="favori" data-k="favori" aria-pressed="${garde}" aria-label="${garde ? 'Retirer de mes favoris' : 'Garder dans mes favoris'}">${icone('coeur', 21, { plein: garde })}</button>` : ''}</div>
      ${c ? tag(parPersonne(prixParPersonne(c, p)), 'penche') : ''}</div>
    <div class="fiche-t">${haut}${barre ? `<div class="barre-bas">${barre}</div>` : ''}${corps}</div>
  </article></div>`;
  return act => { if (act === 'partager') envoyer({ mots: partage, copie: 'Recette copiée. Colle-la dans un message.' }); };
}

const introuvable = (el, texte = 'Ce plat n’est pas au menu cette semaine.') => {
  document.title = 'Recette introuvable · PopoteMenu';
  document.body.className = '';
  el.innerHTML = vide('Recette introuvable', texte, '<a class="btn" href="./">Voir le menu de la semaine</a>');
};

// ---------------------------------------------------------------- Cette semaine
// Le dernier plat ouvert et son dîner d'origine : si ce soir change de plat, la page suit le soir.
let vu = null; // { id, soir, favori }
let depuisFavori = null;

export function recette(el, ctx) {
  const id = ctx.params[0];
  const p = platDeLaSemaine(id);
  if (p) {
    vu = { id, soir: estMidi(p) ? null : origine(id), favori: depuisFavori === id };
    return cetteSemaine(el, ctx, p);
  }
  const c = etat.semaine?.contenu;
  const suivi = vu?.id === id ? vu : null;
  if (suivi?.favori && estFavori(id)) return naviguer(`/favoris/${idRecette(id)}`, { remplacer: true });
  const soir = suivi?.soir ?? (c?.plats.some(d => d.id === id) ? id : null);
  const pose = soir && platDuSoir(soir);
  if (pose) return naviguer(`/recette/${pose.id}`, { remplacer: true });
  const autre = c && [...(c.rechanges || []), ...midisSemaine()].find(x => x.id === id);
  if (autre) return horsMenu(el, ctx, c, autre);
  if (estFavori(id)) return naviguer(`/favoris/${idRecette(id)}`, { remplacer: true });
  return dUnMenuPasse(el, ctx, id);
}

/** Un lien reçu la semaine dernière, ou une page gardée d'un menu à l'autre : la recette est dans un menu passé. */
async function dUnMenuPasse(el, ctx, id) {
  let s = semaineDuPlat(id);
  if (!s) {
    el.innerHTML = '<div class="chargement">Chargement…</div>';
    await chargerPassees().catch(console.error);
    if (!ctx.ici()) return undefined;
    s = semaineDuPlat(id);
  }
  return s ? naviguer(`/semaines/${s.id}/${id}`, { remplacer: true }) : introuvable(el);
}

function cetteSemaine(el, ctx, p) {
  const c = contenu();
  const A = indexer(c);
  const n = assiettes(p);
  const [midi, retire, cuisine] = [estMidi(p), estRetire(p), estCuisine(p)];
  const ce = midi ? 'midi' : 'dîner';
  const promos = promosDuPlat(c, p);
  const interdits = contientInterdit(p);
  const note = noteDe(p);

  const geste = fiche(el, {
    p, c, partage: enTexte(p, n, base(c), A),
    haut: enTete(quelSoir(p), p, promos.length),
    barre: p.etapes?.length ? `${remplacable(p) ? `<button type="button" class="rond" data-act="remplacer" data-k="remplacer" aria-label="Remplacer ce dîner">${icone('echange', 21)}</button>` : ''}
      <a class="btn" href="cuisine/${esc(p.id)}">${icone('lecture', 18)}Cuisiner pas à pas</a>` : '',
    corps: `${cuisine ? `<div class="mot entre-b">${note ? noteDonnee(note, 24) : `<span>${midi ? 'Midi' : 'Dîner'} cuisiné, pas encore noté</span>`}
        <button type="button" class="lien" data-act="noter" data-k="noter">${note ? 'Modifier' : 'Noter'}</button></div>` : ''}
      ${estCongele(p) ? mot('Pense à le décongeler la veille, au réfrigérateur.', 'flocon') : ''}
      ${interdits.length ? mot(`${texteContient(interdits)}. Tu peux le retirer de ta liste.`, 'alerte', ' att') : ''}
      ${retire ? mot(`Ce ${ce} n’est pas dans ta liste de courses${NB}: ses ingrédients n’y sont pas comptés.`) : ''}
      ${ingredients(p, n, base(c), A, compteur('assiettes', n, pers(n), { max: 12, quoi: `Assiettes pour ce ${ce}` }))}
      ${preparation(p)}
      ${promos.length ? `<section class="partie"><div><h2>Les promos de ce plat</h2><p class="note">Valables jusqu’au ${esc(jourLong(etat.semaine.fin).toLowerCase())}</p></div>
        <ul>${promos.map(a => `<li class="promo-l"><span>${esc(a.nom)}${a.format ? `<small>${esc(a.format)}</small>` : ''}</span><span><s>${euros(a.prix_normal)}</s>${tag(euros(a.prix))}</span></li>`).join('')}</ul></section>` : ''}
      <div class="gestes">
        ${retire ? '' : `<button type="button" class="btn sec" data-act="cuisine" data-k="cuisine">${icone(cuisine ? 'annuler' : 'coche', 19)}${cuisine ? 'Pas encore cuisiné' : 'C’est cuisiné'}</button>`}
        ${cuisine ? '' : `<button type="button" class="btn sec" data-act="retirer" data-k="retirer">${icone(retire ? 'annuler' : 'croix', 19)}${retire ? 'Remettre dans ma liste' : `Je ne fais pas ce ${ce}`}</button>`}
      </div>`,
  });

  el.onclick = e => {
    const pas = pasDe(e);
    if (pas) { reglerAssiettes(p, n + pas.pas); return ctx.rerendre(); }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'favori') return toucherFavori(p, c);
    if (act === 'remplacer') return ouvrirRemplacer(p);
    if (act === 'noter') return ouvrirNote(p);
    if (act === 'retirer') { basculerRetire(p); return ctx.rerendre(); }
    if (act === 'cuisine') {
      basculerCuisine(p);
      if (!cuisine) effacerPlat(p.id);
      ctx.rerendre();
      return cuisine || noteDe(p) ? undefined : ouvrirNote(p);
    }
    return geste(act);
  };
}

/** Une recette de rechange, ou un midi quand l'option est éteinte : à lire, sans la liste de courses. */
function horsMenu(el, ctx, c, p) {
  const n = etat.liste?.personnes ?? prefs.personnes;
  const A = indexer(c);
  const geste = fiche(el, {
    p, c, partage: enTexte(p, n, base(c), A),
    haut: enTete('Une idée de la semaine', p, promosDuPlat(c, p).length),
    corps: `${mot('Ce plat n’est pas dans ton menu cette semaine.', 'info')}
      ${ingredients(p, n, base(c), A, `<span class="note">Pour ${gens(n)}</span>`)}${preparation(p)}`,
  });
  el.onclick = e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    return act === 'favori' ? toucherFavori(p, c) : geste(act);
  };
}

// ---------------------------------------------------------------- Une semaine passée
export async function recettePassee(el, ctx) {
  const [semaine, plat] = ctx.params;
  if (!semaineConnue(semaine)) await chargerPassees().catch(console.error);
  if (!ctx.ici()) return undefined;
  const s = semaineConnue(semaine);
  const r = s && repasDuMenu(s, plat);
  if (!r) return introuvable(el, 'Cette semaine n’est plus disponible.');
  const { plat: p, jour, midi } = r;
  const c = s.contenu;
  const A = indexer(c);
  const n = assiettesDe(s, p);
  const note = noteDuRepas(s, p);
  const interdits = contient(p, prefs.exclusions);
  const geste = fiche(el, {
    p, c, retour: `semaines/${s.id}`, partage: enTexte(p, n, base(c), A),
    haut: enTete(jour ? `${jourLong(jour)}${midi ? ' · midi' : ''}` : `Semaine ${periodeLongue(s.debut, s.fin)}`, p, promosDuPlat(c, p).length),
    corps: `${note ? `<p class="mot">${noteDonnee(note, 24)}</p>` : ''}
      ${interdits.length ? mot(`${texteContient(interdits)}.`, 'alerte', ' att') : ''}
      ${ingredients(p, n, base(c), A, `<span class="note">Pour ${gens(n)}</span>`)}${preparation(p)}
      ${c.exemple ? mot(`Démonstration${NB}: prix fictifs.`, 'info') : ''}
      <div class="gestes"><a class="btn sec" href="./">Voir le menu de la semaine</a></div>`,
  });
  el.onclick = e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    return act === 'favori' ? toucherFavori(p, c) : geste(act);
  };
  return undefined;
}

// ---------------------------------------------------------------- Un favori
export function recetteFavorite(el, ctx) {
  const id = ctx.params[0];
  const auMenu = platDuFavori(id);
  if (auMenu) {
    depuisFavori = auMenu.id;
    return naviguer(`/recette/${auMenu.id}`, { remplacer: true });
  }
  const p = etat.favoris.get(id);
  if (!p) return introuvable(el, 'Cette recette n’est pas dans tes favoris.');
  const n = prefs.personnes;
  const b = Number(p.personnes_base) || 4;
  const geste = fiche(el, {
    p, retour: 'favoris', partage: enTexte(p, n, b, {}),
    haut: `${enTete('Recette favorite', p)}<p class="note">Pas au menu cette semaine${NB}: les prix ne sont pas connus.</p>`,
    barre: peutRefaire() ? `<button type="button" class="btn" data-act="refaire" data-k="refaire">${icone('echange', 19)}Refaire ce dîner</button>` : '',
    corps: `${ingredients(p, n, b, {}, `<span class="note">Pour ${gens(n)}</span>`)}${preparation(p)}`,
  });
  el.onclick = async e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'refaire') return ouvrirRefaire(id, p);
    if (act === 'favori') { naviguer('/favoris', { remplacer: true }); return oterFavori(id); }
    return geste(act);
  };
  return undefined;
}
