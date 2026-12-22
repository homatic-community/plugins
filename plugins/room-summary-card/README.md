# Room Summary Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [room-summary-card](https://github.com/homeassistant-extras/room-summary-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Room Summary Card](https://github.com/homeassistant-extras/room-summary-card) (Home Assistant Extras):
one card per area with the room icon (coloured by the main light), the averaged climate readings, entity icons, a
problem indicator, alarms and a background that lights up with the lights. The card is `custom:room-summary-card` and
reads the same Lovelace config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:room-summary-card
area: living_room
entities:
  - entity_id: light.living_room_lamp
    on_color: yellow
  - switch.living_room_fan
alarms:
  - entities: [binary_sensor.balcony_door]
    type: opening
features:
  - multi_light_background
  - show_entity_labels
```

Everything in the area is found through the app's area list (areas that hold at least one entity this card can read), so
an area appears only when the whole-home grants below let the card see some of its entities. Colours are `#hex`,
`rgb()`, the Home Assistant colour names and `var(--red-color)`-style references.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `area`, `area_name` | required | yes | `area` is the area id or its name; the name defaults to the area's name |
| `entity` | room light by name | yes | String or object (`entity_id`, `icon`, `on_color`, `off_color`, `thresholds`, `states`, actions); default `light.<area>_light` or `light.<area>` |
| `entities`, `entities.entity_id`, `entities.icon`, `entities.label`, `entities.attribute`, `entities.on_color`, `entities.off_color`, `entities.thresholds`, `entities.states`, `entities.tap_action`, `entities.hold_action`, `entities.double_tap_action` | fan and light | yes | At most 12 tiles. Defaults: tap `toggle`, hold `more-info`. `label` is plain text |
| `entities.badges` |  | partly | One badge per entity (`states`, `label`, `mode: show_always`); positions are not distinguished |
| `entities.features`, `features.use_entity_icon`, `features.show_state`, `features.hide_zero_attribute_domains` |  | yes | Entity pictures are shown by default like the original |
| `entities.styles`, `styles`, `sensors.styles`, `entities.thresholds.styles` |  | no | Plugins don't take CSS |
| `sensors`, `sensors.entity_id`, `sensors.icon`, `sensors.label`, `sensors.states`, `sensors.thresholds` | area sensors | yes | Strings or objects; `states` / `thresholds` change the icon, colour and label |
| `sensor_classes` | temperature, humidity, illuminance | yes | Averaged; `power`, `energy`, `current`, `gas`, `water`, `voltage` are totalled |
| `sensor_layout` | `default` | yes | `default`, `stacked`, `bottom` |
| `lights` | area lights | yes |  |
| `actions`, `actions.tap_action`, `actions.hold_action`, `actions.double_tap_action` |  | yes | Actions of the info area (name and statistics); `toggle` works on any readable entity |
| `background`, `background.image`, `background.image_entity`, `background.opacity`, `background.options` |  | partly | `/local/` images and image entities (the entity's picture), drawn as a banner above the card content instead of behind it; `disable` works; `icon_background`, `hide_icon_only` and `hide_gradient` are ignored. SDK gap: the area's own picture isn't readable, and remote image URLs aren't loaded |
| `alarms`, `alarms.entities`, `alarms.type`, `alarms.color`, `alarms.card_border_color`, `alarms.icon_color`, `alarms.state`, `alarms.threshold`, `alarms.attribute`, `alarms.operator`, `alarms.icon`, `alarms.full_card`, `alarms.tap_action` |  | yes | The first firing alarm in list order wins; presets `smoke`, `gas`, `water`, `occupancy`, `opening` |
| `alarms.conditions` |  | partly | Only `entity` + `state` conditions; Home Assistant visibility conditions (user, screen, time) aren't evaluated |
| `alarms.options`, `disabled_card_styles`, `disabled_card_styles_animation` |  | no | The border doesn't pulse |
| `features`, `features.hide_climate_label`, `features.hide_area_stats`, `features.hide_room_icon`, `features.hide_sensor_icons`, `features.hide_sensor_labels`, `features.exclude_default_entities`, `features.skip_climate_styles`, `features.skip_entity_styles`, `features.show_entity_labels`, `features.multi_light_background`, `features.ignore_entity`, `features.sticky_entities`, `features.full_card_actions` |  | yes |  |
| `features.skip_mold_styles` |  | no | There is no mold indicator to turn off |
| `features.slider`, `slider_style`, `slider.style`, `slider.hide_icon`, `slider.hide_when` |  | partly | A brightness slider for the first entity when it is a light (`light.turn_on` / `turn_off`); `hide_when` and the `bar` / `ha` thickness work, the other slider styles and the counter, number, media player and cover sliders are not available (their services can't be granted in the manifest) |
| `features.hide_hidden_entities` |  | no | SDK gap: the entity registry's hidden flag isn't readable |
| `thresholds`, `thresholds.temperature`, `thresholds.humidity`, `thresholds.entity_id`, `thresholds.value`, `thresholds.operator`, `thresholds.color` | `80` / `60` | yes | The averaged (or a named) sensor against a number or another entity; colours the card border. `value` as an entity id needs that entity named in the config |
| `thresholds.mold` |  | no | The animated mold indicator isn't drawn |
| `icon_opacity_preset` | `default` | yes | `default`, `medium`, `high_visibility` |
| `problem` |  | partly | `binary_sensor` entities of device class `problem` in the area are counted and shown as an icon and in the stats; labelled "problem" entities and `problem` options aren't supported (SDK gap: labels) |
| `Area statistics` | devices and entities | partly | Only the number of readable entities in the area; devices aren't readable (SDK gap) |
| `Jinja label templates` |  | partly | Plain text only; Jinja in labels isn't rendered in 0.1.0 |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- **Whole-home entity grants** (`entities.domains`, shown as its own consent line): all `light`, `fan`, `switch`,
  `sensor` and `binary_sensor` entities. The card finds a room's light, fan, temperature and humidity sensors and
  problem sensors by looking at what the area contains, so it has to see those domains. Sensitive domains (locks, covers,
  cameras, people, alarm panels) are not requested: name them in `entities` / `alarms` and they're simply unavailable.
- Entities named in the config (`entity`, `entities`, `sensors`, `lights`, `alarms`, thresholds, background).
- Services: `homeassistant.toggle` (the default tap action), `light.turn_on` and `light.turn_off` (the brightness slider), plus the services named in action configs (`servicesFromConfig`).
- No history, templates or storage.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
