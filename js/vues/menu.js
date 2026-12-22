// Accueil : le menu de la semaine.
import { etat, majListe } from '../store.js';
import { totaux, prixParPersonne, contient, enPromo, indexer, base, platsTries, EXCLUSIONS } from '../calc.js';
import { esc, euros, jourLong, periode, cap, gens, stepper, ICO, NB, vide, image } from '../ui.js';

export function menu(el, ctx) {
  document.title = 'PopoteMenu · Le menu de la semaine construit sur les promos';
  const s = etat.semaine;
  if (!s) {
    el.innerHTML = etat.erreurSemaine
      ? vide('Le menu n’a pas pu se charger', 'Vérifie ta connexion à internet, puis recharge la page.')
      : vide('Le prochain menu arrive bientôt', 'Aucun menu n’est publié pour le moment. Reviens jeudi, jour des nouvelles promos.');
    return;
  }
  const c = s.contenu;
  const L = etat.liste;
  const n = L.personnes;
  const T = totaux(c, n, L.retires);
  const plats = platsTries(c);
  const gardes = plats.filter(p => !L.retires.includes(p.id));
  const moyenne = gardes.length ? gardes.reduce((x, p) => x + prixParPersonne(c, p), 0) / gardes.length : 0;
  const A = indexer(c);
  const excl = etat.profil?.exclusions || [];

  const carte = (p, k) => {
    const retire = L.retires.includes(p.id);
    const alerte = contient(p, excl);
    const nbPromo = (p.ingredients || []).filter(i => enPromo(A[i.article])).length;
    let ligne = `<p class="pm">${nbPromo} ingrédient${nbPromo > 1 ? 's' : ''} sur ${(p.ingredients || []).length} en promo</p>`;
    if (retire) ligne = '<p class="pm">Retiré de ta liste de courses</p>';
    else if (alerte.length) ligne = `<p class="pm att">${ICO.alerte}Contient ${alerte.map(t => EXCLUSIONS[t]).join(' et ')}</p>`;
    return `<a class="card up${retire ? ' retire' : ''}" data-delai="${k * 50}" href="recette/${esc(p.id)}">
      <div class="pic" data-teinte="${esc(p.teinte || '#F2F4EF')}"><img src="${esc(image(p.image))}" alt="" width="400" height="400">${etat.favoris.has(p.id) ? `<span class="fav" title="Dans tes favoris">${ICO.coeurPlein}</span>` : ''}</div>
      <div><p class="day">${esc(jourLong(p.jour))}</p><h3>${esc(p.nom)}</h3>
      <div class="meta"><span>${ICO.horloge}${esc(p.minutes)}${NB}min</span><span class="tag">${euros(prixParPersonne(c, p))} / pers.</span></div>${ligne}</div></a>`;
  };

  el.innerHTML = `
  <section class="hero"><div class="w">
    <div>
      <p class="kick">${esc(c.enseigne || 'Lidl')} · ${esc(c.zone || 'France métropolitaine')}</p>
      <h1 tabindex="-1">Le menu de la semaine</h1>
      <p class="sub">${esc(cap(periode(s.debut, s.fin)))} : ${gardes.length === plats.length ? 'cinq dîners construits sur les promos' : `${gardes.length} dîners gardés sur ${plats.length}`}, ${euros(moyenne)} par personne en moyenne.</p>
      ${c.exemple ? '<p class="note">Démonstration : prix, promos et dates fictifs.</p>' : ''}
    </div>
    <div class="sum">
      <div class="big"><span class="tag">${euros(T.total)}</span><s>${euros(T.normal)}</s></div>
      <p>les courses de ${gardes.length === plats.length ? 'la semaine' : `tes ${gardes.length} dîners`}, pour ${gens(n)}</p>
      <p class="eco">${euros(T.economie)} économisés grâce à ${T.promos} promos</p>
      ${n < base(c) ? '<p>Les paquets ne se divisent pas : il t’en restera pour la semaine suivante.</p>' : ''}
      <div class="row">${stepper(n, 'menu')}<a href="liste">Liste de courses →</a></div>
    </div>
  </div></section>
  ${etat.user ? '' : `<div class="w"><p class="bandeau"><a class="lien" href="inscription">Crée ton compte gratuit</a> pour retrouver ta liste sur tous tes appareils, garder tes recettes préférées et suivre tes économies.</p></div>`}
  <section class="plats"><div class="w">
    <h2>Les dîners</h2>
    <div class="grid">${plats.map(carte).join('')}</div>
  </div></section>`;

  el.onclick = e => {
    const b = e.target.closest('[data-step]');
    if (!b || b.disabled) return;
    majListe({ personnes: Math.min(8, Math.max(1, n + Number(b.dataset.step))) });
    ctx.rerendre();
  };
}
