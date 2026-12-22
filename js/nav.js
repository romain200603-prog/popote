// Navigation entre les pages sans recharger le site.
// app.js branche les vraies fonctions ; les vues n'importent que ce petit module.
let aller = () => {};
let redessiner = () => {};
let garde = null;

export const brancher = (f, g) => { aller = f; redessiner = g; };
export const naviguer = (chemin, options) => aller(chemin, options);
/** Redessine la page affichée, sans bouger le défilement. */
export const rafraichir = () => redessiner();

/** Une vue peut demander confirmation avant qu'on la quitte (modifications non enregistrées). */
export const surQuitter = f => { garde = f; };
export const peutQuitter = async () => (garde ? garde() : true);
export const libererQuitter = () => { garde = null; };
