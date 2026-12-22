// Mon compte : prénom, nombre de personnes, ce que je ne mange pas, déconnexion, suppression.
import { supa } from '../supa.js';
import { etat, sauverProfil } from '../store.js';
import { EXCLUSIONS } from '../calc.js';
import { esc, stepper, ICO, toast, confirmer, traduire, gens } from '../ui.js';
import { naviguer } from '../nav.js';

const LIBELLES = { porc: 'Porc', boeuf: 'Bœuf', volaille: 'Volaille', poisson: 'Poisson' };

export function compte(el, ctx) {
  document.title = 'Mon compte · PopoteMenu';
  const p = etat.profil;
  const brouillon = { prenom: p.prenom || '', personnes: p.personnes || 4, exclusions: [...(p.exclusions || [])] };

  const dessiner = () => {
    el.innerHTML = `<div class="w page"><div class="blocs">
      <div class="tete"><h1 tabindex="-1">Mon compte</h1><p class="sub">${esc(etat.user.email)}</p></div>
      <form class="boite form etire" id="f-profil" novalidate>
        <h2>Mes préférences</h2>
        <div class="champ"><label for="prenom">Prénom</label><input id="prenom" type="text" autocomplete="given-name" maxlength="60" value="${esc(brouillon.prenom)}"></div>
        <div class="champ"><span class="lab">Nombre de personnes par défaut</span>${stepper(brouillon.personnes, 'profil')}<small>Utilisé pour chaque nouvelle liste de courses.</small></div>
        <fieldset class="champ groupe"><legend class="lab">Ce que je ne mange pas</legend>
          <div class="coches">${Object.keys(EXCLUSIONS).map(t => `<label class="coche"><input type="checkbox" name="excl" value="${t}"${brouillon.exclusions.includes(t) ? ' checked' : ''}>${LIBELLES[t]}</label>`).join('')}</div>
          <small>Facultatif. En cochant, tu acceptes que PopoteMenu garde ce choix sur ton compte, seulement pour signaler les dîners concernés.</small></fieldset>
        <div class="acts m0"><button class="btn" type="submit" data-k="enregistrer">Enregistrer</button><span id="f-etat" role="status"></span></div>
      </form>
      <nav class="boite liens-compte" aria-label="Mon espace">
        <a href="economies">Mes économies ${ICO.fleche}</a>
        <a href="favoris">Mes favoris ${ICO.fleche}</a>
        <a href="nouveau-mot-de-passe">Changer mon mot de passe ${ICO.fleche}</a>
        ${etat.admin ? `<a href="admin">Espace admin ${ICO.fleche}</a>` : ''}
      </nav>
      <div class="acts m0"><button type="button" class="btn sec" data-act="deconnexion">Me déconnecter</button></div>
      <div class="boite">
        <h2>Supprimer mon compte</h2>
        <p class="note">Ton compte, tes préférences, tes favoris et tes listes sont effacés pour de bon.</p>
        <button type="button" class="btn danger" data-act="supprimer">Supprimer mon compte</button>
      </div>
    </div></div>`;
  };
  dessiner();

  el.oninput = e => { if (e.target.id === 'prenom') brouillon.prenom = e.target.value; };
  el.onchange = e => {
    if (e.target.name !== 'excl') return;
    brouillon.exclusions = [...el.querySelectorAll('input[name=excl]:checked')].map(x => x.value);
  };
  el.onclick = async e => {
    const st = e.target.closest('[data-step]');
    if (st && !st.disabled) {
      brouillon.personnes = Math.min(8, Math.max(1, brouillon.personnes + Number(st.dataset.step)));
      const out = st.parentElement.querySelector('output');
      out.textContent = gens(brouillon.personnes);
      st.parentElement.querySelector('[data-step="-1"]').disabled = brouillon.personnes <= 1;
      st.parentElement.querySelector('[data-step="1"]').disabled = brouillon.personnes >= 8;
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'deconnexion') {
      await supa.auth.signOut();
      toast('Tu es déconnecté.');
      return naviguer('/');
    }
    if (b.dataset.act === 'supprimer') {
      const ok = await confirmer({ titre: 'Supprimer ton compte ?', texte: 'Ton compte, tes préférences, tes favoris et tes listes seront effacés. Tu ne pourras pas revenir en arrière.', ok: 'Supprimer', danger: true });
      if (!ok) return;
      b.disabled = true;
      const { error } = await supa.rpc('supprimer_mon_compte');
      if (error) { b.disabled = false; return toast(traduire(error)); }
      await supa.auth.signOut({ scope: 'local' });
      toast('Ton compte a été supprimé.');
      return naviguer('/', { remplacer: true });
    }
  };
  el.onsubmit = async e => {
    e.preventDefault();
    const etatMsg = el.querySelector('#f-etat');
    const bouton = el.querySelector('#f-profil [type=submit]');
    bouton.disabled = true;
    try {
      await sauverProfil({ prenom: brouillon.prenom.trim().slice(0, 60) || null, personnes: brouillon.personnes, exclusions: brouillon.exclusions });
      etatMsg.className = 'ok';
      etatMsg.textContent = 'Enregistré.';
      document.querySelector('#lien-compte span')?.replaceChildren(brouillon.prenom.trim() || 'Mon compte');
    } catch (err) {
      etatMsg.className = 'erreur';
      etatMsg.textContent = traduire(err);
    }
    bouton.disabled = false;
  };
}
