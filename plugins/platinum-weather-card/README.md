# Platinum Weather Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [platinum-weather-card](https://github.com/Makin-Things/platinum-weather-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [platinum-weather-card](https://github.com/Makin-Things/platinum-weather-card) (Makin-Things), card type
`custom:platinum-weather-card`: an overview, extended forecast text, a two-column slot grid and a daily forecast, in an order you
choose. Every value comes either from individual sensors (`entity_temperature: sensor.temp`) or from a `weather.*` entity.

```yaml
type: custom:platinum-weather-card
entity: weather.home
text_card_title: Home
daily_forecast_layout: vertical
```

Where a field is not set and the card has a weather entity (`entity`, or any `entity_*` field that names a `weather.*` entity),
the value comes from that weather entity's attributes and its daily forecast (`useForecast`). The original does the same when
you pick a `weather.*` entity in a field.

## Permissions

- Entities named at the top level of the config (any key: `entity`, `entity_*`, `custom1_value`, ...) and in action targets. The original card names
  more than 60 entity keys, more than a manifest can list one by one, so the manifest scans every top-level key.
- Services named in `tap_action` / `hold_action` (`perform_action`, `service`).
- No history, no templates, no storage.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `section_order`, `show_section_overview`, `show_section_extended`, `show_section_slots`, `show_section_daily_forecast` | all, in that order | yes | |
| `tap_action`, `hold_action` | none | partly | `more-info`, `navigate`, `perform-action`/`call-service` and `none` work. `url` shows a message, `toggle` is not allowed |
| `option_static_icons` | `false` | yes | Accepted: the icons are always static (no animated icon set in the SDK) |
| `option_time_format` | `system` | yes | `system` follows the app, `12hour`, `24hour` |
| `option_locale` | the app's | yes | Dates and times; texts of the card itself are English and Hungarian |
| `text_update_time_prefix` | | yes | |
| `overview_layout` | `complete` | yes | `complete`, `observations`, `forecast`, `title only` |
| `option_show_overview_decimals`, `option_show_overview_separator` | `false` | yes | |
| `text_card_title`, `text_card_title_2` | | yes | |
| `entity_update_time`, `update_time_use_attr`, `update_time_name_attr` | | yes | A timestamp in the state or in an attribute |
| `entity_temperature`, `entity_apparent_temp`, `entity_forecast_icon`, `entity_summary` | | yes | A sensor, or a weather entity (then its temperature, apparent temperature, state and condition) |
| `entity_extended`, `extended_use_attr`, `extended_name_attr`, `entity_todays_uv_forecast`, `entity_todays_fire_danger` | | yes | |
| `slot_l1` to `slot_l8`, `slot_r1` to `slot_r8` | the original defaults | yes | All 27 kinds: `pop`, `popforecast`, `possible_today`, `possible_tomorrow`, `rainfall`, `humidity`, `pressure`, `observed_max`, `observed_min`, `forecast_max`, `forecast_min`, `temp_next`, `temp_following`, `temp_maximums`, `temp_minimums`, `uv_summary`, `fire_danger`, `wind`, `wind_kt`, `visibility`, `sun_next`, `sun_following`, `custom1` to `custom4`, `empty`, `remove`. A slot whose entity is missing or unavailable is left out |
| `entity_pop`, `entity_pos`, `entity_possible_tomorrow`, `entity_rainfall`, `entity_humidity`, `entity_pressure`, `entity_observed_max/min`, `entity_forecast_max/min`, `entity_temp_next(_label)`, `entity_temp_following(_label)`, `entity_uv_alert_summary`, `entity_fire_danger`, `entity_wind_bearing/speed/gust(_kt)`, `entity_visibility`, `entity_sun` | | yes | `entity_sun` is a sun entity (`next_rising` / `next_setting` give the next two events) |
| `custom1_value` / `_icon` / `_units` (to `custom4`) | | yes | |
| `option_today_temperature_decimals`, `option_today_rainfall_decimals`, `option_pressure_decimals`, `option_color_fire_danger` | `false`, `false`, `0`, `true` | yes | The fire danger colour is read from the entity's `text_color` / `color` attribute when it is a `#rrggbb` value (the original's exact attribute name is not documented) |
| `option_show_beaufort` | `false` | yes | Wind speeds as a Beaufort number |
| `daily_forecast_layout`, `daily_forecast_days`, `daily_extended_forecast_days` | `horizontal`, `5`, `7` | yes | Horizontal 1 to 5 days, vertical 1 to 7 |
| `entity_forecast_icon_N`, `entity_summary_N`, `entity_forecast_min_N`, `entity_forecast_max_N`, `entity_pop_N`, `entity_pos_N`, `entity_extended_N`, `entity_fire_danger_N` (N = 1 to 7), `daily_extended_use_attr`, `daily_extended_name_attr` | | yes | Day N is forecast entry N when a weather entity is used |
| `option_daily_color_fire_danger` | `true` | yes | Vertical layout |
| `option_tooltips` | `false` | no | No hover or tooltip primitive |
| `old_daily_format` | | no | Undocumented legacy layout, ignored |
| animated icons | | no | SDK gap: no animated or multi-colour weather icon set; icons are Material Design icons in the accent colour |

An empty config shows a message; unavailable entities leave their values out.
