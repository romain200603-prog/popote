// Fiche recette : ingrédients ajustés au nombre de personnes, étapes, favori, retrait du dîner.
import { etat, majListe, basculerFavori } from '../store.js';
import { prixParPersonne, quantite, contient, enPromo, pct, indexer, base, platsTries, EXCLUSIONS } from '../calc.js';
import { esc, euros, jourLong, stepper, ICO, NB, vide, toast, traduire, image } from '../ui.js';
import { naviguer } from '../nav.js';

let nHorsMenu = null; // nombre de personnes pour un favori qui n'est pas au menu cette semaine

export function recette(el, ctx) {
  const id = ctx.params[0];
  const c = etat.semaine?.contenu;
  const p = c?.plats?.find(x => x.id === id);
  if (p) return fiche(el, ctx, c, p);
  const f = etat.favoris.get(id);
  if (f) return fiche(el, ctx, null, f);
  document.title = 'Recette introuvable · PopoteMenu';
  el.innerHTML = vide('Recette introuvable', 'Ce plat n’est pas au menu cette semaine.', '<a class="btn" href="./">Voir le menu de la semaine</a>');
}

function fiche(el, ctx, c, p) {
  const auMenu = !!c;
  const L = etat.liste;
  const b = auMenu ? base(c) : Number(p.personnes_base) || 4;
  const n = auMenu ? L.personnes : (nHorsMenu ??= etat.profil?.personnes || b);
  const A = auMenu ? indexer(c) : {};
  const retire = auMenu && L.retires.includes(p.id);
  const fav = etat.favoris.has(p.id);
  const alerte = contient(p, etat.profil?.exclusions || []);
  document.title = `${p.nom} · PopoteMenu`;

  const ingredients = (p.ingredients || []).map(i => {
    const a = A[i.article];
    const nom = i.nom || a?.nom || '';
    const promo = auMenu && enPromo(a) ? `<span class="tag sm">−${pct(a)}${NB}%</span>` : '';
    return `<li><span>${esc(nom)}${promo}</span><b>${esc(quantite(i, n, b))}</b></li>`;
  }).join('');
  const placard = (p.placard || []).map(x => x.charAt(0).toLowerCase() + x.slice(1));

  let suite = '';
  if (auMenu) {
    const plats = platsTries(c);
    const k = plats.findIndex(x => x.id === p.id);
    const pv = plats[k - 1];
    const nx = plats[k + 1];
    suite = `<nav class="pn" aria-label="Autres dîners de la semaine">
      ${pv ? `<a href="recette/${esc(pv.id)}"><small>← ${esc(jourLong(pv.jour))}</small>${esc(pv.nom)}</a>` : ''}
      ${nx ? `<a class="nx" href="recette/${esc(nx.id)}"><small>${esc(jourLong(nx.jour))} →</small>${esc(nx.nom)}</a>` : ''}
    </nav>`;
  }

  el.innerHTML = `<div class="w page">
    <a class="back" href="${auMenu ? '/' : '/favoris'}">← ${auMenu ? 'Menu de la semaine' : 'Mes favoris'}</a>
    <div class="rg">
      <div class="pic up" data-teinte="${esc(p.teinte || '#F2F4EF')}"><img src="${esc(image(p.image))}" alt="" width="400" height="400"></div>
      <div>
        <p class="day">${auMenu ? esc(jourLong(p.jour)) : 'Dans tes favoris · pas au menu cette semaine'}</p>
        <h1 tabindex="-1">${esc(p.nom)}</h1>
        <div class="meta"><span>${ICO.horloge}${esc(p.minutes)}${NB}min</span>${auMenu ? `<span class="tag">${euros(prixParPersonne(c, p))} / pers.</span>` : ''}</div>
        ${alerte.length && !retire ? `<div class="alerte mt16"><p>${ICO.alerte}<span>Ce dîner contient ${alerte.map(t => EXCLUSIONS[t]).join(' et ')}, que tu as indiqué ne pas manger.</span></p></div>` : ''}
        <div class="actions-r">
          <button type="button" class="btn sec${fav ? ' on' : ''}" data-act="fav" data-k="fav" aria-pressed="${fav}">${fav ? ICO.coeurPlein : ICO.coeur}${fav ? 'Dans tes favoris' : 'Ajouter aux favoris'}</button>
          ${auMenu ? `<button type="button" class="btn sec" data-act="retirer" data-k="retirer">${retire ? 'Remettre dans ma liste' : 'Je ne fais pas ce dîner'}</button>` : ''}
        </div>
        ${retire ? '<p class="note mt10">Ses ingrédients ne sont plus dans ta liste de courses.</p>' : ''}
        <div class="ih"><h2>Ingrédients</h2>${stepper(n, 'rec')}</div>
        <ul class="ing">${ingredients}</ul>
        ${placard.length ? `<p class="plac">Dans ton placard : ${esc(placard.join(', '))}.</p>` : ''}
        <h2 class="mt36">Préparation</h2>
        <ol class="et">${(p.etapes || []).map(e => `<li><p>${esc(e)}</p></li>`).join('')}</ol>
        ${suite}
      </div>
    </div>
  </div>`;

  el.onclick = async e => {
    const st = e.target.closest('[data-step]');
    if (st && !st.disabled) {
      const v = Math.min(8, Math.max(1, n + Number(st.dataset.step)));
      if (auMenu) majListe({ personnes: v }); else nHorsMenu = v;
      return ctx.rerendre();
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'fav') {
      if (!etat.user) {
        toast('Connecte-toi pour garder tes recettes préférées.');
        return naviguer(`/connexion?retour=${encodeURIComponent(`/recette/${p.id}`)}`);
      }
      btn.disabled = true;
      try {
        const ajoute = await basculerFavori(c, p);
        toast(ajoute ? 'Ajouté à tes favoris.' : 'Retiré de tes favoris.');
        if (!ajoute && !auMenu) return naviguer('/favoris', { remplacer: true });
      } catch (err) { toast(traduire(err)); }
      return ctx.rerendre();
    }
    if (btn.dataset.act === 'retirer') {
      const r = retire ? L.retires.filter(x => x !== p.id) : [...L.retires, p.id];
      majListe({ retires: r });
      toast(retire ? 'Dîner remis dans ta liste de courses.' : 'Dîner retiré : ta liste de courses est à jour.');
      return ctx.rerendre();
    }
  };
}
