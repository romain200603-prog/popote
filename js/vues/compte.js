// Mon compte : prénom, e-mail, mot de passe, déconnexion, suppression.
import { supa } from '../supa.js';
import { etat, sauverProfil } from '../store.js';
import { cles, ecrire } from '../prefs.js';
import { enteteRetour, ligneMenu } from '../pieces.js';
import { icone } from '../icones.js';
import { $, esc, toast, confirmer, traduire, NB } from '../ui.js';
import { naviguer } from '../nav.js';

export function compte(el) {
  document.title = 'Mon compte · PopoteMenu';
  el.innerHTML = `<div class="w page"><div class="col pile-26">
    ${enteteRetour('profil', 'Profil', 'Mon compte', { sous: `<p class="sub">${esc(etat.user.email)}</p>` })}
    <form class="form" novalidate>
      <div class="champ"><label for="prenom">Prénom</label><input id="prenom" type="text" autocomplete="given-name" maxlength="60" value="${esc(etat.profil.prenom || '')}"></div>
      <div class="acts m0"><button class="btn" type="submit">Enregistrer</button><span id="f-etat" role="status"></span></div>
    </form>
    <nav class="fond menu-lignes" aria-label="Mon compte">
      ${ligneMenu('reglages', 'Réglages du menu', { href: 'reglages', detail: 'À table, budget, régimes, midis' })}
      ${ligneMenu('cle', 'Changer de mot de passe', { href: 'nouveau-mot-de-passe' })}
      ${ligneMenu('sortie', 'Me déconnecter', { act: 'deconnexion' })}
    </nav>
    <section class="pile-8"><button type="button" class="btn danger" data-act="supprimer">${icone('corbeille', 19)}Supprimer mon compte</button>
      <p class="note">Ton compte, tes préférences, tes favoris et tes listes sont effacés pour de bon.</p></section>
  </div></div>`;

  el.onclick = async e => {
    const b = e.target.closest('[data-act]');
    if (b?.dataset.act === 'deconnexion') {
      await supa.auth.signOut();
      toast('Tu es déconnecté.');
      return naviguer('/');
    }
    if (b?.dataset.act !== 'supprimer') return undefined;
    const ok = await confirmer({
      titre: `Supprimer ton compte${NB}?`, texte: 'Ton compte, tes préférences, tes favoris et tes listes seront effacés pour de bon. Tu ne pourras pas revenir en arrière.',
      ok: 'Supprimer', danger: true,
    });
    if (!ok) return undefined;
    b.disabled = true;
    const { error } = await supa.rpc('supprimer_mon_compte');
    if (error) { b.disabled = false; return toast(traduire(error)); }
    await supa.auth.signOut({ scope: 'local' });
    // Ce que ce navigateur gardait part aussi.
    for (const cle of cles('popote:')) ecrire(cle, null);
    location.replace(new URL('./', document.baseURI).href);
    return undefined;
  };
  el.onsubmit = async e => {
    e.preventDefault();
    const [bouton, message] = [$('[type=submit]', el), $('#f-etat', el)];
    const prenom = $('#prenom', el).value.trim().slice(0, 60);
    bouton.disabled = true;
    try {
      await sauverProfil({ prenom: prenom || null });
      message.className = 'ok';
      message.textContent = 'Enregistré.';
      $('#lien-compte span')?.replaceChildren(prenom || 'Mon compte');
    } catch (err) {
      message.className = 'erreur';
      message.textContent = traduire(err);
    }
    bouton.disabled = false;
  };
}
