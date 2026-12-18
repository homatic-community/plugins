# Slider Entity Row

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [slider-entity-row](https://github.com/thomasloven/lovelace-slider-entity-row) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [slider-entity-row](https://github.com/thomasloven/lovelace-slider-entity-row) (Thomas Lovén): a
row for an `entities` card with a slider. It reads the same Lovelace config, so an existing
`custom:slider-entity-row` works as is for the options marked "yes".

```yaml
type: entities
entities:
  - type: custom:slider-entity-row
    entity: light.kitchen_lights
    attribute: color_temp
    colorize: true
    toggle: true
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:slider-entity-row` (declared as a row type) |
| `entity` | required | yes | Domains: `light`, `media_player`, `climate`, `cover`, `fan`, `input_number` (mode `slider` only), `input_select`, `number`, `timer`, `humidifier`, `water_heater`. Garage, gate and door covers are sensitive entities: the manifest doesn't ask for them, so those show as not found |
| `min`, `max`, `step` | from the entity | yes | |
| `toggle` | `false` | yes | Switch for light, fan, humidifier; mute button for media players; open / stop / close buttons for covers. Other domains have none |
| `hide_state` | none | yes | `true` hides the value, `false` always shows it. Unset: the value is hidden when the card is narrow, like the original (width up to 335 pt, 180 pt for `full_row`; `useLayout`) |
| `hide_when_off` | `false` | yes | |
| `grow` | `false` | partly | The slider always takes the free width next to the name (a fixed slider width cut the value off on phones); `grow: true` also keeps the name on one line, so the slider gets more room |
| `full_row` | `false` | yes | No icon and name; the slider fills the row |
| `show_icon` | `false` | yes | Icon (not clickable) on a full row |
| `attribute` | domain default | yes | `light`: `brightness_pct`, `brightness`, `color_temp`, `hue`, `saturation`, `red`, `green`, `blue`, `effect`, `white`, `cold_white`, `warm_white`; `cover`: `position`, `tilt`. `color_temp_mired` was removed in the original too and shows its message |
| `colorize` | `false` | partly | Brightness, colour temperature, hue (the app's track presets) and red / green / blue / saturation (gradients). Exact colours of the current light state aren't drawn; the other attributes stay plain |
| `dir` | language | no | Right-to-left sliders; `Slider` has no direction option; SDK gap |
| `name`, `icon`, `image` | | yes | `image` only `/local/...` files |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, none, none | yes | On the icon and name: `more-info`, `toggle` (light, fan, humidifier), `perform-action` / `call-service`, `navigate`, `none`; `url` and `fire-dom-event` are not allowed in the app |
| `secondary_info` | none | yes | `entity-id`, `last-changed`, `last-updated`, `last-triggered`, `position`, `tilt-position`, `brightness` |
| `state_color` | `false` | yes | Colours the icon of an active entity |
| Other generic entity-row options (`format`, `tooltip`...) | | no | The row is drawn by this card; only the options above exist |

The row is drawn by the plugin (icon, name, secondary info, slider, value and toggle), because the app can't put a slider into one of its own rows.

The slider sends its value when released; while dragging, the value shown follows the finger.

## Permissions

- The entity named in `entity` (read) and in `tap_action.entity`.
- Services of the domains above: `light.turn_on` / `turn_off` / `toggle`, `fan.set_percentage` / `turn_on` /
  `turn_off` / `toggle`, `humidifier.set_humidity` / `turn_on` / `turn_off` / `toggle`, `climate.set_temperature`,
  `water_heater.set_temperature`, `cover.set_cover_position` / `set_cover_tilt_position` / `open_cover` /
  `close_cover` / `stop_cover`, `media_player.volume_set` / `volume_mute`, `input_number.set_value`,
  `input_select.select_option`, `number.set_value`, `timer.start` / `finish`.
- Services named in `tap_action` (`servicesFromConfig`).

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
