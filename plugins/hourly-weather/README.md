# Hourly Weather

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-hourly-weather](https://github.com/decompil3d/lovelace-hourly-weather) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lovelace-hourly-weather](https://github.com/decompil3d/lovelace-hourly-weather) (Jonathan Keslin), card
type `custom:hourly-weather`: the coming weather as a coloured bar of condition spans, with hour, temperature, wind,
precipitation and date labels under it.

```yaml
type: custom:hourly-weather
entity: weather.home
num_segments: 18
label_spacing: 3
show_wind: barb-and-speed
```

The forecast comes from `useForecast` (the finest type the entity supports unless `forecast_type` says otherwise). Day and
night are resolved per segment from the sun's position at `zone.home` (computed in JS, no network), as the original does
with the Home Assistant location. Wind barbs are drawn as `Path`s.

## Permissions

- The weather entity named in `entity` and `zone.home` (its latitude and longitude, for day/night icons).
- `templates`: `name`, `num_segments`, `offset` and `label_spacing` may be Home Assistant templates (rendered by Home Assistant, at most 4 subscriptions).
- Services named in `tap_action`, `hold_action`, `double_tap_action`.
- No history, no storage.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | yes | |
| `forecast_type` | finest available | yes | `hourly`, `daily`, `twice-daily` |
| `name` | `Hourly Weather` | yes | `null` hides it; a template works |
| `icons` | `false` | yes | Icons instead of condition names in the bar |
| `show_current` | `false` | yes | A leading "Now" segment from the entity's current condition and temperature; it counts towards `num_segments`, the already started forecast interval is dropped |
| `auto_label_spacing` | `false` | yes | Widens the label spacing until labels fit |
| `icon_map` | mdi weather icons | yes | Any icon the app can draw (`mdi:`, other sets). Includes `night-partly-cloudy` |
| `num_segments` (`num_hours`) | `12` | yes | Template allowed; at most 48 |
| `offset` | `0` | yes | Template allowed |
| `label_spacing` | `2` | yes | Template allowed |
| `colors` | | yes | A colour or `{ foreground, background }` per condition. Hex, `rgb()`/`rgba()`, `hsl()`/`hsla()`, CSS names and the usual theme `var(--…)` colours work; alpha in the colour is kept for hex/rgb(a). Invalid values are ignored |
| `hide_hours`, `hide_minutes`, `hide_temperatures`, `round_temperatures`, `hide_bar` | `false` | yes | |
| `icon_fill` | `single` | yes | `single`, `full` or an integer. Icons that don't fit a narrow segment are left out, as in the original |
| `show_wind` | `false` | yes | `true`, `speed`, `direction`, `barb`, `barb-and-direction`, `barb-and-speed`, `barb-speed-and-direction`. The barb is drawn pointing towards where the wind comes from, with half, full and pennant feathers for 5, 10 and 50 knots |
| `show_precipitation_amounts`, `show_precipitation_probability` | `false` | yes | Amounts are summed over each label interval, probabilities combined as `1 - Π(1 - p)` |
| `show_date` | `false` | yes | `boundary` (the label interval where a new day starts) or `all` |
| `tap_action` | `more-info` | partly | `more-info`, `navigate`, `perform-action`/`call-service` and `none` work. `url` shows a message, `toggle` is not allowed. `haptic` and `repeat` are not available |
| `hold_action`, `double_tap_action` | `none` | partly | Same as `tap_action` |
| `language` | the app's | partly | Condition names, "Now" and the title exist in English and Hungarian; other languages fall back to English. Hour and date formats follow the language |
| Hover tooltip with the entity's update time on "Now" | | no | Plugins have no hover or tooltip primitive |

Missing `entity`, an unavailable weather entity, no forecast and failing actions each show a message.
