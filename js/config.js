// Réglages de PopoteMenu.
// La clé « publishable » de Supabase est faite pour être publique : ce sont les règles
// d'accès de la base (RLS) qui protègent les données de chaque compte.
export const CONFIG = {
  // Adresse de base du site. GitHub Pages sans nom de domaine : '/popote/'. Avec un nom de domaine à soi : '/'.
  // Après un changement ici, relancer : python3 outils/pages.py
  base: '/popote/',
  supabaseUrl: 'https://nxzrwxvvkpcciofojymg.supabase.co',
  supabaseKey: 'sb_publishable_VUmhoPMjQIJG4K25Ea3ZWA_xR87tGnI',
  // E-mail de contact affiché sur le site (aide, mentions légales, retraits).
  // Après un changement ici, relancer : python3 outils/pages.py
  contact: 'popotemenu@gmail.com',
  // La page de l'app iPhone sur l'App Store : bandeau de Safari, pied de page, profil et aide. Vide : rien ne s'affiche.
  // Après un changement ici, relancer : python3 outils/pages.py
  appStore: 'https://apps.apple.com/fr/app/popotemenu/id6851380141',
  // Éditeur du site, pour les mentions légales (repris de Nidalo : à confirmer).
  editeur: 'Romain Badel',
};
