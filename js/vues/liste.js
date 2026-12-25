// La liste de courses : par rayon, à cocher en magasin, enregistrée sur le compte ou sur l'appareil.
import { etat } from '../store.js';
import {
  enseigne, periodeSemaine, totauxListe, cochesDe, repas, estRetire, avecMidis, remettreTous, changerPersonnes, promosHorsMenu,
} from '../magasin.js';
import {
  estCoche, basculerCoche, basculerCocheAjout, toutDecocher, basculerMaison, basculerPasTrouve, textePasTrouve, ajouter, basculerAjout,
  detailAjout, produitsPlacard, manque, basculerPlacard, lignesParRayon, mesRestes, terminer, rouvrir,
} from '../courses.js';
import { suggestions } from '../mots.js';
import { texteListe } from '../partage.js';
import { envoyer, peutEnvoyer } from '../toile.js';
import { entete, titre2, bande, barre, compteur, pasDe, prix, puce, ligneMenu } from '../pieces.js';
import { icone } from '../icones.js';
import { ouvrirArticle, ouvrirAjout, carteManque, repondreManque, formatDe } from '../feuilles/article.js';
import { naviguer } from '../nav.js';
import { $, esc, euros, moins, cap, gens, periode, pluriel, vide, NB } from '../ui.js';

const somme = L => L.reduce((x, l) => x + l.prix, 0);

/** Une ligne à cocher, avec son « ⋯ ». */
function ligne({ id, nom, detail, montant, promo, corrige, fait, ajout = false }) {
  return `<div class="art${fait ? ' pris' : ''}"><label>
      <input type="checkbox" class="coche-r" data-coche="${esc(id)}"${ajout ? ' data-ajout' : ''} data-k="c-${esc(id)}"${fait ? ' checked' : ''}>
      <span class="art-n"><span>${esc(nom)}</span>${detail ? `<small>${esc(detail)}</small>` : ''}</span>
      ${corrige ? `<span class="corrige">${icone('crayon', 14)}<span class="lu">Prix corrigé</span></span>` : ''}
      ${montant == null ? '<span class="sans-prix">sans prix</span>' : prix(montant, promo)}</label>
    <button type="button" class="rond nu" data-plus="${esc(id)}"${ajout ? ' data-ajout' : ''} data-k="p-${esc(id)}" aria-label="${ajout ? `Modifier ${esc(nom)}` : `Que faire de ${esc(nom)}${NB}?`}">${icone('points', 20)}</button></div>`;
}
const article = l => ligne({ id: l.a.id, nom: l.a.nom, detail: formatDe(l), montant: l.prix, promo: l.promo, corrige: l.corrige, fait: estCoche(l.a.id) });
const ajoutLigne = j => ligne({ id: j.id, nom: j.nom, detail: detailAjout(j), montant: j.prix ?? null, promo: j.prixNormal > j.prix, fait: !!j.coche, ajout: true });

const section = (titre, detail, dedans) => `<section class="rayon">${titre2(titre, detail)}${dedans}</section>`;
const remettre = (quoi, l) => `<button type="button" class="lien" data-${quoi}="${esc(l.a.id)}" data-k="${quoi}-${esc(l.a.id)}" aria-label="Remettre ${esc(l.a.nom)}">Remettre</button>`;

const pasTrouve = l => `<div class="art"><span class="marque manque">${icone('croix', 14, { trait: 2.8 })}</span>
  <span class="art-n"><span>${esc(l.a.nom)}</span><small class="att">${esc(textePasTrouve(l.a.id))}</small></span>${remettre('trouve', l)}</div>${carteManque(l.a.id)}`;
const maison = l => `<div class="art sortie"><span class="marque">${icone('maison', 15)}</span>
  <span class="art-n"><span>${esc(l.a.nom)}</span><small>${esc([formatDe(l), euros(l.prix)].filter(Boolean).join(' · '))}</small></span>${remettre('maison', l)}</div>`;

const avancement = (T, n) => `<span>${n} sur ${T.articles} dans le panier · ${T.promos}\u00a0en\u00a0promo</span>
  ${n ? '<button type="button" class="lien" data-act="decocher" data-k="decocher">Tout décocher</button>' : ''}`;

/** Le total, ce qui est déjà dans le panier, et l'entrée du mode magasin. */
function resume(T) {
  const n = cochesDe(T);
  return `${bande(T, pluriel(T.articles, 'article'))}
    <div class="avance">${barre(n / Math.max(1, T.articles))}<p class="entre">${avancement(T, n)}</p></div>
    ${T.articles && !etat.liste.terminee_le ? `<a class="btn jaune" href="magasin">${icone('caddie', 21, { trait: 2.2 })}Mode magasin</a>` : ''}`;
}

function reglages() {
  const sans = repas().filter(estRetire).map(p => p.nom);
  const n = etat.liste.personnes;
  return `<div class="reglage"><span>Pour</span>${compteur('personnes', n, gens(n))}</div>
    ${sans.length ? `<div class="fond rappel"><p>Sans ${esc(sans.join(', '))}.</p>
      <button type="button" class="lien" data-act="remettre" data-k="remettre">Remettre tous les ${avecMidis() ? 'repas' : 'dîners'}</button></div>` : ''}`;
}

/** Ce qui passe des recettes au placard : à vérifier avant de partir. */
function placard() {
  const P = produitsPlacard();
  if (!P.length) return '';
  const produit = ({ nom }) => {
    const oui = manque(nom);
    return puce('placard', nom, nom, oui, { avant: icone(oui ? 'coche' : 'plus', 14, { trait: 2.6 }), lu: `${nom}, il m’en manque` });
  };
  return section('Dans ton placard', pluriel(P.length, 'produit'), `<p class="note">Les recettes de la semaine en ont besoin. Touche ce qui te manque${NB}: il passe dans ta liste.</p>
    <div class="placard">${P.map(produit).join('')}</div>`);
}

function fin() {
  const { terminee_le: finies, economie } = etat.liste;
  if (finies) {
    return `<section class="fin-c"><h2>${icone('medaille', 22)}Courses terminées</h2>
      ${economie > 0.005 ? `<p class="sub">${euros(economie)} économisés cette semaine.</p>` : ''}
      <a class="btn sec" href="recap">Revoir le récap</a><button type="button" class="lien" data-act="rouvrir" data-k="rouvrir">Annuler</button></section>`;
  }
  return `<section class="fin-c"><button type="button" class="btn" data-act="terminer" data-k="terminer">${icone('coche', 20, { trait: 2.6 })}J’ai fini mes courses</button>
    ${etat.user ? '' : '<a class="lien" href="inscription?retour=/liste">Crée un compte pour retrouver ta liste et tes économies sur tous tes appareils.</a>'}</section>`;
}

/** Tout ce qui s'achète, puis ce qui est sorti du total. */
function rayons(T) {
  const restes = mesRestes().length;
  const { debut, fin: fini } = etat.semaine;
  return `${T.ajouts.length ? section('Tes ajouts', pluriel(T.ajouts.length, 'article'), T.ajouts.map(ajoutLigne).join('')) : ''}
    ${lignesParRayon(T.lignes).map(r => section(r.rayon, euros(somme(r.lignes)), r.lignes.map(article).join(''))).join('')}
    ${T.pasTrouves.length ? section('Pas trouvés en rayon', moins(somme(T.pasTrouves)), T.pasTrouves.map(pasTrouve).join('')) : ''}
    ${T.maison.length ? section('Déjà à la maison', moins(somme(T.maison)), `${T.maison.map(maison).join('')}<p class="note mt8">Ces articles sortent du total, et ton économie est recalculée.</p>`) : ''}
    <nav class="menu-lignes mt20" aria-label="Autour de ta liste">
      ${restes ? ligneMenu('feuille', 'Ce qu’il te restera', { href: 'restes', valeur: pluriel(restes, 'paquet') }) : ''}
      ${ligneMenu('rayons', 'Ordre des rayons', { href: 'rayons', detail: 'Comme dans ton magasin' })}</nav>
    ${placard()}${fin()}
    <p class="note petite mt20">Prix du prospectus et des étiquettes, valables ${esc(periode(debut, fini))}. Ils peuvent varier selon ton magasin${NB}: vérifie-les sur place.</p>`;
}

export function liste(el, ctx) {
  document.title = 'Liste de courses · PopoteMenu';
  if (!etat.semaine) { el.innerHTML = vide('Pas encore de liste', 'Ta liste apparaîtra dès que le menu de la semaine sera publié.'); return; }
  const T = totauxListe();
  const quoi = peutEnvoyer() ? 'Envoyer ma liste' : 'Copier ma liste';
  el.innerHTML = `<div class="w page">
    ${entete(`${enseigne()} · ${periodeSemaine()}`, 'Liste de courses', { droite: `<button type="button" class="rond" data-act="envoyer" data-k="envoyer" aria-label="${quoi}" title="${quoi}">${icone('partage', 19)}</button>` })}
    <div class="courses"><div class="cote pile">
      <div class="pile" data-resume>${resume(T)}</div>
      <div><form class="ajout">${icone('plus', 20, { trait: 2.4 })}
        <input type="text" data-k="ajout" placeholder="Ajouter un article" aria-label="Ajouter un article" maxlength="80" autocomplete="off" enterkeyhint="done">
        <button type="submit" class="btn petit" hidden>Ajouter</button></form><div class="suggestions"></div></div>
      ${reglages()}</div>
    <div class="rayons-c" data-rayons>${rayons(T)}</div></div></div>`;

  // Le champ d'ajout reste en place pendant qu'on s'en sert : le clavier du téléphone ne se referme pas.
  const champ = $('.ajout input', el);
  let idees = [];
  const proposerNoms = () => {
    const nom = champ.value.trim();
    idees = suggestions(champ.value, promosHorsMenu(), etat.extras.ajouts.map(j => j.nom));
    champ.form.classList.toggle('plein', !!nom);
    $('.ajout .btn', el).hidden = !nom;
    $('.suggestions', el).innerHTML = idees.map((s, k) =>
      `<button type="button" class="puce" data-idee="${k}" aria-label="Ajouter ${esc(s.nom)}">${icone('plus', 14, { trait: 2.6 })}${esc(s.nom)}</button>`).join('');
  };
  const ajoute = () => {
    champ.value = '';
    champ.focus();
    proposerNoms();
    const suite = totauxListe();
    $('[data-resume]', el).innerHTML = resume(suite);
    $('[data-rayons]', el).innerHTML = rayons(suite);
  };
  el.oninput = e => { if (e.target === champ) proposerNoms(); };
  el.onsubmit = e => {
    e.preventDefault();
    const nom = champ.value.trim();
    if (nom) { ajouter(cap(nom)); ajoute(); }
  };

  el.onchange = e => {
    const { coche, ajout } = e.target.dataset;
    if (!coche) return;
    if (ajout != null) basculerCocheAjout(coche); else if (estCoche(coche) !== e.target.checked) basculerCoche(coche);
    e.target.closest('.art').classList.toggle('pris', e.target.checked);
    const n = cochesDe(T);
    $('.avance .bar i', el).style.width = `${(n / Math.max(1, T.articles)) * 100}%`;
    $('.avance p', el).innerHTML = avancement(T, n);
  };

  const GESTES = {
    decocher: toutDecocher,
    remettre: remettreTous,
    rouvrir,
    terminer() { terminer(); naviguer('/recap'); return true; },
    envoyer() { envoyer({ mots: texteListe(), copie: 'Liste copiée. Colle-la dans un message.' }); return true; },
  };
  el.onclick = e => {
    const pas = pasDe(e);
    if (pas) { changerPersonnes(etat.liste.personnes + pas.pas); return ctx.rerendre(); }
    const b = e.target.closest('button');
    if (!b) return undefined;
    const d = b.dataset;
    if (d.idee) { const s = idees[d.idee]; if (s.promo) basculerAjout(s.promo); else ajouter(s.nom); return ajoute(); }
    if (d.manque) return repondreManque(b);
    if (d.plus) {
      const maintenant = totauxListe();
      return 'ajout' in d ? ouvrirAjout(maintenant.ajouts.find(j => j.id === d.plus)) : ouvrirArticle(maintenant.enRayon.find(l => l.a.id === d.plus));
    }
    if (d.trouve) basculerPasTrouve(d.trouve);
    else if (d.maison) basculerMaison(d.maison);
    else if (d.placard) basculerPlacard(d.placard);
    else if (!d.act || GESTES[d.act]()) return undefined;
    return ctx.rerendre();
  };
}
