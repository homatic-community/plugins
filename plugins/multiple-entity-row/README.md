# Multiple Entity Row

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [multiple-entity-row](https://github.com/benct/lovelace-multiple-entity-row) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [multiple-entity-row](https://github.com/benct/lovelace-multiple-entity-row) (Ben Tomlin): an
entities-card row that shows several entity states and attributes. It reads the same Lovelace config, so an existing
`custom:multiple-entity-row` works as is for the options marked "yes".

```yaml
type: entities
entities:
  - type: custom:multiple-entity-row
    entity: sensor.bedroom_temperature
    name: Bedroom
    secondary_info: last-changed
    entities:
      - sensor.bedroom_min_temp
      - entity: sensor.bedroom_max_temp
        name: Max
        format: precision0
```

## Options (the row)

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:multiple-entity-row` (declared as a row type) |
| `entity` | required | yes | |
| `attribute` | | yes | Also `last-changed` and `last-updated` |
| `name` | entity name | yes | String, `false`, or a list of `text` / `entity` parts of the structured form (`device` and `area` parts are left out: the card can't read devices and areas) |
| `unit` | `unit_of_measurement` | yes | String, or `false` |
| `icon` | entity icon | yes | |
| `icon_color` | | yes | Hex, `rgb()`, Home Assistant theme colour names (`red`, `deep-purple`...); `var()` and other CSS values are ignored |
| `name_gap` | `16px` | yes | Points (`8`, `8px`) |
| `state_icon` | | yes | State to icon map |
| `image` | | partly | Only `/local/...` files (what `Image` can load); other URLs: no |
| `toggle` | `false` | yes | For light, switch, input_boolean, fan, automation, humidifier, media_player, remote; other domains show the state |
| `show_state` | `true` | yes | |
| `show_state_first` | `false` | yes | |
| `state_header` | | yes | |
| `color` | `state` | yes | `state` (accent when active), `none`, theme colour names, hex |
| `state_color` | | yes | State to colour map; the boolean form too (`false` = `none`) |
| `column` | `false` | yes | |
| `wrap` | `false` | partly | Values that don't fit the card's width (estimated at about 72 pt each beside a 150 pt icon and name) go on further lines; the estimate follows the card width (`useLayout`), not real text widths |
| `align` | `center` | yes | `top`, `center`, `bottom` |
| `reserve_header` | `true` | no | The headers are separate lines per value, no alignment grid; no counterpart |
| `default` | | yes | |
| `hide_unavailable` | `false` | yes | Also hides when the attribute is missing |
| `hide_if` | | yes | Value, list of values, `above`, `below`, `value`, `entity`, `attribute`, `template` (rendered by Home Assistant; hides when it says true), or a Jinja string |
| `styles` | | no | CSS; the app has no CSS |
| `format` | | yes | See the formats below, also combined with commas |
| `template`, `vars` and Jinja templates | | partly | Rendered by Home Assistant, live (`useTemplate`), in `name`, `icon`, `icon_color`, `color`, `template`, `hide_if`, `hide_if.template` and `secondary_info` (text and object), on the row, the entity objects and the secondary info; `vars` and `entity` are passed in. Only the first 8 templates of a row are rendered (the app's limit per card), the rest are flagged. Templates inside actions and `styles` values aren't rendered |
| `entities` | | yes | Entity ids or objects; at most 12 |
| `secondary_info` | | yes | Text, the Home Assistant keywords (`entity-id`, `last-changed`, `last-updated`, `last-triggered`, `position`, `tilt-position`, `brightness`) or an object (`entity`, `attribute`, `name`, `unit`, `hide_unavailable`, `hide_if`, `format`); `styles`, `template`, `vars` as above |
| `tap_action` | `more-info` | yes | `more-info`, `toggle`, `perform-action` / `call-service`, `navigate`, `none`; `url` and `fire-dom-event` are not allowed in the app |
| `hold_action` | | yes | Long press; without it a long press runs the tap action, like Home Assistant's rows |
| `double_tap_action` | | partly | As `tap_action`, but the services it names aren't allowed (a manifest can name at most 8 config keys for services) |
| `confirmation`, `haptic` in actions | | partly | `confirmation` is shown by the app; `haptic` is ignored (no haptics) |

## Options (an entity object under `entities`)

`entity`, `attribute`, `name` (`false` hides the header), `unit`, `toggle`, `icon` (`true` or an icon: shows an
icon instead of the value), `color`, `state_color`, `icon_color`, `state_icon`, `default`, `hide_unavailable`,
`hide_if`, `format`, `tap_action`, `hold_action` and `double_tap_action` work like on the row. `styles`,
`template` and `vars` don't (CSS and templates, see above). An entity id that doesn't exist shows a warning icon
(or its `default`). A `timer` shows its remaining time (`mm:ss`, `mm:ss (Paused)` when paused).

## Formats

`relative`, `total`, `date`, `time`, `datetime`, `brightness`, `percent`, `duration`, `duration-m`, `duration-h`,
`invert`, `kilo`, `mega`, `milli` (also `kilo3`...), `position`, `precision0` to `precision9`,
`celsius_to_fahrenheit`, `fahrenheit_to_celsius`, `upper`, `lower`, `capitalize`, `title`; numeric formats can be
combined (`invert, precision3`). Digit-suffixed `precision5` etc. are limited to 0-9 like the original.

Not matched: Home Assistant's own number and unit formatting (display precision, locale, currency styling): states
are shown as Home Assistant sends them, with the unit.

## Permissions

- The entities named at `entity`, `entities[]` and their `entity`, `secondary_info.entity`, `hide_if.entity` and the
  `entity` of actions (read).
- `light.toggle`, `switch.toggle`, `input_boolean.toggle`, `fan.toggle`, `automation.toggle`, `humidifier.toggle`,
  `media_player.toggle`, `remote.toggle` for switches and `toggle` actions.
- Services named in `tap_action` / `hold_action` of the row and of the entity objects (`servicesFromConfig`).
- Templates written in the config.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
