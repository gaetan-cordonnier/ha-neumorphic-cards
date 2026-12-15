#!/usr/bin/env python3
"""Contrôles de cohérence de dist/neumorphic-cards.js.

Vérifie (code de sortie 1 en cas d'échec) :
  - la syntaxe JavaScript (node --check, ignoré si node est absent) ;
  - que chaque customElements.define a une entrée window.customCards ;
  - que chaque carte est documentée dans README.md (`custom:<type>`) ;
  - que getStubConfig existe pour chaque classe de carte.
Informatif (n'échoue pas) : tokens --nm-* utilisés par les cartes mais absents du
générateur du thème voisin (../ha-neumorphic-theme/scripts/build_themes.py).

Usage : python3 scripts/check_cards.py
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "dist" / "neumorphic-cards.js"
README = ROOT / "README.md"
THEME_GEN = ROOT.parent / "ha-neumorphic-theme" / "scripts" / "build_themes.py"


def main():
    src = JS.read_text()
    errors = []

    if shutil.which("node"):
        r = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True)
        if r.returncode != 0:
            errors.append("syntaxe JS invalide :\n" + r.stderr)
    else:
        print("node absent : syntaxe non vérifiée")

    defined = re.findall(r'customElements\.define\("([\w-]+)"', src)
    registered = re.findall(r'type:\s*"([\w-]+)"', src)
    readme = README.read_text()
    for t in defined:
        if t not in registered:
            errors.append(f"{t} : absent de window.customCards")
        if f"custom:{t}" not in readme:
            errors.append(f"{t} : non documenté dans README.md")
    for t in registered:
        if t not in defined:
            errors.append(f"{t} : enregistré dans customCards mais jamais défini")
    if len(re.findall(r"static getStubConfig", src)) != len(defined):
        errors.append("nombre de getStubConfig différent du nombre de cartes")

    m = re.search(r'NEUMORPHIC-CARDS %c ([\d.]+) ', src)
    print(f"cartes : {', '.join(defined)}")
    print(f"version : {m.group(1) if m else 'introuvable (console.info)'}")
    if not m:
        errors.append("version introuvable dans le console.info final")

    if THEME_GEN.exists():
        used = set(re.findall(r"--(nm-[a-z-]+)", src))
        provided = set(re.findall(r'"(nm-[a-z-]+)"', THEME_GEN.read_text()))
        missing = sorted(used - provided)
        if missing:
            print("tokens utilisés par les cartes et absents du thème (valeurs par défaut actives) : "
                  + ", ".join(missing))

    for e in errors:
        print("ERREUR", e)
    print("OK" if not errors else f"{len(errors)} erreur(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
