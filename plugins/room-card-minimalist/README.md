# Room Card Minimalist

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [room-card-minimalist](https://github.com/unbekannt3/room-card-minimalist) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Room Card Minimalist](https://github.com/unbekannt3/room-card-minimalist) (unbekannt3), a room card
in the style of UI Lovelace Minimalist. It reads the same Lovelace config (`type: custom:room-card-minimalist`).

```yaml
type: custom:room-card-minimalist
name: Living Room
icon: mdi:sofa
card_template: blue
use_template_color_for_title: true
secondary: "{{ states('sensor.temperature') }}°C"
tertiary: "{{ states('sensor.humidity') }}%"
secondary_entity: sensor.temperature
secondary_tap_action:
  action: more-info
show_glow: true
glow_condition: "{{ is_state('binary_sensor.motion', 'on') }}"
glow_intensity: 3
tap_action:
  action: navigate
  navigation_path: /lovelace/living-room
entities:
  - type: entity
    entity: light.ceiling
    icon: mdi:ceiling-light
    icon_off: mdi:ceiling-light-outline
    on_state: "on"
    use_light_color: true
    tap_action:
      action: toggle
  - type: entity
    entity: sensor.temperature
    icon: mdi:thermometer
    on_state: "on"
    show_value: true
    value_template: "{{ states('sensor.temperature') }}°C"
    template_on: orange
  - type: entity
    entity: vacuum.robot
    icon: mdi:robot-vacuum
    use_multi_state: true
    icon_cleaning: mdi:robot-vacuum
    template_cleaning: green
    template_error: red
  - type: template
    icon: mdi:lightbulb-group
    condition: "{% if states('sensor.lights_on') | int(0) > 0 %}{{ states('sensor.lights_on') }}{% endif %}"
    template_on: yellow
```

## Options

Supported: `name`, `icon` (also a template), `card_template` (preset name or template), `tap_action`, `hold_action`,
`double_tap_action`, `use_template_color_for_title`, `compact`, `entities_reverse_order`, `entities_two_columns`
with `entities_inner`, `show_glow`, `glow_condition`, `glow_color`, `glow_intensity` (a steady coloured border;
the original pulses), `secondary` / `tertiary` with `*_color`, `use_template_color_for_*`, `*_entity` and the three
`*_action`s, `icon_color`, `background_type` (`none`, `color`, `image` from `/local/`), `background_circle_color`,
`background_image_square`, and the entity indicators (`type: entity` or `template`, `icon`, `icon_off`,
`visibility_condition`, `on_state`, `condition`, `show_value`, `value_template`, `color_on/off`,
`background_color_on/off`, `template_on/off`, `use_light_color`, `use_multi_state` with `icon_<state>`,
`color_<state>`, `background_color_<state>`, `template_<state>`, and the actions). Templates are rendered by
Home Assistant, so they may only read what the user wrote into them.

Not supported:

- `background_type: person` (the app does not let plugins read people) and `*_allow_html` (text only).
- Colours as CSS variables (`var(--info-color)`); use a preset name or `#rrggbb`.
- Of the entity indicators, the first four visible are shown in the original; here all up to eight candidates are
  drawn (two per row), so use `visibility_condition` sparingly on phones.
- The `url` action (plugins cannot open web pages).

## Permissions

- **The entities** in `entities[].entity`, `entities_inner[].entity`, `secondary_entity`, `tertiary_entity`.
- **Templates** written in the config (secondary, tertiary, colours, conditions, glow).
- **`light.toggle`, `switch.toggle`, `fan.toggle`, `input_boolean.toggle`, `cover.toggle`, `humidifier.toggle`** for `toggle` actions on those entities.
- **Services in the actions** of your config (`perform-action`), if you use them.
