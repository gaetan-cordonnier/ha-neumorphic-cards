# Neumorphic Cards

Cartes Lovelace neumorphiques pour Home Assistant, pensées pour accompagner le thème
[ha-neumorphic-theme](https://github.com/gaetan-cordonnier/ha-neumorphic-theme) (elles utilisent ses variables
`--nm-*` et fonctionnent aussi sans, avec des valeurs par défaut).

## Cartes

| Carte | Type |
|---|---|
| Thermostat rotatif (gorge creusée, bouton en relief, repère) | `custom:neumorphic-thermostat-card` |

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
