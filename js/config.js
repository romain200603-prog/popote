// Réglages de Popote.
// La clé « publishable » de Supabase est faite pour être publique : ce sont les règles
// d'accès de la base (RLS) qui protègent les données de chaque compte.
export const CONFIG = {
  // Adresse de base du site. GitHub Pages sans nom de domaine : '/popote/'. Avec un nom de domaine à soi : '/'.
  // Après un changement ici, relancer : python3 outils/pages.py
  base: '/popote/',
  supabaseUrl: 'https://A-REMPLIR.supabase.co',
  supabaseKey: 'A-REMPLIR',
  // E-mail de contact affiché sur le site (mentions légales, retraits). À remplir.
  contact: '',
  // Éditeur du site, pour les mentions légales (repris de Nidalo : à confirmer).
  editeur: 'Romain Badel',
};
