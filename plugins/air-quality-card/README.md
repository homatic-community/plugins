# Air Quality Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [air-quality-card](https://github.com/KadenThomp36/air-quality-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [air-quality-card](https://github.com/KadenThomp36/air-quality-card) (Kaden Thompson): up to 19 kinds of air
sensors (CO, CO₂, particulates, formaldehyde, VOCs, NOx, NO₂, ozone, oxygen, propane, radon, noise, humidity,
temperature, pressure) with a colour-graded status, history graphs, an outdoor comparison and one plain-language
recommendation. It reads the same Lovelace config (`type: custom:air-quality-card`).

```yaml
type: custom:air-quality-card
name: Living Room
co2_entity: sensor.living_room_co2
pm25_entity: sensor.living_room_pm25
humidity_entity: sensor.living_room_humidity
temperature_entity: sensor.living_room_temperature
outdoor_pm25_entity: sensor.outdoor_pm25
display: expandable
hours_to_show: 24
pm25_thresholds: [3, 8, 15, 25]
recommendation_action:
  action: perform-action
  perform_action: fan.turn_on
  target:
    entity_id: fan.air_purifier
```

The graphs come from `useHistory` and are drawn by the app's native chart, with the tier boundaries as coloured lines.
The defaults follow WHO, US EPA, OSHA and EU guidance; every tier can be overridden with four ascending numbers
(`<metric>_thresholds`).

## Permissions

- Entities named in the config: every `<metric>_entity` and `outdoor_<metric>_entity`, `radon_longterm_entity`, `air_quality_entity` (the manifest scans the top-level config values, because there are more than 40 sensor options), and the targets of your actions.
- `history`: the graphs (the last `hours_to_show` hours of the sensors, at most 16 at a time).
- Services named in `tap_action`, `hold_action`, `double_tap_action` and `recommendation_action` (`perform_action` / `service`). `homeassistant.*` services (like `homeassistant.toggle`) are not available to plugins: use the domain's own service (`fan.toggle`, `switch.turn_on`).
- No storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `<metric>_entity` for `co`, `co2`, `pm25`, `pm10`, `pm1`, `pm4`, `pm03`, `hcho`, `tvoc`, `nox`, `no2`, `o3`, `o2`, `c3h8`, `radon`, `humidity`, `temperature`, `pressure`, `noise`; `radon_longterm_entity`; `air_quality_entity` | yes | At least one is required |
| `outdoor_<metric>_entity` | yes | Shown next to the indoor value and as a grey second line; outdoor PM2.5 and CO₂ flip ventilation advice to "Keep windows closed". Only outdoor sensors: outdoor-only mode, no recommendations |
| `name`, `display` (`full`, `compact`, `expandable`), `hours_to_show`, `y_scale`, `show_status_banner`, `compact_alerts`, `order` | yes | |
| `show_min_max`, `auto_expand` | no | No min/max markers; the expandable card doesn't expand by itself |
| `temperature_unit`, `temperature_decimals`, `radon_unit`, `tvoc_unit`, `nox_unit` | yes | |
| `<metric>_thresholds` (four ascending numbers) | yes | CO, HCHO, NO₂ and O₃ readings are converted between ppm, ppb, mg/m³ and µg/m³ only while you use the default thresholds, like the original |
| `air_quality_thresholds` | yes | Maps a numeric `air_quality_entity` onto the five tiers |
| `tap_action`, `hold_action`, `double_tap_action`, `recommendation_action` | yes | Tap on an expandable card expands it; tapping a graph does not open the history (no history sheet in the app) |
| `language` | partly | Follows the app: English and Hungarian (the original also ships other languages; they show English) |
| Hover and press-and-hold read-out of a graph point | no | |

An unavailable sensor shows "Unavailable" and is left out of the status and recommendations; it never counts as 0.
