// Un article de la liste : ce qu'on peut en faire, son prix lu en magasin, un ajout à modifier, et la carte quand il manque en rayon.
import { etat } from '../store.js';
import { prefs, regler } from '../prefs.js';
import { totauxListe, totauxSi, estMidi, remplacable, basculerRetire } from '../magasin.js';
import {
  basculerMaison, basculerPasTrouve, corrigerPrix, modifierAjout, supprimerAjout, aDecider, consequence, repasTouches, prendreAilleurs,
} from '../courses.js';
import { signalable, dejaSignale, signaler } from '../signaler.js';
import { ouvrirFeuille, proposerActions } from '../feuille.js';
import { teteFeuille, bascule, ajuster } from '../pieces.js';
import { icone } from '../icones.js';
import { jourMoisAbrege } from '../dates.js';
import { rafraichir } from '../nav.js';
import { ouvrirRemplacer } from './remplacer.js';
import { $, esc, euros, arrondi, nombre, NB } from '../ui.js';

/** « 2 × 500 g » */
export const formatDe = l => (l.k > 1 ? `${l.k}${NB}× ${l.a.format || ''}`.trim() : l.a.format || '');
/** « 1,49 », pour un champ. */
const decimales = x => (x == null ? '' : Number(x).toFixed(2).replace('.', ','));
/** Un prix qu'on peut garder, au centime. Sinon, null. */
const prixLu = v => { const n = nombre(v); return n > 0 && n < 1000 ? arrondi(n) : null; };

/** Le « ⋯ » d'une ligne. enRayon : dans le mode magasin, où l'article est sous les yeux. */
export function ouvrirArticle(l, { enRayon = false } = {}) {
  const faire = geste => () => { geste(l.a.id); rafraichir(); };
  proposerActions({
    titre: l.a.nom, detail: [formatDe(l), euros(l.prix)].filter(Boolean).join(' · '),
    actions: [
      !enRayon && { texte: 'J’en ai déjà', detail: 'Il sort de ta liste et du total', symbole: 'maison', faire: faire(basculerMaison) },
      { texte: 'Pas trouvé en rayon', detail: 'Il sort du total, et on voit quoi faire du repas', symbole: 'croix', faire: faire(basculerPasTrouve) },
      { texte: 'Prix différent', detail: 'Corrige ce que tu vois sur l’étiquette', symbole: 'tag', faire: () => ouvrirPrix(l) },
    ],
  });
}

// ---------------------------------------------------------------- Le prix n'est pas le bon
export function ouvrirPrix(l) {
  const { a } = l;
  const releve = arrondi(a.prix);
  const corrige = etat.extras.prixCorriges[a.id];
  const affiche = corrige ?? releve;
  const signale = dejaSignale(a.id);
  const total = totauxListe().total;
  let saisie = decimales(affiche);
  let magasin = prefs.magasin;

  /** Le total de la liste avec ce prix. */
  const totalAvec = prix => {
    const prixCorriges = { ...etat.extras.prixCorriges };
    if (prix === releve) delete prixCorriges[a.id]; else prixCorriges[a.id] = prix;
    return totauxSi({ ...etat.extras, prixCorriges }).total;
  };

  /** Le bas de la feuille suit ce qui se tape ; le champ, lui, reste en place. */
  function suivre(el) {
    const prix = prixLu(saisie);
    const change = prix != null && prix !== affiche;
    const part = signalable() && !signale && prefs.signalerPrix && prix !== releve;
    $('[data-affiche]', el).classList.toggle('raye', change);
    ajuster($('[data-prix]', el));
    $('[data-passe]', el).textContent = change ? `Ta liste passe de ${euros(total)} à ${euros(totalAvec(prix))}.` : '';
    $('.f-pied', el).innerHTML = `
      <button type="button" class="btn" data-ok="${part ? 'signaler' : ''}" data-k="ok"${change ? '' : ' disabled'}>${part ? 'Corriger et signaler' : 'Corriger le prix'}</button>
      ${part && change ? '<button type="button" class="lien" data-ok data-k="moi">Corriger seulement pour moi</button>' : ''}
      ${corrige != null ? `<button type="button" class="lien doux" data-releve data-k="releve">Revenir au prix relevé (${euros(releve)})</button>` : ''}`;
  }

  const etatSignal = (symbole, titre, texte, classe = '') =>
    `<div class="ligne-bascule fixe"><span class="tuile ronde${classe}">${icone(symbole, 19)}</span><span><b>${titre}</b><small>${texte}</small></span></div>`;
  function signalement() {
    if (!signalable()) return etatSignal('info', 'Semaine de démonstration', `Les prix sont fictifs${NB}: rien n’est envoyé.`);
    if (signale) return etatSignal('coche', 'Signalé à PopoteMenu', `Merci${NB}! Tu l’as vu à ${euros(signale.prix)} le ${esc(jourMoisAbrege(signale.jour))}`, ' oui');
    return `<label class="ligne-bascule"><span class="tuile ronde">${icone('drapeau', 19)}</span>
        <span><b>Le signaler à PopoteMenu</b><small>Le prix sera vérifié, puis corrigé pour tout le monde.</small></span>
        ${bascule('signaler', prefs.signalerPrix, 'Le signaler à PopoteMenu')}</label>
      ${prefs.signalerPrix ? `<label class="champ-l"><span><b>Ton magasin</b> (facultatif)</span>
        <input type="text" data-magasin data-k="magasin" value="${esc(magasin)}" placeholder="Ville ou code postal" maxlength="80" autocomplete="off"></label>
        <p class="note">Seuls le produit, le prix et le magasin sont envoyés.</p>` : ''}`;
  }

  ouvrirFeuille((el, ctx) => {
    const sous = [a.nom, a.format, l.k > 1 ? 'prix d’un paquet' : ''].filter(Boolean).join(`${NB}· `);
    el.innerHTML = `${teteFeuille(`Le prix n’est pas le bon${NB}?`, `<p>${esc(sous)}</p>`)}
      <div class="f-milieu pile">
        <div class="prix-2"><div><span class="caps">Sur PopoteMenu</span><b data-affiche>${euros(affiche)}</b></div>
          <label><span class="caps">Vu en magasin</span><span class="montant"><input type="text" inputmode="decimal" data-prix data-k="prix" value="${esc(saisie)}" maxlength="7" autocomplete="off"><span>€</span></span></label></div>
        ${signalement()}
        <p class="note centre" data-passe aria-live="polite"></p>
      </div><footer class="f-pied"></footer>`;
    suivre(el);
    const fini = (prix, envoi) => {
      ctx.fermer();
      corrigerPrix(a, prix);
      if (envoi) signaler(a, prix, magasin.trim());
      rafraichir();
    };
    el.oninput = e => {
      if ('prix' in e.target.dataset) { saisie = e.target.value; suivre(el); }
      if ('magasin' in e.target.dataset) magasin = e.target.value;
    };
    el.onchange = e => {
      if ('magasin' in e.target.dataset) regler({ magasin: magasin.trim() });
      if (e.target.dataset.bascule === 'signaler') { regler({ signalerPrix: e.target.checked }); ctx.rerendre(); }
    };
    // Entrée ferme le clavier ; elle n'envoie rien toute seule.
    el.onkeydown = e => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) e.target.blur(); };
    el.onclick = e => {
      if (e.target.closest('[data-releve]')) return fini(null, false);
      const b = e.target.closest('[data-ok]');
      const prix = prixLu(saisie);
      if (!b || prix == null) return undefined;
      return fini(prix, b.dataset.ok === 'signaler');
    };
  });
  const champ = $('.feuille [data-prix]');
  champ?.focus();
  champ?.select();
}

// ---------------------------------------------------------------- Modifier un ajout
export function ouvrirAjout(ajout) {
  const v = { nom: ajout.nom, precision: ajout.precision || '', prix: decimales(ajout.prix) };
  const valable = () => !!v.nom.trim() && (!v.prix.trim() || prixLu(v.prix) != null);
  const champ = (nom, titre, exemple, plus = '') => `<label class="champ-l"><span><b>${titre}</b>${nom === 'nom' ? '' : ' (facultatif)'}</span>
    <input type="text" name="${nom}" value="${esc(v[nom])}" placeholder="${esc(exemple)}" autocomplete="off" ${plus}></label>`;
  ouvrirFeuille((el, ctx) => {
    el.innerHTML = `${teteFeuille('Modifier l’article')}
      <form><div class="f-milieu pile">${champ('nom', 'Nom', 'Baguette', 'maxlength="80"')}${champ('precision', 'Précision', '× 2, 1 L…', 'maxlength="60"')}
        ${champ('prix', 'Prix en euros', '0,00', 'inputmode="decimal" maxlength="7"')}</div>
      <footer class="f-pied"><button type="submit" class="btn">Enregistrer</button>
        <button type="button" class="lien rouge" data-supprimer>Supprimer de ma liste</button></footer></form>`;
    el.oninput = e => { v[e.target.name] = e.target.value; $('.btn', el).disabled = !valable(); };
    el.onsubmit = e => {
      e.preventDefault();
      if (!valable()) return;
      ctx.fermer();
      // L'article a pu être coché entre-temps : on garde sa coche.
      const { coche } = etat.extras.ajouts.find(j => j.id === ajout.id) || {};
      modifierAjout({ ...ajout, nom: v.nom.trim(), precision: v.precision.trim() || undefined, prix: prixLu(v.prix) ?? undefined, coche });
      rafraichir();
    };
    el.onclick = e => {
      if (!e.target.closest('[data-supprimer]')) return;
      ctx.fermer();
      supprimerAjout(ajout.id);
      rafraichir();
    };
  });
}

// ---------------------------------------------------------------- Pas trouvé, et un repas en a besoin
/** La carte sous un article pas trouvé, tant que la personne n'a pas choisi quoi faire. */
export function carteManque(id) {
  if (!aDecider(id)) return '';
  const touches = repasTouches(id);
  const seul = touches.length === 1 ? touches[0] : null;
  const bouton = (quoi, texte) => `<button type="button" class="btn petit" data-manque="${quoi}" data-article="${esc(id)}">${texte}</button>`;
  const geste = !seul ? '' : estMidi(seul) ? bouton('sauter', 'Sauter ce midi') : remplacable(seul) ? bouton('remplacer', 'Remplacer ce dîner') : '';
  return `<div class="carte-manque"><p>${esc(consequence(id))}</p><div>${geste}
    ${geste ? `<button type="button" class="lien" data-manque="ailleurs" data-article="${esc(id)}">Je le prends ailleurs</button>` : bouton('ailleurs', 'Je le prends ailleurs')}</div></div>`;
}

/** Un bouton de cette carte vient d'être touché. */
export function repondreManque({ dataset: { manque, article } }) {
  const [repas] = repasTouches(article);
  if (manque === 'remplacer') return ouvrirRemplacer(repas);
  if (manque === 'sauter') basculerRetire(repas); else prendreAilleurs(article);
  return rafraichir();
}
