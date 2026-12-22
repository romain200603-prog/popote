// « Corriger le total » : le montant vraiment payé, tel qu'il est écrit sur le ticket.
import { semaineTerminee, corrigerTotal } from '../historique.js';
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille, ajuster } from '../pieces.js';
import { rafraichir } from '../nav.js';
import { $, nombre, arrondi } from '../ui.js';

export function ouvrirTotal() {
  const lu = v => { const n = nombre(v); return n > 0 && n < 10000 ? arrondi(n) : null; };
  const depart = Number(semaineTerminee()?.total || 0).toFixed(2).replace('.', ',');
  ouvrirFeuille((el, ctx) => {
    el.innerHTML = `${teteFeuille('Corriger le total', '<p>Écris le montant payé, en bas de ton ticket.</p>')}
      <form><div class="f-milieu"><label class="montant"><span class="lu">Montant payé, en euros</span>
        <input type="text" inputmode="decimal" value="${depart}" maxlength="8" autocomplete="off"><span>€</span></label></div>
      <footer class="f-pied"><button type="submit" class="btn">Enregistrer</button></footer></form>`;
    const champ = $('input', el);
    ajuster(champ);
    el.oninput = () => { ajuster(champ); $('.btn', el).disabled = lu(champ.value) == null; };
    el.onsubmit = e => {
      e.preventDefault();
      const paye = lu(champ.value);
      if (paye == null) return;
      ctx.fermer();
      corrigerTotal(paye);
      rafraichir();
    };
  }, { classe: 'petite' });
  const champ = $('.feuille input');
  champ?.focus();
  champ?.select();
}
