// Le score à envoyer : une carte jaune avec le montant, et une phrase.
import { toile, boite, couper, enFichier, envoyer, titre, texte, JAUNE, ENCRE } from './toile.js';

const COTE = 360;

async function carte(montant, legende) {
  const c = await toile(COTE, COTE, x => {
    const milieu = COTE / 2;
    boite(x, 0, 0, COTE, COTE, 0, JAUNE);
    x.fillStyle = ENCRE;
    x.textAlign = 'center';
    x.font = titre(24);
    x.fillText('PopoteMenu', milieu, 112);
    x.save();
    x.translate(milieu, 178);
    x.rotate((-4 * Math.PI) / 180);
    x.font = titre(54);
    const large = x.measureText(montant).width + 46;
    x.shadowColor = 'rgba(16, 35, 27, .14)';
    x.shadowBlur = 60;
    x.shadowOffsetY = 24;
    boite(x, -large / 2, -41, large, 82, 20, '#fff');
    x.shadowColor = 'transparent';
    x.fillStyle = ENCRE;
    x.fillText(montant, 0, 19);
    x.restore();
    x.font = texte(17, 500);
    couper(x, legende, COTE - 40).forEach((l, k) => x.fillText(l, milieu, 262 + k * 23));
  });
  return enFichier(c, 'Mon score PopoteMenu.png');
}

/** L'image se dessine dès que la page s'ouvre : au toucher, elle est prête. Renvoie de quoi envoyer le tout. */
export function preparerScore(montant, legende, mots) {
  const image = carte(montant, legende).catch(e => { console.error(e); return null; });
  return async () => envoyer({ fichier: await image, mots });
}
