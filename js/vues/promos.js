// Les promos de la semaine, par rayon, avec le dîner qui les utilise.
import { etat } from '../store.js';
import { enPromo, pct, RAYONS } from '../calc.js';
import { esc, euros, periode, cap, vide, NB } from '../ui.js';

export function promos(el) {
  document.title = 'Les promos de la semaine · PopoteMenu';
  const s = etat.semaine;
  if (!s) { el.innerHTML = vide('Pas encore de promos', 'Les promos apparaîtront avec le prochain menu.'); return; }
  const c = s.contenu;
  const articles = (c.articles || []).filter(enPromo);
  const plats = c.plats || [];
  const dans = id => plats.filter(p => (p.ingredients || []).some(i => i.article === id));
  const groupes = [];
  for (const a of articles) {
    let g = groupes.find(x => x.nom === a.rayon);
    if (!g) groupes.push(g = { nom: a.rayon || 'Autres', items: [] });
    g.items.push(a);
  }
  const rang = nom => { const i = RAYONS.indexOf(nom); return i < 0 ? 99 : i; };
  groupes.sort((a, b) => rang(a.nom) - rang(b.nom));

  const ligne = a => {
    const ps = dans(a.id);
    const lien = ps.length
      ? ps.map(p => `<a href="recette/${esc(p.id)}">${esc(p.nom)}</a>`).join(', ')
      : '<span class="note">Hors menu</span>';
    return `<li class="pr-l"><span class="nm">${esc(a.nom)}<small>${esc(a.format || '')}</small><span>${lien}</span></span>
      <span class="pr"><span class="tag">${euros(a.prix)}</span><s>${euros(a.prix_normal)}</s><span class="pct">−${pct(a)}${NB}%</span></span></li>`;
  };

  el.innerHTML = `<div class="w page">
    <div class="tete"><p class="kick">${esc(c.enseigne || 'Lidl')}</p><h1 tabindex="-1">Les promos de la semaine</h1>
    <p class="sub">${articles.length} promos alimentaires relevées, valables ${esc(periode(s.debut, s.fin))}. Le menu en utilise la plupart.</p>
    ${c.exemple ? '<p class="note">Démonstration : prix, promos et dates fictifs.</p>' : ''}</div>
    <div class="promos">${groupes.map(g => `<section><div class="rh"><h2>${esc(g.nom)}</h2><span>${g.items.length}</span></div><ul>${g.items.map(ligne).join('')}</ul></section>`).join('')}</div>
    <p class="note mt24">${esc(cap('prix relevés à la main en magasin, à vérifier sur place.'))} <a class="lien" href="prix">D’où viennent les prix</a></p>
  </div>`;
}
