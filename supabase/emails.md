# Les e-mails de PopoteMenu, en français

À coller dans Supabase, une fois le service d'envoi branché (voir le README) : avec l'offre gratuite, les textes ne se modifient pas avant.

1. Ouvre **Authentication → Emails → Templates**.
2. Pour chaque modèle ci-dessous, choisis celui du même nom, remplace le sujet et le contenu, puis **Save**. Sur GitHub, le bouton en haut à droite de chaque cadre copie tout son texte.

Ne touche pas à `{{ .ConfirmationURL }}` : Supabase y met le lien de la personne.

## Confirm sign up

Part quand quelqu’un crée un compte, sur le site ou dans l’app.

Sujet (Subject) :

```
Confirme ton adresse pour PopoteMenu
```

Contenu (Message body) :

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>Plus qu’une étape</title>
    <style>
      @media (prefers-color-scheme: dark) {
        .fond { background: #0f1a15 !important; }
        .carte { background: #18261e !important; }
        .titre { color: #eaf0eb !important; }
        .gris, .gris a { color: #a9b7ae !important; }
        .filet { border-top-color: #2a3b31 !important; }
      }
    </style>
  </head>
  <body class="fond" style="margin:0;padding:0;background:#f2f4ef">
    <div style="display:none;max-height:0;overflow:hidden">Confirme ton adresse pour activer ton compte.</div>
    <table role="presentation" class="fond" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4ef">
      <tr>
        <td align="center" style="padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
          <table role="presentation" class="carte" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#ffffff;border-radius:22px">
            <tr><td align="left" style="padding:28px">
              <img src="https://romain200603-prog.github.io/popote/img/icone-192.png" width="56" height="56" alt="PopoteMenu" style="display:block;border:0;border-radius:13px">
              <h1 class="titre" style="margin:22px 0 10px;font-size:24px;line-height:1.2;font-weight:800;letter-spacing:-0.4px;color:#10231b">Plus qu’une étape</h1>
              <p class="gris" style="margin:0 0 24px;font-size:16px;line-height:1.55;color:#55625a">Confirme que cette adresse est bien la tienne&nbsp;: ton compte sera activé, et ta liste te suivra sur tous tes appareils.</p>
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 24px;border-radius:14px;background:#ffd338;font-size:16px;line-height:20px;font-weight:700;color:#10231b;text-decoration:none">Confirmer mon adresse</a>
              <p class="gris" style="margin:20px 0 0;font-size:14px;line-height:1.5;color:#55625a">Tu utilises l’app iPhone&nbsp;? Reviens-y ensuite et connecte-toi.</p>
              <p class="gris filet" style="margin:28px 0 0;padding:18px 0 0;border-top:1px solid #e2e6de;font-size:14px;line-height:1.5;color:#55625a">Tu n’as pas créé de compte sur PopoteMenu&nbsp;? Ignore ce message, rien ne sera activé.</p>
            </td></tr>
          </table>
          <p class="gris" style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#55625a">PopoteMenu, le menu de la semaine selon les promos<br><a href="https://romain200603-prog.github.io/popote/aide/" style="color:#55625a">Besoin d’aide&nbsp;?</a></p>
        </td>
      </tr>
    </table>
  </body>
</html>
```

## Reset password

Part depuis « Mot de passe oublié ».

Sujet (Subject) :

```
Choisis ton nouveau mot de passe PopoteMenu
```

Contenu (Message body) :

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>Choisis un nouveau mot de passe</title>
    <style>
      @media (prefers-color-scheme: dark) {
        .fond { background: #0f1a15 !important; }
        .carte { background: #18261e !important; }
        .titre { color: #eaf0eb !important; }
        .gris, .gris a { color: #a9b7ae !important; }
        .filet { border-top-color: #2a3b31 !important; }
      }
    </style>
  </head>
  <body class="fond" style="margin:0;padding:0;background:#f2f4ef">
    <div style="display:none;max-height:0;overflow:hidden">Le lien ne marche qu’une seule fois.</div>
    <table role="presentation" class="fond" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4ef">
      <tr>
        <td align="center" style="padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
          <table role="presentation" class="carte" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#ffffff;border-radius:22px">
            <tr><td align="left" style="padding:28px">
              <img src="https://romain200603-prog.github.io/popote/img/icone-192.png" width="56" height="56" alt="PopoteMenu" style="display:block;border:0;border-radius:13px">
              <h1 class="titre" style="margin:22px 0 10px;font-size:24px;line-height:1.2;font-weight:800;letter-spacing:-0.4px;color:#10231b">Choisis un nouveau mot de passe</h1>
              <p class="gris" style="margin:0 0 24px;font-size:16px;line-height:1.55;color:#55625a">Tu as demandé à changer le mot de passe de ton compte PopoteMenu. Ce lien ne marche qu’une seule fois.</p>
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 24px;border-radius:14px;background:#ffd338;font-size:16px;line-height:20px;font-weight:700;color:#10231b;text-decoration:none">Choisir mon mot de passe</a>
              <p class="gris filet" style="margin:28px 0 0;padding:18px 0 0;border-top:1px solid #e2e6de;font-size:14px;line-height:1.5;color:#55625a">Ce n’est pas toi&nbsp;? Ignore ce message, ton mot de passe ne change pas.</p>
            </td></tr>
          </table>
          <p class="gris" style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#55625a">PopoteMenu, le menu de la semaine selon les promos<br><a href="https://romain200603-prog.github.io/popote/aide/" style="color:#55625a">Besoin d’aide&nbsp;?</a></p>
        </td>
      </tr>
    </table>
  </body>
</html>
```

## Change email address

Facultatif : ni le site ni l’app ne proposent encore de changer d’adresse.

Sujet (Subject) :

```
Confirme ta nouvelle adresse pour PopoteMenu
```

Contenu (Message body) :

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>Confirme ta nouvelle adresse</title>
    <style>
      @media (prefers-color-scheme: dark) {
        .fond { background: #0f1a15 !important; }
        .carte { background: #18261e !important; }
        .titre { color: #eaf0eb !important; }
        .gris, .gris a { color: #a9b7ae !important; }
        .filet { border-top-color: #2a3b31 !important; }
      }
    </style>
  </head>
  <body class="fond" style="margin:0;padding:0;background:#f2f4ef">
    <div style="display:none;max-height:0;overflow:hidden">Ton compte va changer d’adresse.</div>
    <table role="presentation" class="fond" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f4ef">
      <tr>
        <td align="center" style="padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
          <table role="presentation" class="carte" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#ffffff;border-radius:22px">
            <tr><td align="left" style="padding:28px">
              <img src="https://romain200603-prog.github.io/popote/img/icone-192.png" width="56" height="56" alt="PopoteMenu" style="display:block;border:0;border-radius:13px">
              <h1 class="titre" style="margin:22px 0 10px;font-size:24px;line-height:1.2;font-weight:800;letter-spacing:-0.4px;color:#10231b">Confirme ta nouvelle adresse</h1>
              <p class="gris" style="margin:0 0 24px;font-size:16px;line-height:1.55;color:#55625a">Ton compte PopoteMenu va utiliser l’adresse {{ .NewEmail }}.</p>
              <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 24px;border-radius:14px;background:#ffd338;font-size:16px;line-height:20px;font-weight:700;color:#10231b;text-decoration:none">Confirmer cette adresse</a>
              <p class="gris filet" style="margin:28px 0 0;padding:18px 0 0;border-top:1px solid #e2e6de;font-size:14px;line-height:1.5;color:#55625a">Ce n’est pas toi&nbsp;? Ignore ce message et change ton mot de passe.</p>
            </td></tr>
          </table>
          <p class="gris" style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#55625a">PopoteMenu, le menu de la semaine selon les promos<br><a href="https://romain200603-prog.github.io/popote/aide/" style="color:#55625a">Besoin d’aide&nbsp;?</a></p>
        </td>
      </tr>
    </table>
  </body>
</html>
```
