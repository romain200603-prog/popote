#!/usr/bin/env python3
"""Fabrique les pages HTML du site à partir de outils/page.html, et sw.js, qui garde une copie du site
pour l'ouvrir sans réseau.

À relancer après tout changement dans js/, assets/, img/ ou outils/, avant de mettre en ligne :

    python3 outils/pages.py

GitHub Pages sert chaque page depuis son propre dossier (promos/index.html…), sans redirection.
Les adresses qui changent chaque semaine (/recette/…, /cuisine/…, /semaines/…, /admin/semaine/…) passent par 404.html,
qui charge le même site : la bonne page s'affiche quand même.
"""
import hashlib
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

# Sans adresse de contact, la page d'aide ne propose pas d'écrire (js/vues/pages.js).
AIDE = 'Aide et contact' if reglage('contact') else 'Aide'

# L'app iPhone : Safari propose de l'installer ou de l'ouvrir en haut de la page, et le pied de page y mène.
APP = reglage('appStore')
if APP and not re.fullmatch(r'https://apps\.apple\.com/[\w./-]+/id\d+', APP):
    raise SystemExit("appStore doit ressembler à https://apps.apple.com/fr/app/popotemenu/id1234567890")
APP_BANDEAU = f'<meta name="apple-itunes-app" content="app-id={APP.rsplit("/id", 1)[1]}">\n' if APP else ''
APP_LIEN = f'<a href="{APP}">L’app iPhone</a>\n      ' if APP else ''

# Le dossier public des photos des plats envoyées depuis l'admin.
PHOTOS = f'{SUPABASE}/storage/v1/object/public/plats/'

# Politique de sécurité : rien d'autre que le site et la base Supabase.
# Images : celles du site, et les photos des plats envoyées depuis l'admin (dossier public « plats »).
CSP = '; '.join([
    "default-src 'none'",
    "script-src 'self'",
    "worker-src 'self'",
    "style-src 'self'",
    f"img-src 'self' data: {PHOTOS}",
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
               'Les promos de la semaine, avec leur prix au kilo, et les dîners où elles servent.', True),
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
    'aide': (f'{AIDE} · PopoteMenu', 'Les réponses aux questions courantes sur PopoteMenu, pour le site et pour l’app iPhone.', True),
    'mentions-legales': ('Mentions légales · PopoteMenu', 'Mentions légales de PopoteMenu.', True),
    'confidentialite': ('Politique de confidentialité · PopoteMenu', 'Comment PopoteMenu utilise tes données.', True),
    'conditions': ('Conditions d’utilisation · PopoteMenu', 'Les conditions d’utilisation de PopoteMenu.', True),
    'admin': ('Espace admin · PopoteMenu', 'Espace réservé à l’équipe de PopoteMenu.', False),
}

# La vue que chaque page affiche en premier, quand elle vaut la peine d'être chargée d'avance.
VUES = {'': 'menu', 'liste': 'liste', 'magasin': 'magasin', 'promos': 'promos', 'profil': 'profil'}

MODELE = (RACINE / 'outils' / 'page.html').read_text(encoding='utf-8')


def modules(*departs):
    """Les scripts à charger d'avance : ceux que les scripts de départ importent, de proche en proche.
    Sans cette liste, le navigateur les découvre un étage après l'autre."""
    vus = []
    a_lire = [RACINE / 'js' / d for d in departs]
    while a_lire:
        f = a_lire.pop(0)
        if f in vus:
            continue
        vus.append(f)
        texte = f.read_text(encoding='utf-8') if f.parent.name != 'externe' else ''
        a_lire += [(f.parent / m).resolve() for m in re.findall(r"^(?:import|export)\b[^;'`]*?from '(\.[^']+)';", texte, re.M)]
        a_lire += [(f.parent / m).resolve() for m in re.findall(r"^import '(\.[^']+)';", texte, re.M)]
    return ''.join(f'<link rel="modulepreload" href="{f.relative_to(RACINE).as_posix()}">\n' for f in vus if f.name != 'app.js')


def page(titre, description, indexer, vue=None, bandeau=True):
    remplacements = {
        '{{CSP}}': html.escape(CSP, quote=False).replace('"', '&quot;'),
        '{{BASE}}': html.escape(BASE),
        '{{TITRE}}': html.escape(titre),
        '{{DESCRIPTION}}': html.escape(description),
        '{{ROBOTS}}': '' if indexer else '<meta name="robots" content="noindex">\n',
        '{{AIDE}}': AIDE,
        '{{APP_BANDEAU}}': APP_BANDEAU if bandeau else '',
        '{{APP_LIEN}}': APP_LIEN,
        '{{MODULES}}': modules('app.js', *([f'vues/{vue}.js'] if vue else [])),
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
    ecrire(RACINE / dossier / 'index.html', page(titre, description, indexer, VUES.get(dossier), bandeau=dossier != 'admin'))

ecrire(RACINE / '404.html', page(*ACCUEIL, False, 'recette'))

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

# La copie du site pour les visites sans réseau : les scripts, les styles, les illustrations et les petites photos.
# L'admin a besoin du réseau de toute façon, et les grandes photos se gardent quand on les a vues.
copies = [f for motif in ('js/**/*.js', 'assets/**/*.css', 'assets/**/*.woff2', 'img/*.svg', 'img/plats/*.svg', 'img/photos/*-carre.webp')
          for f in sorted(RACINE.glob(motif)) if f.name != 'admin.js']
empreinte = hashlib.sha256()
for f in [RACINE / 'index.html', RACINE / 'manifest.webmanifest', RACINE / 'outils' / 'sw.js', *copies]:
    empreinte.update(f.name.encode() + f.read_bytes())
fichiers = ['', 'manifest.webmanifest', *(f.relative_to(RACINE).as_posix() for f in copies)]
sw = (RACINE / 'outils' / 'sw.js').read_text(encoding='utf-8').replace('Modèle de sw.js, fabriqué par outils/pages.py.', 'Fabriqué par outils/pages.py : ne pas modifier à la main.')
for cle, valeur in {
    '{{BASE}}': BASE,
    '{{PHOTOS}}': PHOTOS,
    '{{VERSION}}': empreinte.hexdigest()[:12],
    '{{FICHIERS}}': json.dumps(fichiers, ensure_ascii=False, indent=2),
}.items():
    sw = sw.replace(cle, valeur)
ecrire(RACINE / 'sw.js', sw)

# Sans ce fichier, GitHub Pages passerait le site dans Jekyll, inutile ici.
ecrire(RACINE / '.nojekyll', '')
