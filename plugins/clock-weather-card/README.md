# Clock Weather Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [clock-weather-card](https://github.com/pkissling/clock-weather-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [clock-weather-card](https://github.com/pkissling/clock-weather-card) (Patrick Kissling): a header you
compose from rows of segments (clock, date, weather, entities, icons, text, templates), a scrolling hourly or daily
forecast strip and a forecast list with temperature bars. It reads the same Lovelace config
(`type: custom:clock-weather-card`).

```yaml
type: custom:clock-weather-card
entity: weather.home
sections:
  forecast_strip:
    forecast_type: daily
    count: 5
```

Forecasts come from `useForecast` (daily and hourly subscriptions), the clock from `useNow`, times and dates from `Intl`
with a Luxon-style pattern formatter, bars are drawn from coloured blocks, and `template` segments are rendered by Home
Assistant (`useTemplate`).

## Permissions

- Entities named in the config (`entity`, `sun_entity`, `additional_sensors.temperature`, the sections'
  `weather_entity`, header segment `entity_id`s, `tap_action` targets) and `sun.sun` (day and night icons, sunrise and
  sunset). Forecast subscriptions need only the readable weather entity.
- `templates`: the `template` segments are rendered by Home Assistant (each is one subscription, at most 8).
- Services named in `tap_action` (`perform_action` / `service`).
- No history, no storage.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | yes | Weather entity |
| `title` | | yes | |
| `sun_entity` | `sun.sun` | yes | Day/night icons and the sunrise/sunset columns (`next_rising`, `next_setting`) |
| `weather_icon_type` | `line` | partly | Per card and per section. The app has no Meteocons: icons are Material Design weather icons. `monochrome` draws them in the text colour, `fill`, `flat` and `line` draw them in condition colours (all three look the same) |
| `time_zone` | the device's | yes | IANA name, used for clock, date, labels and "today" |
| `locale` | the app's language | partly | Date and time formatting follows any locale; the weather state names and "Now"/"Today" exist in English and Hungarian only, other languages show English |
| `temperature_unit` | the entity's | yes | `celsius` / `fahrenheit`: header, strip, list, entity segments with a `°C`/`°F` unit |
| `round_temperatures` | `true` | yes | Also per section |
| `weather_animation` | `false` | no | SDK gap: no canvas or particle animation primitive. Ignored |
| `tap_action` | `more-info` | partly | `more-info`, `navigate`, `perform-action`/`call-service` (services from the config) and `none` work. `url` shows a message (plugins can't open links), `toggle` is not allowed (no `toggle` service in the manifest; a weather entity has none) |
| `additional_sensors.temperature` | | yes | Replaces the current temperature in the header, the "Now" strip entry and the list's dot. The sensor's HA display precision is not available to plugins: `round_temperatures` decides, at most one decimal |
| `sections.header.hide`, `.rows` | shown, default rows | yes | Up to 6 rows of up to 10 segments. Rows shrink their text to fit the card width |
| `sections.header.weather_icon_type`, `.weather_icon_size` | card, rows height | yes | Size accepts `px`, `rem`, `em`, `vh`, `vw`, `%` (of half the card width); the glyph itself is drawn up to 64 pt (SDK icon size limit), larger sizes add padding |
| `sections.header.animated_icons` | `true` | no | No animated icon set |
| `sections.header.round_temperatures` | card | yes | |
| row `font_size`, `alignment` | | yes | Text is limited to 8 to 96 pt |
| segment `time` / `date` (`time_pattern`, `date_pattern`) | `t`, `DDD` | yes | Luxon tokens and macros. The short time `t` follows the app's 12/24 h setting when the card has no own `locale` |
| segment `weather` (`attribute`, `show_unit`, `unit`, `unit_attribute`) | state text | yes | Units resolved as in the original (`temperature_unit`, `wind_speed_unit`, `%`, `°`, `<attribute>_unit`); temperature units are converted |
| segment `entity` (`entity_id`, `attribute`, `show_unit`, `unit`, `unit_attribute`) | | partly | State and unit, `°C`/`°F` converted. The entity's display precision isn't available to plugins: numbers show up to 2 decimals |
| segment `badge` (`background_color`, `text_color`) | | yes | The badge takes the highest band the value reaches; black or white text by default |
| segment `icon` (`icon`, `entity_id`) | | yes | `entity_id` uses the entity's icon as HA resolves it |
| segment `weather_icon` | | yes | Night variants of `sunny` and `partlycloudy` follow the sun entity |
| segment `text`, `spacer` | | yes | |
| segment `template` | | yes | Rendered by Home Assistant (`templates` permission) |
| `sections.forecast_strip` (`hide`, `weather_entity`, `forecast_type`, `count`, `hide_sunrise_sunset`, `font_size`, `hide_attribute`, `time_pattern`, `round_temperatures`, `weather_icon_type`) | | yes | Scrolls horizontally when the columns don't fit |
| `sections.forecast_strip.attribute`, `.attribute_icon`, `.attribute_unit`, `.attribute_color` | `precipitation_probability`, `mdi:water`, resolved, `#3988EF` | partly | Any numeric forecast field works (`wind_gust_speed`, `pressure`, `apparent_temperature`, `dew_point`, `uv_index`, `ozone`, and other integration fields the SDK passes through); a field no entry has shows a warning |
| `sections.forecast_strip.animated_icons` | `false` | no | No animated icons |
| `sections.forecast_list` (`hide`, `weather_entity`, `forecast_type`, `count`, `row_height`, `bar_thickness`, `font_size`, `hide_current_temp_indicator`, `time_pattern`, `round_temperatures`, `weather_icon_type`, `gradient`) | | yes | The gradient is drawn as up to 14 coloured blocks per bar (no gradient fill primitive), with round end caps |
| `sections.forecast_list.attribute`, `.attribute_unit` | `temperature` | partly | Same forecast attribute limit as the strip |
| `sections.forecast_list.animated_icons` | `false` | no | No animated icons |

Missing or unknown `entity`, an unavailable weather entity, no forecast and a failed tap action each show a message.
