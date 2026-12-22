// Le mode magasin, en plein écran : un rayon à la fois, en grandes lignes.
import { etat } from '../store.js';
import { totauxListe, cochesDe } from '../magasin.js';
import { estCoche, basculerCoche, basculerCocheAjout, basculerPasTrouve, textePasTrouve, aDecider, detailAjout, lignesParRayon, terminer } from '../courses.js';
import { ecranAllume, garderAllume } from '../eveil.js';
import { barre, prix } from '../pieces.js';
import { icone } from '../icones.js';
import { ouvrirArticle, carteManque, repondreManque } from '../feuilles/article.js';
import { naviguer } from '../nav.js';
import { $, esc, euros, NB } from '../ui.js';

let choisi = null;          // le rayon affiché, par son titre
let rouverts = new Set();   // les rayons repliés que la personne a rouverts

/** Les rayons de la liste, puis les ajouts. */
function rayonsDe(T) {
  const { pasTrouves } = etat.extras;
  const R = lignesParRayon(T.enRayon).map(r => ({
    titre: r.rayon,
    lignes: r.lignes.map(l => {
      const manque = pasTrouves.includes(l.a.id);
      return {
        id: l.a.id, nom: l.a.nom, detail: [l.a.format, l.k > 1 ? `×${NB}${l.k}` : ''].filter(Boolean).join(' · '),
        prix: l.prix, promo: l.promo, coche: !manque && estCoche(l.a.id), manque, aDecider: aDecider(l.a.id),
      };
    }),
  }));
  if (T.ajouts.length) {
    R.push({
      titre: 'Tes ajouts',
      lignes: T.ajouts.map(j => ({ id: j.id, nom: j.nom, detail: detailAjout(j), prix: j.prix ?? null, promo: j.prixNormal > j.prix, coche: !!j.coche, ajout: true })),
    });
  }
  for (const r of R) {
    r.faits = r.lignes.filter(l => l.coche).length;
    r.aPrendre = r.lignes.filter(l => !l.manque).length; // sans les articles pas trouvés
    r.fini = r.faits === r.aPrendre;
    r.quitte = r.fini && !r.lignes.some(l => l.aDecider); // fini, et plus rien à décider
  }
  return R;
}

function ligne(l) {
  if (l.manque) {
    return `<div class="art"><span class="marque manque">${icone('croix', 17, { trait: 2.8 })}</span>
      <span class="art-n"><span>${esc(l.nom)}</span><small class="att">${esc(textePasTrouve(l.id))}</small></span>
      <button type="button" class="lien" data-trouve="${esc(l.id)}" data-k="t-${esc(l.id)}" aria-label="Annuler, ${esc(l.nom)}">Annuler</button></div>${carteManque(l.id)}`;
  }
  return `<div class="art${l.coche ? ' pris' : ''}"><label>
      <input type="checkbox" class="coche-r" data-coche="${esc(l.id)}"${l.ajout ? ' data-ajout' : ''} data-k="c-${esc(l.id)}"${l.coche ? ' checked' : ''}>
      <span class="art-n"><span>${esc(l.nom)}</span>${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</span>
      ${l.prix == null ? '<span class="sans-prix">sans prix</span>' : prix(l.prix, l.promo)}</label>
    ${l.ajout ? '' : `<button type="button" class="rond nu" data-plus="${esc(l.id)}" data-k="p-${esc(l.id)}" aria-label="Que faire de ${esc(l.nom)}${NB}?">${icone('points', 21)}</button>`}</div>`;
}

/** Un rayon fini, ou passé sans tout prendre : une ligne qu'on peut rouvrir. */
function replie(r) {
  const ouvert = rouverts.has(r.titre);
  return `<div><button type="button" class="rayon-r" data-rouvrir="${esc(r.titre)}" data-k="r-${esc(r.titre)}" aria-expanded="${ouvert}">
      <span class="marque${r.fini ? ' ok' : ''}">${icone('coche', 14, { trait: 3.4 })}</span><b>${esc(r.titre)}</b>
      <small>${r.aPrendre ? `${r.faits} sur ${r.aPrendre}` : 'pas trouvé'}</small>${icone('chevronBas', 18)}</button>
    ${ouvert ? r.lignes.map(ligne).join('') : ''}</div>`;
}

/** Combien d'articles, et pour combien. Le mot s'accorde avec le total : « 0 sur 17 articles ». */
function compte(T) {
  const n = cochesDe(T);
  const panier = T.lignes.reduce((x, l) => x + (estCoche(l.a.id) ? l.prix : 0), 0) + T.ajouts.reduce((x, j) => x + (j.coche ? j.prix ?? 0 : 0), 0);
  return { n, html: `<p><b>${n}</b> <span>sur ${T.articles}</span><small>${T.articles > 1 ? 'articles' : 'article'} dans le panier</small></p>
    <div><small>Déjà dans le panier</small><span class="tag">${euros(panier)}</span></div>` };
}

export function magasin(el, ctx) {
  document.title = 'Mode magasin · PopoteMenu';
  if (!etat.semaine || etat.liste.terminee_le || !totauxListe().articles && !totauxListe().pasTrouves.length) return naviguer('/liste', { remplacer: true });
  if (!ctx.garder) { choisi = null; rouverts = new Set(); }
  const rendreEcran = garderAllume();
  let R = [];
  let rang = 0;
  let minuteur = null;

  /** Le rayon affiché reste le même tant qu'on n'en change pas, même si on décoche ailleurs. */
  function situer() {
    R = rayonsDe(totauxListe());
    rang = R.findIndex(r => r.titre === choisi);
    if (rang < 0) rang = R.findIndex(r => !r.fini);
    if (rang < 0) rang = R.length - 1;
    choisi = R[rang].titre;
  }
  const suivant = () => R.slice(rang + 1).find(r => !r.fini);

  /** Le dernier article du rayon vient d'être coché : on passe au suivant, après un court instant. */
  function avancer() {
    clearTimeout(minuteur);
    const suite = R[rang].quitte && (suivant() || R.find(r => !r.fini));
    if (suite) minuteur = setTimeout(() => aller(suite.titre), 800);
  }

  function aller(titre) {
    choisi = titre;
    rouverts.clear();
    dessiner(true);
    scrollTo({ top: 0 });
    $('.mag-b h2', el).focus({ preventScroll: true });
  }

  function dessiner(nouveau = false) {
    situer();
    const r = R[rang];
    const suite = suivant();
    const T = totauxListe();
    const { n, html } = compte(T);
    const autres = R.filter((x, k) => k !== rang && (x.fini || k < rang));
    el.innerHTML = `<div class="magasin">
      <header class="mag-h"><div class="w">
        <div class="tete-l"><h1 tabindex="-1">Mode magasin</h1><a class="btn petit" href="liste" data-retour>Quitter</a></div>
        <div class="mag-c">${html}</div>${barre(n / Math.max(1, T.articles))}
        <p class="mag-r"><span class="avec-ico" data-eveil${ecranAllume() ? '' : ' hidden'}>${icone('soleil', 14)}Écran allumé</span><span class="avec-ico">${icone('wifi', 14)}Marche sans réseau</span></p>
      </div></header>
      <div class="mag-b"><div class="w">
        <section class="${nouveau ? 'up' : ''}"><div class="titre"><h2 tabindex="-1">${esc(r.titre)}</h2><span>Rayon ${rang + 1} sur ${R.length}</span></div>${r.lignes.map(ligne).join('')}</section>
        ${autres.map(replie).join('')}</div></div>
      <div class="mag-p">${suite ? `<button type="button" class="btn" data-suivant data-k="suite">Rayon suivant${NB}: ${esc(suite.titre)}</button>`
        : `<button type="button" class="btn" data-fini data-k="suite">${icone('coche', 20, { trait: 2.6 })}J’ai fini mes courses</button>`}</div></div>`;
    avancer();
  }
  dessiner();

  el.onchange = e => {
    const { coche, ajout } = e.target.dataset;
    if (!coche) return;
    if (ajout != null) basculerCocheAjout(coche); else if (estCoche(coche) !== e.target.checked) basculerCoche(coche);
    navigator.vibrate?.(8);
    e.target.closest('.art').classList.toggle('pris', e.target.checked);
    situer();
    // Dans un rayon rouvert, son compte change aussi : tout se redessine.
    if (!R[rang].lignes.some(l => l.id === coche)) { const k = e.target.dataset.k; dessiner(); el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); return; }
    const T = totauxListe();
    const { n, html } = compte(T);
    $('.mag-c', el).innerHTML = html;
    $('.mag-h .bar i', el).style.width = `${(n / Math.max(1, T.articles)) * 100}%`;
    avancer();
  };

  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.manque) repondreManque(b);
    else if (d.plus) ouvrirArticle(totauxListe().enRayon.find(l => l.a.id === d.plus), { enRayon: true });
    else if (d.trouve) { basculerPasTrouve(d.trouve); ctx.rerendre(); }
    else if (d.rouvrir) { if (!rouverts.delete(d.rouvrir)) rouverts.add(d.rouvrir); ctx.rerendre(); }
    else if ('suivant' in d) aller(suivant().titre);
    else if ('fini' in d) { terminer(); naviguer('/recap', { remplacer: true }); }
  };
  return () => { clearTimeout(minuteur); rendreEcran(); };
}
