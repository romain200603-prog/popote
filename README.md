# Popote

Le menu de la semaine selon les promos : un dîner par jour construit avec les promos de Lidl, et un midi par jour si on veut, les recettes pas à pas, le prix par personne et la liste de courses rangée par rayon. Avec un compte : la liste sur tous les appareils, les favoris et le suivi des économies.

Le site fait la même chose que l'app iPhone, avec les mêmes calculs et les mêmes mots. Restent propres à l'iPhone : les widgets, Siri, les rappels et la sauvegarde iCloud.

Il est fait de simples fichiers (HTML, CSS, JavaScript), sans installation ni étape de construction. Les comptes et les données sont chez Supabase. Dès la deuxième visite, il s'ouvre aussi sans réseau.

## Ce qu'il y a dans le dossier

| Dossier ou fichier | Rôle |
|---|---|
| `js/config.js` | Les réglages : adresse de base, Supabase, e-mail de contact, page de l'app sur l'App Store, éditeur |
| `js/app.js` | Démarre le site : connexion, navigation entre les pages |
| `js/vues/` | Une page par fichier : menu, recette, cuisine, organiser, liste, magasin, promos, profil, réglages, économies, admin… |
| `js/feuilles/` | Les feuilles qui montent du bas : remplacer un dîner, corriger un prix, budget, partage, note… |
| `js/calc.js` | Les calculs : totaux, paquets à acheter, prix par personne, contrôle d'une semaine. Les mêmes que dans l'app (Calcul.swift) |
| `js/magasin.js`, `js/courses.js` | Ce qu'une personne change dans sa semaine et dans sa liste |
| `js/store.js` | Lecture et écriture des données (semaine, liste, profil, favoris) |
| `js/photos.js` | Quelle photo pour quel plat |
| `js/externe/` | La bibliothèque Supabase, gardée avec le site (rien n'est chargé ailleurs) |
| `assets/` | Feuille de style et police des titres (Bricolage Grotesque, licence OFL) |
| `img/` | Photos et illustrations des plats, icônes |
| `supabase/migrations/` | La base de données : tables, règles d'accès (RLS), semaine d'exemple |
| `supabase/semaine-exemple.json` | Une semaine complète, pour voir le format |
| `supabase/emails.md` | Les e-mails de Supabase en français, à coller dans le tableau de bord |
| `outils/page.html` | Le modèle commun de toutes les pages |
| `outils/sw.js` | Le modèle de `sw.js`, qui garde une copie du site dans le navigateur |
| `outils/pages.py` | Fabrique `index.html`, `404.html`, un dossier par page et `sw.js` |
| `outils/serveur.py` | Lance le site sur ton ordinateur, comme en ligne |

Les fichiers `index.html`, `404.html`, `promos/index.html`, `sw.js`, etc. sont fabriqués par `outils/pages.py` : ne les modifie pas à la main. Avant chaque mise en ligne, relance :

```
python3 outils/pages.py
```

Sans ça, un changement se voit quand même en ligne, mais la copie qui sert sans réseau reste à l'ancienne version.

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
2. **Authentication → Emails → SMTP Settings** : branche un service d'envoi avant d'ouvrir le site au public. Sans ça, Supabase n'envoie les e-mails de confirmation qu'aux membres de ton équipe Supabase, et seulement deux par heure.
   Une adresse Gmail dédiée suffit pour commencer : cette adresse comme expéditeur (*Sender email*) et comme utilisateur (*Username*), `PopoteMenu` comme nom, `smtp.gmail.com` comme serveur, `465` comme port, et pour mot de passe un [mot de passe d'application](https://myaccount.google.com/apppasswords) Google (il faut d'abord activer la validation en deux étapes). Gmail s'arrête à 500 e-mails par jour ; Supabase commence à 30 par heure, à relever dans **Authentication → Rate Limits**. Au-delà, prends un service comme Brevo ou Resend.
3. **Authentication → Emails → Templates** : colle les textes en français de `supabase/emails.md`. L'offre gratuite ne laisse les modifier qu'une fois l'envoi branché.
4. **Te donner l'accès admin** : crée ton compte sur le site, puis dans **SQL Editor** :

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'ton-adresse@exemple.fr';
   ```

   Le lien **Admin** apparaît alors dans le menu du site.

## Chaque semaine

Le prospectus Lidl change le jeudi et vaut jusqu'au mercredi.

1. Relève les promos dans le prospectus ou en magasin (jamais sur lidl.fr ni l'appli Lidl).
2. Sur le site : **Admin → Nouvelle semaine**. Elle reprend la dernière semaine et la place sur celle à remplir : la semaine en cours si elle n'existe pas encore, sinon la suivante. Pour une autre, change le premier jour : le dernier jour et les plats suivent. Un plat que tu renommes devient une nouvelle recette : il ne garde ni la photo d'origine ni les cœurs de l'ancien.
3. Mets à jour les prix et les dîners, indique la date du relevé. Le bloc **Contrôle avant publication** doit être sans erreur.
   Sur téléphone, touche un plat pour l'ouvrir : un plat « à compléter » bloque la publication. Ce que tu tapes reste sur l'appareil tant que tu n'as pas enregistré : si la page se ferme, tu retrouves tout en la rouvrant.
   Les **repas du midi** et les **plats de rechange** sont facultatifs : prévois un midi et un dîner par jour, les midis se montrent à ceux qui touchent « Midis et soirs » sur le menu, les rechanges servent à remplacer un dîner.
   Chaque plat peut avoir une **photo** (bouton « Ajouter une photo ») : elle est recadrée en 3:2, réduite à 1500 × 1000 et rangée dans le dossier public `plats` de Supabase. Le site et l'app la montrent à la place de l'illustration. Seulement des photos que tu as le droit d'utiliser (les tiennes, ou libres de droits). Pense à **Enregistrer** après l'envoi. Treize recettes ont déjà la leur (`js/photos.js`).
4. **Publier**. Le site et l'app montrent la semaine en cours, ou la prochaine si elle est déjà publiée. Publiée à l'avance, une semaine attend son premier jour : l'admin dit lequel. Rien d'autre à faire : pas de mise à jour de l'app, pas de nouvelle mise en ligne. Une personne qui lit une recette, cuisine ou fait ses courses à ce moment-là garde l'ancien menu jusqu'à ce qu'elle ait fini.
5. Pendant la semaine, regarde les **prix signalés** : quand le prix vu en magasin n'est pas celui de la semaine, on peut te l'envoyer depuis la liste de courses (le produit, le prix vu et, si on veut, la ville ou le code postal du magasin ; ni compte ni appareil). La liste des semaines montre une pastille jaune « N prix signalés » ; dans la semaine, la section **Prix signalés** les range par article. « Mettre 1,69 € » change le prix de l'article dans l'éditeur, puis **Enregistrer** l'applique pour tout le monde et classe ces signalements. « Ignorer » les classe sans rien changer. Les semaines d'exemple ne reçoivent pas de signalement.

Tu peux aussi demander à Claude de préparer la semaine en JSON à partir de ton relevé, puis la coller dans **Importer ou exporter en JSON** en bas de l'éditeur.

## Avant d'ouvrir au public

- Vérifie le nom de l'éditeur dans `js/config.js` (`editeur`). L'adresse de contact y est déjà (`contact`) : elle s'affiche sur la page **Aide et contact** (`/aide/`), celle que demande l'App Store pour l'assistance, et dans les pages légales.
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
- Chaque page a une politique de sécurité (Content-Security-Policy) qui n'autorise que le site, ta base Supabase et, pour les images, son dossier public `plats`.
- Pour changer la version de la bibliothèque Supabase : prends `dist/umd/supabase.js` dans le paquet npm `@supabase/supabase-js`, remets l'en-tête et la dernière ligne de `js/externe/supabase.js`, puis relance `outils/pages.py`.
