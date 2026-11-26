"""Atualiza o catálogo estático e gera a versão portátil com CSP por hash."""
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "site"
SRC = ROOT / "src"


def read_json(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def generate(destination=None):
    catalog = {"states": read_json("contatos-publicos.json"),
               "templates": read_json("modelos.json"), "corrections": read_json("correcoes.json")}
    catalog_js = "const PONTE = " + json.dumps(catalog, ensure_ascii=False, indent=2).replace("<", "\\u003c") + ";\n"
    SITE.mkdir(exist_ok=True)
    html = (SRC / "index.html").read_text(encoding="utf-8")
    style = (SRC / "estilo.css").read_text(encoding="utf-8")
    script = catalog_js + (SRC / "app.js").read_text(encoding="utf-8")
    def digest(source):
        return "'sha256-" + base64.b64encode(hashlib.sha256(source.encode()).digest()).decode() + "'"
    html = html.replace("style-src 'self'", "style-src " + digest(style))
    html = html.replace("script-src 'self'", "script-src " + digest(script))
    html = html.replace('<link rel="stylesheet" href="estilo.css">', "<style>" + style + "</style>")
    html = re.sub(r'<script src="catalogo.js"></script>\s*<script src="app.js"></script>',
                  lambda _: "<script>" + script + "</script>", html)
    (SITE / "index.html").write_text(html, encoding="utf-8", newline="\n")
    headers = (SRC / "headers.txt").read_text(encoding="utf-8")
    headers = headers.replace("style-src 'self'", "style-src " + digest(style))
    headers = headers.replace("script-src 'self'", "script-src " + digest(script))
    (SITE / "_headers").write_text(headers, encoding="utf-8", newline="\n")
    if destination:
        Path(destination).write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    generate(sys.argv[1] if len(sys.argv) > 1 else None)
