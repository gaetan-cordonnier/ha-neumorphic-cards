---
name: sync-tokens
description: Compare les tokens --nm-* utilisés par les cartes avec ceux fournis par le thème voisin et propose l'alignement.
---

1. Lancer `python3 scripts/check_cards.py` : la ligne « tokens utilisés par les cartes et absents du thème » liste les écarts.
2. Pour chaque token absent, lire son usage et son repli dans `dist/neumorphic-cards.js`, et décider avec l'utilisateur : l'ajouter au thème (dans `mode_vars` de `../ha-neumorphic-theme/scripts/build_themes.py`, clair ET sombre, puis régénérer le YAML) ou le garder comme réglage propre à la carte avec son repli.
3. Si le thème est modifié, rappeler que les deux dépôts se commitent séparément.
4. Ne jamais modifier `../ha-neumorphic-theme/themes/neumorphic.yaml` directement.
