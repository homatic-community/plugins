# Statistics Graph Chart Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Statistics-Graph-Chart-Card](https://github.com/cataseven/Statistics-Graph-Chart-Card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Statistics-Graph-Chart-Card](https://github.com/cataseven/Statistics-Graph-Chart-Card) (cataseven),
card type `custom:statistics-graph-chart-card`: charts from recorded history and long-term statistics with live state
rows. The original has about 300 options; this port covers the core of every chart mode and says below what it doesn't.

```yaml
type: custom:statistics-graph-chart-card
card_header: Temperatures
entities:
  - entity: sensor.living_temp
    name: Living room
  - entity: sensor.outdoor_temp
    graph_type: bar
hours_to_show: 24
```

Timelines use the native `Chart` primitive, the other modes are drawn with `Path` (`arcPath`, `ringSegments`).

## Permissions

- Entities named in `entities` (`entity`, `statistic_id`, `ref_entity`, `price_entity`), `battery_entity`, bounds/annotation values and action targets.
- `history`: recorded history and long-term statistics (the card is a history view). The app caps a window at 31 days, 16 entities per request, 1000 points per entity.
- `homeassistant.toggle` and the services named in an entity's `tap_action`.

## Chart modes

| `chart_mode` | Supported | Notes |
| --- | --- | --- |
| `timeline` (default) | yes | line / area / bar / step per entity, stacking, thresholds |
| `scatter`, `pie`, `ranking`, `radialbar`, `polararea`, `radar`, `heatmap`, `calendar`, `gauge`, `box`, `waterfall`, `histogram`, `state_timeline` | yes | Drawn with paths; values are read from the tap/legend rows (no hover) |
| `sparkline: true` | yes | |
| Other values | no | Show the timeline with a note |

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `chart_mode`, `sparkline`, `waterfall_total`, `histogram_bins` | yes | |
| `card_header`, `card_icon`, `card_icon_image` (`/local/` only), `card_icon_color` (incl. `threshold`), `card_header_size`, `card_icon_size`, `card_icon_position`, `align_header`, `card_header_color`, `card_header_weight` | yes | |
| `card_header_letter_spacing` | no | SDK gap: no letter spacing on `Text` |
| `battery_entity`, `battery_low_threshold` | yes | Threshold may be an entity |
| `state_layout`, `hours_to_show`, `points_per_hour`, `height`, `group_by`, `update_interval`, `data_source` | yes | `height: auto` is 150. A window over 31 days is cut to the last 31 days with a note |
| `auto_scale_points`, `auto_scale_rules`, `extended_window_multiplier`, `max_visible_interval`, `scroll_mode`, `debug_fetch` | no | Points are thinned by the host (max 1000 per entity, 2000 per chart); no chart scrolling or console |
| `chart_align` | yes | Ranking only |
| `bar_spacing`, `bar_corner_radius`, `period_bars`, `period_highlight`, `period_highlight_color`, `animate_graph`, `show_now_line` and its style options, `show_full_period`, `logarithmic` | no | SDK gap: `Chart` has no bar spacing/corner radius/period shading/now line/x range/log scale/animation options |
| `stacked`, `stack_group`, per-entity `stacked` | partly | Stacked by cumulative series drawn back to front; bars of different groups overlap instead of sitting side by side |
| `min_bound_range*`, `lower_bound`, `upper_bound` (`~` soft, `!` limit, entity ids) | yes | Secondary-axis bounds: no (single y axis) |
| `y_axis_ticks`, `y_axis_decimals`, `y_axis_number_format`, `y_axis_round_ticks`, `show_y_axis_label`, `y_axis_label`, `y2_axis_label`, `y_axis_format`, `y2_axis_format`, `duration_unit`, `axis_style`, axis font/colour options, `x_axis_*`, grid options (`show_grid`, `x_grid_*`, `y_grid_*`), `show_x_ticks`, `show_y_ticks`, `datetime_format`, `time_zone` | no | SDK gap: `Chart` draws its own axes and grid; only `show_x_axis` / `show_y_axis` are mapped. Dates use the app language |
| `show_x_axis`, `show_y_axis` | yes | `show_y2_axis`: no |
| `language` | no | Follows the app language |
| `pie_style` (`classic`, `thick`, `donut`, `thin`, `bar`), `pie_spacing`, `pie_label_format`, `pie_label_color`, `pie_center_color`, `show_tooltip_total` | partly | Labels are listed under the pie, not inside the slices; `pie_3d`, `pie_label_font_size`, `pie_label_outside_color`, `pie_center_font_size`: no |
| `show_tooltip`, `show_tooltip_total`, `tooltip_order`, `crosshair*`, `tooltip_match_axis`, `tooltip_stacked_total` | partly | Tap a point to see a tooltip block (date, values, total; orders `default`, `reverse`, `value_desc`, `value_asc`). No pins/delta |
| `graph_start_hour`, `graph_end_hour` | no | Not implemented |
| `graph_start`, `graph_span`, `year_start_month`, `year_start_day` | yes | |
| `card_background_color`, `card_padding`, `card_border_radius` | yes | |
| `card_shadow`, `card_border`, `card_border_color`, `card_border_width`, `card_background_image`, `card_background_blur`, `styles` | no | The card frame belongs to the app |
| `show_legend`, `legend_position`, `legend_click_mode`, `auto_hide_entities`, `auto_hide_threshold`, `auto_hide_from_legend` | partly | Legend toggling and "show only" work; auto-hide options and `legend_position` are ignored |
| `include_area_names`, `use_only_area_name`, `include_attribute_name`, `use_only_attribute_name` | no | Needs the area of each entity (`useAreas` isn't used) |
| `state_strip_*`, `state_timeline_*` (height, labels, corner radius, row height) | partly | Strips and rows with state labels; `state_timeline_bucket`, `state_timeline_show_share`, `state_strip_titles` and title options: no |
| `ranking_min_value`, `ranking_max_value`, `ranking_order` | yes | |
| `gauge_columns`, `gauge_span`, `gauge_value_position`, `gauge_value_size`, `gauge_show_minmax` | yes | |
| `show_interval_picker`, `interval_picker_position`, `interval_options`, `default_interval` | yes | The last pick isn't remembered |
| `show_date_picker`, `date_picker_position`, `date_picker_modes`, `date_picker_reset`, `date_picker_default_mode`, `date_picker_step`, nav/shortcut positions | partly | Day / week / month / year and rolling modes with previous/next (no calendar popup); positions other than `top`/`bottom` are ignored |
| `*_group`, `sync_group`, `tooltip_sync`, `zoom_sync`, `scroll_sync`, `energy_date_sync`, `energy_collection_key` | no | SDK gap: cards can't talk to each other or to the energy date picker |
| `show_attribute_list`, `show_pph_picker`, `show_group_by_picker` | no | No dropdown that changes config |
| `show_export`, `csv_*`, `fullscreen_button`, `drill_down`, `show_zoom_buttons` | no | No downloads, fullscreen, or chart zoom |
| `annotations` (`threshold`, `band`) | yes | Values may be entity ids; event and span markers: no |
| Entity: `entity`, `statistic_id`, `name`, `hide_name`, `unit`, `aggregate_func`, `decimals`, `attribute` (top level), `value_factor`, `value_transform`, `invert`, `fixed_value`, `state_map`, `ref_entity`/`ref_op`, `price_entity`, `break_on_null`, `group_by`, `points_per_hour`, `data_source`, `number_format`, `enabled`, `show_graph` | yes | `statistic_id` works for ids of readable entities; `value_transform` runs in a small expression interpreter (`x`, `first`, `last`, `min`, `max`, `avg`, `index`, `t`, `hour`, `weekday`); only two distinct attributes per card are loaded |
| Entity: `y_axis: independent` | yes | Scaled to 0-100 |
| Entity: `y_axis: secondary` | no | One y axis |
| Entity: `tooltip_name`, `hide_on_tooltip`, `show_color_dot`, `show_state`, `primary_state_as`, `show_second_state_as`, `show_range_values`, `name_position`, `show_trend_icon`, `trend_period_hours`, trend colours, `icon`, `icon_color`, `icon_size`, `name_size`, `state_size`, `state_color`, `state_adaptive_color`, `align_state`, `tap_action`, `show_in_legend`, `legend_stats`, `show_in_compact_legend`, `lower_bound`, `upper_bound`, `needle_color` | yes | `align_state` is top or bottom (left/center/right alignment is ignored) |
| Entity: `graph_type` (`line`, `step`, `bar`, `candlestick`, `state_strip`) | yes | |
| Entity: `show_fill`, `line_width`, `smooth`, `color`, `color_thresholds` (value stops, `transition`, `relative`), `rise_fall_colors`, `show_average`, `show_line` | partly | Colour is per series (the last value's colour), not a vertical gradient or per-segment; `show_average` draws a rule |
| Entity: `offset`, `compare`, `forecast_horizon`, `data_attribute`, `data_*`, `solar_forecast*`, `damp_reset_boundary`, `change_ignore_zero`, `carry_forward_ms`, `z_index`, `graph_group`, `auto_hide*`, `show_points`, `point_size`, `line_style`, `fill_opacity`, `gradient`, `show_range_band`, `moving_averages`, `show_extrema*`, `extrema_*`, `show_data_labels`, `data_labels_*`, `share_state`, `point_colors`, `trend_*` fonts | no | SDK gap: `Chart` has no per-series dash/points/labels/opacity or range band; time-shifted series need one request per shift (hooks can't be called in a loop); `*_template` colours need `useTemplate` per option |

Missing entities show their id, unavailable ones their state, no data and denied history each show a message, and a failed
action shows an error line.
