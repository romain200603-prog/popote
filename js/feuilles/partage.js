// « Partager ma semaine » : l'image du menu, et la liste de courses en texte.
import { ouvrirFeuille } from '../feuille.js';
import { teteFeuille } from '../pieces.js';
import { icone } from '../icones.js';
import { imageMenu, texteListe, texteImage } from '../partage.js';
import { envoyer, peutEnvoyer } from '../toile.js';
import { $, esc } from '../ui.js';

/** Une image à montrer dans la page (la politique de sécurité du site n'accepte que les images écrites en data:). */
export const enAdresse = fichier => new Promise((fin, rate) => {
  const l = new FileReader();
  l.onload = () => fin(l.result);
  l.onerror = rate;
  l.readAsDataURL(fichier);
});

export function ouvrirPartage() {
  ouvrirFeuille(el => {
    el.innerHTML = `${teteFeuille('Partager ma semaine')}
      <div class="f-milieu"><div class="apercu-menu" aria-live="polite"><p class="note">L’image se prépare…</p></div></div>
      <footer class="f-pied">
        <button type="button" class="btn" data-image disabled>${icone('partage', 20)}Envoyer l’image</button>
        <button type="button" class="btn sec" data-texte>${icone('liste', 20)}${peutEnvoyer() ? 'Envoyer la liste de courses en texte' : 'Copier la liste de courses'}</button>
        <p class="note">Celui qui les reçoit n’a besoin ni de l’app ni d’un compte.</p>
      </footer>`;
    let fichier = null;
    let ouverte = true;
    (async () => {
      try {
        const f = await imageMenu();
        const src = await enAdresse(f);
        if (!ouverte) return;
        fichier = f;
        $('.apercu-menu', el).innerHTML = `<img src="${src}" alt="${esc(texteImage())}">`;
        const b = $('[data-image]', el);
        b.disabled = false;
        if (!peutEnvoyer(f)) b.lastChild.textContent = 'Enregistrer l’image';
      } catch (e) {
        console.error(e);
        if (ouverte) $('.apercu-menu', el).innerHTML = '<p class="note">L’image n’a pas pu se préparer. La liste en texte marche toujours.</p>';
      }
    })();
    el.onclick = e => {
      if (e.target.closest('[data-image]') && fichier) envoyer({ fichier });
      if (e.target.closest('[data-texte]')) envoyer({ mots: texteListe(), copie: 'Liste copiée. Colle-la dans un message.' });
    };
    return () => { ouverte = false; };
  }, { classe: 'partage' });
}
