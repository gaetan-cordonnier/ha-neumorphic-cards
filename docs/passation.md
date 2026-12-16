# Passation : ha-neumorphic-cards

Document à lire en premier dans une nouvelle session Claude Code. Il résume le contexte, les décisions et la suite. Les règles permanentes sont dans `CLAUDE.md`.

## Objectif

Cartes Lovelace neumorphiques pour Home Assistant, conçues pour accompagner le thème `ha-neumorphic-theme`. Elles utilisent ses variables `--nm-*` et fonctionnent aussi sans le thème grâce aux valeurs de repli.

Dépôt : https://github.com/gaetan-cordonnier/ha-neumorphic-cards
Dépôt voisin (thème, fournisseur des tokens) : `../ha-neumorphic-theme`

## État actuel

- Un seul fichier, écrit à la main : `dist/neumorphic-cards.js`. Aucun bundler, aucune dépendance. HACS le sert tel quel (`hacs.json`).
- Version courante : 0.27.0, lue dans le `console.info` final du fichier. Aucun tag Git.
- Cartes (voir `README.md` pour la liste et les options) : thermostat, jauges verticales, jauge horizontale, interrupteur, volet, volets groupés, ouvertures, alarme, lave-vaisselle, lave-linge, congélateur, borne, véhicule, entretien, météo et cartes d'information.
- `README.md` documente chaque carte avec un bloc YAML d'options. Il est rédigé en anglais (comme le README du thème) ; `CLAUDE.md` et `docs/passation.md` restent en français. Captures clair et sombre dans `docs/`.
- `scripts/check_cards.py` vérifie la syntaxe (`node --check`), l'enregistrement de chaque carte dans `window.customCards`, sa présence dans le README, `getStubConfig` et la version. La CI le lance.
- Carte switch (0.13.0) : poignée de diamètre `R + 2` (34px par défaut) centrée sur le rail, ombres en relief accentuées, options `knob_icon` / `knob_icon_off` (icône dans la poignée, couleur issue du dégradé à la position de la poignée). Limite connue : un `gradient` en `var(--x)` donne une icône noire. Les captures `docs/switch-*.png` montrent l'ancienne poignée et sont à refaire après la recette.
- Tokens utilisés par les cartes et absents du thème : `nm-power-color` et `nm-switch-icon`. Leurs replis sont actifs.

## Commandes

```bash
python3 scripts/check_cards.py
node --check dist/neumorphic-cards.js
```

## Décisions prises

- Nouveaux développements sur `develop`. Le merge vers `main` se fait sur demande explicite de l'auteur, sans validation préalable sur son instance exigée. Le hook `guard_commit.py` demande confirmation pour tout commit ou push sur `main`.
- Avant de coder une nouvelle carte ou un changement de rendu : produire un aperçu avec la skill `/preview` (page HTML avec un faux `hass`), le faire valider, puis coder.
- Chaque `var(--nm-xxx, repli)` garde un repli. Les exemples du README utilisent des entités fictives.
- Les valeurs réglables sont envoyées au relâchement ou après un court délai.
- Claude Design a été écarté comme lien avec ces dépôts : le projet autonome est fermé depuis le 14 décembre 2026 et `/preview` couvre le besoin.

## Points ouverts

1. Décider, token par token, si `nm-power-color` et `nm-switch-icon` rejoignent le thème (`mode_vars` dans `../ha-neumorphic-theme/scripts/build_themes.py`, clair et sombre) ou restent propres aux cartes (skill `/sync-tokens`). Les deux dépôts se commitent séparément.
2. Aucun test unitaire : la recette est visuelle sur une instance Home Assistant (clair, sombre, mobile).
3. Aucun tag ni release : la première release devra couvrir tout l'historique (skill `/release`).

## Harnais Claude Code

Détail dans `CLAUDE.md`. Hooks : `check_js.py`, `guard_commit.py`. Agent : `card-reviewer`. Skills : `/add-card`, `/sync-tokens`, `/preview`, `/release`.

## Première action suggérée

Lire `CLAUDE.md` et ce fichier, lancer `check_cards.py`, puis demander à l'auteur quel point ouvert traiter. Pour toute nouvelle carte ou tout changement de rendu, commencer par `/preview`.
