// Navigation entre les pages sans recharger le site.
// app.js branche la vraie fonction ; les vues n'importent que ce petit module.
let aller = () => {};
let garde = null;

export const brancher = f => { aller = f; };
export const naviguer = (chemin, options) => aller(chemin, options);

/** Une vue peut demander confirmation avant qu'on la quitte (modifications non enregistrées). */
export const surQuitter = f => { garde = f; };
export const peutQuitter = async () => (garde ? garde() : true);
export const libererQuitter = () => { garde = null; };
