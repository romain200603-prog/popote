// Ta rétrospective : ce que les courses de l'année ont fait économiser, et ce qui a été cuisiné.
import { etat, lireExtras } from './store.js';
import { semainesTerminees, semaineConnue, repasDe, retiresDe } from './historique.js';
import { indexer, enPromo, pct, nomCourt } from './calc.js';
import { ceJour, jourMois } from './dates.js';
import { le } from './mots.js';
import { euros, eurosRonds, baisse, pluriel, arrondi, image } from './ui.js';
import { adressePhoto } from './photos.js';
import { toile, boite, vignette, capitales, couper, charger, enFichier, titre, texte, JAUNE, ENCRE, SUR_BANDE } from './toile.js';

/** Du 15 décembre au 31 janvier ; en janvier, l'année d'avant. Rien le reste du temps. */
function anneeDuMoment() {
  const [annee, mois, jour] = ceJour().split('-').map(Number);
  if (mois === 12 && jour >= 15) return annee;
  return mois === 1 ? annee - 1 : null;
}

const extrasDe = id => (etat.semaine?.id === id ? etat.extras : lireExtras(id));
const somme = (L, f) => L.reduce((s, x) => s + f(x), 0);

/** Les dîners cuisinés, sur les dîners prévus. Si aucun n'est noté cuisiné : les dîners au menu. */
function dinersDe(semaines) {
  const diners = semaines.map(s => ({ s, plats: (s.plats || []).filter(p => !p.midi) }));
  const prevus = somme(diners, d => d.plats.length);
  if (!prevus) return null;
  const faits = somme(diners, d => d.plats.filter(p => extrasDe(d.s.id).cuisines.includes(p.id)).length);
  return faits ? { nombre: faits, titre: faits > 1 ? 'dîners cuisinés' : 'dîner cuisiné', detail: `sur ${prevus} prévus` }
    : { nombre: prevus, titre: 'dîners au menu', detail: `en ${pluriel(semaines.length, 'semaine')}` };
}

/** La plus forte baisse parmi les promos utilisées par les repas gardés. */
function meilleurePromo(semaines) {
  let mieux = null;
  for (const s of semaines) {
    const m = semaineConnue(s.id);
    if (!m) continue;
    const A = indexer(m.contenu);
    const retires = retiresDe(m);
    for (const { plat } of repasDe(m)) {
      if (retires.includes(plat.id)) continue;
      for (const i of plat.ingredients || []) {
        const a = A[i.article];
        if (enPromo(a) && (!mieux || pct(a) > mieux.pct)) mieux = { pct: pct(a), nom: le(a.nom) || a.nom };
      }
    }
  }
  return mieux;
}

/** Le plat le plus souvent « Adoré », puis le plus cuisiné, puis le plus récent. */
function platPrefere(semaines) {
  const parNom = new Map();
  for (const s of semaines) { // de la plus récente à la plus ancienne
    const x = extrasDe(s.id);
    for (const p of s.plats || []) {
      const nom = nomCourt(p);
      const l = parNom.get(nom) || { plat: p, adore: 0, cuisine: 0 };
      if (x.notes[p.id]?.avis === 'adore') l.adore += 1;
      if (x.cuisines.includes(p.id)) l.cuisine += 1;
      parNom.set(nom, l);
    }
  }
  const L = [...parNom.values()].sort((a, b) => b.adore - a.adore || b.cuisine - a.cuisine);
  return L[0] && (L[0].adore || L[0].cuisine > 1) ? L[0].plat : null;
}

/** La rétrospective à montrer en ce moment, ou null : au moins deux semaines terminées dans l'année. */
export function anneeAMontrer() {
  const annee = anneeDuMoment();
  const semaines = annee ? semainesTerminees().filter(s => s.debut.startsWith(`${annee}-`)) : [];
  const total = arrondi(somme(semaines, s => s.economie));
  if (semaines.length < 2 || total <= 0) return null;
  return {
    annee, total, semaines: semaines.length, depuis: semaines.at(-1).debut,
    diners: dinersDe(semaines), promo: meilleurePromo(semaines), plat: platPrefere(semaines),
    parAn: Math.round(((total / semaines.length) * 52) / 10) * 10,
    texte: `En ${annee}, j’ai économisé ${euros(total)} en ${pluriel(semaines.length, 'semaine')} de courses avec PopoteMenu.`,
  };
}

/** « en 6 semaines de menus, depuis le 12 novembre. » */
export const phraseAnnee = A => `en ${pluriel(A.semaines, 'semaine')} de menus, depuis le ${jourMois(A.depuis)}.`;

/** L'image à envoyer : la page, sans ses boutons. */
export async function imageAnnee(A) {
  const [L, M] = [360, 20];
  const photo = A.plat && await charger(adressePhoto(A.plat));
  const vue = A.plat && (photo || await charger(image(A.plat.image)));
  const tuiles = [
    A.diners && { gros: String(A.diners.nombre), titre: A.diners.titre, detail: A.diners.detail, couleur: '#fff' },
    A.promo && { gros: baisse(A.promo.pct), titre: 'ta meilleure promo', detail: A.promo.nom, couleur: JAUNE },
  ].filter(Boolean);
  const mesure = document.createElement('canvas').getContext('2d');
  mesure.font = texte(16);
  const phrase = couper(mesure, phraseAnnee(A), L - 2 * M, 3);
  const haut = 226 + phrase.length * 20 + 16;
  const H = haut + (tuiles.length ? 118 : 0) + (A.plat ? 94 : 0) + (A.parAn ? 86 : 0) + 76;

  const c = await toile(L, H, x => {
    x.fillStyle = ENCRE;
    x.fillRect(0, 0, L, H);
    const lueur = x.createRadialGradient(L, 0, 0, L, 0, 340);
    lueur.addColorStop(0, '#24503c');
    lueur.addColorStop(1, 'rgba(36, 80, 60, 0)');
    x.fillStyle = lueur;
    x.fillRect(0, 0, L, H);
    x.fillStyle = 'rgba(255, 255, 255, .78)';
    x.font = texte(12, 600);
    capitales(x, `PopoteMenu · Ton année ${A.annee}`, M, 40, 1.2);
    x.fillStyle = '#fff';
    x.font = titre(32);
    x.fillText('Cette année,', M, 94);
    x.fillText('tu as économisé', M, 130);
    // Le montant, dans son étiquette penchée.
    x.font = titre(50);
    const large = x.measureText(euros(A.total)).width + 40;
    x.save();
    x.translate(M + large / 2, 184);
    x.rotate((-3 * Math.PI) / 180);
    boite(x, -large / 2, -36, large, 72, 17, JAUNE);
    x.fillStyle = ENCRE;
    x.textAlign = 'center';
    x.fillText(euros(A.total), 0, 17);
    x.restore();
    x.fillStyle = SUR_BANDE;
    x.font = texte(16);
    phrase.forEach((l, k) => x.fillText(l, M, 250 + k * 20));
    let y = haut;
    if (tuiles.length) {
      const l = (L - 2 * M - 10 * (tuiles.length - 1)) / tuiles.length;
      tuiles.forEach((t, k) => {
        const g = M + k * (l + 10);
        boite(x, g, y, l, 106, 22, 'rgba(255, 255, 255, .08)');
        x.fillStyle = t.couleur;
        x.font = titre(30);
        x.fillText(t.gros, g + 15, y + 42);
        x.fillStyle = '#fff';
        x.font = texte(14, 600);
        x.fillText(couper(x, t.titre, l - 26, 1)[0], g + 15, y + 67);
        x.fillStyle = SUR_BANDE;
        x.font = texte(13);
        x.fillText(couper(x, t.detail, l - 26, 1)[0], g + 15, y + 87);
      });
      y += 118;
    }
    if (A.plat) {
      boite(x, M, y, L - 2 * M, 82, 22, 'rgba(255, 255, 255, .08)');
      vignette(x, vue, M + 13, y + 13, 56, 16, !!photo);
      x.fillStyle = 'rgba(255, 255, 255, .78)';
      x.font = texte(11, 600);
      capitales(x, 'Ton plat préféré', M + 82, y + 26, 0.8);
      x.fillStyle = '#fff';
      x.font = texte(15, 600);
      couper(x, A.plat.nom, L - 2 * M - 96, 2).forEach((l, k) => x.fillText(l, M + 82, y + 45 + k * 19));
      y += 94;
    }
    if (A.parAn) {
      boite(x, M, y, L - 2 * M, 74, 22, JAUNE);
      x.fillStyle = ENCRE;
      x.font = texte(11, 700);
      capitales(x, 'À ce rythme', M + 16, y + 26, 0.8);
      x.font = titre(24);
      x.fillText(`environ ${eurosRonds(A.parAn)} sur un an`, M + 16, y + 54);
      y += 86;
    }
    x.fillStyle = '#fff';
    x.font = titre(20);
    x.textAlign = 'center';
    x.fillText('PopoteMenu', L / 2, y + 38);
  });
  return enFichier(c, `Mon année ${A.annee} PopoteMenu.png`);
}
