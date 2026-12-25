// Les promos de la semaine : les produits suivis, les plus fortes baisses, puis tout, à filtrer et à trier.
import { etat } from '../store.js';
import { prefs } from '../prefs.js';
import { enPromo, pct } from '../calc.js';
import { contenu, enseigne, periodeSemaine, dansLeMenu } from '../magasin.js';
import { articlesParRayon, estAjoute, basculerAjout, suivisEnPromo, nePlusSuivre, SUIVIS_MAX } from '../courses.js';
import { deSaison } from '../saisons.js';
import { prixUnite } from '../restes.js';
import { simplifier, correspond } from '../mots.js';
import { entete, titre2, tag, puce } from '../pieces.js';
import { proposerActions } from '../feuille.js';
import { ouvrirSuivre } from '../feuilles/suivre.js';
import { icone } from '../icones.js';
import { rafraichir } from '../nav.js';
import { $, esc, euros, baisse, fmtDate, pluriel, vide, NB } from '../ui.js';

const FILTRES = { toutes: 'Toutes', saison: 'De saison', menu: 'Dans mon menu', hors: 'Hors menu' };
const TRIS = { rayon: 'Par rayon', baisse: 'Les plus fortes baisses', unite: 'Du moins cher au kilo' };
/** Ce que la personne regarde : gardé pendant la visite, pour le retrouver en revenant d'une recette. */
const choix = { filtre: 'toutes', tri: 'rayon', cherche: '' };

const avant = a => `<s>${euros(a.prix_normal)}</s> ${baisse(pct(a))}`;
/** « + » pour ajouter une promo à la liste, une coche verte quand elle y est. */
const ajouter = a => {
  const oui = estAjoute(a);
  return `<button type="button" class="rond ${oui ? 'ajoute' : 'ajouter'}" data-ajouter="${esc(a.id)}" data-k="a-${esc(a.id)}" aria-pressed="${oui}" aria-label="${oui ? 'Retirer' : 'Ajouter'} ${esc(a.nom)} ${oui ? 'de' : 'à'} ma liste">${icone(oui ? 'coche' : 'plus', 20, { trait: 2.4 })}</button>`;
};

function ligne(a) {
  const u = prixUnite(a);
  const menu = dansLeMenu(a);
  const suite = menu ? 'Dans ton menu' : estAjoute(a) ? 'Ajouté à ta liste' : '';
  return `<li class="pro"><div class="pro-n"><span>${esc(a.nom)}${deSaison(a) ? `<span class="saison">${icone('feuille', 13, { trait: 2.4 })}De saison</span>` : ''}</span>
      <small class="morceaux">${a.format ? `<span>${esc(a.format)}</span>` : ''}<span>${avant(a)}</span>${suite ? `<b class="vert">${suite}</b>` : ''}</small></div>
    <div class="pro-p">${tag(euros(a.prix))}${u ? `<b>${euros(u.montant)} ${u.unite}</b>` : ''}</div>${menu ? '' : ajouter(a)}</li>`;
}

// ---------------------------------------------------------------- Produits suivis
function suivi({ a }) {
  const menu = dansLeMenu(a);
  const etatDe = menu ? '<b class="vert">Déjà dans ton menu</b>' : estAjoute(a) ? '<b class="vert">Ajouté à ta liste</b>' : esc(a.format || '');
  return `<li class="pro"><button type="button" class="pro-n" data-suivi="${esc(a.id)}" data-k="s-${esc(a.id)}"><span>${esc(a.nom)}</span><small>${etatDe}</small></button>
    <div class="pro-p">${tag(euros(a.prix))}<span>${avant(a)}</span></div>
    ${menu ? `<span class="rond ajoute">${icone('coche', 20, { trait: 2.4 })}</span>` : ajouter(a)}</li>`;
}
function suivis() {
  const enCours = suivisEnPromo();
  const trouves = new Set(enCours.flatMap(x => x.noms));
  const autres = prefs.suivis.filter(s => !trouves.has(s));
  const suivre = prefs.suivis.length < SUIVIS_MAX
    ? `<button type="button" class="pointille" data-suivre data-k="suivre">${icone('plus', 16, { trait: 2.6 })}Suivre un produit</button>` : '';
  if (!prefs.suivis.length) return `<section class="suivis" aria-label="Produits suivis"><p>Suis un produit pour savoir chaque semaine s’il est en promo.</p>${suivre}</section>`;
  return `<section class="suivis"><div class="titre"><h2>Tes produits suivis</h2>${enCours.length ? tag(`${enCours.length} en promo`, 'penche') : ''}</div>
    ${enCours.length ? `<ul>${enCours.map(suivi).join('')}</ul>` : ''}
    ${autres.length ? `<p class="caps">Pas en promo cette semaine</p><div class="puces">${autres.map(s => `<button type="button" class="puce" data-oublier="${esc(s)}" aria-label="${esc(s)}${NB}: ne plus suivre">${esc(s)}</button>`).join('')}</div>` : ''}
    ${suivre}</section>`;
}
/** Ne plus suivre : ce qui est suivi peut tenir à plusieurs noms (« saumon », « pavés de saumon »). */
const oublier = (titre, detail, noms) => proposerActions({
  titre, detail, actions: [{ texte: 'Ne plus suivre', detail: noms.length > 1 || noms[0] !== titre ? `Tu suis${NB}: ${noms.join(', ')}` : '', symbole: 'corbeille', danger: true, faire: () => { nePlusSuivre(noms); rafraichir(); } }],
});

// ---------------------------------------------------------------- Les plus fortes baisses
const carte = a => `<li class="promo-c"><span class="tag baisse">${baisse(pct(a))}</span><b>${esc(a.nom)}</b>${a.format ? `<small>${esc(a.format)}</small>` : ''}
  <p><b>${euros(a.prix)}</b><s>${euros(a.prix_normal)}</s></p>${dansLeMenu(a) ? '<b class="vert">Dans ton menu</b>' : ''}</li>`;

// ---------------------------------------------------------------- La liste
const GARDE = { toutes: () => true, saison: a => deSaison(a), menu: dansLeMenu, hors: a => !dansLeMenu(a) };
/** Au kilo ou au litre d'abord, puis à la pièce, puis les prix qu'on ne sait pas comparer. */
const rangUnite = u => (!u ? 2 : u.unite === 'la pièce' ? 1 : 0);
const TRIER = {
  baisse: (a, b) => pct(b) - pct(a),
  unite(a, b) {
    const [x, y] = [prixUnite(a), prixUnite(b)];
    return rangUnite(x) - rangUnite(y) || (x?.montant ?? 0) - (y?.montant ?? 0);
  },
};

function resultats(toutes) {
  const mot = simplifier(choix.cherche);
  const gardees = toutes.filter(GARDE[choix.filtre]);
  // Le début d'un mot d'abord : « œuf » trouve les œufs, pas le bœuf. Sinon, n'importe où dans le nom.
  const debuts = gardees.filter(a => correspond(a.nom, mot));
  const L = !mot ? gardees : debuts.length ? debuts : gardees.filter(a => simplifier(a.nom).includes(mot));
  if (!L.length) {
    const texte = !toutes.length ? 'Pas de promo relevée cette semaine.'
      : mot || choix.filtre === 'menu' ? 'Aucune promo ne correspond.'
        : choix.filtre === 'saison' ? 'Aucun fruit ni légume de saison en promo cette semaine.' : 'Toutes les promos de la semaine sont déjà dans ton menu.';
    return `<p class="aucun">${texte}</p>`;
  }
  const liste = X => `<ul>${X.map(ligne).join('')}</ul>`;
  const barre = `<div class="tri-l"><span>${pluriel(L.length, 'promo')}</span><label class="tri"><span class="lu">Trier</span>
    <select data-tri data-k="tri">${Object.entries(TRIS).map(([v, t]) => `<option value="${v}"${v === choix.tri ? ' selected' : ''}>${t}</option>`).join('')}</select>${icone('chevronBas', 15, { trait: 2.4 })}</label></div>`;
  if (choix.tri !== 'rayon') return barre + liste([...L].sort(TRIER[choix.tri]));
  return barre + articlesParRayon(L).map(r => `<section class="rayon">${titre2(r.rayon, pluriel(r.lignes.length, 'promo'))}${liste(r.lignes)}</section>`).join('');
}

export function promos(el) {
  document.title = 'Les promos de la semaine · PopoteMenu';
  if (!etat.semaine) { el.innerHTML = vide('Pas encore de promos', 'Les promos apparaîtront avec le prochain menu.'); return; }
  const c = contenu();
  const toutes = c.articles.filter(enPromo);
  const fortes = [...toutes].sort(TRIER.baisse).slice(0, 6);
  const releve = c.releve?.date;
  el.innerHTML = `<div class="w page">
    ${entete(`${enseigne()} · ${periodeSemaine()}`, 'Promos de la semaine')}
    <div class="promos-g">
      <label class="chercher">${icone('recherche', 20)}<input type="search" placeholder="Chercher un produit" aria-label="Chercher un produit" value="${esc(choix.cherche)}" data-k="cherche" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search">
        <button type="button" class="rond nu" data-effacer aria-label="Effacer la recherche" hidden>${icone('croix', 17, { trait: 2.4 })}</button></label>
      <div class="suivis-c" data-suivis></div>
      ${fortes.length ? `<section class="baisses" data-baisses>${titre2('Les plus fortes baisses', pluriel(toutes.length, 'promo'))}<ul class="carrousel" tabindex="0" aria-label="Les plus fortes baisses">${fortes.map(carte).join('')}</ul></section>` : ''}
      <div class="promos-l"><div class="puces fil" role="group" aria-label="Filtrer" data-filtres></div><div data-liste aria-live="polite"></div>
        <div class="pile mt20">${releve ? `<p class="note petite">${pluriel(toutes.length, 'promo')} relevée${toutes.length > 1 ? 's' : ''} le ${esc(fmtDate(releve, { weekday: 'long', day: 'numeric', month: 'long' }))}. Les prix peuvent varier selon ton magasin.
          Prix au kilo ou au litre calculés d’après le format. Saisons en France métropolitaine.</p>` : ''}<a class="lien petite" href="prix">D’où viennent les prix</a></div></div>
    </div></div>`;

  const champ = $('input[type=search]', el);
  const montrer = () => {
    const cherche = !!simplifier(choix.cherche);
    // Pendant une recherche, la place va aux résultats.
    $('[data-suivis]', el).hidden = cherche;
    const b = $('[data-baisses]', el);
    if (b) b.hidden = cherche;
    $('[data-effacer]', el).hidden = !choix.cherche;
    $('[data-liste]', el).innerHTML = resultats(toutes);
  };
  const filtres = () => { $('[data-filtres]', el).innerHTML = Object.entries(FILTRES).map(([v, t]) => puce('filtre', v, t, v === choix.filtre)).join(''); };
  /** Redessine une partie de la page sans perdre le bouton qu'on vient de toucher. */
  const redessiner = f => {
    const k = document.activeElement?.dataset?.k;
    f();
    if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  };
  const dessinerSuivis = () => { $('[data-suivis]', el).innerHTML = suivis(); };
  dessinerSuivis();
  filtres();
  montrer();

  el.oninput = e => { if (e.target === champ) { choix.cherche = champ.value; montrer(); } };
  el.onchange = e => { if ('tri' in e.target.dataset) { choix.tri = e.target.value; redessiner(montrer); } };
  // Entrée referme le clavier du téléphone : les résultats sont déjà là.
  el.onkeydown = e => { if (e.key === 'Enter' && e.target === champ) champ.blur(); };
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('effacer' in d) { champ.value = choix.cherche = ''; montrer(); champ.focus(); }
    else if (d.filtre) { choix.filtre = d.filtre; redessiner(() => { filtres(); montrer(); }); $(`[data-filtre=${d.filtre}]`, el).scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    else if (d.ajouter) { basculerAjout(toutes.find(a => a.id === d.ajouter)); redessiner(() => { dessinerSuivis(); montrer(); }); }
    else if ('suivre' in d) ouvrirSuivre(toutes);
    else if (d.oublier) oublier(d.oublier, 'Pas en promo cette semaine', [d.oublier]);
    else if (d.suivi) {
      const { a, noms } = suivisEnPromo().find(x => x.a.id === d.suivi);
      oublier(a.nom, [a.format, euros(a.prix)].filter(Boolean).join(' · '), noms);
    }
  };
}
