#!/usr/bin/env python3
"""Lance le site sur ton ordinateur, comme GitHub Pages le sert en ligne.

    python3 outils/serveur.py
puis ouvre http://localhost:3000/popote/ (ou http://localhost:3000/ si base vaut '/').

Pour te connecter en local, ajoute http://localhost:3000/** aux « Redirect URLs » de Supabase
(Authentication → URL Configuration).
"""
import http.server
import re
import sys
import urllib.parse
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
BASE = re.search(r"^\s*base:\s*'([^']*)'", (RACINE / 'js' / 'config.js').read_text(encoding='utf-8'), re.M).group(1)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.webp': 'image/webp', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
}


class Pages(http.server.BaseHTTPRequestHandler):
    def envoyer(self, statut, fichier):
        corps = fichier.read_bytes()
        self.send_response(statut)
        self.send_header('Content-Type', TYPES.get(fichier.suffix, 'application/octet-stream'))
        self.send_header('Content-Length', str(len(corps)))
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(corps)

    def rediriger(self, vers):
        self.send_response(301)
        self.send_header('Location', vers)
        self.end_headers()

    def introuvable(self):
        self.envoyer(404, RACINE / '404.html')

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        chemin = urllib.parse.unquote(url.path)
        if BASE != '/' and chemin == BASE.rstrip('/'):
            return self.rediriger(BASE)
        if not chemin.startswith(BASE):
            return self.introuvable()
        relatif = chemin[len(BASE):]
        if any(p.startswith('.') for p in relatif.split('/') if p):
            return self.introuvable()
        fichier = (RACINE / relatif).resolve()
        if fichier != RACINE and RACINE not in fichier.parents:
            return self.introuvable()
        if fichier.is_dir():
            if not chemin.endswith('/'):
                return self.rediriger(url.path + '/' + (f'?{url.query}' if url.query else ''))
            fichier = fichier / 'index.html'
        if fichier.is_file():
            return self.envoyer(200, fichier)
        return self.introuvable()

    do_HEAD = do_GET

    def log_message(self, format, *args):
        pass


if __name__ == '__main__':
    print(f'Popote tourne sur http://localhost:{PORT}{BASE}  (Ctrl+C pour arrêter)')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Pages).serve_forever()
