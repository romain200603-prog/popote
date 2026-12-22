# Popote

Le menu de la semaine selon les promos : cinq dîners construits avec les promos de Lidl, les recettes, le prix par personne et la liste de courses rangée par rayon. Avec un compte : la liste sur tous les appareils, les favoris et le suivi des économies.

Le site est fait de simples fichiers (HTML, CSS, JavaScript), sans installation ni étape de construction. Les comptes et les données sont chez Supabase.

## Ce qu'il y a dans le dossier

| Dossier ou fichier | Rôle |
|---|---|
| `js/config.js` | Les réglages : adresse de base, Supabase, e-mail de contact, éditeur |
| `js/app.js` | Démarre le site : connexion, navigation entre les pages |
| `js/vues/` | Une page par fichier : menu, recette, liste, promos, favoris, compte, économies, connexion, admin, pages légales |
| `js/calc.js` | Les calculs : totaux, paquets à acheter, prix par personne, contrôle d'une semaine |
| `js/store.js` | Lecture et écriture des données (semaine, liste, profil, favoris) |
| `assets/` | Feuille de style et police des titres (Bricolage Grotesque, licence OFL) |
| `img/` | Illustrations des plats, icônes |
| `supabase/migrations/` | La base de données : tables, règles d'accès (RLS), semaine d'exemple |
| `supabase/semaine-exemple.json` | Une semaine complète, pour voir le format |
| `supabase/emails.md` | Les e-mails de Supabase en français, à coller dans le tableau de bord |
| `outils/page.html` | Le modèle commun de toutes les pages |
| `outils/pages.py` | Fabrique `index.html`, `404.html` et un dossier par page à partir du modèle |
| `outils/serveur.py` | Lance le site sur ton ordinateur, comme en ligne |

Les fichiers `index.html`, `404.html`, `promos/index.html`, etc. sont fabriqués par `outils/pages.py` : ne les modifie pas à la main. Après un changement de `outils/page.html`, de `base` ou de `supabaseUrl` dans `js/config.js`, relance :

```
python3 outils/pages.py
```

## Essayer sur ton ordinateur

```
python3 outils/serveur.py
```

Puis ouvre http://localhost:3000/popote/ dans ton navigateur.

## Mettre en ligne avec GitHub Pages

1. Pousse le dossier dans le dépôt `popote` (public).
2. Sur GitHub : **Settings → Pages → Build and deployment**, Source **Deploy from a branch**, Branch **main** et dossier **/ (root)**, puis **Save**.
3. Une ou deux minutes plus tard, le site est à l'adresse https://romain200603-prog.github.io/popote/

## Réglages Supabase à faire une fois

Dans le tableau de bord Supabase du projet Popote :

1. **Authentication → URL Configuration**
   - Site URL : `https://romain200603-prog.github.io/popote/`
   - Redirect URLs : `https://romain200603-prog.github.io/popote/**` et `http://localhost:3000/**`
2. **Authentication → Emails** : colle les textes en français de `supabase/emails.md`.
3. **Authentication → Emails → SMTP Settings** : branche un service d'envoi (Brevo, Resend…) avant d'ouvrir le site au public. Sans ça, Supabase n'envoie les e-mails de confirmation qu'aux membres de ton équipe Supabase, et seulement quelques-uns par heure.
4. **Te donner l'accès admin** : crée ton compte sur le site, puis dans **SQL Editor** :

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'ton-adresse@exemple.fr';
   ```

   Le lien **Admin** apparaît alors dans le menu du site.

## Chaque semaine

Le prospectus Lidl change le jeudi et vaut jusqu'au mercredi.

1. Relève les promos dans le prospectus papier ou en magasin (jamais sur lidl.fr ni l'appli Lidl).
2. Sur le site : **Admin → Nouvelle semaine**. Elle reprend la semaine précédente, décalée de sept jours.
3. Mets à jour les prix et les dîners, indique la date du relevé. Le bloc **Contrôle avant publication** doit être sans erreur.
   Les **repas du midi** et les **plats de rechange** sont facultatifs : seule l'app iPhone les montre (les midis à ceux qui les ont choisis, les rechanges pour remplacer un dîner). Le site reste aux dîners.
   Chaque plat peut avoir une **photo** (bouton « Ajouter une photo ») : elle est recadrée en 3:2, réduite à 1500 × 1000 et rangée dans le dossier public `plats` de Supabase. L'app iPhone la montre à la place de l'illustration ; le site garde les illustrations. Seulement des photos que tu as le droit d'utiliser (les tiennes, ou libres de droits). Pense à **Enregistrer** après l'envoi.
4. **Publier**. Le site montre la semaine en cours, ou la prochaine si elle est déjà publiée.
5. Pendant la semaine, regarde les **prix signalés** : depuis l'app iPhone, quand le prix vu en magasin n'est pas celui de la semaine, on peut te l'envoyer (le produit, le prix vu et, si on veut, la ville ou le code postal du magasin ; ni compte ni appareil). La liste des semaines montre une pastille jaune « N prix signalés » ; dans la semaine, la section **Prix signalés** les range par article. « Mettre 1,69 € » change le prix de l'article dans l'éditeur, puis **Enregistrer** l'applique pour tout le monde et classe ces signalements. « Ignorer » les classe sans rien changer. Les semaines d'exemple ne reçoivent pas de signalement.

Tu peux aussi demander à Claude de préparer la semaine en JSON à partir de ton relevé, puis la coller dans **Importer ou exporter en JSON** en bas de l'éditeur.

## Avant d'ouvrir au public

- Mets ton adresse de contact dans `js/config.js` (`contact`) et vérifie le nom de l'éditeur (`editeur`).
- Fais relire les mentions légales, la politique de confidentialité et les conditions d'utilisation.
- Branche un service d'envoi d'e-mails (voir plus haut).
- Dépublie ou supprime la semaine d'exemple depuis l'espace admin.

## Passer sur un nom de domaine à toi

1. Dans `js/config.js`, mets `base: '/'`, puis lance `python3 outils/pages.py`.
2. Ajoute un fichier `CNAME` contenant ton domaine (par exemple `popote.fr`), et règle le domaine dans **Settings → Pages**.
3. Dans Supabase, remplace l'adresse dans Site URL et Redirect URLs.

## Sécurité

- La clé Supabase du fichier `js/config.js` est une clé « publishable » : elle est faite pour être publique. Ce sont les règles d'accès de la base (RLS, dans `supabase/migrations/`) qui protègent les données : chacun ne voit et ne modifie que son profil, ses favoris et ses listes ; seules les personnes de la table `admins` peuvent écrire les semaines et envoyer des photos de plats. Tout le monde peut signaler un prix d'une semaine publiée (table `signalements`, colonnes limitées, au plus 500 en attente par semaine), mais seuls les admins les lisent et les classent.
- Ne mets jamais la clé `secret` (ou `service_role`) dans le site.
- Chaque page a une politique de sécurité (Content-Security-Policy) qui n'autorise que le site, la bibliothèque Supabase (jsDelivr), ta base Supabase et, pour les images, son dossier public `plats`.
