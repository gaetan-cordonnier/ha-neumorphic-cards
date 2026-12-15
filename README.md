# Neumorphic Cards

Cartes Lovelace neumorphiques pour Home Assistant, pensées pour accompagner le thème
[ha-neumorphic-theme](https://github.com/gaetan-cordonnier/ha-neumorphic-theme) (elles utilisent ses variables
`--nm-*` et fonctionnent aussi sans, avec des valeurs par défaut).

## Cartes

| Carte | Type |
|---|---|
| Thermostat rotatif (gorge creusée, bouton en relief, repère) | `custom:neumorphic-thermostat-card` |

<p align="center"><img src="docs/thermostat.png" alt="Carte thermostat neumorphique" width="300"></p>

## Installation (HACS)

1. HACS → ⋮ → *Dépôts personnalisés* → URL de ce dépôt, catégorie **Tableau de bord**.
2. Installer « Neumorphic Cards », puis recharger la page.

## Thermostat

```yaml
type: custom:neumorphic-thermostat-card
entity: climate.salon
name: Salon          # facultatif
preset_labels:      # textes des boutons de préréglage (Manuel / Programme…)
  eco: Manuel
  program: Programme
presets: [eco, program]   # facultatif : préréglages affichés, dans cet ordre
show_power: true    # bouton rond marche/arrêt en haut à gauche
on_mode: heat_cool  # mode HVAC activé par le bouton marche (par défaut : le premier mode non « off »)
show_modes: false   # boutons de mode HVAC (off / heat_cool…), masqués par défaut
mode_labels: {}     # textes de ces boutons si affichés
color: "#ffc107"     # couleur de l'arc (sinon couleur primaire du thème)
show_led: true      # LED de fonctionnement en haut à droite (éteinte à l'arrêt)
led_colors:         # couleur de la LED selon le préréglage (valeurs par défaut)
  program: "#e5484d"   # rouge
  eco: "#2fbf71"       # vert
```

Faire glisser l'arc ou utiliser − / + ; la consigne est envoyée après un court délai.
