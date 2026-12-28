# Andy Temperature Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [andy-temperature-card](https://github.com/maglerod/andy-temperature-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [andy-temperature-card](https://github.com/maglerod/andy-temperature-card) (maglerod, no longer maintained
upstream): a thermometer for any numeric sensor, with interval colours, optional Min/Avg/Max statistics and a history
graph. It reads the same Lovelace config (`type: custom:andy-temperature-card`), one thermometer or several columns.

```yaml
type: custom:andy-temperature-card
name: Living room
entity: sensor.living_room_temperature
min: -20
max: 40
decimals: 1
value_position: top_right
show_scale: true
show_stats: true
stats_hours: 24
show_graph: true
extra_entity_1: sensor.living_room_humidity
extra_label_1: Humidity
intervals:
  - { to: 0, color: '#2b6cff' }
  - { to: 20, color: '#22c55e' }
  - { to: 30, color: '#f59e0b' }
  - { to: 100, color: '#ef4444', gradient: { enabled: true, from: '#f59e0b', to: '#ef4444' } }
```

```yaml
type: custom:andy-temperature-card
columns:
  - { entity: sensor.indoor, name: Indoor }
  - { entity: sensor.outdoor, name: Outdoor, min: -30 }
graph_mode: shared
show_shared_graph: true
shared_graph_hours: 24
```

The thermometer is drawn with vector shapes: a tube and bulb, filled to the value in the colour of the matching interval.
Statistics and graph come from `useHistory`.

## Permissions

- Entities named in the config: `entity`, `extra_entity_1`..`3` and the same inside `columns`.
- `history`: the Min/Avg/Max statistics and the graphs (only when you switch them on).
- Services named in a `tap_action` (the default tap opens more-info).
- No storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `name`, `min`, `max`, `unit`, `decimals`, `card_scale`, `orientation` | yes | `card_scale` scales vertical thermometers |
| `value_position` (`top_left/center/right`, `bottom_*`, `inside`), `value_font_size`, `name_position`, `name_font_size` | yes | `value_position_offset_x/y` are ignored |
| `intervals` (`to`, `color`, `outline`, `value_color`, `gradient`) | yes | `neon`, `liquid_effect_override` are ignored |
| `glass`, `show_scale` (`scale_markers`) | yes | The scale shows min, middle and max |
| `show_stats`, `stats_hours`, `stats_period` (`hours`, `today`, `yesterday`, `7d`, `30d`) | yes | |
| `show_graph`, `graph_hours`, `graph_period`, `graph_height`, `graph_max_points`, `graph_line_width` | yes | `graph_show_time` is ignored |
| `extra_entity_1..3` with `_icon_`, `_label_`, `_position_` (`right`, `below`), `_background_` | yes | `extra_offset_*` are ignored |
| `columns`, `compact_columns`, `column_min_width`, `title` | yes | Up to 6 columns; columns that don't fit wrap to the next row |
| `graph_mode: shared`, `show_shared_graph`, `show_shared_stats`, `shared_*` | partly | One chart with a line per column; shared statistics are over all columns |
| `symbol_variant` (board), `symbol_style`, `liquid_effect`, `board_*`, `scale_color_mode`, `resize_card_on_neon` | no | Only the classic thermometer is drawn; no liquid animations |
| `tap_action` | yes | Default `more-info` |

A missing entity shows a message; an unavailable sensor shows an empty thermometer and the word Unavailable.
