# Modern Circular Gauge

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [modern-circular-gauge](https://github.com/selvalt7/modern-circular-gauge) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [modern-circular-gauge](https://github.com/selvalt7/modern-circular-gauge) (selvalt7): a modern look
at the Home Assistant gauge card with a secondary value under and a tertiary value above the state, inner gauges, color
segments (also as a gradient), a needle, timers, a small history graph and templates. It reads the same Lovelace config
(`type: custom:modern-circular-gauge`, and the badge `custom:modern-circular-gauge-badge`), so an existing card works as
is for the options marked "yes".

```yaml
type: custom:modern-circular-gauge
entity: sensor.room_temp
unit: °C
min: 10
max: 30
needle: true
segments:
  - from: 13
    color: [11, 182, 239]
  - from: 19
    color: [43, 255, 0]
  - from: 24
    color: [252, 161, 3]
secondary:
  entity: sensor.target_room_temp
  show_gauge: inner
  min: 10
  max: 30
```

The gauge is drawn from `Path` primitives in a 100-unit coordinate system (as the original's SVG), so everything scales
with the card width (`useLayout`, 100 to 320 pt); the values are `Text` primitives in the middle. A gradient is drawn as 24
colour steps. The card has no height of its own: the half gauge is shorter.

## Options

Options marked **template** may hold a Jinja template; the app renders at most 8 per card (shallowest option first).

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | | yes | `custom:modern-circular-gauge`, or `custom:modern-circular-gauge-badge` for the badge look |
| `entity` | required | partly | An entity id. A **templated** entity cannot be read: a plugin only reads entities named in its config |
| `attribute` | | yes | |
| `name` | entity name | partly | String (**template**). The name object (`type: entity / device / area / floor`) shows the entity name: device, area and floor names are not available to plugins |
| `icon`, `show_icon`, `icon_size`, `icon_vertical_position`, `icon_entity` | entity icon, `true`, `12`, 80 (62 for half) | yes | `icon` is a **template**. Sizes are percentages of the gauge |
| `show_entity_picture` | `false` | yes | The entity's picture, if it has one |
| `min`, `max` | `0`, `100` | yes | **template**. For a timer `max` defaults to its duration |
| `combine_gauges` | `false` | yes | Full gauge only: the ring is split in proportion to the primary and secondary values |
| `unit`, `unit_superscript`, `decimals`, `show_state`, `show_unit` | | yes | |
| `label`, `label_font_size` | | yes | **template**; shown under the state when `secondary.state_size` is `big` (as documented) |
| `header_position`, `show_header`, `header_font_size`, `header_offset` | `bottom`, `true`, `14`, `0` | yes | Font sizes (px in the original) scale with the card width |
| `show_graph`, `graph_hours_to_show`, `graph_points_per_hour`, `show_in_graph`, `adaptive_graph_range` | `false`, `24`, `2`, `true`, `false` | yes | A line chart of the recorded history above the state (needs the history permission); the y range is the gauge's min and max unless adaptive |
| `show_seconds`, `time_format` | `true`, `digital` | yes | For `timer` entities (counting down live), `timestamp` sensors (time until) and `duration` sensors; `digital`, `compact`, `minutes` |
| `state_format` | `default` | yes | `default`, `direction` (degrees to N, NNE, ...), `percentage` |
| `needle`, `needle_config` | `false` | partly | `type` `default` (a dot), `arrow`, `line`, `custom` (your path: M, L, H, V, C, Q, A, Z, absolute or relative), `rotate`, `border_width`, `scale` all work. `custom_path_style` (CSS) is ignored: the shape is drawn in the gauge colour with a border |
| `state_text` | | yes | **template** |
| `adaptive_icon_color`, `adaptive_state_color`, `adaptive_label_color` | `false` | yes | |
| `smooth_segments` | `false` | partly | With an adaptive foreground or background colour: a gradient in 24 steps instead of a continuous one |
| `start_from_zero`, `inverted_mode` | `false` | yes | |
| `state_font_size` | `24` | yes | px of a 200 pt wide card, scaled with the card; `state_font_family` has no equivalent (the SDK has no font families) |
| `gauge_type`, `rotate_gauge`, `gauge_radius` | `standard`, `false`, `47` | yes | |
| `gauge_background_style`, `gauge_foreground_style` | | yes | `width`, `color` (also `adaptive`), `opacity` |
| `segments` | | yes | `from`, `color` (`[r, g, b]`, hex, CSS names, `var(--success-color)` and similar), `label`; all **template**s |
| `secondary` | | yes | String text (**template**) or object: `entity`, `attribute`, `unit`, `unit_superscript`, `show_gauge` (`none`, `inner`, `outer` = a dot on the main gauge), `min`, `max`, `decimals`, `label`, `label_font_size`, `state_size`, `show_state`, `show_unit`, `show_in_graph`, `adaptive_graph_range`, `show_seconds`, `time_format`, `state_format`, `start_from_zero`, `inverted_mode`, `state_text`, `gauge_radius` (42), `gauge_background_style`, `gauge_foreground_style`, `needle`, `needle_config`, `adaptive_state_color`, `adaptive_label_color`, `smooth_segments`, `segments` |
| `tertiary` | | yes | The same for the value above the state (`gauge_radius` 37) |
| `state_font_family`, `secondary.state_font_family` | | no | No font families in the SDK |
| JavaScript templates `[[[ ... ]]]` | | no | A plugin cannot evaluate code from a config; the card shows a hint and uses the default of that option. Use Jinja |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info` | partly | `more-info`, `toggle`, `navigate`, `perform-action`, `none`; `url` and `assist` are not available |
| Badge: `entity`, `attribute`, `name`, `icon`, `show_entity_picture`, `min`, `max`, `unit`, `decimals`, `show_name`, `show_state`, `show_icon`, `show_unit`, `state_text`, `segments`, `needle`, `start_from_zero`, `inverted_mode`, gauge styles | | partly | Drawn as a chip with a ring, the icon, the state and optionally the name when used as a card. The app has no custom badge slot, so a real dashboard badge is not rendered by the plugin. The badge's `needle` and `time_format` options are accepted; the ring does not draw a needle |

## Permissions

- The entities of `entity`, `secondary.entity`, `tertiary.entity` and of tap actions.
- History (`show_graph` only), templates (Jinja options), `homeassistant.toggle` for the `toggle` action.
