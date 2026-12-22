# Entity Progress Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-entity-progress-card](https://github.com/francois-le-ko4la/lovelace-entity-progress-card) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [Entity Progress Card](https://github.com/francois-le-ko4la/lovelace-entity-progress-card)
(francois-le-ko4la): a progress bar for an entity with name, icon, value, colour themes and zones, watermarks, alerts,
trend and peak markers and templates. The original comes in seven variants; this plugin registers all of them:

| Variant | Type | Registered as |
| --- | --- | --- |
| Card | `custom:entity-progress-card` | card |
| Template card | `custom:entity-progress-card-template` | card |
| Badge | `custom:entity-progress-badge` | card (drawn as a chip: the app has no custom badge slot) |
| Badge template | `custom:entity-progress-badge-template` | card (a chip) |
| Tile feature | `custom:entity-progress-feature` | tile feature |
| Multi-card | `custom:entity-progress-multi-card` | card |
| Multi-feature | `custom:entity-progress-multi-feature` | tile feature |

```yaml
type: custom:entity-progress-card
entity: sensor.phone_battery_level
name: Phone
theme: critical_when_low
bar_color_mode: segment
watermark: { low: 20, high: 80 }
```

The bars are `Path` strokes, so every bar style scales with the card width (`useLayout`). Themes are the original's colour
zones (Theme Guide); real-unit themes (`temperature`, `voc`, `pm25`) use the value, the others the percentage.

## Options

"All" means the variants that accept the option in the original's option map.

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `attribute`, `name`, `icon`, `unit`, `decimal` | yes | A theme's icon wins over `icon`, as documented |
| Default percentages | yes | `light` (brightness), `cover` (position), `fan` (percentage), `timer` (time left), `counter` / `number` / `input_number` (own range), numbers with `min_value` / `max_value` |
| `min_value`, `max_value` | yes | A number, `{ entity, attribute }` or `{ jinja }` |
| `center_zero`, `reverse`, `bar_orientation` | partly | `rtl` and `down` flip the bar, `center_zero` fills from the middle, `reverse` flips the fill. `up` and `down` (an upright bar) are drawn horizontally |
| `theme` | yes | All 12: `battery_adaptive` (as `critical_when_low`: the charging half needs a charger sensor), `critical_when_low`, `optimal_when_low`, `critical_when_high`, `optimal_when_high`, `critical_when_extreme`, `critical_when_extreme_center`, `light`, `temperature`, `humidity`, `voc`, `pm25` |
| `custom_theme` | yes | `min`, `max`, `color`, `bar_color`, `icon_color` (the bar colour wins for the bar), `icon` |
| `color`, `bar_color` | yes | HA colour names, hex, `rgb()`; theme variables map to the app's tokens |
| `bar_color_mode` | yes | `auto`, `segment`, `rainbow`, `rainbow_full`, `segment_full` (a marker shows the value in the full modes; blends are 6 to 8 steps) |
| `bar_size` | yes | `xsmall` to `xlarge` |
| `bar_segments` | yes | Cells for the track and fill |
| `bar_position` | partly | Only `default` and `below` (the bar under the header); `top`, `bottom`, `overlay` and `background` are drawn as `default` |
| `bar_effect`, `text_effect`, `icon_animation`, `bar_ring`, `status_label`, `badge_color`, `badge_icon`, `custom_theme` CSS variables, `density`, `frameless`, `marginless`, `min_width`, `height`, `bar_max_width`, `force_circular_background`, `content_order`, `reverse_secondary_info_row`, `bar_aligned`, `bar_single_line`, `rows` (multi) | no | Visual effects (shimmer, glass, water, rainbow animation), CSS and sizing options have no SDK equivalent: no animations, no CSS variables; the card chrome belongs to the app |
| `bar_scale`, `interpolate`, `bar_stack` | no | Not implemented (a non-linear scale, colour interpolation of the plain bar and stacked entities) |
| `hide` | yes | A list or a comma separated string: `icon`, `name`, `value`, `unit`, `secondary_info`, `progress_bar`, `shape`, `state_content`; a Jinja `hide` is not evaluated |
| `layout` | partly | `horizontal`, `vertical` |
| `state_content` | partly | `state`, attributes, `last_changed`, `last_updated` (as 5m, 2h); `device_name` and `area_name` are not available to a plugin |
| `custom_info`, `name_info`, `info` | partly | `custom_info` text is shown with the secondary info; `name_info` is not shown |
| `value_compact`, `value_sign`, `unit_position`, `unit_spacing`, `multiline` | yes | |
| `watermark` | partly | `low` and `high` (number or `{ value }`, `false` to hide), `color`, `opacity`, `line_size`: drawn as thin lines; the types `blended`, `area`, `striped`, `triangle`, `round` are all lines |
| `alert_when` | partly | `above`, `below` (number, entity), `color`, `highlight`: `border` (default), `background`, `label`. `animation` (glow, pulse) and `jinja` triggers are not supported |
| `trend_indicator`, `peak_marker` | partly | An arrow from the entity history (needs the history permission) and ticks for the lowest, highest and average value; `window`, `threshold`, `basis` (`average`, `start`) work, the marker `type`, colours and `opacity` do not |
| `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action`, `icon_double_tap_action` | partly | `more-info` (default), `toggle`, `navigate`, `perform-action`, `none`; `url` and `assist` are not available |
| Template variants: `percent`, `secondary`, `name`, `icon`, `color`, `bar_color`, `badge_*`, `alert_when.jinja`, `hide`, `fast_refresh` | partly | Any option holding a Jinja template is rendered by Home Assistant (8 per card, shallowest first); `percent` gives the percentage (0 to 100). A templated `entity` list, `hide` or `alert_when.jinja` is not evaluated; `fast_refresh` is not needed |
| Multi-card / multi-feature: `entities` (strings or maps with row options) | yes | Up to 16 rows; row options override the card's; the multi-feature hides icon and name by default |
| Visual editor, 42 languages, the card picker suggestions | n/a | Texts follow the app (English, Hungarian) |

## Permissions

- The entities of the config (including `min_value` / `max_value` / `alert_when` entities).
- History (for `trend_indicator` and `peak_marker`), templates (Jinja options), `homeassistant.toggle` for the `toggle` action.
