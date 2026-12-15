---
name: add-card
description: Ajoute une nouvelle carte Lovelace neumorphique à dist/neumorphic-cards.js en suivant le patron des cartes existantes, avec enregistrement, README et version.
---

Argument : nom court de la carte (par exemple `toggle`), donnant le type `neumorphic-<nom>-card`.

1. Lire `dist/neumorphic-cards.js`, en particulier la carte la plus proche (`NeumorphicSliderCard` pour une jauge, `NeumorphicSwitchCard` pour une bascule) et l'objet `NM` des tokens en tête de fichier.
2. Ajouter, avant le `console.info` final : la classe (`setConfig`, `set hass`, `getCardSize`, `static getStubConfig`), `customElements.define("neumorphic-<nom>-card", ...)` et `window.customCards.push({ type, name, description, preview: false })`.
3. Styles : uniquement via l'objet `NM` et les variables du thème, chaque `var(--nm-*)` avec un repli. Gérer les états `unavailable` et `unknown`.
4. README : ajouter une ligne au tableau « Cartes » et une section avec un bloc YAML listant toutes les options et leurs défauts. Les captures `docs/<nom>-light.png` et `docs/<nom>-dark.png` sont à produire par l'utilisateur sur une instance réelle : le dire, ne pas inventer de fichier.
5. Incrémenter la version mineure dans le `console.info` final.
6. Lancer `python3 scripts/check_cards.py`, puis l'agent `card-reviewer`.
7. Proposer un commit `feat: carte <nom> (neumorphic-<nom>-card) ; v<version>`.
