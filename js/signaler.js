// Signaler à PopoteMenu un prix vu en magasin. Rien de la personne ne part : ni son compte, ni son appareil.
import { CONFIG } from './config.js';
import { etat, modifierExtras } from './store.js';
import { lire, ecrire } from './prefs.js';
import { ceJour } from './dates.js';
import { arrondi, toast, NB } from './ui.js';

const CLE = 'popote:signalements';
const MAX = 30;
const enAttente = () => { const L = lire(CLE, []); return Array.isArray(L) ? L : []; };
const garder = L => ecrire(CLE, L.length ? L.slice(-MAX) : null);

/** Une semaine de démonstration a des prix fictifs : rien ne s'envoie. */
export const signalable = () => !!etat.semaine && !etat.semaine.contenu.exemple;
/** Le prix déjà envoyé cette semaine pour cet article : { prix, jour }. */
export const dejaSignale = id => etat.extras.signales[id] || null;

/** « parti », « refuse », ou « attend » quand le réseau ou le serveur manque. */
async function envoyer(s) {
  try {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/signalements`, {
      method: 'POST',
      body: JSON.stringify(s),
      // La clé publique seule, même avec un compte : le signalement n'est lié à personne.
      headers: { apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    });
    if (r.ok) return 'parti';
    return r.status >= 500 || r.status === 408 || r.status === 429 ? 'attend' : 'refuse';
  } catch { return 'attend'; }
}

/** Un seul signalement par article et par semaine. */
export async function signaler(a, prix, magasin) {
  const s = {
    semaine_id: etat.semaine.id,
    article_id: a.id,
    article_nom: a.nom.slice(0, 120),
    format: a.format?.slice(0, 60) || null,
    prix_releve: arrondi(a.prix),
    prix_vu: arrondi(prix),
    magasin: magasin || null,
  };
  // Noté avant l'envoi : un deuxième appui n'envoie rien de plus.
  modifierExtras({ signales: { ...etat.extras.signales, [a.id]: { prix: s.prix_vu, jour: ceJour() } } });
  const fin = await envoyer(s);
  if (fin === 'parti') { toast(`Merci${NB}! Le prix sera vérifié.`); renvoyer(); }
  if (fin === 'attend') { garder([...enAttente(), s]); toast('Prix corrigé. Le signalement partira dès que le réseau revient.'); }
}

let envoi = false;
/** Ce qui attendait le réseau part, sauf pour une semaine qui n'est plus la semaine en cours. */
export async function renvoyer() {
  if (envoi || !etat.semaine || !enAttente().length) return;
  envoi = true;
  garder(enAttente().filter(s => s.semaine_id === etat.semaine.id));
  for (const s of enAttente()) {
    if (await envoyer(s) === 'attend') break;
    garder(enAttente().filter(x => x.semaine_id !== s.semaine_id || x.article_id !== s.article_id));
  }
  envoi = false;
}
addEventListener('online', renvoyer);
