# Horizon Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-horizon-card](https://github.com/rejuvenate/lovelace-horizon-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lovelace-horizon-card](https://github.com/rejuvenate/lovelace-horizon-card) (rejuvenate, a fork of the sun
card by AitorDB), card type `custom:horizon-card`: the sun and the moon travelling over the horizon in a 24 hour graph
centred on solar noon, with dawn, sunrise, noon, sunset and dusk, moonrise and moonset, azimuth, elevation and the moon phase.

```yaml
type: custom:horizon-card
title: Horizon
fields:
  azimuth: true
  moon_phase: true
```

Nothing is read from sun entities: the positions and times are computed in the plugin from the location (series for the
sun and the moon, a few minutes accurate for rise and set times), so the card also works with `now` set to any moment. The
sun curve is its real elevation over the 24 hours (the original draws an approximating curve); the moon sits at its real hour
angle with a logarithmic height. The moon phase is drawn as a polygon, so `moon_phase_rotation` works exactly.

## Permissions

- `zone.home` (its latitude and longitude, used when the card has no `latitude`/`longitude`). No other entity, no services, no history.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `title`, `icon` | none | yes | `icon` is any `mdi:` icon |
| `moon`, `sun`, `graph`, `sunrise_sunset_lines` | `true` | yes | |
| `refresh_period` | `20` | yes | Seconds between updates; `0` freezes the clock at the minute the card started |
| `fields` | the five sun times | yes | An object (`sunrise`, `sunset`, `dawn`, `noon`, `dusk`, `azimuth`, `sun_azimuth`, `moon_azimuth`, `elevation`, `sun_elevation`, `moon_elevation`, `moonrise`, `moonset`, `moon_phase`) or `false` |
| `southern_flip` | `true` south of the equator | yes | Mirrors the graph and the order of the times |
| `moon_phase_rotation` | from the latitude | partly | Exact when set. The default (a tilt of `90 - latitude`, mirrored in the south) is my approximation of the original's latitude rule, which isn't documented |
| `dark_mode` | follows the theme | no | The app draws plugins in its own light or dark mode; the card can't force the other |
| `language` | the app's | partly | The card's texts exist in English and Hungarian; the other 40 languages of the original fall back to English. Times and numbers still follow the language |
| `time_format` | `language` | yes | `language`, `12`, `24` |
| `number_format` | `language` | yes | `language`, `comma_decimal`, `decimal_comma` |
| `latitude`, `longitude` | the home zone | yes | |
| `elevation` | home elevation | no | Only a refraction and horizon-dip correction in the original; the computation here is for sea level |
| `time_zone` | the device's | yes | IANA name, used for the times |
| `now` | current time | yes | A date string |
| `debug_level` | `0` | no | No debug output in plugins |

Without a location (no `latitude`/`longitude` and no home zone) the card shows a message; an unknown `time_zone` too.
