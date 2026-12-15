---
name: release
description: Prépare une release HACS des cartes (version, contrôles, tag, notes). Ne pousse jamais sans confirmation.
disable-model-invocation: true
---

1. `git status` propre, travail sur `develop`. Le merge `develop` vers `main` (`--ff-only` si possible) n'a lieu que sur demande explicite de l'utilisateur ; une validation préalable sur son instance n'est pas exigée.
2. `python3 scripts/check_cards.py` doit afficher OK.
3. La version est portée par le `console.info` final de `dist/neumorphic-cards.js`. Proposer le numéro suivant (mineure pour une carte ou une option, correctif pour un bug) et le modifier après accord.
4. Lire `git log` depuis le dernier tag (`git describe --tags --abbrev=0`, il n'existe pas de tag aujourd'hui : la première release devra couvrir tout l'historique, dernière version annoncée 0.12.1) et rédiger les notes en français.
5. Après confirmation : commit `chore: v<version>`, tag annoté, `gh release create`. HACS lit les releases GitHub et le fichier `dist/neumorphic-cards.js` (voir `hacs.json`).
