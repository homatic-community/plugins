# Weather Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [weather-card](https://github.com/bramkragten/weather-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [weather-card](https://github.com/bramkragten/weather-card) (Bram Kragten, the animated weather card):
the current condition and temperature, a row of details and a daily or hourly forecast. It reads the same Lovelace
config (`type: custom:weather-card`). Tapping the card opens the entity's more-info sheet.

```yaml
type: custom:weather-card
entity: weather.home
name: Home
current: true
details: true
forecast: true
forecast_type: daily
number_of_forecasts: 5
hide_precipitation: false
```

Forecasts come from `useForecast` (daily and hourly subscriptions). The icons are Material Design weather icons in
condition colours (the original's animated amCharts SVGs can't be loaded by plugins).

## Permissions

- The weather entity named in `entity`, and `sun.sun` (day/night icon, sunrise and sunset).
- No services, no history, no storage. The tap opens the app's more-info sheet.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity` | yes | Required |
| `name` | yes | Shown next to the icon |
| `current`, `details`, `forecast` | yes | Each row can be hidden |
| `forecast_type` (`daily`, `hourly`, `legacy`) | yes | `legacy` reads the entity's `forecast` attribute |
| `hourly_forecast` | yes | Old option, same as `forecast_type: hourly` |
| `number_of_forecasts` | yes | Default 5; more than 6 scroll sideways |
| `hide_precipitation` | yes | |
| `icons` (custom icon folder URL) | no | Plugins can't load images from a URL; Material Design icons are drawn instead |
| Animated icons | no | No animation primitive for icons |
| Units | partly | Taken from the weather entity's attributes (`temperature_unit`, `wind_speed_unit`, ...); the Home Assistant unit system isn't available to plugins |

A missing or unknown entity shows a message.
