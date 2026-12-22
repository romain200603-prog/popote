// La cuisine pas à pas, en plein écran : tout sortir, puis une étape à la fois, en très gros, avec son minuteur.
import { prefs, regler, lire, ecrire } from '../prefs.js';
import { base, indexer, quantite, nomCourt } from '../calc.js';
import { contenu, platDeLaSemaine, assiettes, marquerCuisine, noteDe } from '../magasin.js';
import {
  dureeDe, enMots, enChiffres, aDire, minuteurs, minuteur, reste, termine, lancer, pause, reprendre, reglerMi, effacer, effacerPlat, surMinuteurs,
} from '../minuteurs.js';
import { peutLire, lireTout, taire } from '../voix.js';
import { ecranAllume, garderAllume } from '../eveil.js';
import { feuilleOuverte } from '../feuille.js';
import { bascule } from '../pieces.js';
import { icone } from '../icones.js';
import { ouvrirNote } from '../feuilles/note.js';
import { naviguer } from '../nav.js';
import { $, $$, esc, gens, NB } from '../ui.js';

const AVANT = -1; // la page de préparation, avant la première étape
const CLE = 'popote:cuisine';
const REPRISE = 3 * 3600 * 1000;
let seance = null; // { plat, etape, coches, veutMi } : la page peut se redessiner, la séance reste

/** Revenir en cuisine avec un minuteur en route, ou après un rechargement de la page, ramène à l'étape. */
function ouvrirSeance(p) {
  const enRoute = minuteurs().filter(m => m.plat === p.id).at(-1);
  const gardee = lire(CLE);
  const reprise = gardee?.plat === p.id && Date.now() - gardee.quand < REPRISE ? gardee.etape : AVANT;
  return { plat: p.id, etape: Math.min(enRoute?.etape ?? reprise, p.etapes.length - 1), coches: new Set(), veutMi: true };
}

/** Sépare la première phrase du reste. « 200 °C. » ou « 1,5 » ne coupent pas une phrase en deux. */
function couper(texte) {
  const m = texte.match(/[.!?…]\s+(?=\p{Lu})/u);
  return m ? [texte.slice(0, m.index + 1), texte.slice(m.index + m[0].length)] : [texte, ''];
}

/** L'heure du repas : maintenant, plus la durée du plat, aux cinq minutes du dessus. */
function aTable(minutes) {
  const t = new Date(Date.now() + minutes * 60000);
  t.setMinutes(Math.ceil(t.getMinutes() / 5) * 5, 0, 0);
  return `${t.getHours()}${NB}h${NB}${String(t.getMinutes()).padStart(2, '0')}`;
}

/** Le four, s'il en faut un : sa température, et l'étape qui en parle. */
function four(etapes) {
  const k = etapes.findIndex(e => /\bfour\b/i.test(e) && /\d{2,3}\s*°/.test(e));
  return k < 0 ? null : { chaleur: etapes[k].match(/(\d{2,3})\s*°/)[1], detail: k === 0 ? 'À allumer dès la première étape.' : `À préchauffer à l’étape${NB}${k + 1}.` };
}

const info = (symbole, titre, detail, donnee = '') => `<p class="ligne-bascule fixe"><span class="tuile">${icone(symbole, 20)}</span><span><b>${titre}</b><small${donnee}>${detail}</small></span></p>`;

function preparation(p) {
  const c = contenu();
  const A = indexer(c);
  const n = assiettes(p);
  const chaud = four(p.etapes);
  const temps = p.minutes ? info('horloge', `${enMots(p.minutes * 60)} en tout`, `Tu passes à table vers ${aTable(p.minutes)}.`, ' data-table') : '';
  return `<div><p class="caps">Avant de commencer · pour ${gens(n)}</p><h2 class="cui-g">Sors tout ce qu’il te faut.</h2></div>
    <ul class="avant-l">${(p.ingredients || []).map((i, k) => `<li><label><input type="checkbox" class="coche-r" data-sorti="${k}" data-k="i-${k}"${seance.coches.has(k) ? ' checked' : ''}>
      <span>${esc(i.nom || A[i.article]?.nom || '')}</span><span>${esc(quantite(i, n, base(c)))}</span></label></li>`).join('')}</ul>
    ${p.placard?.length ? `<div><p class="caps">Du placard</p><ul class="puces">${p.placard.map(x => `<li class="etiq">${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${temps || chaud ? `<div class="fond pile">${[temps, chaud ? info('flamme', `Four à ${chaud.chaleur}${NB}°C`, chaud.detail) : ''].filter(Boolean).join('<hr>')}</div>` : ''}`;
}

// ---------------------------------------------------------------- Minuteur de l'étape
const dansMi = m => reste(m) - m.duree / 2;
/** Ce qui change l'allure de la carte. Le reste (le temps, la barre) se met à jour sur place. */
const allure = m => (!m ? 'neuf' : termine(m) ? 'fini' : `${m.fin ? 'marche' : 'pause'}${m.mi}${dansMi(m) > 0}`);

function carteMinuteur(p, k, duree) {
  const m = minuteur(p.id, k);
  const fini = !!m && termine(m);
  const marche = !!m?.fin && !fini;
  const mi = /mi-cuisson/i.test(p.etapes[k]) && !fini;
  const quoi = fini ? 'Remettre le minuteur à zéro' : marche ? 'Mettre le minuteur en pause' : 'Lancer le minuteur';
  const passe = m && dansMi(m) <= 0;
  return `<section class="minuteur${fini ? ' fini' : ''}" aria-label="Minuteur">
      <div class="min-t"><div><p class="avec-ico">${icone('horloge', 14)}Minuteur · ${enMots(duree)}</p><b role="timer" data-chrono></b></div>
        <button type="button" class="rond" data-minuteur data-k="minuteur" aria-label="${quoi}">${icone(fini ? 'repeter' : marche ? 'pause' : 'lecture', 26, { plein: !fini, trait: fini ? 2.4 : 1.5 })}</button></div>
      <div class="bar"><i data-part></i></div><p>${fini ? 'C’est l’heure de vérifier la cuisson.' : `Garde cette page ouverte${NB}: il sonne à la fin.`}</p></section>
    ${mi ? `<label class="ligne-bascule carte"><span class="tuile">${icone('cloche', 20)}</span><span><b>Rappel à mi-cuisson</b><small data-mi></small></span>
      ${bascule('mi', m ? m.mi : seance.veutMi, 'Rappel à mi-cuisson').replace('>', passe ? ' disabled>' : '>')}</label>` : ''}`;
}

// ---------------------------------------------------------------- Lecture à voix haute, et la page qu'on touche
const ONDE = [7, 13, 20, 9, 16, 11];
function carteVoix(compacte) {
  if (!peutLire) return '';
  const choix = bascule('voix', prefs.lectureVoix, 'Lecture à voix haute');
  if (compacte) return `<label class="ligne-bascule carte"><span class="tuile">${icone('son', 20)}</span><span><b>Lecture à voix haute</b></span>${choix}</label>`;
  return `<section class="voix"><label class="ligne-bascule"><span class="tuile">${icone('son', 21)}</span><span><b>Lecture à voix haute</b><small>Dès qu’une étape s’affiche.</small></span>${choix}</label>
    ${prefs.lectureVoix ? `<div><button type="button" class="btn petit" data-repeter data-k="repeter">${icone('repeter', 17)}Répéter l’étape</button>
      <span class="onde" data-onde hidden aria-hidden="true">${ONDE.map((h, k) => `<i data-hauteur="${h}" data-delai="${k * 110}"></i>`).join('')}</span></div>` : ''}</section>`;
}
const tactile = () => matchMedia('(pointer: coarse)').matches;
const carteToucher = () => `<div class="toucher"><span class="tuile ronde">${icone('doigt', 22)}</span><span><b>Touche l’écran n’importe où pour passer à la suite.</b><small>Plus de bouton à viser avec les mains pleines de farine.</small></span></div>`;

function etape(p, k) {
  const [debut, suite] = couper(p.etapes[k]);
  const duree = dureeDe(p.etapes[k]);
  return `<div class="cui-e"><p class="caps">Étape ${k + 1} sur ${p.etapes.length}</p><p class="cui-g">${esc(debut)}</p>${suite ? `<p class="cui-s">${esc(suite)}</p>` : ''}</div>
    ${duree ? `<div class="pile" data-carte>${carteMinuteur(p, k, duree)}</div>` : ''}${carteVoix(!!duree)}
    ${!prefs.toucheVue && tactile() && k < p.etapes.length - 1 ? carteToucher() : ''}`;
}

/** Les minuteurs des autres étapes, qui continuent pendant qu'on avance. */
const autres = p => minuteurs().filter(m => m.plat !== p.id || m.etape !== seance.etape);
const rappel = (m, ici) => {
  const dedans = `${icone(m.fin ? 'horloge' : 'pause', 17)}<span>${ici ? `Étape ${m.etape + 1}` : esc(m.nom)}</span><b data-autre="${esc(m.plat)}.${m.etape}"></b>`;
  return ici ? `<button type="button" class="mini" data-aller="${m.etape}">${dedans}</button>` : `<a class="mini" href="cuisine/${esc(m.plat)}">${dedans}</a>`;
};

function pied(p) {
  const k = seance.etape;
  const bouton = k === AVANT ? `<button type="button" class="btn" data-suite data-k="suite">${icone('lecture', 19)}C’est parti</button>`
    : k === p.etapes.length - 1 ? `<button type="button" class="btn" data-pret data-k="suite">${icone('coche', 21, { trait: 2.6 })}C’est prêt</button>`
      : '<button type="button" class="btn" data-suite data-k="suite">Suivant</button>';
  return `${autres(p).map(m => rappel(m, m.plat === p.id)).join('')}
    <div class="cui-b">${k > AVANT ? '<button type="button" class="btn sec" data-precedent data-k="precedent">Précédent</button>' : ''}${bouton}</div>`;
}

export function cuisine(el, ctx) {
  const [id] = ctx.params;
  const p = platDeLaSemaine(id);
  if (!p?.etapes?.length) return naviguer(`/recette/${id}`, { remplacer: true });
  const rendreEcran = garderAllume();
  if (!ctx.garder || seance?.plat !== p.id) seance = ouvrirSeance(p);
  const nom = nomCourt(p);
  const n = p.etapes.length;

  el.innerHTML = `<div class="en-cuisine">
    <header class="cui-h"><div class="w"><div class="cui-t"><a class="rond" href="recette/${esc(p.id)}" data-retour aria-label="Quitter la cuisine">${icone('croix', 19, { trait: 2.4 })}</a>
      <h1 tabindex="-1">${esc(nom)}</h1><span class="pilule" data-eveil${ecranAllume() ? '' : ' hidden'}>${icone('soleil', 14)}Écran allumé</span></div>
      <div class="traits" aria-hidden="true">${p.etapes.map(() => '<i></i>').join('')}</div></div></header>
    <div class="cui-m"><div class="w" data-milieu aria-live="polite"></div></div>
    <footer class="cui-p"><div class="w" data-pied></div></footer></div>`;
  const milieu = $('[data-milieu]', el);
  const bas = $('[data-pied]', el);
  let vue = '';

  const parle = oui => { const o = $('[data-onde]', el); if (o) o.hidden = !oui; };
  const lireEtape = () => { if (prefs.lectureVoix && seance.etape > AVANT) lireTout(p.etapes[seance.etape], parle); else taire(); };

  /** sens : 1 en avançant, −1 en reculant, 0 quand la page se redessine sur place. */
  function dessiner(sens = 0) {
    const k = seance.etape;
    const actif = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    ecrire(CLE, { plat: p.id, etape: k, quand: Date.now() });
    $$('.traits i', el).forEach((t, x) => t.classList.toggle('ok', x <= k));
    milieu.innerHTML = `<div class="cui-c${sens > 0 ? ' avance-d' : sens < 0 ? ' avance-g' : ''}">${k === AVANT ? preparation(p) : etape(p, k)}</div>`;
    bas.innerHTML = pied(p);
    vue = allure(minuteur(p.id, k));
    battre();
    if (actif) el.querySelector(`[data-k="${CSS.escape(actif)}"]`)?.focus({ preventScroll: true });
    if (sens) milieu.parentElement.scrollTop = 0;
  }

  /** Deux fois par seconde : les temps qui restent, l'heure du repas. */
  function battre() {
    const k = seance.etape;
    const m = minuteur(p.id, k);
    const duree = k > AVANT && dureeDe(p.etapes[k]);
    if (duree) {
      if (allure(m) !== vue) { vue = allure(m); $('[data-carte]', el).innerHTML = carteMinuteur(p, k, duree); }
      const r = m ? reste(m) : duree;
      const b = $('[data-chrono]', el);
      b.textContent = m && termine(m) ? 'Terminé' : enChiffres(r);
      b.setAttribute('aria-label', m && termine(m) ? 'Terminé' : `Reste ${aDire(r)}`);
      $('[data-part]', el).style.width = `${(1 - r / duree) * 100}%`;
      const mi = $('[data-mi]', el);
      if (mi) mi.textContent = !m ? 'À la moitié du temps' : dansMi(m) > 0 ? `Dans ${enMots(dansMi(m))}` : 'C’est passé';
    }
    for (const a of autres(p)) {
      const b = $(`[data-autre="${CSS.escape(`${a.plat}.${a.etape}`)}"]`, el);
      if (b) b.textContent = termine(a) ? 'Terminé' : enChiffres(reste(a));
    }
    const table = $('[data-table]', el);
    if (table) table.textContent = `Tu passes à table vers ${aTable(p.minutes)}.`;
    const proche = minuteurs().filter(x => x.fin && !termine(x)).sort((x, y) => x.fin - y.fin)[0];
    document.title = `${proche ? `${enChiffres(reste(proche))} · ` : ''}${nom} · PopoteMenu`;
  }

  function aller(k) {
    if (k < AVANT || k >= n || k === seance.etape) return;
    const sens = Math.sign(k - seance.etape);
    seance.etape = k;
    dessiner(sens);
    lireEtape();
  }

  dessiner();
  const battement = setInterval(battre, 500);
  const debrancher = surMinuteurs(() => { bas.innerHTML = pied(p); battre(); });

  el.onclick = e => {
    const b = e.target.closest('button, a, input, label');
    if (!b) {
      // La page entière sert de bouton « Suivant », au doigt. À la dernière étape, « C'est prêt » reste un bouton.
      if (e.pointerType === 'mouse' || seance.etape === AVANT || seance.etape === n - 1) return;
      if (!e.target.closest('.cui-m') || e.target.closest('.minuteur, .voix')) return;
      if (!prefs.toucheVue) regler({ toucheVue: true });
      aller(seance.etape + 1);
      return;
    }
    const d = b.dataset;
    if ('suite' in d) aller(seance.etape + 1);
    else if ('precedent' in d) aller(seance.etape - 1);
    else if (d.aller) aller(Number(d.aller));
    else if ('repeter' in d) lireEtape();
    else if ('minuteur' in d) {
      const k = seance.etape;
      const m = minuteur(p.id, k);
      const mi = /mi-cuisson/i.test(p.etapes[k]) && seance.veutMi;
      if (!m) lancer(p.id, nom, k, dureeDe(p.etapes[k]), mi);
      else if (termine(m)) effacer(m);
      else if (m.fin) pause(m);
      else reprendre(m);
      $('[data-minuteur]', el)?.focus({ preventScroll: true });
    } else if ('pret' in d) {
      marquerCuisine(p);
      effacerPlat(p.id);
      const fin = () => naviguer('/', { remplacer: true });
      if (noteDe(p)) fin(); else ouvrirNote(p, fin);
    }
  };
  el.onchange = e => {
    const { sorti, bascule: quoi } = e.target.dataset;
    if (sorti) { const k = Number(sorti); if (!seance.coches.delete(k)) seance.coches.add(k); }
    if (quoi === 'mi') { seance.veutMi = e.target.checked; const m = minuteur(p.id, seance.etape); if (m) reglerMi(m, e.target.checked); }
    if (quoi === 'voix') { regler({ lectureVoix: e.target.checked }); dessiner(); lireEtape(); }
  };

  // Glisser d'un côté ou de l'autre, comme on tourne une page. Au clavier : les flèches.
  let depart = null;
  const zone = $('.cui-m', el);
  zone.onpointerdown = e => { depart = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; };
  zone.onpointerup = e => {
    if (!depart) return;
    const [dx, dy] = [e.clientX - depart[0], e.clientY - depart[1]];
    depart = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.7 * Math.abs(dy)) aller(seance.etape + (dx < 0 ? 1 : -1));
  };
  zone.onpointercancel = () => { depart = null; };
  const clavier = e => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (pas && !feuilleOuverte() && !e.metaKey && !e.altKey && !e.ctrlKey) aller(seance.etape + pas);
  };
  addEventListener('keydown', clavier);

  return () => {
    clearInterval(battement);
    debrancher();
    removeEventListener('keydown', clavier);
    taire();
    ecrire(CLE, null);
    rendreEcran();
  };
}
