# Neumorphic Cards

Cartes Lovelace neumorphiques pour Home Assistant, pensées pour accompagner le thème
[ha-neumorphic-theme](https://github.com/gaetan-cordonnier/ha-neumorphic-theme) (elles utilisent ses variables
`--nm-*` et fonctionnent aussi sans, avec des valeurs par défaut).

## Cartes

| Carte | Type |
|---|---|
| Thermostat rotatif (gorge creusée, bouton en relief, repère) | `custom:neumorphic-thermostat-card` |
| Jauges verticales en pilule (rail creux, dégradé) | `custom:neumorphic-gauge-card` |
| Jauge horizontale (rail creux, dégradé, poignée en relief) | `custom:neumorphic-slider-card` |
| Interrupteur (rail creux rempli, poignée en relief) | `custom:neumorphic-switch-card` |

<p align="center"><img src="docs/thermostat-light.png" alt="Carte thermostat, thème clair" width="280"> &nbsp; <img src="docs/thermostat-dark.png" alt="Carte thermostat, thème sombre" width="280"></p>

## Installation (HACS)

1. HACS → ⋮ → *Dépôts personnalisés* → URL de ce dépôt, catégorie **Tableau de bord**.
2. Installer « Neumorphic Cards », puis recharger la page.

## Thermostat

```yaml
type: custom:neumorphic-thermostat-card
entity: climate.salon
name: Salon          # facultatif
preset_labels:      # textes des boutons (par défaut : « Manuel » puis les préréglages de l'appareil)
  manual: Manuel
  program: Programme
presets: [manual, program]   # facultatif : boutons affichés, dans cet ordre
                    # « manual » = en marche sans préréglage ; les autres viennent de l'appareil (eco, program…)
show_power: true    # bouton rond marche/arrêt en haut à gauche
on_mode: heat_cool  # mode HVAC activé par le bouton marche (par défaut : le premier mode non « off »)
show_modes: false   # boutons de mode HVAC (off / heat_cool…), masqués par défaut
mode_labels: {}     # textes de ces boutons si affichés
color: "#ffc107"     # couleur de l'arc (sinon couleur primaire du thème)
gradient:           # facultatif : dégradé le long de l'arc (remplace « color »), 2 couleurs ou plus
  - "#5dffb8"       # début (minimum)
  - "#e6e96f"
  - "#ff4fb0"       # milieu
  - "#e6e96f"
  - "#5dffb8"       # fin (maximum)
show_led: true      # LED de fonctionnement en haut à droite (éteinte à l'arrêt)
led_colors:         # couleur de la LED selon le mode (valeurs par défaut)
  program: "#e5484d"   # rouge
  manual: "#2fbf71"    # vert
  eco: "#ffa000"       # orange
```

Faire glisser l'arc ou utiliser − / + ; la consigne est envoyée après un court délai.

## Jauges verticales

<p align="center"><img src="docs/gauges-light.png" alt="Jauges verticales, thème clair" width="330"> &nbsp; <img src="docs/gauges-dark.png" alt="Jauges verticales, thème sombre" width="330"></p>

```yaml
type: custom:neumorphic-gauge-card
title: Batteries            # facultatif
height: 170                 # hauteur des rails en px (défaut 170)
gradient:                   # facultatif : dégradé du bas (minimum) vers le haut (maximum)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
min: 0                      # défauts communs, modifiables par entité
max: 100
entities:
  - sensor.telephone_battery
  - entity: sensor.tablette_battery
    name: Tablette          # facultatif (sinon le nom de l'entité)
    color: "#4caf50"        # couleur unie pour cette jauge (au lieu du dégradé)
    gradient: [...]         # ou un dégradé propre à cette jauge
    unit: "%"               # facultatif
    icon: mdi:tablet        # facultatif, affiché sous la jauge
  - entity: number.charge_cible   # un number / input_number se règle en faisant glisser la jauge
    min: 20
    max: 100
    step: 5
show_value: true            # valeur au-dessus de chaque jauge
show_name: true             # nom sous chaque jauge
show_ticks: true            # petits repères le long du rail (false pour les masquer)
show_knob: true             # poignée ronde en relief au bout du remplissage (false pour la masquer)
readonly: false             # true : aucune jauge réglable
```

Le remplissage prend les couleurs du dégradé selon la position le long du rail (les valeurs faibles restent dans les couleurs du bas). Les graduations et la poignée sont identiques à celles de la jauge horizontale et se désactivent séparément (`show_ticks`, `show_knob`). Les entités `number` et `input_number` sont réglables au doigt ou à la souris ; les capteurs sont en lecture seule.

## Jauge horizontale

<p align="center"><img src="docs/sliders-light.png" alt="Jauge horizontale, thème clair" width="330"> &nbsp; <img src="docs/sliders-dark.png" alt="Jauge horizontale, thème sombre" width="330"></p>

```yaml
type: custom:neumorphic-slider-card
entity: number.charge_cible   # ou une liste `entities:` (une jauge par ligne)
name: Charge cible            # facultatif ; icône facultative : icon: mdi:battery-charging
title: Recharge               # facultatif, titre de la carte
gradient:                     # facultatif : dégradé de la gauche (minimum) vers la droite (maximum)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
color: "#3fb98f"              # couleur unie si pas de dégradé
min: 0
max: 100
step: 5
height: 44                    # hauteur du rail en px (défaut 44)
show_name: true
show_value: true              # valeur dans le remplissage
show_max: true                # valeur maximale à droite du rail
show_ticks: true              # petits repères (false pour les masquer)
show_knob: true               # poignée ronde en relief (false pour la masquer)
readonly: false
```

La poignée se fait glisser au doigt ou à la souris pour les entités `number` / `input_number` ; la valeur est envoyée au relâchement. Le texte des cartes utilise `--secondary-text-color` (le gris de l'en-tête du thème).

## Interrupteur

<p align="center"><img src="docs/switch-light.png" alt="Interrupteur, thème clair" width="330"> &nbsp; <img src="docs/switch-dark.png" alt="Interrupteur, thème sombre" width="330"></p>

```yaml
type: custom:neumorphic-switch-card
entity: switch.borne            # switch, input_boolean, light, fan…
name: Borne activée             # facultatif
icon: mdi:ev-station            # facultatif (sinon l'icône de l'état de l'entité)
color: "#5dffb8"                # couleur du rail allumé (défaut : #5dffb8, comme les jauges)
gradient:                       # facultatif : dégradé à la place de `color`
  - "#5dffb8"
  - "#e6e96f"
width: 56                       # taille du toggle en px (défaut 56 × 32, comme un toggle classique)
height: 32
show_icon: true
show_name: true
show_state: true                # « Activé » / « Désactivé » sous le nom
```

Le toggle est à droite du nom, au format d'un interrupteur classique. Un appui n'importe où sur la carte bascule l'entité ; on peut aussi faire glisser la poignée.
