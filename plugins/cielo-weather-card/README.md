# Cielo Weather Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [cielo-weather-card](https://github.com/fabioscarparo/cielo-weather-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [cielo-weather-card](https://github.com/fabioscarparo/cielo-weather-card) (Fabio Scarparo): a sky
that follows the time of day and the weather (sun and moon on their arc, moon phase, stars, clouds, falling rain and
snow, fog, lightning) over a mountain or hill horizon, with the temperature, a clock, metric chips, an hourly
temperature and rain graph and a daily range strip. Tap an hour or a day to preview it in the sky, **Now** returns.
It reads the same Lovelace config (`type: custom:cielo-weather-card`).

```yaml
type: custom:cielo-weather-card
entity: weather.home            # required, weather domain
name: Home
layout: card                    # card or kiosk (wall panel)
sky_height: 220                 # 120–600, card layout
scenery: mountains              # mountains, hills, none
show_clock: false               # default true in kiosk
clock_style: minimal            # minimal, stack, flip, analog
clock_size: medium              # small, medium, large, xlarge
swap_clock: false               # clock left, temperature right (card layout)
weather_position: bottom        # kiosk: bottom or top (top hides extra_entities)
show_metrics: true
metrics: [wind, humidity, precipitation, uv_index, pressure]   # also feels_like, wind_gust, visibility, dew_point, cloud_coverage, sunrise, sunset
show_hourly: true
hours_to_show: 24               # 6–72
show_daily: true
forecast_days: 7                # 1–14
decimals: 0                     # 0–2
veil: false                     # darken the daytime sky for readability
metrics_blur: false             # frosted (more opaque) chips
language: auto                  # auto, or a language code
time_format: auto               # auto, 12h, 24h
time_zone: Europe/Rome          # another city's clock…
latitude: 41.9                  # …and its sun (both needed)
longitude: 12.5
sensors:                        # your own sensors instead of the weather entity's readings
  temperature: sensor.outdoor_temperature
  humidity: sensor.outdoor_humidity
extra_entities:                 # kiosk, up to 6
  - sensor.living_room_temperature
  - entity: sensor.outdoor_humidity
    name: Outside
    icon: mdi:water
bulletin: sensor.weather_report # kiosk: a text report
bulletin_attribute: text
tap_action:
  action: more-info             # more-info, navigate, perform-action, none
```

Differences from the original: the sky is drawn natively (layered shapes, animated rain and snow) instead of WebGL,
so `quality`, `animations` and `parallax` are accepted and ignored; `tap_action: url` and `assist` do nothing.
Labels are in English and Hungarian (other languages fall back to English; dates and numbers follow the language).

## Permissions

- Entities named in the config (`entity`, `sensors.*`, `extra_entities`, `bulletin`, `tap_action` targets) and
  `sun.sun` (sunrise, sunset and the sun's height when no `latitude`/`longitude` are given). Forecasts need only the
  readable weather entity.
- Services named in `tap_action` (`perform_action` / `service`), only when you configure one.
