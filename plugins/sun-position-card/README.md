# Sun Position Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Sun-Position-Card](https://github.com/jayjojayson/Sun-Position-Card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Sun-Position-Card](https://github.com/jayjojayson/Sun-Position-Card) (jayjojayson): the sun's position and the part of
the day, the moon phase and the next sunrise, sunset, dawn, dusk, noon and midnight, with weather and solar power
badges. It reads the same Lovelace config (`type: custom:sun-position-card`), with `sun.sun` as the entity.

```yaml
type: custom:sun-position-card
entity: sun.sun
moon_entity: sensor.moon_phase
weather_entity: weather.home
solar_entity: sensor.solar_power
view_mode: arc
state_position: above
times_to_show:
  - next_rising
  - next_setting
  - daylight_duration
  - moon_phase
time_position: right
show_degrees: true
morning_azimuth: 155
dusk_elevation: 5
```

The sun is drawn with an icon on a dotted arc (or at its height above the horizon in the calculated view), computed from
the elevation and azimuth of `sun.sun`; the moon phase uses the matching moon icons.

## Permissions

- The entities named in the config: `entity` (`sun.sun`), `moon_entity`, `weather_entity`, `temp_entity` and `solar_entity`.
- Services named in `tap_action`, `hold_action` and `double_tap_action`, if you configure any.
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, `title`, `moon_entity`, `weather_entity`, `temp_entity`, `solar_entity`, `temperature_decimals`, `solar_decimals` | yes | |
| `view_mode` (`classic`, `calculated`, `arc`, `dome`) | partly | `classic` shows an icon for the part of the day; `calculated` the sun at its height; `arc` the sun on a dotted arc; `dome` is the arc with compass letters (no 3D dome) |
| `show_image`, `sun_size`, `show_weather_badge`, `show_solar_badge`, `show_night_arc` | yes | |
| `state_position`, `moon_phase_position`, `hide_moon_phase_on_day`, `show_moon_icon_in_text` | yes | |
| `times_to_show` (`next_rising`, `next_setting`, `next_dawn`, `next_dusk`, `next_noon`, `next_midnight`, `daylight_duration`, `moon_phase`, `weather`), `time_position`, `time_list_format`, `show_dividers`, `use_12h_format` | yes | `daylight_duration` is worked out from the next sunrise and sunset |
| `show_degrees`, `show_degrees_in_list`, `morning_azimuth`, `noon_azimuth`, `afternoon_azimuth`, `dusk_elevation` | yes | |
| `language` | partly | English, German, French and Hungarian; by default the app's language, other languages show English |
| `hemisphere` | partly | `north` (default) or `south`; `auto` can't read the Home Assistant location, so it means north |
| `day_comparison`, `next_moonrise`, `next_moonset` | no | They need the previous day's sunrise or a moon rise sensor |
| The six photo images, `animate_images`, `show_weather_overlay`, the 3D dome, `show_dome_times` | no | Plugins can't load the original's images and animations |
| `card_mod` styles | no | |

A missing or unknown sun entity shows a message.
