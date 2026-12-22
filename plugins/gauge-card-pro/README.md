# Gauge Card Pro

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [gauge-card-pro](https://github.com/benjamin-dcs/gauge-card-pro) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [gauge-card-pro](https://github.com/benjamin-dcs/gauge-card-pro) (benjamin-dcs): the Home Assistant
gauge card with gradients, an inner gauge ("two gauges in one"), needles, min / max indicators, a setpoint, value texts,
two titles, left and right icon indicators, templates for most fields and climate or custom control features. It reads the
same Lovelace config (`type: custom:gauge-card-pro`), so an existing card works as is for the options marked "yes".

```yaml
type: custom:gauge-card-pro
entity: sensor.living_room_temperature
entity2: sensor.living_room_humidity
min: 10
max: 30
segments:
  - from: 10
    color: var(--blue-color)
  - from: 19
    color: var(--green-color)
  - from: 24
    color: var(--amber-color)
severity_color_mode: interpolation
inner:
  min: 0
  max: 100
titles:
  primary:
    value: "{{ 'Living room' }}"
```

The gauge is a half circle drawn from `Path` primitives in a 100-unit coordinate system (the ring from radius 32.5 to
47.5 like the original's shapes), scaled to the card width (`useLayout`, 120 to 320 pt). Gradients are drawn as colour
steps. Templates are rendered by Home Assistant (`useTemplate`, with `entity` and `entity2` as variables); the app allows
8 per card and this plugin renders the shallowest ones first.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `header` | | yes | |
| `entity`, `entity2`, `attribute` | | yes | |
| `layout` | `default` | yes | `equal` draws the inner ring as thick as the main one |
| `needle_style` | `default` | yes | `ha` draws a plain line needle |
| `min`, `max` | `0`, `100` | yes | Templates work |
| `value` | state of `entity` | yes | A number, or a template that renders a number |
| `needle`, `needle_color` | `false`, primary text | yes | `needle_color` may be a colour or `{ light, dark }` and a template |
| `segments` | | partly | `from` / `pos` (numbers or `"50%"`) with colours as hex, `rgb()`, CSS names, `var(--green-color)` and the other HA palette variables. A **template returning a list** works only if it renders JSON (`... \| tojson`): the SDK's `useTemplate` hands plugins the rendered result as text, so a list or dict the way HA returns it (not JSON) cannot be read |
| `severity_centered`, `severity_color_mode` | `false`, `basic` | yes | `basic`, `interpolation`, `gradient` |
| `gradient`, `gradient_background`, `gradient_resolution` | `false`, `false`, `auto` | yes | `auto`, `very_low`, `low`, `medium` or a number of steps |
| `marker` | `false` | yes | A dot at the end of the severity fill |
| `round` | `off` | partly | `off`, or round line ends: `full`, `medium` and `small` all draw the same round caps |
| `inner` (`mode`, `min`, `max`, `attribute`, `value`, `needle_color`, `segments`, `severity_*`, `gradient*`, `min_indicator`, `max_indicator`, `setpoint`, `round`) | | yes | `mode`: `severity`, `static`, `needle`, `on_main` |
| `min_indicator`, `max_indicator` | | partly | `type` `attribute` / `entity` / `number` / `template`, `color`, `opacity`, `label`, `label_color`, `precision`. Drawn as a tick across the ring: the original's indicator shapes (custom `shapes.*_indicator`) are not used |
| `setpoint` | | yes | Also on the inner gauge; `label`, `precision`, `color` |
| `titles.primary`, `titles.secondary` | | yes | `value`, `color`, `font_size` (px, scaled with the card) |
| `value_texts.primary`, `.secondary` | | yes | `value`, `color`, `unit_of_measurement`, `unit_before_value`, `font_size_reduction`, own tap / hold / double tap actions, `icon(mdi:...)` texts; the older top-level `primary`, `primary_unit`, `secondary`, `secondary_unit` too |
| `icons.left`, `icons.right` | | partly | `battery` (with `state`, `threshold`, `hide_label`), `hvac-mode`, `swing-mode`, own actions. `type: template` needs a template that renders a JSON object (`... \| tojson`) with `icon`, `color`, `label` |
| `hide_background` | `false` | no | The card's frame (background, border) belongs to the app; a plugin cannot hide it |
| `shapes` | | partly | `main_needle`, `main_setpoint_needle`, `inner_needle`, `inner_setpoint_needle` take SVG paths (M, L, H, V, C, Q, A, Z); the indicator shapes are ignored |
| `animation_speed` | `normal` | no | The app animates native shapes by itself |
| `entity_id` | | n/a | Ignored (the app updates the card when a read entity changes) |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, `none`, `none` | partly | `more-info`, `toggle`, `navigate`, `perform-action`, `none`; `url` and `assist` are not available |
| `feature_entity`, `features` | | yes | `overview` (page buttons), `adjust-temperature`, `climate-hvac-modes`, `climate-fan-modes`, `climate-preset-modes`, `climate-swing-modes` (a picker each, restricted to the listed modes), `custom` (up to 5 icon buttons with `action`, `entity`, `data`, `target.entity_id`, `active_state`, `attribute`, `active_operator`, `icon_color`, `page_icon`, `page_icon_color`) |
| CSS variables via card-mod | | no | A plugin has no CSS |
| `animation`, `translations` | | n/a | Texts follow the app's language (English, Hungarian) |

## Permissions

- The entities named in `entity`, `entity2`, indicators, icons, features and actions; templates (read access of the user).
- `climate.set_temperature`, `set_hvac_mode`, `set_fan_mode`, `set_preset_mode`, `set_swing_mode` for the features,
  `homeassistant.toggle` for the `toggle` action; the services of `custom` controls and `perform-action` come from the config.
