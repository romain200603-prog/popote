// Pages de texte : d'où viennent les prix, mentions légales, confidentialité, conditions, page introuvable.
import { etat } from '../store.js';
import { CONFIG } from '../config.js';
import { esc, jourLong, periode, vide } from '../ui.js';

const MAJ = '19 décembre 2026';
// La politique de confidentialité a suivi l'app iPhone : signalements de prix et sauvegarde iCloud.
const MAJ_CONFIDENTIALITE = '22 décembre 2026';
const contact = () => (CONFIG.contact
  ? `<a class="lien" href="mailto:${esc(CONFIG.contact)}">${esc(CONFIG.contact)}</a>`
  : '<span class="acompleter">adresse de contact à venir</span>');
const editeur = () => (CONFIG.editeur ? esc(CONFIG.editeur) : '<span class="acompleter">nom de l’éditeur à compléter</span>');

function page(el, titre, corps) {
  document.title = `${titre} · PopoteMenu`;
  el.innerHTML = `<div class="w page"><article class="texte"><h1 tabindex="-1">${esc(titre)}</h1>${corps}</article></div>`;
}

// ---------------------------------------------------------------- D'où viennent les prix
export function prix(el) {
  document.title = 'D’où viennent les prix · PopoteMenu';
  const s = etat.semaine;
  const c = s?.contenu || {};
  const releve = c.releve?.date
    ? `Dernier relevé : ${esc(jourLong(c.releve.date).toLowerCase())}${c.releve.source ? `, ${esc(c.releve.source.charAt(0).toLowerCase() + c.releve.source.slice(1))}` : ''}.`
    : '';
  const validite = s ? `Les promos de cette semaine sont valables ${esc(periode(s.debut, s.fin))}, dans les magasins ${esc(c.enseigne || 'Lidl')} de ${esc(c.zone || 'France métropolitaine')}. ` : '';
  el.innerHTML = `<div class="w page">
    <div class="tete"><h1 tabindex="-1">D’où viennent les prix</h1>
    <p class="sub">Chaque semaine, les promos sont relevées à la main, puis transformées en menu. Cinq règles encadrent ce relevé.</p></div>
    <ul class="regles">
      <li><h2>Relevés en magasin</h2><p>Les prix viennent du prospectus papier et des étiquettes en magasin, jamais du site ni de l’appli de l’enseigne. ${releve}</p></li>
      <li><h2>Seulement les faits</h2><p>Le produit, son format, son prix et ses dates, rédigés par PopoteMenu. Aucune photo, page ni texte du prospectus n’est repris.</p></li>
      <li><h2>Datés, à vérifier</h2><p>${validite}Un prix ou un stock peut changer : vérifie en magasin.</p></li>
      <li><h2>Un service indépendant</h2><p>PopoteMenu n’a aucun lien avec les enseignes citées. Leur nom sert seulement à dire où les offres sont valables.</p></li>
      <li><h2>Une erreur, un retrait ?</h2><p>Écris à ${contact()} : le contenu concerné est corrigé ou retiré.</p></li>
    </ul>
  </div>`;
}

// ---------------------------------------------------------------- Mentions légales
export function mentions(el) {
  page(el, 'Mentions légales', `
    <p class="note">Dernière mise à jour : ${MAJ}</p>
    <h2>Éditeur</h2>
    <p>PopoteMenu est édité par ${editeur()}, particulier, directeur de la publication.<br>Contact : ${contact()}</p>
    <h2>Hébergement</h2>
    <p><b>Site</b> : GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
    <p><b>Comptes et données</b> : Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513. Les serveurs sont situés à Paris (Amazon Web Services).</p>
    <h2>Prix et enseignes</h2>
    <p>PopoteMenu est un service indépendant, sans lien avec les enseignes citées. Les prix sont relevés à la main et donnés à titre indicatif : voir <a class="lien" href="prix">d’où viennent les prix</a>. Les noms et marques des enseignes appartiennent à leurs propriétaires.</p>
    <h2>Propriété intellectuelle</h2>
    <p>Le nom PopoteMenu, les textes, les recettes, les illustrations et le code du site sont protégés. Leur reproduction sans accord de l’éditeur n’est pas autorisée.</p>
    <h2>Crédits</h2>
    <p>Police des titres : Bricolage Grotesque (SIL Open Font License 1.1).</p>
    <h2>Données personnelles</h2>
    <p>La façon dont PopoteMenu utilise tes données est décrite dans la <a class="lien" href="confidentialite">politique de confidentialité</a>.</p>`);
}

// ---------------------------------------------------------------- Confidentialité
export function confidentialite(el) {
  page(el, 'Politique de confidentialité', `
    <p class="note">Dernière mise à jour : ${MAJ_CONFIDENTIALITE}</p>
    <h2>En bref</h2>
    <ul>
      <li>PopoteMenu n’affiche aucune publicité et n’utilise aucun outil de mesure d’audience ni aucun traceur.</li>
      <li>Tes données sont hébergées sur des serveurs situés à Paris.</li>
      <li>PopoteMenu ne vend ni ne loue tes données.</li>
      <li>Tu peux supprimer ton compte à tout moment, depuis la page « Mon compte ».</li>
    </ul>
    <h2>Qui est responsable</h2>
    <p>Le responsable du traitement est ${editeur()}, éditeur de PopoteMenu. Pour toute question sur tes données : ${contact()}.</p>
    <h2>Les données utilisées</h2>
    <p><b>Sans compte</b> : ta liste de courses (nombre de personnes, articles cochés, dîners retirés) reste sur ton appareil, dans la mémoire du navigateur. Elle n’est envoyée nulle part.</p>
    <p><b>Avec un compte</b> :</p>
    <ul>
      <li>ton adresse e-mail et ton mot de passe, enregistré sous une forme qui ne permet pas de le relire ;</li>
      <li>ton prénom, si tu le donnes, et le nombre de personnes par défaut ;</li>
      <li>ce que tu ne manges pas (porc, bœuf, volaille, poisson), seulement si tu le coches : ce choix sert uniquement à signaler les plats concernés, et tu peux le retirer à tout moment ;</li>
      <li>tes listes de courses de chaque semaine, tes recettes favorites et, quand tu indiques avoir fini tes courses, le total et l’économie de la semaine.</li>
    </ul>
    <p><b>Dans l’app iPhone</b> : ce que tu changes dans ta semaine (ajouts, prix corrigés, ordre des dîners, notes, budget, réglages) reste sur ton iPhone. Si la sauvegarde iCloud est allumée, une copie est gardée dans ton propre compte iCloud, chez Apple : PopoteMenu ne peut pas la lire.</p>
    <p><b>Quand tu signales un prix</b> depuis l’app iPhone : seuls le produit, son prix dans PopoteMenu, le prix que tu as vu et, si tu l’indiques, ton magasin (ville ou code postal) sont envoyés. Le signalement n’est lié ni à ton compte ni à ton adresse e-mail.</p>
    <h2>Pourquoi</h2>
    <p>Ces données servent seulement à faire fonctionner ton compte : retrouver ta liste sur tous tes appareils, garder tes favoris et calculer tes économies. Leur base légale est l’exécution du service que tu demandes en créant un compte ; pour ce que tu ne manges pas, c’est ton accord, donné en cochant. Les signalements de prix servent seulement à vérifier et corriger les prix de la semaine.</p>
    <h2>Combien de temps</h2>
    <p>Tant que ton compte existe. Quand tu le supprimes, ton compte, tes préférences, tes favoris et tes listes sont effacés. Les signalements de prix sont gardés avec la semaine qu’ils concernent.</p>
    <h2>Qui y a accès</h2>
    <p>L’éditeur de PopoteMenu, et deux prestataires qui agissent pour son compte : Supabase, qui héberge les comptes, les données et les signalements de prix à Paris, et GitHub, qui héberge les pages du site et, comme tout hébergeur, enregistre l’adresse IP des visiteurs dans ses journaux techniques.</p>
    <h2>Sur ton appareil</h2>
    <p>PopoteMenu ne dépose aucun cookie publicitaire ni de mesure d’audience. Le site garde dans la mémoire du navigateur ta connexion et ta liste de courses, ce qui est nécessaire à son fonctionnement.</p>
    <h2>Tes droits</h2>
    <p>Tu peux accéder à tes données, les corriger, les supprimer, les récupérer ou t’opposer à leur utilisation. La plupart se font directement depuis « Mon compte » ; pour le reste, écris à ${contact()}. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).</p>`);
}

// ---------------------------------------------------------------- Conditions d'utilisation
export function conditions(el) {
  page(el, 'Conditions d’utilisation', `
    <p class="note">Dernière mise à jour : ${MAJ}</p>
    <h2>Le service</h2>
    <p>PopoteMenu propose chaque semaine des menus construits à partir des promotions d’un supermarché, avec les recettes et la liste de courses. Le service est gratuit.</p>
    <h2>Les prix</h2>
    <p>Les prix et promotions sont relevés à la main et donnés à titre indicatif. Ils peuvent changer, et un produit peut manquer en magasin. Vérifie toujours le prix en magasin : PopoteMenu ne peut pas être tenu responsable d’un écart de prix ou d’une rupture de stock.</p>
    <h2>Les enseignes</h2>
    <p>PopoteMenu est indépendant et n’a aucun lien avec les enseignes citées. Leurs noms et marques appartiennent à leurs propriétaires.</p>
    <h2>Les recettes</h2>
    <p>Les recettes sont des idées de cuisine, pas des conseils médicaux ou nutritionnels. En cas d’allergie ou d’intolérance, vérifie la composition des produits sur leur emballage.</p>
    <h2>Ton compte</h2>
    <p>Ton compte est personnel : garde ton mot de passe pour toi. Tu peux le supprimer à tout moment depuis « Mon compte ». L’éditeur peut suspendre un compte utilisé pour nuire au service.</p>
    <h2>Disponibilité</h2>
    <p>L’éditeur fait de son mieux pour que PopoteMenu fonctionne en continu, sans pouvoir le garantir : le service peut être interrompu, par exemple pour une mise à jour.</p>
    <h2>Données personnelles</h2>
    <p>Voir la <a class="lien" href="confidentialite">politique de confidentialité</a>.</p>
    <h2>Changements et droit applicable</h2>
    <p>Ces conditions peuvent évoluer ; la date de mise à jour figure en haut de la page. Elles sont soumises au droit français. Contact : ${contact()}.</p>`);
}

// ---------------------------------------------------------------- Page introuvable
export function introuvable(el) {
  document.title = 'Page introuvable · PopoteMenu';
  el.innerHTML = vide('Page introuvable', 'Cette adresse ne mène nulle part sur PopoteMenu.', '<a class="btn" href="./">Voir le menu de la semaine</a>');
}

// Utilisé par l'espace admin
export function reserve(el) {
  document.title = 'Accès réservé · PopoteMenu';
  el.innerHTML = vide('Accès réservé', 'Cette partie du site est réservée à l’équipe de PopoteMenu.', '<a class="btn" href="./">Voir le menu de la semaine</a>');
}

