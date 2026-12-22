# Weather Chart Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [weather-chart-card](https://github.com/mlamberts78/weather-chart-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [weather-chart-card](https://github.com/mlamberts78/weather-chart-card) (Marc Lamberts), card type
`custom:weather-chart-card`: the current weather, an optional clock, an attribute section and a forecast chart with
two temperature lines, precipitation bars, condition icons and wind.

```yaml
type: custom:weather-chart-card
entity: weather.home
show_time: true
forecast:
  type: daily
  style: style2
```

The chart is drawn from `Path` lines, `VStack` bars and `Text` labels in one grid of columns, so every label, icon, line
point and bar sits exactly in its column (a native `Chart` can't be aligned with icons and labels that way). The forecast comes
from `useForecast` (daily or hourly).

## Permissions

- The weather entity and the optional sensor overrides named in the config (`temp`, `press`, `humid`, `uv`, `winddir`, `windspeed`, `feels_like`, `dew_point`, `wind_gust_speed`, `visibility`, `description`), and `sun.sun` for sunrise and sunset.
- No services, history, templates or storage. Tapping the card opens the weather entity's more-info.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entity` | required | yes | |
| `temp`, `press`, `humid`, `uv`, `winddir`, `windspeed`, `feels_like`, `dew_point`, `wind_gust_speed`, `visibility`, `description` | | yes | Sensor overrides; an unavailable sensor falls back to the weather entity |
| `title` | | yes | |
| `show_main`, `show_temperature`, `show_current_condition`, `show_attributes`, `show_sun` | `true` | yes | `show_sun` shows the next sunrise and sunset times from `sun.sun` |
| `show_time`, `show_time_seconds`, `show_day`, `show_date` | `false` | yes | `show_day` and `show_date` appear with `show_time` |
| `show_humidity`, `show_pressure`, `show_wind_direction`, `show_wind_speed` | `true` | yes | |
| `show_feels_like`, `show_dew_point`, `show_wind_gust_speed`, `show_visibility`, `show_description`, `show_last_changed` | `false` | yes | The UV index (`uv`) is shown when that sensor is set |
| `use_12hour_format` | the app's clock | yes | |
| `icons` | none | yes | A `/local/...` folder with `<condition>.svg` files (also `clear-night`), drawn as host-loaded images; other paths are ignored |
| `animated_icons`, `icon_style` | `false`, `style1` | no | SDK gap: no animated icon set. The options are accepted and Material Design icons are used |
| `icons_size`, `current_temp_size`, `time_size`, `day_date_size` | `25`, `28`, `26`, `15` | yes | Points instead of pixels; text sizes 8 to 60 |
| `locale` | the app's | partly | Texts exist in English and Hungarian; other locales of the original show English texts. Dates and times follow the locale |
| `units.pressure` | | yes | `hPa`, `mmHg`, `inHg` |
| `units.speed` | | yes | `km/h`, `m/s`, `Bft`, `mph` (applies to the forecast wind row too) |
| `autoscroll` | `false` | yes | Hides past hourly points (hourly forecasts always start at the current hour) |
| `forecast.type` | `daily` | yes | `daily` or `hourly` |
| `forecast.number_of_forecasts` | `0` (automatic) | yes | Automatic fits about one column per 46 pt |
| `forecast.precipitation_type`, `.show_probability`, `.precip_bar_size` | `rainfall`, `false`, `100` | yes | |
| `forecast.labels_font_size`, `.chart_height` | `11`, `180` | yes | Point sizes; the plot area is 60 percent of `chart_height` |
| `forecast.temperature1_color`, `.temperature2_color`, `.precipitation_color`, `.chart_text_color`, `.chart_datetime_color` | as the original | yes | Hex, `rgb()`/`rgba()` and the usual theme `var(--…)` colours; a colour's alpha is kept |
| `forecast.condition_icons`, `.show_wind_forecast`, `.round_temp` | `true`, `true`, `false` | yes | |
| `forecast.style` | `style1` | partly | `style1` is two lines with points. `style2` adds a filled area under the high line: the original's second style isn't described in its documentation, so this is my reading |
| `forecast.disable_animation` | `false` | yes | Accepted; the chart has no animation |

Missing `entity`, an unavailable weather entity and a missing forecast each show a message.
