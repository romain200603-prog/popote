// Connexion, inscription, mot de passe oublié, nouveau mot de passe.
import { supa } from '../supa.js';
import { etat, definirUtilisateur } from '../store.js';
import { esc, toast, traduire, adresse } from '../ui.js';
import { naviguer } from '../nav.js';

const MIN_MDP = 8;

/** Adresse de retour après connexion : seulement un chemin du site. */
function retour(ctx) {
  const r = ctx.query.get('retour') || '/';
  return /^\/(?!\/)[\w\-/]*$/.test(r) ? r : '/';
}

function carte(titre, sousTitre, corps, liens = '') {
  return `<div class="w page"><div class="carte-auth">
    <div class="tete m0"><h1 tabindex="-1">${esc(titre)}</h1>${sousTitre ? `<p class="sub">${esc(sousTitre)}</p>` : ''}</div>
    ${corps}${liens ? `<div class="liens">${liens}</div>` : ''}
  </div></div>`;
}

const message = (el, txt, ok = false) => {
  const m = el.querySelector('#f-msg');
  m.className = ok ? 'ok' : 'erreur';
  m.textContent = txt;
};

function attendre(el, oui) {
  const b = el.querySelector('form [type=submit]');
  if (!b) return;
  b.disabled = oui;
  b.textContent = oui ? 'Un instant…' : b.dataset.libelle;
}

// ---------------------------------------------------------------- Connexion
export function connexion(el, ctx) {
  document.title = 'Connexion · PopoteMenu';
  if (etat.user) return naviguer(retour(ctx), { remplacer: true });
  el.innerHTML = carte('Connexion', 'Retrouve ta liste, tes favoris et tes économies.', `
    <form class="form" novalidate>
      <div class="champ"><label for="email">E-mail</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" type="password" autocomplete="current-password" required></div>
      <p id="f-msg" role="alert"></p>
      <button class="btn plein" type="submit" data-libelle="Me connecter">Me connecter</button>
    </form>`,
    `<a class="lien" href="mot-de-passe-oublie">Mot de passe oublié</a><a class="lien" href="inscription${ctx.query.get('retour') ? `?retour=${encodeURIComponent(retour(ctx))}` : ''}">Créer un compte</a>`);
  el.onsubmit = async e => {
    e.preventDefault();
    const email = el.querySelector('#email').value.trim();
    const password = el.querySelector('#mdp').value;
    if (!email || !password) return message(el, 'Entre ton e-mail et ton mot de passe.');
    attendre(el, true);
    const { data, error } = await supa.auth.signInWithPassword({ email, password });
    if (error) {
      attendre(el, false);
      message(el, traduire(error));
      if (/not confirmed/i.test(error.message)) ajouterRenvoi(el, email);
      return;
    }
    await definirUtilisateur(data.user);
    toast(etat.profil?.prenom ? `Bonjour ${etat.profil.prenom} !` : 'Tu es connecté.');
    naviguer(retour(ctx), { remplacer: true });
  };
}

function ajouterRenvoi(el, email) {
  if (el.querySelector('[data-act=renvoyer]')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn sec plein';
  b.dataset.act = 'renvoyer';
  b.textContent = 'Renvoyer l’e-mail de confirmation';
  b.onclick = async () => {
    b.disabled = true;
    const { error } = await supa.auth.resend({ type: 'signup', email, options: { emailRedirectTo: adresse('/') } });
    toast(error ? traduire(error) : 'E-mail renvoyé. Pense à regarder dans les indésirables.');
  };
  el.querySelector('form').append(b);
}

// ---------------------------------------------------------------- Inscription
export function inscription(el, ctx) {
  document.title = 'Créer un compte · PopoteMenu';
  if (etat.user) return naviguer('/compte', { remplacer: true });
  el.innerHTML = carte('Créer un compte', 'Gratuit. Ta liste te suit sur tous tes appareils, tes favoris restent, et PopoteMenu compte ce que tu économises.', `
    <form class="form" novalidate>
      <div class="champ"><label for="prenom">Prénom</label><input id="prenom" type="text" autocomplete="given-name" maxlength="60"></div>
      <div class="champ"><label for="email">E-mail</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="champ"><label for="mdp">Mot de passe</label><input id="mdp" type="password" autocomplete="new-password" minlength="${MIN_MDP}" required><small>${MIN_MDP} caractères au moins.</small></div>
      <label class="coche"><input id="cgu" type="checkbox" required><span>J’accepte les <a class="lien" href="conditions" target="_blank" rel="noopener">conditions d’utilisation</a> et j’ai lu la <a class="lien" href="confidentialite" target="_blank" rel="noopener">politique de confidentialité</a>.</span></label>
      <p id="f-msg" role="alert"></p>
      <button class="btn plein" type="submit" data-libelle="Créer mon compte">Créer mon compte</button>
    </form>`,
    '<span class="note">Déjà un compte ?</span><a class="lien" href="connexion">Me connecter</a>');
  el.onsubmit = async e => {
    e.preventDefault();
    const prenom = el.querySelector('#prenom').value.trim().slice(0, 60);
    const email = el.querySelector('#email').value.trim();
    const password = el.querySelector('#mdp').value;
    if (!email) return message(el, 'Entre ton adresse e-mail.');
    if (password.length < MIN_MDP) return message(el, `Choisis un mot de passe de ${MIN_MDP} caractères au moins.`);
    if (!el.querySelector('#cgu').checked) return message(el, 'Accepte les conditions d’utilisation pour continuer.');
    attendre(el, true);
    const { data, error } = await supa.auth.signUp({
      email, password, options: { data: { prenom }, emailRedirectTo: adresse('/') },
    });
    if (error) { attendre(el, false); return message(el, traduire(error)); }
    if (data.session) {
      await definirUtilisateur(data.user);
      toast('Bienvenue sur PopoteMenu !');
      return naviguer(retour(ctx), { remplacer: true });
    }
    // Confirmation par e-mail demandée par Supabase
    el.innerHTML = carte('Vérifie ta boîte mail', '', `<div class="boite">
      <p>On vient d’envoyer un lien à <b>${esc(email)}</b>. Clique dessus pour activer ton compte : tu arriveras directement sur PopoteMenu.</p>
      <p class="note">Rien reçu après quelques minutes ? Regarde dans les courriers indésirables.</p></div>`,
      '<a class="lien" href="./">Revenir au menu</a>');
  };
}

// ---------------------------------------------------------------- Mot de passe oublié
export function oubli(el) {
  document.title = 'Mot de passe oublié · PopoteMenu';
  el.innerHTML = carte('Mot de passe oublié', 'Entre ton adresse : tu recevras un lien pour en choisir un nouveau.', `
    <form class="form" novalidate>
      <div class="champ"><label for="email">E-mail</label><input id="email" type="email" autocomplete="email" required></div>
      <p id="f-msg" role="alert"></p>
      <button class="btn plein" type="submit" data-libelle="Recevoir le lien">Recevoir le lien</button>
    </form>`, '<a class="lien" href="connexion">Revenir à la connexion</a>');
  el.onsubmit = async e => {
    e.preventDefault();
    const email = el.querySelector('#email').value.trim();
    if (!email) return message(el, 'Entre ton adresse e-mail.');
    attendre(el, true);
    const { error } = await supa.auth.resetPasswordForEmail(email, { redirectTo: adresse('/nouveau-mot-de-passe/') });
    attendre(el, false);
    if (error) return message(el, traduire(error));
    message(el, 'Si un compte existe avec cette adresse, un lien vient de partir. Pense à regarder dans les indésirables.', true);
  };
}

// ---------------------------------------------------------------- Nouveau mot de passe
export function nouveauMdp(el) {
  document.title = 'Nouveau mot de passe · PopoteMenu';
  if (!etat.user) {
    el.innerHTML = carte('Lien expiré', 'Ce lien n’est plus valable, ou tu n’es pas connecté.', '<a class="btn" href="mot-de-passe-oublie">Recevoir un nouveau lien</a>');
    return;
  }
  el.innerHTML = carte('Nouveau mot de passe', etat.user.email, `
    <form class="form" novalidate>
      <div class="champ"><label for="mdp">Nouveau mot de passe</label><input id="mdp" type="password" autocomplete="new-password" minlength="${MIN_MDP}" required><small>${MIN_MDP} caractères au moins.</small></div>
      <div class="champ"><label for="mdp2">Encore une fois</label><input id="mdp2" type="password" autocomplete="new-password" required></div>
      <p id="f-msg" role="alert"></p>
      <button class="btn plein" type="submit" data-libelle="Enregistrer">Enregistrer</button>
    </form>`);
  el.onsubmit = async e => {
    e.preventDefault();
    const a = el.querySelector('#mdp').value;
    const b = el.querySelector('#mdp2').value;
    if (a.length < MIN_MDP) return message(el, `Choisis un mot de passe de ${MIN_MDP} caractères au moins.`);
    if (a !== b) return message(el, 'Les deux mots de passe ne sont pas identiques.');
    attendre(el, true);
    const { error } = await supa.auth.updateUser({ password: a });
    attendre(el, false);
    if (error) return message(el, traduire(error));
    toast('Mot de passe enregistré.');
    naviguer('/compte', { remplacer: true });
  };
}
