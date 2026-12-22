// « Rentrer dans ton budget » : trois façons d'y arriver, avec leur effet sur le total.
import { prefs } from '../prefs.js';
import { totauxListe } from '../magasin.js';
import { facons, faconDeDepart } from '../budget.js';
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille, tag } from '../pieces.js';
import { icone } from '../icones.js';
import { naviguer, rafraichir } from '../nav.js';
import { esc, euros, moins, NB } from '../ui.js';

const COMBIEN = { 1: 'Une façon d’y arriver', 2: 'Deux façons d’y arriver', 3: 'Trois façons d’y arriver' };

export function ouvrirBudget() {
  const F = facons();
  const total = totauxListe().total;
  const trop = total - prefs.budget;
  let choisie = faconDeDepart(F)?.id;

  const carte = f => `<button type="button" class="choix" data-facon="${f.id}" data-k="f-${f.id}" aria-pressed="${f.id === choisie}">
    <span class="tuile">${icone(f.symbole, 20)}</span>
    <span class="choix-t"><b>${esc(f.titre)}</b><small>${esc(f.detail)}</small></span>
    <span class="choix-p">${tag(euros(f.total), f.tient ? '' : 'neutre')}<span class="vert">${moins(f.ecart)}</span></span></button>`;

  ouvrirFeuille((el, ctx) => {
    const f = F.find(x => x.id === choisie);
    el.innerHTML = `${teteFeuille('Rentrer dans ton budget', `<p>Ton menu coûte ${euros(total)} pour un budget de ${prefs.budget}${NB}€.</p>`)}
      <div class="f-milieu">
        <div class="budget-b" aria-hidden="true"><i data-largeur="${((prefs.budget / total) * 100).toFixed(1)}"></i></div>
        <p class="entre"><span>Budget${NB}: ${prefs.budget}${NB}€</span><span class="rouge">${euros(trop)} de trop</span></p>
        ${F.length ? `<h3 class="mt10">${COMBIEN[F.length]}</h3>${F.map(carte).join('')}` : '<p class="sub mt10">Ton menu ne peut pas descendre plus bas cette semaine.</p>'}
      </div>
      <footer class="f-pied">
        ${f ? `<button type="button" class="btn" data-ok data-k="ok">${esc(f.bouton)}</button>` : '<button type="button" class="btn" data-reglages>Changer mon budget</button>'}
        <button type="button" class="lien" data-fermer>Garder mon menu</button>
      </footer>`;
    el.onclick = e => {
      const b = e.target.closest('[data-facon]');
      if (b) { choisie = b.dataset.facon; return ctx.rerendre(); }
      if (e.target.closest('[data-reglages]')) return naviguer('/reglages');
      if (!e.target.closest('[data-ok]')) return undefined;
      ctx.fermer();
      f.faire();
      return rafraichir();
    };
  });
}
