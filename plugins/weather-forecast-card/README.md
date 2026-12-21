# Weather Forecast Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [ha-weather-forecast-card](https://github.com/troinine/ha-weather-forecast-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [ha-weather-forecast-card](https://github.com/troinine/ha-weather-forecast-card) (Tero Roininen), card
type `custom:weather-forecast-card`: the current weather with attributes, and a scrollable daily or hourly forecast (tap to
toggle) or a forecast chart with an attribute selector.

```yaml
type: custom:weather-forecast-card
entity: weather.home
current:
  show_attributes: [humidity, pressure, wind_speed]
forecast:
  mode: chart
  extra_attribute: wind_direction
```

## Permissions

- Entities named in the config: `entity`, `current.temperature_entity`, attribute and secondary-info entities, action targets; plus `sun.sun` (sunrise and sunset columns, day and night icons).
- Services named in the card's actions (`perform_action` / `service`).
- Forecasts use the readable weather entity only. No history, no templates, no storage.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | yes | |
| `name` | entity name | partly | A string, or a list of parts: `text` and `entity` work. `device`, `area` and `floor` parts need the registries, which plugins can't read (they are left out) |
| `show_current`, `show_forecast` | `true` | yes | |
| `default_forecast` | `daily` | yes | |
| `forecast_types` | `both` | yes | Only the needed forecast types are subscribed |
| `icons_path` | | yes | `/local/...` folder with `<condition>.svg` files (also `partlycloudy-night`, `clear-night`); drawn as host-loaded `Image`s. Other paths are ignored |
| `show_condition_effects`, `show_moon_phase` | off | no | SDK gap: no canvas, particle or background-layer primitive for animated sky, rain, snow, sun and moon effects |
| `current.temperature_entity` (also the deprecated root `temperature_entity`) | | yes | |
| `current.show_attributes` | | yes | `true`, a name, or a list of names / `{ name, entity, label, icon }` / `{ entity, label, icon }` objects |
| `current.secondary_info_attribute` | | yes | A name, or `{ name, entity, icon }` |
| `current.temperature_precision`, `forecast.temperature_precision` | `0` | yes | 0 to 2 decimals; the forecast's value applies to chart mode only, the simple view rounds to whole degrees, as in the original |
| `current.attributes_layout` | `default` | yes | `default` or `compact` (two columns, no labels; the right column is not mirrored) |
| `forecast.extra_attribute` | | partly | `precipitation_probability`, `wind_direction`, `wind_bearing`, `uv_index` |
| `forecast.hourly_group_size`, `.hourly_slots`, `.daily_slots` | `1`, all | yes | Grouping: temperature averaged, precipitation summed, probability and UV maxed, commonest condition |
| `forecast.mode` | `simple` | yes | `simple` (horizontal scroll) or `chart` |
| `forecast.scroll_to_selected` | `true` | no | SDK gap: a `ScrollView` can't be scrolled by the plugin |
| `forecast.show_sun_times` | `true` | yes | Sunrise and sunset columns in the hourly view, night icons |
| `forecast.use_color_thresholds` | `true` | partly | The SDK has no gradient line: each line takes the threshold colour of its highest (high line) or lowest (low line) value instead of a gradient along the line |
| `forecast.show_attribute_selector`, `.default_chart_attribute` | `false`, `temperature_and_precipitation` | partly | A menu `Picker` over the chart attributes the forecast carries. The selector lists the attributes the forecast carries: humidity, UV index, pressure and apparent temperature work when the integration provides them (the SDK passes all forecast fields through). UV bars take the colour of the highest risk band |
| `forecast_action` (`tap_action`, `hold_action`, `double_tap_action`) | `toggle-forecast`, `select-forecast-attribute`, `none` | yes | The two extra actions are handled in the card; the others run as normal actions |
| `tap_action`, `hold_action`, `double_tap_action` | `more-info`, | partly | `more-info`, `navigate`, `perform-action` and `none` work. `url` shows a message, `toggle` is not allowed |
| Theme variables (`weather-forecast-card-*`) | | no | The app has no CSS variables for plugins; colours are fixed to the defaults of the original |

Missing `entity`, an unavailable weather entity, no forecast and a failed action each show a message.
