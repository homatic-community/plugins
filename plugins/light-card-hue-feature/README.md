# Light Card Hue Feature

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [light-card-hue-feature](https://github.com/silvanocerza/light-card-hue-feature) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [light-card-hue-feature](https://github.com/silvanocerza/light-card-hue-feature) (Silvano Cerza): a
hue slider under a light tile.

```yaml
type: tile
entity: light.living_room
features:
  - type: custom:light-color-hue
```

The feature has no options. It is rendered under a tile with the tile's entity.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:light-color-hue` (declared as a feature type) |
| entity (from the tile) | required | yes | A `light` with colour mode `xy`, `rgb`, `rgbw` or `rgbww`. Like the original, a light that only offers `hs`, or any other entity, shows nothing |

How it works, like the original: the slider shows the hue (0-360) of `rgb_color` (0 when the light has none) on a
rainbow track; releasing it calls `light.turn_on` with the `rgb_color` of that hue at full saturation and brightness.
The slider is muted while the light is off; an unavailable light has no colour modes in its state and shows nothing, as in the original. The original's hidden handle for an
off light is not possible (no SDK option for it), and it sends values continuously while dragging; the plugin sends
once on release.

## Permissions

- The tile's entity (`entity`).
- `light.turn_on`.

## Original license

The original project is Apache-2.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
