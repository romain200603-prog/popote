// À la place du menu, quand la semaine est finie ou que rien n'est publié : quand arrive le prochain, et quoi faire en attendant.
import { etat } from '../store.js';
import { nomCourt } from '../calc.js';
import { enseigne, periodeSemaine, titreAttente, totauxListe, repas, repasGardes, estCuisine, noteDe, avecMidis, jourDe, cochesDe } from '../magasin.js';
import { mesRestes } from '../courses.js';
import { idees } from '../restes.js';
import { anneeAMontrer } from '../annee.js';
import { le, minuscule } from '../mots.js';
import { jourCible, compteARebours, nomDuJour } from '../dates.js';
import { entete, titre2, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { imagePlat } from '../photos.js';
import { inviter } from './menu.js';
import { $, esc, euros, moins, jourLong, parPersonne, pluriel, NB } from '../ui.js';
import { prixAssiette } from '../magasin.js';

/** Le temps qui reste avant le nouveau menu, et la phrase qui va avec. */
function compte() {
  const reste = compteARebours(jourCible(etat.semaine?.fin));
  return `<b>${esc(reste || 'Bientôt là')}</b><p>${reste ? 'Le temps de relever les nouvelles promos en magasin.' : `Le menu prend un peu de retard${NB}: il arrive dans la journée.`}</p>`;
}

export function attente(el) {
  const semaine = !!etat.semaine;
  // Une personne qui a suivi la semaine la retrouve en bref ; quelqu'un qui arrive voit les plats du menu qui finit.
  const suivie = semaine && (repas().some(estCuisine) || !!etat.liste.terminee_le || cochesDe(totauxListe()) > 0);
  el.innerHTML = `<div class="w page"><div class="col pile">
    ${entete(semaine ? `${enseigne()} · semaine ${periodeSemaine()} terminée` : enseigne(), titreAttente())}
    <section class="attente"><img src="img/plats/assiette.svg" alt="" width="176" height="176">
      <p class="caps">${esc(jourLong(jourCible(etat.semaine?.fin)))}, au matin</p><div data-compte>${compte()}</div></section>
    ${suivie ? bref() : ''}
    ${enAttendant(semaine)}
    ${semaine && !suivie ? dernier() : ''}
    ${etat.user ? '' : inviter()}
  </div></div>`;
  const minuteur = setInterval(() => { const c = $('[data-compte]', el); if (c) c.innerHTML = compte(); }, 30000);
  return () => clearInterval(minuteur);
}

function bref() {
  const G = repasGardes();
  const adore = repas().find(p => noteDe(p)?.avis === 'adore');
  const { economie } = totauxListe();
  return `<section class="pile">${titre2('Ta semaine en bref')}<ul class="tuiles">
    <li><b>${moins(economie)}</b><span>économisés</span></li>
    <li><b>${G.filter(estCuisine).length} sur ${G.length}</b><span>${avecMidis() ? 'repas cuisinés' : 'dîners cuisinés'}</span></li>
    ${adore ? `<li><b>${icone('adore', 20)}Adoré</b><span>${esc(le(nomCourt(adore)) || nomCourt(adore))}</span></li>` : ''}</ul></section>`;
}

function enAttendant(semaine) {
  const I = semaine ? idees(mesRestes()).slice(0, 2).map(i => i.titre) : [];
  const n = etat.favoris.size;
  const annee = anneeAMontrer();
  const lignes = [
    I.length && ['restes', 'verte', 'feuille', 'Finir tes restes', [I[0], ...I.slice(1).map(minuscule)].join(', ')],
    n && ['favoris', 'rose', 'coeur', 'Refaire un favori', `${pluriel(n, 'recette')} ${n > 1 ? 'gardées' : 'gardée'}`],
    annee && ['annee', 'jaune', 'etincelles', `Ton année ${annee.annee}`, `${euros(annee.total)} économisés`],
  ].filter(Boolean);
  return lignes.length ? `<section class="pile">${titre2('En attendant')}${lignes.map(([href, teinte, symbole, titre, detail]) =>
    `<a class="carte-l" href="${href}"><span class="tuile ${teinte}">${icone(symbole, 22)}</span><span class="lm-t"><b>${esc(titre)}</b><small>${esc(detail)}</small></span>${icone('chevron', 18)}</a>`).join('')}</section>` : '';
}

/** Les plats de la semaine qui finit, pour qui découvre le site entre deux menus. */
const dernier = () => `<section class="pile">${titre2('Au menu cette semaine')}<div class="rangs">${repasGardes().map(p => `<article class="rang">
  ${imagePlat(p, { classe: 'v64' })}<div class="rang-t"><p class="caps">${esc(nomDuJour(jourDe(p)))}</p><h3><a href="recette/${esc(p.id)}">${esc(p.nom)}</a></h3>
  <p class="meta">${p.minutes ? `<span>${icone('horloge', 14)}${esc(p.minutes)}${NB}min</span>` : ''}${tag(parPersonne(prixAssiette(p)), 'sm')}</p></div></article>`).join('')}</div></section>`;
