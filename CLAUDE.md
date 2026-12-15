# CLAUDE.md

Cartes Lovelace neumorphiques pour Home Assistant (thermostat, jauges verticales, jauge horizontale, interrupteur), distribuées via HACS.
Dépôt : https://github.com/gaetan-cordonnier/ha-neumorphic-cards
Dépôt voisin fournisseur des tokens : `../ha-neumorphic-theme` (variables `--nm-*`).

Au démarrage d'une session, lire aussi `docs/passation.md` (contexte, décisions, points ouverts).

## Structure

- `dist/neumorphic-cards.js` : fichier unique, écrit à la main, servi tel quel par HACS (`hacs.json`, `filename`). Aucun bundler, aucune dépendance, aucun `package.json`.
- `README.md` : documentation de chaque carte (bloc YAML des options) en français.
- `docs/` : captures clair et sombre (`<carte>-light.png`, `<carte>-dark.png`), produites sur une instance réelle.
- `scripts/check_cards.py` : contrôles de cohérence.

## Flux de travail

- Les nouveaux développements se font sur la branche `develop` (créée depuis `main`). Ne pas coder directement sur `main`.
- `main` ne reçoit une fonctionnalité qu'une fois testée et validée par l'utilisateur sur son instance Home Assistant. Merge de `develop` vers `main` seulement sur demande explicite. Le hook `guard_commit.py` demande confirmation pour tout commit ou push sur `main`.
- Avant d'écrire le code d'une nouvelle fonctionnalité ou d'un changement visuel : produire un aperçu du rendu (skill `/preview`), le présenter à l'utilisateur et attendre sa validation. Aucun code de production avant ce feu vert. Si l'aperçu est refusé ou modifié, le refaire.

## Commandes

```bash
python3 scripts/check_cards.py     # syntaxe (node --check), enregistrements, README, version, écart de tokens
node --check dist/neumorphic-cards.js
```

La CI (`.github/workflows/validate.yml`) lance `check_cards.py`. Il n'existe pas de tests unitaires : la recette est visuelle, sur une instance Home Assistant (clair, sombre, mobile). Pour un changement de rendu, dire que seule cette recette le valide.

## Conventions du code

- Une carte = une classe, `customElements.define("neumorphic-<nom>-card")`, une entrée `window.customCards.push`, une méthode `static getStubConfig`, et une section `custom:neumorphic-<nom>-card` dans le README. `check_cards.py` vérifie ces liens.
- Les styles passent par l'objet `NM` en tête de fichier : `var(--nm-xxx, repli)`. Chaque token garde un repli pour que les cartes fonctionnent sans le thème.
- Le texte utilise `--secondary-text-color`, l'accent `--primary-color` ou l'option `color` / `gradient` de la carte.
- Gérer `unavailable`, `unknown` et l'absence de `hass` au premier rendu sans exception.
- Les valeurs réglables sont envoyées au relâchement ou après un court délai, jamais à chaque mouvement du pointeur.
- Exemples du README : entités fictives, aucune entité de l'instance de l'auteur.
- Version : portée uniquement par le `console.info` final du fichier JS (actuellement 0.12.2). Aucun tag Git n'existe encore.
- Commits en français, format `feat:`, `fix:`, `docs:`, avec la version en fin de message pour les évolutions de cartes (`; v0.13.0`).

## Tokens et thème voisin

Les cartes utilisent des tokens que le thème ne génère pas : `nm-power-color` et `nm-switch-icon` (les autres sont désormais fournis par le thème). Leurs replis sont donc actifs. Skill `/sync-tokens` pour décider cas par cas. Les deux dépôts se commitent séparément.

## Harnais Claude Code (`.claude/`)

| Élément | Rôle |
|---|---|
| `hooks/check_js.py` | Lance `check_cards.py` après modification du JS ou du README |
| `hooks/guard_commit.py` | Refuse commit et push si les contrôles échouent ; demande confirmation sur `main` |
| `agents/card-reviewer` | Relecture : options/README, replis des tokens, écouteurs, états indisponibles |
| `skills/add-card` | Ajout d'une carte selon le patron existant |
| `skills/sync-tokens` | Alignement des tokens avec le thème |
| `skills/preview` | Aperçu visuel à valider avant tout code |
| `skills/release` | Release HACS : merge `develop` vers `main` après validation (invocation manuelle uniquement) |
