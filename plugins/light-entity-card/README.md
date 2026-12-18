# Light Entity Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [light-entity-card](https://github.com/ljmerza/light-entity-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [light-entity-card](https://github.com/ljmerza/light-entity-card) (Leonardo Merza): control a light
or switch with a toggle, brightness, colour temperature, white, speed and intensity sliders, a colour control and an
effect list. It reads the same Lovelace config, so an existing `custom:light-entity-card` works as is for the
options marked "yes".

```yaml
type: custom:light-entity-card
entity: light.downstairs
effects_list:
  - effect1
  - effect2
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:light-entity-card` |
| `entity` | required | partly | A `light` or `switch`. Legacy `group` entities are not available: they need `homeassistant.turn_on`, which apps never grant to plugins |
| `shorten_cards` | `false` | yes | Tighter spacing |
| `consolidate_entities` | `false` | partly | Shows the entity itself (without it the original lists the members of a group; group members aren't readable, so the entity itself is shown either way). SDK gap: members of a group entity |
| `persist_features` | `false` | yes | Controls stay when the light is off |
| `effects_list` | `true` | yes | `false` hides it, a list of effects, or an `input_select` entity id (named in the config, so it is readable) |
| `header` | entity name | partly | A string, or structured parts: `text` and `entity` parts, `area` and `floor` from the entity's area (`useAreas`); `device` parts are dropped |
| `hide_header` | `false` | yes | Hides the name and the toggle |
| `show_header_icon` | `false` | yes | |
| `brightness`, `color_temp`, `white_value`, `warm_white_value`, `speed`, `intensity` | `true` | yes | Which controls the entity gets follows the original (supported features and colour modes; WLED `speed` / `intensity` attributes) |
| `color_picker` | `true` | partly | The colour wheel is replaced by a hue slider and a saturation slider (same `hs_color` call). SDK gap: a colour wheel primitive |
| `color_temp_in_kelvin` | `false` | yes | The slider and its label are in kelvin |
| `force_features` | `false` | yes | |
| `full_width_sliders` | `false` | yes | Sliders always take the full width |
| `brightness_icon`, `white_icon`, `warm_white_icon`, `temperature_icon`, `speed_icon`, `intensity_icon` | the original's | yes | With or without the `mdi:` prefix |
| `show_slider_percent`, `show_brightness_percent`, `show_color_temp_percent` | `false` | yes | |
| `transition` | `0` | yes | Seconds, added to light calls |
| `child_card` | `false` | no | Removes the card padding; the card frame belongs to the app |
| `group` | `false` | yes | The old name of `shorten_cards` |
| `style` / card-mod | | no | No CSS |

The effect list is a native menu picker (at most 50 effects), the sliders are native sliders, and a value is sent
when the slider is released (the original sends on `change` too).

## Permissions

- The entity named in `entity`, and the `input_select` named in `effects_list`.
- Services: `light.turn_on`, `light.turn_off`, `switch.turn_on`, `switch.turn_off`.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
