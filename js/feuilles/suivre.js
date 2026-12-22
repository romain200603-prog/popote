// Suivre un produit : son nom suffit, PopoteMenu dira chaque semaine s'il est en promo.
import { prefs } from '../prefs.js';
import { suivre } from '../courses.js';
import { suggestions } from '../mots.js';
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille } from '../pieces.js';
import { icone } from '../icones.js';
import { rafraichir } from '../nav.js';
import { $, esc, cap } from '../ui.js';

export function ouvrirSuivre(promos) {
  ouvrirFeuille((el, ctx) => {
    el.innerHTML = `${teteFeuille('Suivre un produit', '<p>Écris son nom, comme sur ta liste. Tu sauras ici chaque semaine s’il est en promo.</p>')}
      <form><div class="f-milieu pile"><label class="champ-l"><span><b>Produit</b></span>
        <input type="text" name="nom" placeholder="Café moulu, saumon, lessive…" maxlength="60" autocomplete="off" enterkeyhint="done"></label>
        <div class="suggestions" aria-live="polite"></div></div>
      <footer class="f-pied"><button type="submit" class="btn" disabled>Suivre</button></footer></form>`;
    const champ = $('input', el);
    let idees = [];
    const fini = nom => { ctx.fermer(); suivre(cap(nom.trim())); rafraichir(); };
    el.oninput = () => {
      idees = suggestions(champ.value, promos, prefs.suivis);
      $('.btn', el).disabled = !champ.value.trim();
      $('.suggestions', el).innerHTML = idees.map((s, k) => `<button type="button" class="puce" data-idee="${k}">${icone('plus', 14, { trait: 2.6 })}${esc(s.nom)}</button>`).join('');
    };
    el.onsubmit = e => { e.preventDefault(); if (champ.value.trim()) fini(champ.value); };
    el.onclick = e => { const b = e.target.closest('[data-idee]'); if (b) fini(idees[b.dataset.idee].nom); };
  });
  $('.feuille input')?.focus();
}
