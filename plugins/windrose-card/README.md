# Windrose Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-windrose-card](https://github.com/aukedejong/lovelace-windrose-card) (no licence file in the original repository). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lovelace-windrose-card](https://github.com/aukedejong/lovelace-windrose-card) (Auke de Jong), card type
`custom:windrose-card`: a wind rose built from the recorded history (or long-term statistics) of a wind direction sensor
and one or more wind speed sensors, with speed ranges, speed bars, period buttons, corner values, text blocks and the
current wind direction.

```yaml
type: custom:windrose-card
title: Wind
wind_direction_entity:
  entity: sensor.wind_direction
windspeed_entities:
  - entity: sensor.wind_speed
    name: Wind
data_period:
  period_back: -24h
```

The rose is drawn from `Path` ring sectors (one path per speed range), the data comes from `useHistory` /
`useStatistics`. Direction and speed samples are matched in the plugin (`speed-first`, `direction-first`, `time-frame`).

## Permissions

- The direction and speed sensors, the compass sensor, corner info entities and action targets named in the config.
- `history`: the recorded history and statistics of those entities (the card is a history view). Windows are capped at 31 days by the app and the app thins each series to at most 1000 points, so very busy sensors are sampled.
- Services named in `actions` (`perform_action` / `service`).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `title` | | yes | |
| `wind_direction_entity` (`entity`, `attribute`, `use_statistics`, `statistics_period`, `direction_compensation`, `direction_letters`) | required | yes | Numbers are degrees, letters are looked up (also custom letters). Statistics use the mean |
| `windspeed_entities` (`entity`, `attribute`, `name`, `use_statistics`, `statistics_period`, `statistics_type`, `use_for_windrose`, `speed_unit`, `output_speed_unit`, `output_speed_unit_label`) | required | yes | Up to 16 entries, fetched together in one request. `speed_unit` is auto-detected from the unit of measurement |
| `windspeed_entities[].windspeed_bar_full`, `.speed_range_beaufort`, `.speed_range_step`, `.speed_range_max`, `.speed_ranges`, `.dynamic_speed_ranges`, `.speed_compensation_factor`, `.speed_compensation_absolute` | | yes | Default step and max per unit are my own (the original's aren't documented) |
| `windspeed_entities[].current_speed_arrow`, `.current_speed_arrow_size`, `.current_speed_arrow_location` | `false` | partly | A static arrow icon next to the current speed value: no animation, size and location are ignored |
| `windspeed_entities[].bar_render_scale` | `windspeed_relative` | partly | `absolute` gives equal segment widths, the other values size segments by their share. The original's options table lost their descriptions |
| `windspeed_entities[].bar_label_text_size`, `.bar_speed_text_size`, `.bar_percentage_text_size` | `40` | partly | Scaled to the card width and capped to readable sizes |
| `refresh_interval` | `300` | yes | Seconds |
| `data_period` (`use_statistics`, `statistics_period`, `statistics_type`, `preset_period`, `period_back` / `hours_to_show`, `from_hour_of_day`, `from_period_ago`, `to_period_ago`, `from_date`, `to_date`) | last 24 h | partly | All forms work, periods use codes like `-5w+2d` (a month is 30 days, a quarter 91, a year 365). Windows longer than 31 days are cut to the last 31 days with a note (app limit), so `last_6_months`, `this_year` and `last_year` show 31 days |
| `buttons_config` (`location`, `default_colors`, buttons `period_selector`, `period_shift`, `windrose_speed_selector`, `new_row`, `colors`, `active`) | | yes | |
| buttons of type `period_shift_play` | | no | Experimental frame animation of the original; not supported |
| `windspeed_bar_location` | `bottom` | yes | `bottom` or `right` |
| `card_width` | `4` | no | Sections-layout width is controlled by the app |
| `hide_windspeed_bar` | `false` | yes | |
| `rose_config` (`wind_direction_count`, `rose_opacity`, `windrose_draw_north_offset`, `first_segment_in_leaves`, `center_circle` (`enabled`, `size`, `text`, `text_size`), `cirlce_count`, `outer_circle_percentage`, `circle_legend_text_size`) | as the original | yes | `center_calm_percentage: false` also hides the centre |
| `rose_config.background_image`, `.clip_background_image` | | partly | Only `/local/` images, drawn in a square behind the rose; clipping to the circle isn't possible (no image mask) |
| `direction_labels` | cardinals only | yes | Letters, three label levels, sizes, `custom_labels` |
| `compass_direction` (`auto_rotate`, `entity`, `attribute`, `as_heading`) | | yes | The rose is redrawn rotated |
| `current_direction` (`show_arrow`, `arrow_direction`, `arrow_locatoin`, `arrow_size`, `center_circle_size`, `hide_direction_below_speed`) | | partly | The arrow and the hiding work; `center_circle_size` (the red circle around the centre) is not drawn, an unreadable direction shows a red dot |
| `corner_info` (four corners: `label`, `unit`, `color`, sizes, `entity`, `attribute`, `input_unit`, `output_unit`, `precision`, `direction_letters`) | | yes | Speed conversions (`bft`, `mps`, `kph`, `mph`, `fps`, `knots`) and `degrees` / `letters` |
| `text_blocks` (`top`, `bottom`: `text`, `text_size`, `text_color`) | | partly | All the documented values (`${match-count}`, `${calm-percentage}`, `${max-speed}`, ...) and speed values by index (`${speed-0-count}`). HTML tags are removed (plain text). `${sensor.entity}` placeholders are only filled for entities the card can read; the card doesn't grant entities named only inside text (SDK: access comes from config keys), so those stay unfilled |
| `actions` (`windrose`, four corners, `speed_bar_1`, `speed_bar_2`: tap, hold, double tap) | | partly | `url` shows a message; `toggle` isn't allowed |
| `matching_strategy` (`name`, `time_interval`, `log_measurement_counts`) | `speed-first`, `60` | partly | Strategies work; counts are not logged (no console) |
| `colors` | | yes | `auto` values use the card's own contrast choice; colours accept hex, `rgb()` and theme variables |
| `disable_animations`, `log_level` | | no | No animations and no console in plugins; accepted and ignored |

Missing sensors, no data in the period and loading each show a message; a failed action shows an error line.
