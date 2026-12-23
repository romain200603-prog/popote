# Les e-mails de PopoteMenu, en français

À coller dans Supabase, une fois le service d'envoi branché (voir le README) : avec l'offre gratuite, les textes ne se modifient pas avant.

1. Ouvre **Authentication → Emails → Templates**.
2. Pour chaque modèle ci-dessous, choisis celui du même nom et remplace le sujet.
3. Ouvre la page du contenu, sélectionne tout (Cmd + A) et copie (Cmd + C). Dans Supabase, clique dans la grande zone de texte, sélectionne tout (Cmd + A), colle (Cmd + V), puis **Save**.

Ne touche pas à `{{ .ConfirmationURL }}` : Supabase y met le lien de la personne.

## Confirm sign up

Part quand quelqu’un crée un compte, sur le site ou dans l’app.

Sujet (Subject) :

```
Confirme ton adresse pour PopoteMenu
```

Contenu (Message body) :

[emails/confirmation.html](emails/confirmation.html), à copier en entier depuis [cette page](https://raw.githubusercontent.com/romain200603-prog/popote/main/supabase/emails/confirmation.html).

## Reset password

Part depuis « Mot de passe oublié ».

Sujet (Subject) :

```
Choisis ton nouveau mot de passe PopoteMenu
```

Contenu (Message body) :

[emails/mot-de-passe.html](emails/mot-de-passe.html), à copier en entier depuis [cette page](https://raw.githubusercontent.com/romain200603-prog/popote/main/supabase/emails/mot-de-passe.html).

## Change email address

Facultatif : ni le site ni l’app ne proposent encore de changer d’adresse.

Sujet (Subject) :

```
Confirme ta nouvelle adresse pour PopoteMenu
```

Contenu (Message body) :

[emails/nouvelle-adresse.html](emails/nouvelle-adresse.html), à copier en entier depuis [cette page](https://raw.githubusercontent.com/romain200603-prog/popote/main/supabase/emails/nouvelle-adresse.html).
