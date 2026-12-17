# Neumorphic Cards

Neumorphic Lovelace cards for Home Assistant, designed to go with the
[ha-neumorphic-theme](https://github.com/gaetan-cordonnier/ha-neumorphic-theme). They use its `--nm-*`
variables and also work without it, thanks to built-in fallback values.

## Cards

| Card | Type |
|---|---|
| Rotary thermostat (carved groove, raised knob, marker) | `custom:neumorphic-thermostat-card` |
| Vertical pill gauges (recessed rail, gradient) | `custom:neumorphic-gauge-card` |
| Horizontal gauge (recessed rail, gradient, raised handle) | `custom:neumorphic-slider-card` |
| Switch (filled recessed rail, raised knob with optional icon) | `custom:neumorphic-switch-card` |
| Cover (raised open / stop / close buttons, optional position rail) | `custom:neumorphic-cover-card` |
| Dishwasher (program, delayed start, drying option, estimates, gradient progress) | `custom:neumorphic-dishwasher-card` |
| Freezer (temperature rail, optional super freeze / eco / light toggles) | `custom:neumorphic-freezer-card` |
| Washing machine (status, gradient progress, end time, start now / at a time, stop) | `custom:neumorphic-washer-card` |
| Maintenance (due date, progress rail, "Done" button; or printer ink levels) | `custom:neumorphic-maintenance-card` |
| Weather (current conditions, wind / humidity / pressure / UV, daily forecast) | `custom:neumorphic-weather-card` |
| Vigilance (Météo-France today / tomorrow) | `custom:neumorphic-vigilance-card` |
| Forecast (hourly strip, morning / afternoon / night grid) | `custom:neumorphic-forecast-card` |
| Rain in the hour (bars, Météo-France or Open-Meteo) | `custom:neumorphic-rain-card` |
| Ephemeris (date, saint of the day, moon phase) | `custom:neumorphic-ephemeris-card` |
| Openings (windows, doors, roof windows: closed / open / dead sensor tiles, or a summary bar) | `custom:neumorphic-openings-card` |
| Info (engraved icon, name, entity values, optional script on tap) | `custom:neumorphic-info-card` |
| Alarm (arming modes, keypad, open sensors; Alarmo compatible) | `custom:neumorphic-alarm-card` |
| Shutters (several covers, up / stop / down) | `custom:neumorphic-shutters-card` |
| EV charger (status, drawing, session / power / cost, current rail, start / stop) | `custom:neumorphic-charger-card` |
| Electric vehicle (target charge rail, target time, Octopus status, options) | `custom:neumorphic-vehicle-card` |

**Colors by mode.** Without `color`, the cards use mint (`#5dffb8`) in the dark theme and violet (`#7c3aed`) in the light theme. The default gradient of the appliance cards (dishwasher, freezer, washer, EV charger, electric vehicle) follows the mode too: mint, yellow and pink in dark; indigo, cyan, green and yellow in light. On the thermostat, the vertical gauges, the horizontal gauge and the switch, write `gradient: theme` to get the same mode-dependent gradient; an explicit `gradient` list or `color` always wins.

**Common option `value_color`** (horizontal gauge, cover, dishwasher, freezer, washer, EV charger, electric vehicle): color of the value text printed inside a gauge. Default: white in the light theme (on the violet gradient), dark green ink in the dark theme (on the mint gradient).

```yaml
value_color: "#0b2a20"
```

<p align="center"><img src="docs/thermostat-light.png" alt="Thermostat card, light theme" width="280"> &nbsp; <img src="docs/thermostat-dark.png" alt="Thermostat card, dark theme" width="280"></p>

## Cover

<p align="center"><img src="docs/cover-light.png" alt="Cover card, light theme" width="330"> &nbsp; <img src="docs/cover-dark.png" alt="Cover card, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-cover-card
entity: cover.living_room_shutter   # a cover entity
name: Living room                   # optional
icon: mdi:window-shutter            # optional (otherwise the state icon, by device class)
show_slider: true                   # false: no position rail, header and three buttons only
show_ticks: true                    # graduations on the rail
show_knob: true                     # round raised handle on the rail
color: "#5dffb8"                    # rail fill and active button color (default: primary color)
gradient:                           # optional: gradient instead of `color`
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
height: 40                          # rail thickness in px (default 40)
readonly: false                     # true: the rail only displays the position
inactive: false                     # true: card grayed out and not clickable (out-of-service cover)
                                    # (not `disabled`: Home Assistant reserves that key and hides the card)
show_icon: true
show_name: true
show_state: true                    # state text under the name (with the position when partial)
```

Three raised round buttons (▲ open, ■ stop, ▼ close, drawn as triangles and a square, identical in the shutters card). The icons use the accent colour (same as the start buttons of the appliance cards); `color` overrides it. The button of the current movement appears pressed; open is
disabled when fully open, close when fully closed, and stop is only active while the cover moves. Buttons the
entity does not support are hidden. The rail needs a cover with `set_position` and a `current_position`; the
position is sent on release. Without a position, or with `show_slider: false`, the card is just the header and
the three buttons. Position 0 is closed and 100 is open.

## Dishwasher

<p align="center"><img src="docs/dishwasher-light.png" alt="Dishwasher card, light theme" width="330"> &nbsp; <img src="docs/dishwasher-dark.png" alt="Dishwasher card, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-dishwasher-card
name: Dishwasher                          # optional
program: select.dishwasher_programs       # required: select of the programs
delay: select.dishwasher_start_in         # select of the appliance delay (e.g. "0:00" ... "19:30"); ignored if `start_time` is set
start_time: input_datetime.dishwasher_start_time # time of day of the "Delayed" start (rail from 00:00 to 23:30, step 30 min)
extra_dry: switch.dishwasher_extra_dry    # optional toggle
operation_state: sensor.dishwasher_operation_state   # Ready / Run / Pause / DelayedStart / Finished...
remaining_time: sensor.dishwasher_remaining_time     # timestamp sensor
progress: sensor.dishwasher_progress      # percent sensor
door: binary_sensor.dishwasher_door       # on = open: Start is disabled
energy: sensor.dishwasher_energy          # estimate, percent
water: sensor.dishwasher_water            # estimate, percent
start_mode: input_select.dishwasher_start_mode   # options such as None / Now / Smart / Delayed
start_button: button.dishwasher_start_pause      # start, pause and resume
stop_button: button.dishwasher_stop
start_script: script.dishwasher_start            # run by Start in the "Now" mode (data `differe: false`) and "Delayed" mode (`differe: true`)
smart_script: script.dishwasher_start_smart      # run by Start in the "Smart" mode
salt_alert: input_boolean.dishwasher_salt_low    # optional badge when on
rinse_alert: input_boolean.dishwasher_rinse_low  # optional badge when on
color: "#5dffb8"                          # accent (default: #5dffb8)
gradient:                                 # progress bar (default: the common gradient)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
show_estimates: true
show_options: true
inactive: false                           # true: card grayed out and not clickable
```

Every entity except `program` is optional; the matching section is hidden when it is missing. The programs come
from the options of the `program` select (Bosch / Home Connect names such as `Eco50` or `Quick65` get a short
label). Picking a program, a start mode or a delay sends it to the entity; the delay is sent on release of the rail.
Start depends on the start mode (`start_mode` values compared in lowercase): "maintenant" calls `start_script` with
`differe: false`, "intelligent" calls `smart_script`, "différé" calls `start_script` with `differe: true` when
`start_time` is set (otherwise it presses `start_button`, the appliance delay having been set on the `delay`
select); "aucun" disables Start. Without `start_mode`, Start presses `start_button`. While a cycle runs,
the programs are locked, the gradient progress bar replaces the start section, and the button becomes Pause /
Resume, with Stop next to it. The mode names in the `start_mode` select are matched in French (Aucun, Maintenant,
Intelligent, Différé).

## Freezer

<p align="center"><img src="docs/freezer-light.png" alt="Freezer card, light theme" width="330"> &nbsp; <img src="docs/freezer-dark.png" alt="Freezer card, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-freezer-card
name: Freezer                                  # optional
entity: number.freezer_temperature             # required: number of the temperature setpoint
super_freeze: switch.freezer_super_freeze      # optional toggle, hidden when missing
eco_mode: switch.freezer_eco_mode              # optional toggle, hidden when missing
light: switch.freezer_internal_light           # optional toggle, hidden when missing
door: binary_sensor.freezer_door               # optional: on = "Door open" badge
color: "#5dffb8"                               # accent (default: #5dffb8)
gradient:                                      # temperature rail (default: the common gradient)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
show_super_freeze: true                        # false hides the toggle even if the entity is set
show_eco: true
show_light: true
show_ticks: true                               # one tick per step
readonly: false
inactive: false                                # true: card grayed out and not clickable
```

The rail takes `min`, `max`, `step` and the unit from the `entity` (they can be overridden with the options of
the same names). The temperature is sent on release of the rail. Each toggle appears only when its entity is set
and its `show_*` option is not `false`.

## Washer

```yaml
type: custom:neumorphic-washer-card
name: Washing machine                              # optional
status: sensor.washer_current_status               # required: status sensor (running, rinsing, spinning, end, power_off...)
remote_start: binary_sensor.washer_remote_start    # optional: "Remote control disabled" badge when off
remaining_time: sensor.washer_remaining_time       # optional: number (s / min / h), H:MM(:SS) or future timestamp
total_time: sensor.washer_total_time               # optional: same formats; with remaining_time, shows the progress bar
end_time: input_datetime.washer_end_time           # optional: end time (time of day), editable on the card
start_script: script.washer_start                  # run by "Now" (data `a_l_heure: false`) and "At time" (`a_l_heure: true`)
power: switch.washer_power                         # optional: power-off button
operation: select.washer_operation                 # optional: Stop button (option `stop`)
confirm: true                                      # false: no confirmation before an action
color: "#5dffb8"                                   # accent (default: #5dffb8)
gradient:                                          # progress bar (default: the common gradient)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
inactive: false                                    # true: card grayed out and not clickable
```

Only `status` is required; the buttons and the end-time section appear when their entity is set. The status
names are shown in French (`running` = "Lavage en cours"...). While a cycle runs, Now, At time and power-off are
disabled, the icon turns green and Stop becomes active. Each action asks for a confirmation (`window.confirm`).

## Maintenance

```yaml
type: custom:neumorphic-maintenance-card
name: Coffee grinder                          # optional
entity: sensor.maintenance_coffee_grinder     # required: days left (number, negative = late); attribute `echeance` = due date text
every: every 2 months                         # optional text shown with the due date
period_days: 61                               # optional: length of the period, for the progress rail
done: input_datetime.maintenance_done_grinder # optional: date of the last maintenance
done_script: script.maintenance_done          # run by "Done" with data `date_entretien: <done>`
confirm: true                                 # false: no confirmation before "Done"
confirm_text: "Maintenance done today?"       # optional
soon_days: 7                                  # orange at this many days or fewer
icon: mdi:coffee
inactive: false
```

The remaining time reads "in N days", "tomorrow", "to do today" or "N days late"; green when on time, orange within
`soon_days`, red when late. If the sensor is not a number, the card shows its `texte` attribute and reads the state
(`vert`, `orange`, `rouge`) as the colour. A long press on "Done" opens the `done` entity. The button is disabled
without `done` and `done_script`.

Printer mode (ink levels):

```yaml
type: custom:neumorphic-maintenance-card
name: Printer
status: sensor.printer                        # optional: `state_reason` attribute (media-low, media-empty, media-jam) for the paper line
low: 10                                       # percent at or under which a cartridge is "to replace"
inks:
  - { name: Black,   entity: sensor.printer_black,   color: "#212121" }
  - { name: Cyan,    entity: sensor.printer_cyan,    color: "#00bcd4" }
  - { name: Magenta, entity: sensor.printer_magenta, color: "#e91e63" }
  - { name: Yellow,  entity: sensor.printer_yellow,  color: "#ffeb3b" }
```

The labels of the card are in French.

## Weather

```yaml
type: custom:neumorphic-weather-card
entity: weather.home            # required
name: Home                      # optional (default: the entity name)
days: 5                         # forecast days, 1 to 7 (default 5)
uv: sensor.home_uv              # optional: UV sensor (otherwise `uv_index` of the weather entity)
show_stats: true                # false hides wind / humidity / pressure / UV
color: "#5dffb8"
inactive: false
```

The daily forecast comes from the `weather/subscribe_forecast` subscription (no `weather.get_forecasts` polling).
Wind, humidity and pressure are engraved in the card, not in recessed wells.

## Weather: compact mode

`neumorphic-weather-card` accepts `compact: true` (no stat row, no daily forecast), `name_from: {entity, attribute}`
(name taken from an entity, e.g. the city of a GPS sensor) and `rain_risk` (wind and rain chance under the temperature):

```yaml
type: custom:neumorphic-weather-card
entity: weather.home
compact: true
name_from: { entity: sensor.current_position, attribute: city }
rain_risk:
  entity: sensor.home_rain_chance           # used when the current city is `home_city`
  home_city: Home town
  position: sensor.current_position         # sensor whose `ville` attribute holds the current city
  fallback_entity: sensor.forecast_moments  # otherwise, this attribute is used
  fallback_attribute: risk_position
```

The info card also accepts `layout: vertical` and `script_data: {...}` (data sent to the script).

## Vigilance

```yaml
type: custom:neumorphic-vigilance-card
today: sensor.62_weather_alert          # Météo-France sensor (state green / yellow / orange / red, one attribute per phenomenon)
tomorrow: sensor.vigilance_tomorrow     # optional: `phenomenes` attribute ({name: 1..4})
region: Pas-de-Calais
```

## Forecast

```yaml
type: custom:neumorphic-forecast-card
entity: sensor.forecast_moments
hours: hours_home      # attribute: [[hour, condition, temperature, next_day], ...]
days: home             # attribute: [{j, t, s: [[condition, temp] x3], d: [condition, max, min]}, ...]
```

## Rain in the hour

```yaml
type: custom:neumorphic-rain-card
forecast: sensor.home_next_rain         # Météo-France `1_hour_forecast`
position: sensor.current_position       # optional: GPS sensor
home_city: Home town
fallback: sensor.rain_position          # optional: Open-Meteo (`heures`, `mm`) when away from home
```

## Ephemeris

```yaml
type: custom:neumorphic-ephemeris-card
moon: sensor.moon_phase
saint: sensor.saint_of_the_day
```

## Info

```yaml
type: custom:neumorphic-info-card
name: Outdoor
icon: mdi:thermometer           # engraved icon
lines:                          # values joined with " · "
  - sensor.outdoor_temperature
  - entity: sensor.outdoor_humidity
    unit: "%"                   # optional
subtitle: Voice announcement    # text when `lines` is empty
script: script.weather_announce # optional: called when the card is tapped
readonly: false
```

## Alarm

```yaml
type: custom:neumorphic-alarm-card
entity: alarm_control_panel.home        # required (Alarmo or any alarm_control_panel)
name: Alarm                             # optional
modes: [armed_away, armed_night, armed_vacation]   # also armed_home, armed_custom_bypass
show_keypad: true                       # keypad shown only if the entity requires a code
keypad_always: false                    # true: keypad always shown, even if no code is required
keypad_scale: 1                         # keypad size factor (0.9 = 10 % smaller, for small screens); the typed dots are teal in dark mode
readonly: false
color: "#5dffb8"
inactive: false
```

The "Disarmed" button and the mode buttons call `alarm_disarm` / `alarm_arm_*` with the typed code
(only when the entity has a `code_format`; arming needs a code unless `code_arm_required` is false).
The message line shows open sensors (`open_sensors`), bypassed sensors or who armed the alarm.

## Shutters

```yaml
type: custom:neumorphic-shutters-card
name: Shutters                          # optional, false hides the title
covers:
  - entity: cover.all_front_shutters
    name: Front                         # optional
  - cover.all_rear_shutters
readonly: false
color: "#5dffb8"
inactive: false
```

## EV charger

```yaml
type: custom:neumorphic-charger-card
name: Charger                                   # optional
status: sensor.charger_status                   # required: charging, disconnected, awaiting_start, completed, error...
energy: sensor.charger_session_energy           # optional, kWh
power: sensor.charger_power                     # optional, kW
cost: sensor.charger_cost_per_day               # optional, currency per day
current: sensor.charger_current                 # optional: current rail while charging
current_max: sensor.charger_max_current         # optional (default 32 A, or `max_current`)
wifi: sensor.charger_wifi_signal                # optional icon
enabled: switch.charger_enabled                 # optional toggle
cable_lock: switch.charger_cable_lock           # optional toggle
device_id: abcdef0123456789                     # Easee device, for the `easee.action_command` service (start / stop)
confirm: true                                   # false: no confirmation before start / stop
show_image: true                                # false hides the charger drawing
color: "#5dffb8"
inactive: false
```

The charger is drawn in SVG (LEDs green while charging); the card does not use any manufacturer image. The button is
"Start charging" (`start`) or, while the status is `charging`, "Stop charging" (`stop`), both with a confirmation.
Status names are shown in French.

## Electric vehicle

```yaml
type: custom:neumorphic-vehicle-card
name: Car                                       # optional
target: number.car_target_charge                # required: target charge (rail, sent on release)
time: select.car_target_time                    # optional: target time (options of the select)
octopus: sensor.car_charge_status               # optional: Octopus smart charging status (SMART_CONTROL_*)
fast_charge: switch.car_fast_charge             # optional toggle
smart_control: switch.car_smart_control         # optional toggle
icon: mdi:car-electric
color: "#5dffb8"
gradient: ["#5dffb8", "#e6e96f", "#ff4fb0", "#e6e96f", "#5dffb8"]
inactive: false
```

`min`, `max` and `step` come from the `target` entity. A pill shows the Octopus status (`SMART_CONTROL_IN_PROGRESS`,
`SMART_CONTROL_NOT_AVAILABLE`, `BOOSTING`...), with the full sentence under the name. Texts are in French.

## Installation (HACS)

1. HACS → ⋮ → *Custom repositories* → URL of this repository, category **Dashboard**.
2. Install "Neumorphic Cards", then reload the page.

## Thermostat

```yaml
type: custom:neumorphic-thermostat-card
entity: climate.living_room
name: Living room   # optional
preset_labels:      # button texts (default: "Manual", then the device presets)
  manual: Manual
  program: Program
presets: [manual, program]   # optional: buttons shown, in this order
                    # "manual" = on without a preset; the others come from the device (eco, program...)
show_power: true    # round on/off button, top left
on_mode: heat_cool  # HVAC mode set by the power button (default: the first mode other than "off")
show_modes: false   # HVAC mode buttons (off / heat_cool...), hidden by default
mode_labels: {}     # texts of those buttons when shown
color: "#ffc107"     # arc color (otherwise the theme's primary color)
gradient:           # optional: gradient along the arc (replaces "color"), 2 colors or more
  - "#5dffb8"       # start (minimum)
  - "#e6e96f"
  - "#ff4fb0"       # middle
  - "#e6e96f"
  - "#5dffb8"       # end (maximum)
show_led: true      # running LED, top right (off when the device is off)
led_colors:         # LED color per mode (default values)
  program: "var(--primary-color, #3fb98f)"   # theme turquoise
  manual: "#ff9800"    # orange
  eco: "#ffa000"       # orange
```

Drag the arc or use − / +; the target temperature is sent after a short delay.

## Vertical gauges

<p align="center"><img src="docs/gauges-light.png" alt="Vertical gauges, light theme" width="330"> &nbsp; <img src="docs/gauges-dark.png" alt="Vertical gauges, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-gauge-card
title: Batteries            # optional
height: 170                 # rail height in px (default 170)
gradient:                   # optional: gradient from the bottom (minimum) to the top (maximum)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
  - "#e6e96f"
  - "#5dffb8"
min: 0                      # shared defaults, overridable per entity
max: 100
entities:
  - sensor.phone_battery
  - entity: sensor.tablet_battery
    name: Tablet            # optional (otherwise the entity name)
    color: "#4caf50"        # solid color for this gauge (instead of the gradient)
    gradient: [...]         # or a gradient specific to this gauge
    unit: "%"               # optional
    icon: mdi:tablet        # optional, shown under the gauge
  - entity: number.target_charge   # a number / input_number is set by dragging the gauge
    min: 20
    max: 100
    step: 5
show_value: true            # value above each gauge
show_name: true             # name under each gauge
show_ticks: true            # small marks along the rail (false to hide them)
show_knob: true             # round raised handle at the end of the fill (false to hide it)
readonly: false             # true: no adjustable gauge
```

The fill takes the gradient colors according to the position along the rail (low values stay in the bottom
colors). The ticks and the handle are the same as on the horizontal gauge and can be turned off separately
(`show_ticks`, `show_knob`). `number` and `input_number` entities can be set by finger or mouse; sensors are
read-only.

## Horizontal gauge

<p align="center"><img src="docs/sliders-light.png" alt="Horizontal gauge, light theme" width="330"> &nbsp; <img src="docs/sliders-dark.png" alt="Horizontal gauge, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-slider-card
entity: number.target_charge  # or an `entities:` list (one gauge per row)
name: Target charge           # optional; optional icon: icon: mdi:battery-charging
title: Charging               # optional, card title
gradient:                     # optional: gradient from the left (minimum) to the right (maximum)
  - "#5dffb8"
  - "#e6e96f"
  - "#ff4fb0"
color: "#3fb98f"              # solid color when there is no gradient
min: 0
max: 100
step: 5
height: 44                    # rail height in px (default 44)
show_name: true
show_value: true              # value inside the fill
show_max: true                # maximum value to the right of the rail
show_ticks: true              # small marks (false to hide them)
show_knob: true               # round raised handle (false to hide it)
readonly: false
# in an `entities:` list, an item can also read an attribute (read-only), e.g.
# - { entity: climate.living_room, attribute: current_temperature, name: Living room, unit: "°C", min: 10, max: 30 }
```

Drag the handle by finger or mouse for `number` / `input_number` entities; the value is sent on release.
The card text uses `--secondary-text-color` (the gray of the theme's header).

## Switch

<p align="center"><img src="docs/switch-light.png" alt="Switch, light theme" width="330"> &nbsp; <img src="docs/switch-dark.png" alt="Switch, dark theme" width="330"></p>

```yaml
type: custom:neumorphic-switch-card
entity: switch.charger          # switch, input_boolean, light, fan...
name: Charger enabled           # optional
icon: mdi:ev-station            # optional (otherwise the entity's state icon)
color: "#5dffb8"                # color of the lit rail (default: #5dffb8, like the gauges)
gradient:                       # optional: gradient instead of `color`
  - "#5dffb8"
  - "#e6e96f"
width: 48                       # toggle size in px (default 48 x 26); a tap anywhere on the card toggles it, no dragging
height: 26
show_icon: true
show_name: true
show_state: true                # state text under the name
knob_icon: mdi:power            # optional, no icon by default: icon inside the knob (gray when off)
knob_icon_off: mdi:power-off    # optional, default `knob_icon`: knob icon when off
```

The toggle sits to the right of the name, in the format of a standard switch. The knob is 2 px taller than the
rail; rail and knob use the same relief as the toggle of the dishwasher card. A tap anywhere on the card toggles the entity; the knob can also be
dragged.

When the switch is on, the knob icon takes the rail color at the knob's position (with `gradient`, the gradient
hue at that position). If only `knob_icon_off` is set, the knob shows no icon when the switch is on. Use plain
color values (hex, `rgb()`) in `gradient`: a CSS variable such as `var(--x)` works on the rail but not for the
knob icon color.

## Openings

Status tiles for windows, doors or roof windows (binary sensors), or a one-line summary bar.

```yaml
type: custom:neumorphic-openings-card
title: Windows            # optional (false hides the header); optional icon: icon: mdi:window-closed
icon: mdi:window-closed-variant   # default icon (closed); the open icon replaces "closed" by "open"
icon_open: mdi:window-open-variant # optional
columns: 2
entities:
  - binary_sensor.window_kitchen
  - entity: binary_sensor.window_bedroom
    name: Bedroom
    icon: mdi:door-closed         # optional per entity (also icon_open)
    battery: sensor.window_bedroom_battery  # optional: small LED showing the battery level
closed_label: Tout fermé   # optional: header text when everything is closed (e.g. "Tous fermés", "Toutes fermées")
battery_low: 40       # at or below: orange LED (default 40)
battery_critical: 20  # at or below: red LED (default 20); otherwise green
```

Summary bar (counts closed / open / unavailable sensors over all the listed entities):

```yaml
type: custom:neumorphic-openings-card
summary: true
entities:
  - binary_sensor.window_kitchen
  - binary_sensor.window_bedroom
```

A tile is green when the sensor is `off` (closed), orange and recessed when `on` (open), and dimmed with a red mark when it is `unavailable` / `unknown`. The battery LED works with a percentage sensor or a binary battery sensor (`on` = low); it stays dark when the value is unknown. Tapping a tile opens the entity's details.
