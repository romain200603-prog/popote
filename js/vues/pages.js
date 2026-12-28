// Pages de texte : d'où viennent les prix, aide et contact, mentions légales, confidentialité, conditions, page introuvable.
import { etat } from '../store.js';
import { CONFIG } from '../config.js';
import { esc, jourLong, periode, vide } from '../ui.js';
import { icone } from '../icones.js';

// Dernière mise à jour de chaque texte
const MAJ = { mentions: '22 décembre 2026', confidentialite: '28 décembre 2026', conditions: '28 décembre 2026' };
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
    <p class="sub">Chaque semaine, les promos sont relevées une par une, puis transformées en menu. Cinq règles encadrent ce relevé.</p></div>
    <ul class="regles">
      <li><h2>Relevés sur le prospectus</h2><p>Les prix viennent du prospectus de la semaine et des étiquettes en magasin. ${releve}</p></li>
      <li><h2>Seulement les faits</h2><p>Le produit, son format, son prix et ses dates, rédigés par PopoteMenu. Aucune photo, page ni texte du prospectus n’est repris.</p></li>
      <li><h2>Datés, à vérifier</h2><p>${validite}Un prix ou un stock peut changer : vérifie en magasin. Tu vois un autre prix ? Dans ta liste, touche « ⋯ » à côté de l’article, puis « Prix différent » : il sera vérifié, puis corrigé pour tout le monde.</p></li>
      <li><h2>Un service indépendant</h2><p>PopoteMenu n’a aucun lien avec les enseignes citées. Leur nom sert seulement à dire où les offres sont valables.</p></li>
      <li><h2>Une erreur, un retrait ?</h2><p>Écris à ${contact()} : le contenu concerné est corrigé ou retiré.</p></li>
    </ul>
  </div>`;
}

// ---------------------------------------------------------------- Aide et contact
// L'adresse de cette page est aussi celle de l'assistance dans l'App Store, et l'app y mène.
// Chaque réponse vaut pour le site et pour l'app iPhone.
const AIDE = [
  ['Quand arrive le nouveau menu ?',
    'Le jeudi, avec les nouvelles promos. Il s’affiche tout seul, sur le site comme dans l’app iPhone : tu n’as rien à mettre à jour. Si tu es en train de cuisiner ou de faire tes courses, il attend que tu aies fini.'],
  ['Le prix n’est pas le même en magasin',
    'Dis-le depuis ta liste : touche « ⋯ » à côté de l’article, puis « Prix différent ». Dans l’app iPhone, garde le doigt sur l’article. Le prix est vérifié, puis corrigé pour tout le monde. Voir aussi <a class="lien" href="prix">d’où viennent les prix</a>.'],
  ['Changer un dîner, ou sauter un soir',
    'En haut du menu, touche « Organiser » : tu déplaces les dîners d’un soir à l’autre, tu remplaces celui qui ne te plaît pas, tu sautes un soir. Ta liste de courses suit toute seule.'],
  ['Régler le nombre de personnes, les midis ou le budget',
    'Sur le menu, touche « Midis et soirs » pour avoir aussi les repas du midi. Le reste se règle dans « Profil », puis « Réglages » : le menu, les quantités et la liste s’adaptent tout de suite.'],
  ['Je ne mange pas de tout',
    'Dans les réglages, coche ce que tu ne manges pas (porc, bœuf, volaille, poisson) : les plats concernés sont signalés, et tu peux les remplacer. En cas d’allergie, vérifie toujours la composition sur les emballages.'],
  ['Faut-il un compte ?',
    'Non. Sans compte, ta liste et tes réglages restent sur ton appareil. Avec un compte, gratuit, tu retrouves ta liste et tes favoris sur tous tes appareils et tu suis ce que tu économises.'],
  ['L’e-mail de confirmation n’arrive pas',
    'Regarde d’abord dans les courriers indésirables. Sinon, essaie de te connecter avec ton adresse et ton mot de passe : un bouton te propose de le renvoyer.'],
  ['J’ai oublié mon mot de passe',
    'Demande un lien pour en choisir un nouveau, depuis la page <a class="lien" href="mot-de-passe-oublie">mot de passe oublié</a>. Il arrive par e-mail.'],
  ['Faire ses courses sans réseau',
    'Ouvre PopoteMenu une fois avant de partir : le menu et ta liste restent ensuite disponibles dans le magasin. Avec un compte, ce que tu coches est enregistré dès que le réseau revient.'],
  ['Les rappels n’arrivent pas sur l’iPhone',
    'Dans l’app, ouvre « Profil », puis « Rappels », et choisis ceux que tu veux. S’ils restent muets, ouvre les réglages de l’iPhone, puis « Notifications », « PopoteMenu », et autorise les notifications.'],
  ...(CONFIG.appStore ? [['Y a-t-il une app iPhone ?',
    `Oui, gratuite, <a class="lien" href="${esc(CONFIG.appStore)}">sur l’App Store</a>. Elle ajoute au site les widgets, les rappels, Siri et la cuisson en direct sur l’écran verrouillé. Il faut un iPhone sous iOS 18 ou plus récent.`]] : []),
  ['Supprimer mon compte',
    'Sur le site : « Mon compte », tout en bas. Dans l’app iPhone : « Profil », « Réglages », puis « Supprimer mon compte ». Ton compte, tes listes et tes favoris sont effacés aussitôt, sans retour possible.'],
];

/** Sans adresse à donner, la page aide sans proposer d'écrire. */
export const titreAide = CONFIG.contact ? 'Aide et contact' : 'Aide';

export function aide(el) {
  document.title = `${titreAide} · PopoteMenu`;
  el.innerHTML = `<div class="w page"><div class="col pile-26">
    <header class="tete"><h1 tabindex="-1">${titreAide}</h1>
      <p class="sub">Les questions les plus courantes, pour le site et pour l’app iPhone.</p></header>
    <div class="aide">${AIDE.map(([question, reponse]) => `<details><summary><h2>${question}</h2>${icone('chevron', 18)}</summary><p>${reponse}</p></details>`).join('')}</div>
    ${CONFIG.contact ? `<section class="boite nuit"><h2>Nous écrire</h2>
      <p>Une question, une erreur, une idée ? Écris à ${contact()}.</p></section>` : ''}
  </div></div>`;
}

// ---------------------------------------------------------------- Mentions légales
// Les photos fournies avec le site (js/photos.js), sous licence Unsplash.
const CREDITS = [
  ['penne au saumon', 'Victoria Shes', 'aXZDr6Or8H0'],
  ['poulet rôti', 'Cisco Lin', 'YMkX5NjURhk'],
  ['hachis parmentier', 'The Fry Family Food Co.', 'LHr6EN-B8NQ'],
  ['quiche', 'James Harris', 'vrNs8Y8exAQ'],
  ['riz sauté', 'maxine guo', 'S73Q02otMCY'],
  ['spaghetti bolognaise', 'Homescreenify', 'sA3wymYqyaI'],
  ['curry de poulet', 'gabbiistudios', '7ZGOtqVZtAk'],
  ['tortilla', 'Manuel Torres Garcia', 'zKYPfn7j8eU'],
  ['omelette', 'Amin Zabardast', 'TpdD-DDOF6Q'],
  ['velouté de carottes', 'Cala', 'w6ftFbPCs9I'],
  ['salade de riz', 'Ft. Talebi', 'AC4LyXZG1Is'],
  ['penne à la tomate', 'Mohammad Fahim', 'wNnHTVzuEvM'],
  ['spaghetti aux lardons', 'Studio Crevettes', 'VO5r54j8yc8'],
];

export function mentions(el) {
  page(el, 'Mentions légales', `
    <p class="note">Dernière mise à jour : ${MAJ.mentions}</p>
    <h2>Éditeur</h2>
    <p>PopoteMenu est édité par ${editeur()}, particulier, directeur de la publication.<br>Contact : ${contact()}</p>
    <h2>Hébergement</h2>
    <p><b>Site</b> : GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
    <p><b>Comptes et données</b> : Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513. Les serveurs sont situés à Paris (Amazon Web Services).</p>
    <h2>Prix et enseignes</h2>
    <p>PopoteMenu est un service indépendant, sans lien avec les enseignes citées. Les prix sont relevés un par un et donnés à titre indicatif : voir <a class="lien" href="prix">d’où viennent les prix</a>. Les noms et marques des enseignes appartiennent à leurs propriétaires.</p>
    <h2>Propriété intellectuelle</h2>
    <p>Le nom PopoteMenu, les textes, les recettes, les illustrations et le code du site sont protégés. Leur reproduction sans accord de l’éditeur n’est pas autorisée. Les photos, les icônes et la police des titres appartiennent à leurs auteurs.</p>
    <h2>Crédits</h2>
    <p><b>Photos des plats</b> : Unsplash, licence Unsplash. ${CREDITS.map(([plat, auteur, id]) => `<a class="lien" href="https://unsplash.com/photos/${id}" rel="noopener">${esc(auteur)}</a> (${plat})`).join(', ')}. Elles donnent une idée du plat, qui peut être un peu différent dans ton assiette.</p>
    <p><b>Icônes</b> : Lucide, licence ISC. <b>Police des titres</b> : Bricolage Grotesque, SIL Open Font License 1.1. <b>Bibliothèque</b> : supabase-js, licence MIT.</p>
    <h2>Données personnelles</h2>
    <p>La façon dont PopoteMenu utilise tes données est décrite dans la <a class="lien" href="confidentialite">politique de confidentialité</a>.</p>`);
}

// ---------------------------------------------------------------- Confidentialité
export function confidentialite(el) {
  page(el, 'Politique de confidentialité', `
    <p class="note">Dernière mise à jour : ${MAJ.confidentialite}</p>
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
    <p><b>Sans compte</b> : ta liste de courses, ce que tu changes dans ta semaine et tes réglages restent sur ton appareil, dans la mémoire du navigateur. Rien n’est envoyé, sauf un prix que tu choisis de signaler et, dans l’app iPhone, ce qu’il faut pour chercher un magasin (voir plus bas).</p>
    <p><b>Avec un compte</b>, PopoteMenu enregistre :</p>
    <ul>
      <li>ton adresse e-mail et ton mot de passe, enregistré sous une forme qui ne permet pas de le relire ;</li>
      <li>ton prénom, si tu le donnes, et le nombre de personnes par défaut ;</li>
      <li>ce que tu ne manges pas (porc, bœuf, volaille, poisson), seulement si tu le coches : ce choix sert uniquement à signaler les plats concernés, et tu peux le retirer à tout moment ;</li>
      <li>tes listes de courses de chaque semaine (nombre de personnes, articles cochés, dîners retirés), tes recettes favorites et, quand tu indiques avoir fini tes courses, le total et l’économie de la semaine.</li>
    </ul>
    <p>Tes ajouts, les prix que tu corriges, l’ordre des dîners, tes notes, ton budget et tes autres réglages restent sur ton appareil, même avec un compte.</p>
    <p><b>Dans l’app iPhone</b>, c’est pareil. Si la sauvegarde iCloud est allumée, une copie de ce qui reste sur ton iPhone est gardée dans ton propre compte iCloud, chez Apple : PopoteMenu ne peut pas la lire.</p>
    <p><b>Quand tu cherches un magasin dans l’app iPhone</b> (version 1.1 et suivantes) : l’app demande ta position seulement si tu touches « Autour de moi », et tu peux refuser puis taper ta ville. Ta position ou ta ville est envoyée à Plans, le service de cartes d’Apple, pour trouver les magasins. Pour afficher les horaires, l’app envoie à OpenStreetMap la position du magasin que tu regardes, jamais la tienne. Comme pour toute connexion, ces services voient l’adresse IP de ton iPhone. PopoteMenu ne reçoit ni ne garde ta position ; les magasins que tu choisis restent sur ton iPhone, et dans ton iCloud si la sauvegarde est allumée.</p>
    <p><b>Quand tu signales un prix</b>, depuis le site ou l’app iPhone : seuls le produit, son prix dans PopoteMenu, le prix que tu as vu et, si tu l’indiques, ton magasin (ville ou code postal) sont envoyés. Le signalement n’est lié ni à ton compte ni à ton adresse e-mail.</p>
    <h2>Pourquoi</h2>
    <p>Ces données servent seulement à faire fonctionner ton compte : retrouver ta liste sur tous tes appareils, garder tes favoris et calculer tes économies. Leur base légale est l’exécution du service que tu demandes en créant un compte ; pour ce que tu ne manges pas, c’est ton accord, donné en cochant. Les signalements de prix servent seulement à vérifier et corriger les prix de la semaine.</p>
    <h2>Combien de temps</h2>
    <p>Tant que ton compte existe. Quand tu le supprimes, ton compte, tes préférences, tes favoris et tes listes sont effacés. Les signalements de prix sont gardés avec la semaine qu’ils concernent. Ce qui est sur ton appareil y reste jusqu’à ce que tu l’effaces.</p>
    <h2>Qui y a accès</h2>
    <p>L’éditeur de PopoteMenu, et deux prestataires qui agissent pour son compte : Supabase, qui héberge les comptes, les données et les signalements de prix à Paris, et GitHub, qui héberge les pages du site et, comme tout hébergeur, enregistre l’adresse IP des visiteurs dans ses journaux techniques.</p>
    <p>Dans l’app iPhone, la recherche de magasins passe par Apple (Plans) et les horaires par OpenStreetMap, selon leurs propres règles de confidentialité.</p>
    <h2>Sur ton appareil</h2>
    <p>PopoteMenu ne dépose aucun cookie. Le site se sert de la mémoire du navigateur, seulement pour fonctionner. Elle contient :</p>
    <ul>
      <li>ta connexion et une copie de ton compte, effacées quand tu te déconnectes ;</li>
      <li>tes listes de courses, ce que tu changes dans ta semaine, tes notes, tes réglages, les minuteurs en cours et les semaines passées ;</li>
      <li>une copie du site, du dernier menu et des photos déjà vues, pour l’ouvrir sans réseau, dans le magasin par exemple.</li>
    </ul>
    <p>Pour tout effacer, supprime les données de PopoteMenu dans les réglages de ton navigateur. Les images à partager (liste, menu, année) sont fabriquées sur ton appareil et ne passent pas par PopoteMenu.</p>
    <h2>Tes droits</h2>
    <p>Tu peux accéder à tes données, les corriger, les supprimer, les récupérer ou t’opposer à leur utilisation. La plupart se font directement depuis « Mon compte » ; pour le reste, écris à ${contact()}. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).</p>`);
}

// ---------------------------------------------------------------- Conditions d'utilisation
export function conditions(el) {
  page(el, 'Conditions d’utilisation', `
    <p class="note">Dernière mise à jour : ${MAJ.conditions}</p>
    <h2>Le service</h2>
    <p>PopoteMenu propose chaque semaine des menus construits à partir des promotions des supermarchés, avec les recettes et la liste de courses. Le service est gratuit.</p>
    <h2>Les prix</h2>
    <p>Les prix et promotions sont relevés un par un et donnés à titre indicatif. Ils peuvent changer, et un produit peut manquer en magasin. Vérifie toujours le prix en magasin : PopoteMenu ne peut pas être tenu responsable d’un écart de prix ou d’une rupture de stock.</p>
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

