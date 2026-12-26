// Le profil : ses économies en un coup d'œil, et la porte vers tout le reste.
import { etat } from '../store.js';
import { CONFIG } from '../config.js';
import { prefs } from '../prefs.js';
import { enseigne } from '../magasin.js';
import { bilan } from '../historique.js';
import { anneeAMontrer } from '../annee.js';
import { ligneMenu } from '../pieces.js';
import { envoyer } from '../toile.js';
import { jourMois } from '../dates.js';
import { inviter } from './menu.js';
import { titreAide } from './pages.js';
import { esc, euros, gens, pluriel, adresse, NB } from '../ui.js';

/** La carte sombre : le total économisé et les six dernières semaines. */
function carteEconomies() {
  const { semaines, total, depuis } = bilan();
  const dernieres = semaines.slice(0, 6).reverse();
  const plus = Math.max(...dernieres.map(s => s.economie), 0);
  return `<a class="eco" href="economies"><span><small>${depuis ? `Économisé depuis le ${esc(jourMois(depuis))}` : 'Tes économies'}</small><b>${euros(total)}</b>
      <small>${depuis ? `en ${pluriel(semaines.length, 'semaine')}` : `Appuie sur «${NB}J’ai fini mes courses${NB}» chaque semaine.`}</small></span>
    ${dernieres.length ? `<span class="eco-b" aria-hidden="true">${dernieres.map(s => `<i data-hauteur="${Math.max(4, plus > 0 ? Math.round((s.economie / plus) * 56) : 4)}"></i>`).join('')}</span>` : ''}</a>`;
}

export function profil(el) {
  document.title = 'Profil · PopoteMenu';
  const prenom = etat.user && etat.profil?.prenom;
  const annee = anneeAMontrer();
  const n = etat.favoris.size;
  el.innerHTML = `<div class="w page"><div class="col pile">
    <header class="tete"><h1 tabindex="-1">${prenom ? `Bonjour ${esc(prenom)}` : 'Profil'}</h1>
      <p class="sub">${esc(enseigne())} · ${gens(prefs.personnes)}${etat.user ? '' : ' · Sans compte'}</p></header>
    ${etat.user ? carteEconomies() : inviter()}
    <nav class="menu-lignes" aria-label="Profil">
      ${ligneMenu('barres', 'Mes économies', { href: 'economies' })}
      ${annee ? ligneMenu('etincelles', `Ton année ${annee.annee}`, { href: 'annee', valeur: euros(annee.total) }) : ''}
      ${ligneMenu('calendrier', 'Mes semaines', { href: 'semaines' })}
      ${ligneMenu('coeur', 'Favoris', { href: 'favoris', valeur: n ? pluriel(n, 'recette') : '' })}
      ${ligneMenu('reglages', 'Réglages', { href: 'reglages' })}
      ${etat.user ? ligneMenu('profil', 'Mon compte', { href: 'compte' }) : ''}
      ${ligneMenu('info', 'D’où viennent les prix', { href: 'prix' })}
      ${ligneMenu('aide', titreAide, { href: 'aide' })}
      ${CONFIG.appStore ? ligneMenu('telephone', 'L’app iPhone', { href: CONFIG.appStore, valeur: 'Gratuite' }) : ''}
      ${ligneMenu('partage', 'Partager PopoteMenu', { act: 'partager' })}
      ${etat.admin ? ligneMenu('crayon', 'Administration', { href: 'admin' }) : ''}
    </nav></div></div>`;
  el.onclick = e => {
    if (e.target.closest('[data-act=partager]')) {
      envoyer({ mots: `Le menu de la semaine au prix des promos${NB}: ${adresse('')}`, copie: 'Lien copié. Colle-le dans un message.' });
    }
  };
}
