# Neumorphic Cards

Cartes Lovelace neumorphiques pour Home Assistant, pensées pour accompagner le thème
[ha-neumorphic-theme](https://github.com/gaetan-cordonnier/ha-neumorphic-theme) (elles utilisent ses variables
`--nm-*` et fonctionnent aussi sans, avec des valeurs par défaut).

## Cartes

| Carte | Type |
|---|---|
| Thermostat rotatif (gorge creusée, bouton en relief, repère) | `custom:neumorphic-thermostat-card` |

## Installation (HACS)

1. HACS → ⋮ → *Dépôts personnalisés* → URL de ce dépôt, catégorie **Tableau de bord**.
2. Installer « Neumorphic Cards », puis recharger la page.

## Thermostat

```yaml
type: custom:neumorphic-thermostat-card
entity: climate.salon
name: Salon          # facultatif
show_modes: true     # boutons de mode HVAC
modes: [off, heat_cool]        # facultatif : modes affichés, dans cet ordre
mode_labels:                   # facultatif : textes des boutons
  off: Arrêt
  heat_cool: Chauffage
color: "#ffc107"     # couleur de l'arc (sinon couleur primaire du thème)
```

Faire glisser l'arc ou utiliser − / + ; la consigne est envoyée après un court délai.
