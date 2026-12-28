# Room Climate Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [room-climate-card](https://github.com/hyperfelixations/room-climate-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [room-climate-card](https://github.com/hyperfelixations/room-climate-card) (hyperfelixations): the climate of one
room or of your whole home as a large value, a scale with comfort and optimal bands, a daily minimum/maximum, and room
chips. It reads the same Lovelace config (`type: custom:room-climate-card`).

```yaml
type: custom:room-climate-card
entity: sensor.house_temperature
range_entity: sensor.house_temperature_today
trend_entity: sensor.house_temperature_rate
rooms:
  - name: Kitchen
    short: KI
    entity: sensor.kitchen_temperature
  - name: Bedroom
    short: BE
    entity: sensor.bedroom_temperature
classification: outdoor
palette: vivid
views: [range, scale, extremes]
rotation_seconds: 10
```

The measurement is picked from the sensors' `device_class` (temperature, humidity, carbon dioxide, PM1, PM2.5, PM4,
PM10, carbon monoxide). With several views the card rotates between them and can be swiped.

## Permissions

- Entities named in the config: `entity`, `range_entity`, `trend_entity`, `rooms[].entity` and the targets of your actions.
- Services named in `tap_action` / `hold_action` (card level and per room); the default is the more-info sheet.
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `rooms[]` (`entity`, `name`, `short`, `tap_action`, `hold_action`), `range_entity`, `trend_entity` | yes | The large value is the main sensor, else the average of the rooms |
| `classification` | partly | The built-in profiles: `indoor` (default), `outdoor`, `fridge`, `freezer` (also as `{profile: ..}`). `source`/`custom` profiles with own bands are not supported; the entity-attribute classification isn't read |
| `palette` | partly | `pastel` (default), `vivid` or a single CSS colour. Custom palettes and ramps are not supported |
| `title`, `subtitle`, `entity_label`, `icon`, `decimals`, `language` | yes | `language` supports English and Hungarian; other languages show English |
| `show` (`icon`, `title`, `subtitle`, `entity_label`, `pill`, `panel`, `rooms`, `unavailable_rooms`, `accent_line`) | yes | `warnings` is ignored |
| `room_sort`, `room_label`, `room_columns` | yes | `room_rows` is ignored |
| `size` | partly | `small`, `medium`, `large` or a factor scale the large value |
| `accent_line`, `auto_slide`, `swipe`, `rotation_seconds`, `start_view`, `views` | yes | Views: `range`, `range_scale`, `scale`, `extremes`. Per-view `options` and `slide_seconds` are ignored; the scale shows the lowest, current and highest values |
| `number_format`, `time_format`, `time_zone` | no | The app's formats are used |
| `tap_action`, `hold_action` | yes | Default `more-info` |

Without a usable value the card says so.
