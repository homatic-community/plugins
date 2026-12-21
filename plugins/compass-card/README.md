# Compass Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [compass-card](https://github.com/tomvanswam/compass-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [compass-card](https://github.com/tomvanswam/compass-card) (Tom van Swam): a compass circle with
one or more indicators that point where a sensor says (wind direction, the sun's azimuth, a friend's bearing), the
direction as text and any number of value sensors in the middle. It reads the same Lovelace config
(`type: custom:compass-card`), so an existing card works as is for the options marked "yes".

```yaml
type: custom:compass-card
header:
  title:
    value: Wind
indicator_sensors:
  - sensor: sensor.wind_direction
    indicator:
      image: arrow_inward
value_sensors:
  - sensor: sensor.wind_speed
    decimals: 1
compass:
  north:
    show: true
  ticks:
    show: true
```

The dial is drawn from `Path` primitives in one coordinate system (the circle has radius 62, an indicator sits at
radius 70 by default), so it scales with the card width (`useLayout`, at most 300 pt) and widens its drawing area
automatically when an indicator is configured further out. Texts in the middle are `Text` primitives.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:compass-card` |
| `indicator_sensors` | required | yes | 1 to 10 entries (more are ignored). An entry without `sensor` is dropped |
| `indicator_sensors[].sensor`, `.attribute` | | yes | The direction: degrees (any number, wrapped to 0 to 360) or a wind-rose abbreviation (`NNE`, or the card language's own such as `ÉÉK`) |
| `indicator_sensors[].decimals`, `.units` | `0`, the entity's unit | yes | `units` wins; an attribute has no unit by default |
| `indicator_sensors[].indicator.image` | `arrow_outward` | partly | `arrow_outward`, `arrow_inward`, `circle`, any `mdi:` icon and `/local/...` images work. An `http(s)://` image can't be loaded by a plugin (the host only loads `/local/` files and entity pictures): it is drawn as a circle |
| `indicator_sensors[].indicator.color`, `.opacity`, `.radius`, `.size` | `accent`, `1`, `70`, `19` | yes | `size` only applies to icons and images, as in the original. Icons and images are placed at the direction but not rotated |
| `indicator_sensors[].indicator.show` | `true` | yes | |
| `indicator_sensors[].state_value`, `.state_units`, `.state_abbreviation` | shown | yes | `color`, `show`, `dynamic_style` |
| `indicator_sensors[].tap_action` | | yes | See below |
| `value_sensors` (`sensor`, `attribute`, `decimals`, `units`, `state_value`, `state_units`, `tap_action`) | | yes | Up to 12 |
| `header.title`, `header.icon` | | yes | `value` (the icon is an `mdi:` name), `color`, `show`, `dynamic_style` |
| `compass.circle.show`, `.color`, `.stroke_width` | `true`, `primary`, `2` | yes | |
| `compass.circle.background_image`, `.background_opacity` | | partly | Only `/local/...` paths (the host cannot load `http(s)` URLs). The image does not turn with the north offset (no image rotation in the SDK), so `offset_background` is accepted but has no effect |
| `compass.circle.dynamic_style` | | yes | Also `background_image` bands (`/local/` only) |
| `compass.ticks` (`show`, `color`, `radius`, `step`, `dynamic_style`) | hidden, `secondary`, `62`, `15` | yes | Drawn as a dashed ring, so it stays one `Path` even at step 1 |
| `compass.north` (`show`, `color`, `offset`, `dynamic_style`) | hidden | yes | `offset` (0 to 360) turns the whole dial, indicators included, so it reads as a relative north |
| `compass.east`, `.south`, `.west` | hidden | yes | `show`, `color`, `dynamic_style` |
| `compass.scale` | `0` (fit) | partly | The original zooms by a factor; here a value from 5 to 100 draws the compass at that percentage of the card width. The auto fit is the same idea as the original |
| `language` | the app's language | partly | The 16 direction abbreviations for `en`, `nl`, `de`, `hu`, `fr`, `es`, `it`, `pt`, `da`, `no`, `sv`, `pl`, `cz`, `sk`, `sl`, `ru`; other languages of the original (`bg`, `ca`, `is`, `sr`, `tw`, `uk`) fall back to English |
| `unknown_direction` | `north` | yes | `north`, `last` (kept while the card is shown), `hide` |
| `tap_action` | `more-info` of the first indicator | partly | `more-info`, `navigate`, `perform-action` / `call-service`, `toggle` and `none` work (also per sensor). `url` shows a message: plugins can't open links. `assist` is not available |
| `dynamic_style` (`sensor`, `attribute`, `bands[]` with `from_value`, `unknown`) | | yes | An object or a list; `color`, `show`, `image`, `size`, `radius`, `opacity`, `background_image`. A style on an indicator or value part follows that sensor, header and compass follow the first value sensor (else the first indicator) |
| `debug`, `test_gui` | | n/a | Accepted and ignored (there is no console to log to) |

A `color` can be a theme token (`primary`, `accent`, ...), `#rgb`, `#rrggbb`, `rgb(...)` or one of the common CSS
names; theme variables are mapped for `--primary-color`, `--primary-text-color` and `--secondary-text-color`, other
values are ignored.

## Permissions

- Entities named in `indicator_sensors`, `value_sensors`, the dynamic styles and the tap actions.
- `homeassistant.toggle`, for the `toggle` tap action only. Services of `perform-action` / `call-service` come from
  the config (`servicesFromConfig`).
