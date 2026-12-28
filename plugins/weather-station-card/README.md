# Weather Station Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [weather-station-card](https://github.com/chriguschneider/weather-station-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [weather-station-card](https://github.com/chriguschneider/weather-station-card) (Christian Schneider; itself a fork
of weather-chart-card): your own weather station's history on the left, a `weather.*` forecast on the right, in one
chart, with a live panel from your sensors. It reads the same Lovelace config
(`type: custom:weather-station-card`).

```yaml
type: custom:weather-station-card
title: Garden
weather_entity: weather.home
sensors:
  temperature: sensor.outdoor_temperature
  precipitation: sensor.rain_counter
  pressure: sensor.outdoor_pressure
  humidity: sensor.outdoor_humidity
  wind_speed: sensor.wind_speed
show_main: true
show_current_condition: true
show_attributes: true
show_humidity: true
days: 7
forecast_days: 7
forecast:
  type: daily
  chart_height: 160
```

The station's history comes from `useHistory` (the measured daily highs and lows and the rain counter's steps), the
forecast from `useForecast`; both are drawn by the app's native charts. The weather symbol is worked out from the
measurements (rain, fog, wind, cloudiness from illuminance) like in the original, else taken from the weather entity.

## Permissions

- Entities named in the config: `weather_entity` and every `sensors.*`, plus the targets of your actions, and `sun.sun` for day and night and the sun row.
- `history`: the last `days` days (48 hours in the hourly and today views) of `sensors.temperature` and `sensors.precipitation`.
- Services named in `tap_action`, `hold_action` and `double_tap_action` (`perform_action` / `service`).
- No storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `title`, `weather_entity`, `show_station`, `show_forecast`, `days`, `forecast_days` | yes | |
| `sensors.*` (`temperature`, `pressure`, `humidity`, `dew_point`, `apparent_temperature`, `precipitation`, `precipitation_rate`, `wind_speed`, `gust_speed`, `wind_direction`, `illuminance`, `uv_index`) | yes | Missing values fall back to the weather entity's attributes. The chart uses `temperature` and the `precipitation` counter |
| `show_main`, `show_temperature`, `show_current_condition`, `show_apparent_temperature`, `show_time`, `show_time_seconds`, `show_day`, `show_date`, `use_12hour_format`, `time_zone` | yes | |
| `show_attributes` with `show_pressure`, `show_humidity`, `show_dew_point`, `show_uv_index`, `show_illuminance`, `show_precipitation`, `show_wind_direction`, `show_wind_speed`, `show_wind_gust_speed`, `show_sun` | yes | The opt-in and opt-out defaults of the original |
| `forecast.type` (`daily`, `today`, `hourly`), `forecast.chart_height`, `forecast.round_temp`, `forecast.show_mode_toggle`, the temperature and rain colours | yes | The button in the chart cycles the views |
| `condition_mapping` | yes | The classifier thresholds (rain, fog, wind) |
| `tap_action`, `hold_action`, `double_tap_action` | yes | `url` and `assist` are not available |
| `attributes_layout`, `show_moon`, `show_sources`, `zero_degree_level`, `zero_degree_level_48h`, `next_rain`, `sunshine_duration`, `moon_phase` rows | no | The moon, sunshine, snow line and next rain rows are not drawn |
| `forecast.openmeteo`, `openmeteo_history`, `show_sunshine`, `show_precip_probability`, `location`, `units` | no | The card never fetches from the internet; units are the sensors' own |
| Tap on a value for its history, per-column wind and icon rows in the chart, `card_mod` | no | |

A card without sensors and without a weather entity says what to set.
