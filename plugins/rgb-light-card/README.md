# RGB Light Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [rgb-light-card](https://github.com/bokub/rgb-light-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [rgb-light-card](https://github.com/bokub/rgb-light-card) (Boris K): a row of colour circles; a tap
sets a light to that colour (`light.turn_on` with everything you wrote in the colour) or runs an action. It reads the
same Lovelace config, so an existing `custom:rgb-light-card` works as is for the options marked "yes". It works as a
card, as an entities-card row and, as `custom:rgb-light-card-feature`, as a tile feature.

```yaml
type: entities
entities:
  - entity: light.example_light
  - type: custom:rgb-light-card
    entity: light.example_light
    colors:
      - rgb_color: [255, 127, 255]
        brightness: 220
        transition: 1
      - hs_color: [60, 30]
        icon_color: "#fff8b0"
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:rgb-light-card` (card and entities row) or `custom:rgb-light-card-feature` (tile feature) |
| `entity` | | yes | Must be a light; optional when every colour has an `entity_id`. In a tile feature it is the tile's entity |
| `colors` | required | yes | A list; an invalid config shows the original's messages |
| `justify` | `left` | yes | `left`, `right`, `center`, `between`, `around`. Circles wrap into rows by the card width |
| `size` | `32` | partly | Circle diameter in points, 16-48 (the rounded shape is limited to a 24 pt corner radius) |
| `label_size` | `12` | yes | |
| `hide_when_off` | `false` | yes | Hides the circles while the entity is `off` or `unavailable` |
| `colors[].rgb_color`, `hs_color`, `brightness`, `transition`... | | yes | Every key except `icon_color`, `type`, `label` and `entity_id` is sent as `light.turn_on` data. Values with templates are refused by the app |
| `colors[].icon_color` | derived from the colour | partly | Hex, `rgb()`, `hsl()` and CSS colour names (the common ones). A gradient shows its first colour; images are not possible (`Image` only draws entity pictures and `/local/` files, not inside a circle). SDK gap: gradient / image fills |
| `colors[].label` | | partly | Plain text; HTML tags are removed (no bold or coloured spans) |
| `colors[].entity_id` | the card's `entity` | yes | |
| `colors[].type` | `light` | yes | `light` or `action` (old `call-service` too) |
| `colors[].action`, `colors[].data` | | partly | Any `domain.service` named in the config with its `data`, targeting entities named in `data.entity_id`. The app never grants `script.turn_on`, `notify.*` and other dangerous services from a config, so the original's script and notification examples don't work (a scene does). Old `service` / `service_data` keys work |
| Haptic feedback | on | no | Plugins have no haptics API. SDK gap |

## Permissions

- The entity named in `entity`, `colors[].entity_id` and `colors[].data.entity_id`.
- `light.turn_on`.
- Services named in `colors[].action` (or the old `service`), within what the app allows from a config.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
