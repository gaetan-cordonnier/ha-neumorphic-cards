---
name: preview
description: Produit un aperçu visuel de la carte (page HTML autonome chargeant dist/neumorphic-cards.js avec un faux hass) et le soumet à validation avant d'écrire le code. À lancer avant toute nouvelle carte ou tout changement de rendu.
---

Objectif : valider le visuel avant de coder.

1. Reformuler en deux lignes le changement visé.
2. Créer `previews/<sujet>.html` (dossier ignoré par Git), page autonome. Pour une évolution d'une carte existante, charger `../dist/neumorphic-cards.js`, définir un objet `hass` factice (états, `callService` qui journalise) et instancier la carte via `setConfig` et `set hass`. Pour une nouvelle carte, maquetter en HTML/CSS statique avec les tokens `--nm-*` (valeurs de repli de l'objet `NM`, ou valeurs du thème voisin `../ha-neumorphic-theme/scripts/build_themes.py`). Montrer clair ET sombre, et les états actif, inactif, indisponible. La maquette ne remplace pas le rendu réel dans Home Assistant, le préciser.
3. L'ouvrir pour l'utilisateur (`xdg-open` ou les outils navigateur si disponibles) et le décrire brièvement. Si la maquette est demandée en ligne, proposer de la publier en artifact privé.
4. Demander la validation, puis attendre. Corriger la maquette tant que le visuel n'est pas validé.
5. Seulement ensuite, coder sur `develop` dans `dist/neumorphic-cards.js`.
