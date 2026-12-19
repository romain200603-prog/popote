# E-mails de Popote, en français

À coller dans Supabase : **Authentication → Emails → Templates**. Pour chaque modèle, remplace le sujet (Subject) et le contenu (Message body).

## Confirm sign up

Sujet :

```
Confirme ton adresse pour Popote
```

Contenu :

```html
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#10231b;max-width:480px;margin:0 auto;padding:24px">
  <p style="font-size:22px;font-weight:800;margin:0 0 20px">Popote</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 20px">Bienvenue ! Il reste une étape : confirme ton adresse e-mail pour activer ton compte.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ffd338;color:#10231b;font-weight:700;text-decoration:none;padding:14px 22px;border-radius:12px">Confirmer mon adresse</a></p>
  <p style="font-size:14px;line-height:1.5;color:#55625a;margin:0">Tu n’as pas créé de compte sur Popote ? Ignore ce message : rien ne sera activé.</p>
</div>
```

## Reset password

Sujet :

```
Choisis un nouveau mot de passe pour Popote
```

Contenu :

```html
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#10231b;max-width:480px;margin:0 auto;padding:24px">
  <p style="font-size:22px;font-weight:800;margin:0 0 20px">Popote</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 20px">Tu as demandé à changer ton mot de passe. Ce lien ne marche qu’une seule fois.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ffd338;color:#10231b;font-weight:700;text-decoration:none;padding:14px 22px;border-radius:12px">Choisir un nouveau mot de passe</a></p>
  <p style="font-size:14px;line-height:1.5;color:#55625a;margin:0">Ce n’est pas toi ? Ignore ce message : ton mot de passe ne change pas.</p>
</div>
```

## Change email address

Sujet :

```
Confirme ta nouvelle adresse pour Popote
```

Contenu :

```html
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#10231b;max-width:480px;margin:0 auto;padding:24px">
  <p style="font-size:22px;font-weight:800;margin:0 0 20px">Popote</p>
  <p style="font-size:16px;line-height:1.5;margin:0 0 20px">Confirme que ton compte Popote utilise désormais l’adresse {{ .NewEmail }}.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ffd338;color:#10231b;font-weight:700;text-decoration:none;padding:14px 22px;border-radius:12px">Confirmer la nouvelle adresse</a></p>
  <p style="font-size:14px;line-height:1.5;color:#55625a;margin:0">Ce n’est pas toi ? Ignore ce message et change ton mot de passe.</p>
</div>
```
