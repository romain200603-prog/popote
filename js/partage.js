// Ce qu'on envoie de sa semaine : l'image du menu et la liste de courses en texte.
import { etat } from './store.js';
import { prefs } from './prefs.js';
import { indexer, ordonner } from './calc.js';
import { repasGardes, jourDe, moitie, avecMidis, compter, enseigne, totauxListe } from './magasin.js';
import { lignesParRayon } from './courses.js';
import { periodeLongue, nomDuJour } from './dates.js';
import { euros, moins, pers, gens, pluriel, image, NB } from './ui.js';
import { adressePhoto } from './photos.js';
import { toile, boite, vignette, capitales, couper, etiquette, charger, enFichier, titre, texte, JAUNE, ENCRE, SUR_BANDE } from './toile.js';

/** « du 17 au 23 décembre » */
export const periodePartage = () => periodeLongue(etat.semaine.debut, etat.semaine.fin);

/** La liste de courses en texte : ce qui reste à acheter, par rayon, dans l'ordre du magasin. */
export function texteListe() {
  const T = totauxListe();
  const lignes = T.lignes.filter(l => !etat.liste.coches[l.a.id]);
  const ajouts = T.ajouts.filter(j => !j.coche);
  const A = indexer(etat.semaine.contenu);
  const deLigne = l => `- ${l.a.nom}${l.a.format ? ` (${l.a.format})` : ''}${l.k > 1 ? ` ×${NB}${l.k}` : ''}${NB}: ${euros(l.prix)}`;
  const deAjout = j => `- ${j.nom}${j.precision ? ` (${j.precision})` : ''}${j.prix != null ? `${NB}: ${euros(j.prix)}` : ''}`;
  // Une promo ajoutée à la main va dans le rayon de son article ; les autres ajouts, à la fin.
  const rayons = {};
  for (const g of lignesParRayon(lignes)) rayons[g.rayon] = g.lignes.map(deLigne);
  for (const j of ajouts) (rayons[(j.article && A[j.article]?.rayon) || 'Autres'] ||= []).push(deAjout(j));
  const blocs = ordonner(Object.keys(rayons).filter(r => r !== 'Autres'), prefs.ordreRayons).concat(rayons.Autres ? ['Autres'] : [])
    .map(r => `${r}\n${rayons[r].join('\n')}`);

  const n = lignes.length + ajouts.length;
  const somme = (L, f) => L.reduce((s, x) => s + f(x), 0);
  const total = somme(lignes, l => l.prix) + somme(ajouts, j => j.prix ?? 0);
  const normal = somme(lignes, l => l.normal) + somme(ajouts, j => j.prixNormal ?? j.prix ?? 0);
  const entete = n < T.articles
    ? `Il reste ${pluriel(n, 'article')} à prendre, ${euros(total)}`
    : `Pour ${compter(repasGardes().length)} et ${gens(etat.liste.personnes)}${NB}: ${pluriel(T.articles, 'article')}, ${euros(T.total)}`;
  const fin = normal - total > 0.005
    ? `Total${NB}: ${euros(total)} au lieu de ${euros(normal)} sans les promos.` : `Total${NB}: ${euros(total)}.`;
  return [`Liste de courses · ${enseigne()}, ${periodePartage()}\n${entete}`, ...blocs, fin,
    `Fait avec PopoteMenu, service indépendant sans lien avec les enseignes citées. Prix relevés à la main${NB}: vérifie-les en magasin.`].join('\n\n');
}

/** Ce que dit l'image, pour qui ne la voit pas. */
export function texteImage() {
  const repas = repasGardes().map(p => `${nomDuJour(jourDe(p))}${avecMidis() ? ` ${moitie(p)}` : ''}, ${p.nom}`);
  return `Le menu de la semaine, ${periodePartage()} : ${repas.join(' ; ')}. ${euros(totauxListe().total)} pour ${gens(etat.liste.personnes)}.`;
}

/** La carte jaune du menu, en PNG. Elle garde ses couleurs claires en mode sombre : elle est faite pour être envoyée. */
export async function imageMenu() {
  const T = totauxListe();
  const [L, BORD, M] = [314, 24, 18]; // largeur de la carte, place pour son ombre, marge intérieure
  const repas = await Promise.all(repasGardes().map(async p => {
    const photo = await charger(adressePhoto(p));
    return { p, photo: !!photo, image: photo || await charger(image(p.image)) };
  }));
  // Les noms se coupent selon la largeur : on les mesure avant de connaître la hauteur.
  const mesure = document.createElement('canvas').getContext('2d');
  mesure.font = texte(14, 600);
  const rangs = repas.map(r => {
    const noms = couper(mesure, r.p.nom, L - 2 * M - 52, 2);
    return { ...r, noms, hauteur: Math.max(42, 15 + noms.length * 17) };
  });
  const corps = rangs.reduce((h, r) => h + r.hauteur + 8, -8);
  const H = 20 + 47 + 14 + corps + 14 + 50 + 14 + 48;

  const c = await toile(L + 2 * BORD, H + 2 * BORD, x => {
    x.save();
    x.shadowColor = 'rgba(16, 35, 27, .18)';
    x.shadowBlur = 60; // le flou ne suit pas l'échelle du dessin
    x.shadowOffsetY = 30;
    boite(x, BORD, BORD, L, H, 28, JAUNE);
    x.restore();
    const g = BORD + M;
    const d = BORD + L - M;
    let y = BORD + 20;
    x.fillStyle = ENCRE;
    x.font = texte(10.5, 700);
    capitales(x, `${enseigne()} · ${periodePartage()}`, g, y + 10);
    x.font = titre(26);
    x.fillText('Le menu de la semaine', g, y + 40);
    y += 47 + 14;
    for (const r of rangs) {
      vignette(x, r.image, g, y + (r.hauteur - 42) / 2, 42, 12, r.photo);
      let base = y + (r.hauteur - (13 + r.noms.length * 17)) / 2 + 10;
      x.fillStyle = 'rgba(16, 35, 27, .62)';
      x.font = texte(10.5, 700);
      capitales(x, nomDuJour(jourDe(r.p)) + (avecMidis() ? ` ${moitie(r.p)}` : ''), g + 52, base);
      x.fillStyle = ENCRE;
      x.font = texte(14, 600);
      for (const nom of r.noms) { base += 17; x.fillText(nom, g + 52, base - 1); }
      y += r.hauteur + 8;
    }
    y += 6;
    boite(x, g, y, L - 2 * M, 50, 16, ENCRE);
    x.fillStyle = '#fff';
    x.font = titre(20);
    x.fillText(euros(T.total), g + 14, y + 32);
    const large = x.measureText(euros(T.total)).width;
    x.fillStyle = SUR_BANDE;
    x.font = texte(12);
    x.fillText(`pour ${pers(etat.liste.personnes)}`, g + 14 + large + 7, y + 32);
    if (T.economie > 0.005) etiquette(x, moins(T.economie), d - 12, y + 25);
    y += 50 + 14;
    x.fillStyle = ENCRE;
    x.font = titre(14);
    x.fillText('PopoteMenu', g, y + 11);
    x.textAlign = 'right';
    x.fillStyle = 'rgba(16, 35, 27, .7)';
    x.font = texte(11);
    x.fillText('Au prix des promos de la semaine', d, y + 11);
    x.textAlign = 'left';
    x.fillStyle = 'rgba(16, 35, 27, .55)';
    x.font = texte(8.5);
    couper(x, 'Service indépendant, sans lien avec les enseignes citées. Prix relevés à la main.', L - 2 * M, 2)
      .forEach((l, k) => x.fillText(l, g, y + 26 + k * 10.5));
  });
  return enFichier(c, `Menu PopoteMenu ${periodePartage()}.png`);
}
