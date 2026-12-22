#!/usr/bin/env python3
"""Fabrique les pages HTML du site à partir de outils/page.html.

À relancer après un changement de outils/page.html, ou de l'adresse de base (base) ou de
l'adresse Supabase (supabaseUrl) dans js/config.js :

    python3 outils/pages.py

GitHub Pages sert chaque page depuis son propre dossier (promos/index.html…), sans redirection.
Les adresses qui changent chaque semaine (/recette/…, /cuisine/…, /semaines/…, /admin/semaine/…) passent par 404.html,
qui charge le même site : la bonne page s'affiche quand même.
"""
import html
import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CONFIG = (RACINE / 'js' / 'config.js').read_text(encoding='utf-8')


def reglage(nom):
    m = re.search(rf"^\s*{nom}:\s*'([^']*)'", CONFIG, re.M)
    if not m:
        raise SystemExit(f'Réglage « {nom} » introuvable dans js/config.js')
    return m.group(1)


BASE = reglage('base')
SUPABASE = reglage('supabaseUrl').rstrip('/')
if not re.fullmatch(r'/([\w.-]+/)*', BASE):
    raise SystemExit("base doit commencer et finir par « / », par exemple '/' ou '/popote/'")
if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co', SUPABASE, re.I):
    raise SystemExit("supabaseUrl doit ressembler à https://abcdefgh.supabase.co")

# Politique de sécurité : rien d'autre que le site, la bibliothèque Supabase (jsDelivr) et la base Supabase.
# Images : celles du site, et les photos des plats envoyées depuis l'admin (dossier public « plats »).
CSP = '; '.join([
    "default-src 'none'",
    "script-src 'self' https://cdn.jsdelivr.net",
    "style-src 'self'",
    f"img-src 'self' data: {SUPABASE}/storage/v1/object/public/plats/",
    "font-src 'self'",
    f"connect-src 'self' {SUPABASE} {SUPABASE.replace('https:', 'wss:')}",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
])

ACCUEIL = ('PopoteMenu · Le menu de la semaine selon les promos',
           'Chaque semaine, cinq dîners construits avec les promos du supermarché : les recettes, '
           'le prix par personne et la liste de courses, rangée par rayon.')

# dossier : (titre, description, à indexer par les moteurs de recherche)
PAGES = {
    '': (*ACCUEIL, True),
    'organiser': ('Organiser ma semaine · PopoteMenu', 'Change les dîners de soir, règle les assiettes, saute un soir.', False),
    'liste': ('Ma liste de courses · PopoteMenu',
              'La liste de courses des dîners de la semaine, rangée par rayon, avec le prix de chaque article.', True),
    'magasin': ('Mode magasin · PopoteMenu', 'Ta liste de courses, rayon par rayon.', False),
    'recap': ('Courses terminées · PopoteMenu', 'Ce que tu as payé et économisé cette semaine.', False),
    'restes': ('Ce qu’il te restera · PopoteMenu', 'Les paquets pas finis de la semaine, et des idées pour les finir.', False),
    'rayons': ('Ordre des rayons · PopoteMenu', 'Range les rayons comme dans ton magasin.', False),
    'promos': ('Les promos de la semaine · PopoteMenu',
               'Les promos de la semaine relevées en magasin, avec leur prix au kilo, et les dîners où elles servent.', True),
    'profil': ('Mon profil · PopoteMenu', 'Tes économies, tes semaines, tes favoris et tes réglages.', False),
    'reglages': ('Réglages · PopoteMenu', 'Ton menu sur mesure : personnes, dîners, midis, budget, régimes.', False),
    'economies': ('Mes économies · PopoteMenu', 'Ce que tu as économisé grâce aux promos, semaine après semaine.', False),
    'annee': ('Ton année · PopoteMenu', 'Ce que tu as économisé cette année.', False),
    'semaines': ('Mes semaines · PopoteMenu', 'Les menus des semaines passées et ce qu’ils ont coûté.', False),
    'favoris': ('Mes favoris · PopoteMenu', 'Les recettes que tu as gardées.', False),
    'compte': ('Mon compte · PopoteMenu', 'Ton compte PopoteMenu.', False),
    'connexion': ('Connexion · PopoteMenu', 'Connecte-toi à PopoteMenu.', False),
    'inscription': ('Créer un compte · PopoteMenu', 'Crée ton compte PopoteMenu, gratuit.', False),
    'mot-de-passe-oublie': ('Mot de passe oublié · PopoteMenu', 'Reçois un lien pour choisir un nouveau mot de passe.', False),
    'nouveau-mot-de-passe': ('Nouveau mot de passe · PopoteMenu', 'Choisis un nouveau mot de passe.', False),
    'prix': ('D’où viennent les prix · PopoteMenu', 'Comment les promos sont relevées chaque semaine.', True),
    'mentions-legales': ('Mentions légales · PopoteMenu', 'Mentions légales de PopoteMenu.', True),
    'confidentialite': ('Politique de confidentialité · PopoteMenu', 'Comment PopoteMenu utilise tes données.', True),
    'conditions': ('Conditions d’utilisation · PopoteMenu', 'Les conditions d’utilisation de PopoteMenu.', True),
    'admin': ('Espace admin · PopoteMenu', 'Espace réservé à l’équipe de PopoteMenu.', False),
}

MODELE = (RACINE / 'outils' / 'page.html').read_text(encoding='utf-8')


def page(titre, description, indexer):
    remplacements = {
        '{{CSP}}': html.escape(CSP, quote=False).replace('"', '&quot;'),
        '{{BASE}}': html.escape(BASE),
        '{{TITRE}}': html.escape(titre),
        '{{DESCRIPTION}}': html.escape(description),
        '{{ROBOTS}}': '' if indexer else '<meta name="robots" content="noindex">\n',
    }
    texte = MODELE
    for cle, valeur in remplacements.items():
        texte = texte.replace(cle, valeur)
    reste = re.findall(r'\{\{\w+\}\}', texte)
    if reste:
        raise SystemExit(f'Repère non remplacé dans outils/page.html : {reste}')
    return texte


def ecrire(chemin, texte):
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(texte, encoding='utf-8')
    print('écrit', chemin.relative_to(RACINE))


for dossier, (titre, description, indexer) in PAGES.items():
    ecrire(RACINE / dossier / 'index.html', page(titre, description, indexer))

ecrire(RACINE / '404.html', page(*ACCUEIL, False))

manifeste = {
    'name': 'PopoteMenu',
    'short_name': 'PopoteMenu',
    'description': ACCUEIL[1],
    'lang': 'fr',
    'start_url': BASE,
    'scope': BASE,
    'display': 'standalone',
    'background_color': '#ffffff',
    'theme_color': '#10231b',
    'icons': [
        {'src': 'img/icone-192.png', 'sizes': '192x192', 'type': 'image/png'},
        {'src': 'img/icone-512.png', 'sizes': '512x512', 'type': 'image/png'},
        {'src': 'img/favicon.svg', 'sizes': 'any', 'type': 'image/svg+xml'},
    ],
}
ecrire(RACINE / 'manifest.webmanifest', json.dumps(manifeste, ensure_ascii=False, indent=2) + '\n')

prives = [d for d, (_, _, indexer) in PAGES.items() if not indexer]
ecrire(RACINE / 'robots.txt', 'User-agent: *\n' + ''.join(f'Disallow: {BASE}{d}\n' for d in prives))

# Sans ce fichier, GitHub Pages passerait le site dans Jekyll, inutile ici.
ecrire(RACINE / '.nojekyll', '')
