# Minimalistic Area Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [homeassistant-minimalistic-area-card](https://github.com/junalmeida/homeassistant-minimalistic-area-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Minimalistic Area Card](https://github.com/junalmeida/homeassistant-minimalistic-area-card) (junalmeida):
a small control panel on a picture or colour background. Lights, switches and fans are icons you tap to toggle, numeric
sensors show their value, binary sensors only their icon. The card is `custom:minimalistic-area-card` and reads the
same Lovelace config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:minimalistic-area-card
title: Living Room
image: /local/img/living-room.jpg
darken_image: true
entities:
  - light.living_room_lamp
  - switch.fireplace
  - entity: cover.window
    icon: mdi:blinds
  - sensor.hallway_temperature
tap_action:
  action: navigate
  navigation_path: /lovelace/living-room
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `title` | area name | yes |  |
| `image` | area picture | partly | `/local/...` files only; absolute URLs aren't loaded (SDK gap) and the area's own picture isn't readable (SDK gap) |
| `area` |  | yes | Area id or name; entities are the area's readable entities when `entities` is omitted (at most 16) |
| `background_color` |  | yes | A colour name, `#hex` or `rgba()` for when there is no image |
| `camera_image`, `camera_view` |  | no | Cameras are a sensitive domain the card doesn't request; no camera background |
| `shadow` | `false` | partly | A dark disc behind the icons instead of a drop shadow |
| `hide_unavailable` | `false` | yes | Unavailable entities show a warning icon otherwise |
| `state_color` | `true` | yes | Card wide and per entity |
| `darken_image` | `false` | yes | Card wide or on any entity, like the original |
| `tap_action`, `hold_action`, `double_tap_action` | none, `more-info`, none | partly | `more-info`, `perform-action` / `call-service`, `navigate`, `none`; `toggle` works on any readable entity; `url` is never allowed |
| `entities` | area entities | yes | Entity ids or objects |
| `entities.entity`, `entities.icon`, `entities.state_color`, `entities.shadow`, `entities.darken_image`, `entities.show_state`, `entities.attribute`, `entities.prefix`, `entities.suffix`, `entities.tap_action`, `entities.hold_action`, `entities.double_tap_action` |  | yes | Sensors and attribute entities show their value under the icon; tap toggles lights, switches, fans, input booleans and humidifiers and opens more-info for the rest (`force_dialog` always opens more-info) |
| `force_dialog` | `false` | yes |  |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- **Whole-home entity grants** (`entities.domains`, shown as its own consent line): all `light`, `switch`, `fan`, `sensor`,
  `binary_sensor`, `input_boolean`, `humidifier` and `media_player` entities. They are only used when you give an `area`
  and leave `entities` out: the card then lists the area's entities, which means it has to be able to see them. With an
  explicit `entities` list nothing beyond the entities you name is read (the grants are still part of the manifest).
  Sensitive domains (covers, locks, cameras) are not granted: name them in `entities`.
- Service `homeassistant.toggle` (the default tap action on lights, switches, fans, input booleans and humidifiers) plus the services named in action configs (`servicesFromConfig`).
- No history, templates or storage.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
