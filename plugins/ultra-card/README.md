# Ultra Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Ultra Card](https://github.com/WJDDesigns/Ultra-Card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Ultra Card](https://github.com/WJDDesigns/Ultra-Card) by WJD Designs, the modular card builder:
a card is a layout of **rows**, each split into **columns**, each holding a stack of **modules** (text, icons, info,
bars, gauges, graphs, controls, media, nested layouts…). The plugin reads the YAML that Ultra Card's visual editor
saves and draws it with the app's native views, so existing cards work as they are.

```yaml
type: custom:ultra-card
layout:
  rows:
    - id: row-1
      column_layout: 1-2-1-2
      columns:
        - id: col-1
          modules:
            - id: info-1
              type: info
              info_entities:
                - id: t
                  entity: sensor.living_room_temperature
                  icon: mdi:thermometer
        - id: col-2
          modules:
            - id: gauge-1
              type: gauge
              entity: sensor.living_room_humidity
              gauge_style: modern
```

Not part of this port: the visual editor, presets and the marketplace, cloud sync and backups, Pro licensing (Pro
modules that are ported render without a licence check), Ultra Card Connect / Hub features, and anything that needs
arbitrary JavaScript, CSS, HTML or remote URLs (`custom_css`, `global_css`, navigation `[[[ ]]]` JavaScript, remote
images and feeds).

## What renders

56 of Ultra Card's 116 module types render (52 natively, counting `pagebreak`, and 4 through a related module); the other 60 show a short note
with the reason, and the rest of the card renders normally. An unknown `type` shows "Unknown module". Totals over
every option of the rendered modules plus the card, row, column, design, logic and action options:
**1047 supported, 105 partly, 594 not** (1746 options).

| Module | Supported / partly / total | Notes |
| --- | --- | --- |
| `text` | 18 / 3 / 34 | Rich text is shown as plain text; italic, underline, fonts and hover effects aren't available. |
| `separator` | 18 / 2 / 25 | All styles; `shadow` is a soft line. |
| `image` | 20 / 5 / 50 | `/local/…` files, entity and camera pictures. Uploads, remote URLs, filters, rotation and hover effects: no. |
| `info` + items | 9 / 2 / 13 + 33 / 2 / 44 | Grid of items; per-item layout, sizes, colours, attribute, legacy click action, unified template. |
| `bar` | 79 / 8 / 124 | All value sources (entity, attribute, difference, time progress, range, template), sides, limit, scale. Animations and gradient fills: no (the colour at the value is used). |
| `gauge` | 48 / 7 / 71 | All styles as arcs (240°, 270°, 180°, 360°, lines, blocks), segments, zones, ticks, pointer. 3D/neon effects and animation: no. |
| `icon` + items | 10 / 2 / 17 + 75 / 4 / 94 | Active/inactive states (incl. `>= 20`), colours, backgrounds, entity pictures, per-icon actions, templates and user visibility. Icon animations: no. |
| `graphs` | 35 / 5 / 93 | History line/area/bar/scatter charts (native Chart), pie/donut of current values, weather forecast. Many chart.js styling options: no. |
| `markdown` | 12 / 2 / 22 | Headings, paragraphs, lists, quotes, code, tables, rules; templates rendered by HA. Inline bold/italic is dropped. |
| `camera` | 20 / 2 / 43 | Refreshed snapshots (no live stream, audio or PTZ buttons). |
| `camera_grid` | 11 / 2 / 34 | Camera, image, text and clock tiles in columns; spotlight and paging: no. |
| `clock` | 15 / 0 / 16 | 12/24 h, seconds, date styles, time zone. |
| `weather` | 19 / 0 / 24 | Current conditions and a daily/hourly forecast. |
| `status_summary` | 24 / 0 / 32 | Listed entities with time since change and state/time colours. Auto-filter (whole home): no. |
| `todo_list` | 10 / 0 / 11 | Items via `todo.get_items`, check off, add. |
| `native_card`, `external_card` | 2 / 0 / 2, 5 / 0 / 5 | Rendered by the app (`ChildCard`) with that card's own permissions. |
| `button` | 14 / 1 / 18 | Label, icon, colours, entity state colours, actions. |
| `spinbox` | 22 / 2 / 27 | `input_number` / `number`, or a local value. |
| `dropdown` | 10 / 3 / 22 | Manual options with actions, or a `select` / `input_select`. |
| `toggle` + points | 17 / 1 / 21 + 11 / 0 / 13 | Segmented buttons; active point from `match_state` or the tracking entity. |
| `slider_control` + bars | 28 / 4 / 72 + 23 / 5 / 49 | Brightness, colour temperature, hue, RGB channels, numeric (input_number, cover, fan, volume, climate). Overlay/split layouts: no. |
| `light` | 9 / 1 / 16 | Preset buttons (brightness, colour, temperature, effect, transition). |
| `climate` | 24 / 3 / 36 | Dial, ± steppers, power, modes, fan and preset menus. Dragging the dial: no. |
| `cover` | 14 / 1 / 20 | Open/stop/close, position and tilt; several covers. |
| `fan` | 14 / 1 / 19 | Power, speed, steppers, presets, oscillation, direction. |
| `lock` | 15 / 2 / 23 | Lock/unlock/open, confirmation, local PIN. |
| `media_player` | 33 / 1 / 49 | Art, track, live progress, seek, transport, volume, source, shuffle/repeat, auto-hide. Visualizers and blur: no. |
| `humidifier` | 10 / 0 / 15 | Power, target, modes. |
| `timer` | 8 / 1 / 14 | Local countdown with presets and an action at zero, or a `timer.*` entity. |
| 9 helper inputs | see below | `boolean_input`, `button_input`, `counter_input`, `number_input`, `slider_input`, `select_input`, `text_input`, `datetime_input`, `color_input`. |
| `horizontal`, `vertical` | 7 / 1 / 9, 6 / 1 / 8 | Nested layouts. |
| `stack` | 6 / 0 / 7 | Layers by anchor and offset. |
| `grid_layout` | 12 / 1 / 14 | Fixed or auto-fit columns, column spans. |
| `scroll_row` | 4 / 0 / 7 | Horizontal scrolling. |
| `state_switcher` | 2 / 0 / 4 | The first child whose conditions match, else the fallback. |
| `flip_card` | 4 / 1 / 7 | Front/back by tap or entity (no animation). |
| `accordion` | 14 / 1 / 23 | Open/close, default open, opened by conditions. |
| `tabs` | 19 / 1 / 36 | Tabs on any side, icons, colours. |
| `popup`, `drawer` | 31 / 3 / 61, 13 / 3 / 17 | Trigger button/icon/image opens the modules in a sheet; auto-close timer. |
| `slider` (carousel) | 18 / 2 / 38 | Pages split at `pagebreak`, arrows, dots, swipe, auto-play, loop. |
| `animated_clock`, `animated_weather`, `animated_forecast`, `linked_row` | partly | Drawn as `clock`, `weather` (current / forecast only) and `vertical`; their own animation and styling options aren't available. `linked_row` shows its stored modules (no cloud sync). |

### Modules that don't render

| Module type | Reason |
| --- | --- |
| `navigation` | A navigation bar outside the card; plugins draw only inside their card. |
| `background`, `video_bg`, `dynamic_weather`, `living_canvas`, `screensaver` | They change the whole dashboard view, not the card. |
| `map`, `rain_radar` | No map view in the app; radar tiles come from the internet (plugins have no network access). |
| `rss_feed`, `sports_score` | Load data from the internet. |
| `daily_briefing`, `anomaly_watch` | Need Ultra Card Connect / AI services. |
| `assist_chat` | No Assist conversation API for plugins. |
| `dynamic-list` | Its modules come out of a template at runtime; they aren't in the card config, so the app can't grant their entities. |
| `activity_feed`, `alert_center`, `area_summary`, `auto_entity_list`, `battery_monitor`, `battery_fleet`, `update_monitor`, `vampire_power`, `right_now` | They scan all of the home's (or an area's) entities. A plugin reads only entities named in its config. |
| `unifi` | UniFi network data (no integration profile). |
| `bambu`, `printer_3d`, `energy_price`, `energy_display`, `solar_analytics`, `calendar`, `people`, `grid`, `qr_code`, `lunar_phase`, `vacuum`, `alarm_panel`, `washer`, `dryer`, `dishwasher`, `fridge`, `range`, `boiler`, `train`, `vehicle`, `vehicle_maintenance`, `tv_remote`, `lawn_mower`, `irrigation`, `scheduler`, `detection_events`, `bin_collection`, `family_board`, `plant_care`, `laundry_tracker`, `time_machine`, `virtual_pet`, `cleaning_zones`, `dog_duty`, `floorplan` | Not ported yet (the SDK could draw most of them; they're large, less common modules). |
| `badge_of_honor` | Ultra Card Pro membership badge. |

## Card, rows and columns

| Option | Supported | Notes |
| --- | --- | --- |
| `layout.rows` | yes | Also a top-level `rows` (as in some of the original's docs). |
| `layout.gap` | yes | Space between rows. |
| `_config_version` | yes | Below 2 (or missing): modules get the original's implicit 8 px top/bottom margin. |
| `card_background`, `card_border_radius`, `card_border_color`, `card_border_width`, `card_transparent` | yes | Drawn inside the app's card frame. |
| `card_background_image_type`, `card_background_image`, `card_background_image_entity`, `card_background_size` | partly | `/local/…` files and entity pictures; cover/contain only. Uploads and URLs: no (the app loads only `/local/` files and entity pictures). |
| `card_padding` | partly | The app's card frame has its own padding; extra padding is added only with a background. |
| `card_margin`, `card_overflow`, `card_shadow_*` (6), `card_background_repeat`, `card_background_position` | no | The app owns the card frame; no shadows or background tiling. |
| `display_mode`, `display_conditions`, `user_visibility`, `hidden_on_devices` | yes | See Logic. |
| `card_unified_template_mode`, `card_unified_template` | no | Card appearance from a template isn't available. |
| `theme`, `uc_theme`, `global_css`, `responsive_scaling`, `haptic_feedback`, `nav_templates` | no | No HA themes, Ultra Card themes or CSS in the app; the app does its own haptics; navigation module only. |
| `card_name`, `favorite_colors`, `disable_navigation_js_templates`, `allow_navigation_js_from_untrusted`, `_customVariables` | – | Editor, backup and JavaScript settings; nothing to draw. Custom `$variables` in templates aren't expanded. |
| Row `columns`, `column_layout` (all layout ids and the legacy `50-50`… ids), `custom_column_sizing` (`fr`, px, %, `repeat()`) | yes | Columns wrap to new lines when there are more columns than tracks, like the original's grid. |
| Row `responsive_column_layouts` (laptop, tablet, mobile) | yes | By the app window's width (mobile ≤ 600 pt). |
| Row `gap`, `column_alignment`, `full_width`, `width_percent`, `background_color`, `padding`, `margin`, `border_*`, `design`, conditions, actions | yes | Row actions disable the actions of what's inside (as in the original). |
| Row `content_alignment`, `columns_template` | no | Template-generated columns aren't in the config (see `dynamic-list`). |
| Column `modules`, `vertical_alignment`, `background_color`, `padding`, `margin`, `border_*`, `design`, conditions, actions | yes | |
| Column `horizontal_alignment` | partly | left / center / right / stretch; `space-between`/`space-around`/`justify` lay the modules out in a row. |
| Column `modules_template` | no | As `columns_template`. |
| Row / column `unified_template` (`visible`), `template_mode` + `template` | yes | Rendered by Home Assistant. |

## Common module options

| Option | Supported | Notes |
| --- | --- | --- |
| `design` (see below), `margin`, `padding`, `border`, `border_radius`, `background_color` | yes | Legacy fields and the Design tab; the Design tab wins. |
| `background_image_type`, `background_image`, `background_image_entity`, `background_size` | partly | `/local/…` and entity pictures, cover/contain. |
| `background_position`, `background_repeat`, `custom_css`, `intro_animation`, `outro_animation`, `animation_duration`, `animation_delay`, `animation_timing` | no | No CSS or animations in plugins. |
| `display_mode`, `display_conditions`, `user_visibility`, `hidden_on_devices`, `stack_layer` | yes | |
| `confirm_action` | yes | The app's confirmation dialog. |
| `confirm_action_confirm_text`, `confirm_action_cancel_text`, `confirm_action_show_confirm_button`, `confirm_action_show_cancel_button` | no | The app's dialog has its own buttons. |
| `hide_when_empty`, `close_popup_after_action` | no | |
| `enable_hover_effect`, `hover_*` (every module) | no | Touch screens have no hover. |

### Design tab (`design`)

Responsive designs (`base`, `desktop`, `laptop`, `tablet`, `mobile`) are merged for the app window's width.

| Option | Supported | Notes |
| --- | --- | --- |
| `color`, `font_size`, `font_weight`, `text_align`, `text_transform` | yes | Inherited by the module's texts (and children of layout modules). Font sizes in px/rem/em. |
| `white_space` | partly | `nowrap`/`pre` keep text on one line. |
| `line_height`, `letter_spacing`, `font_family`, `font_style` | no | Text uses the app's type styles; no italics or custom fonts. |
| `background_color` | yes | Hex, `rgb()`/`rgba()`, `hsl()`, colour names, `var(--primary-color)` and other HA theme variables (as theme colours). Gradients use their first colour. |
| `background_image_type`, `background_image`, `background_image_entity`, `background_size` | partly | As above. |
| `background_repeat`, `background_position`, `backdrop_filter`, `background_filter` | no | |
| `margin_*`, `padding_*` (8) | yes | Even values become padding, uneven ones spacer frames. px, rem, %, vw, vh. |
| `width`, `height`, `max_width`, `max_height`, `min_width`, `min_height` | yes | |
| `border_radius` | partly | Capped at 24 pt (the app's limit); `50%` circles larger than 48 pt become rounded squares. |
| `border_style`, `border_width`, `border_color` | partly | Dashed, dotted and double borders are drawn solid. |
| `gap` | yes | Space between a column's / layout's modules. |
| `position`, `top`, `bottom`, `left`, `right`, `z_index`, `overflow`, `clip_path`, `transform_*` (4) | no | No absolute positioning or transforms (use the `stack` module). |
| `text_shadow_*` (4), `box_shadow_*` (5) | no | No shadows. |
| `animation_type`, `animation_entity`, `animation_trigger_type`, `animation_attribute`, `animation_state`, `intro_*`/`outro_*`/`animation_*` timings (9), `hover_effect` | no | No animations. |
| `logic_entity`, `logic_attribute`, `logic_operator`, `logic_value` | yes | One more condition that must hold. |
| `extra_class`, `element_id`, `css_variable_prefix` | no | No CSS. |

## Logic (conditions)

| Option | Supported | Notes |
| --- | --- | --- |
| `display_mode`: `always`, `every`, `any`, `never` | yes | |
| `entity_state` / `entity_attribute` with `=`, `!=`, `>`, `>=`, `<`, `<=`, `contains`, `not_contains`, `has_value`, `no_value` | yes | Numbers compare as numbers, like the original. |
| `time` (`time_from`, `time_to`, across midnight) | yes | The app's clock, checked every minute. |
| `template` | yes | Rendered live by Home Assistant from the config path. |
| `enabled: false` | yes | |
| `user_visibility` (`show` / `hide`, `users`) | yes | Matches HA user ids or display names; the plugin only learns whether the signed-in user is in the list. |
| `hidden_on_devices` | yes | By the app window's width: mobile ≤ 600, tablet ≤ 1024, laptop ≤ 1380 pt. |

## Actions

| Option | Supported | Notes |
| --- | --- | --- |
| `tap_action`, `hold_action`, `double_tap_action` | yes | On modules, rows and columns; per icon, info item, toggle point, dropdown option, bar side. |
| `default` (and a missing tap action on a module with an entity) | yes | Like the original: buttons press, scripts and scenes run, switches/lights/fans/locks/covers toggle, others open more-info. |
| `more-info`, `toggle`, `navigate`, `perform-action` / `call-service` (`service`, `perform_action`, `data`, `service_data`, `target`, `entity`) | yes | The app's own action handling. |
| `target` | partly | Entity targets only (no `device_id` / `area_id`), and the entity must be readable by the card (see Permissions). |
| `url`, `url_target` | no | Plugins can't open URLs. |
| `assist`, `pipeline_id`, `start_listening` | no | No Assist access. |
| Legacy `click_action` / `service` of info items and `single_click_action` of images | yes | |

## Templates

Unified templates (`unified_template_mode` + `unified_template` on text, icons, info items, bars, gauges, graphs,
spinboxes, cameras, markdown), template conditions, markdown with `{{ }}` and row/column visibility templates are
rendered **by Home Assistant** from their config path, live. A unified template gets the variables `entity`, `state`,
`name`, `attributes`, `unit`, `domain`, `device_class`, `friendly_name`, `state_number`, `state_boolean` and
`config`, and may return text or JSON with `content`, `state_text`/`state`, `color`, `icon`, `icon_color`, `name`,
`name_color`, `state_color`, `value`, `value_min`, `value_max`, `label`, `gauge_color`, `colors`, `global_color`,
`button_background_color`, `button_text_color`, `value_color`, `container_background_color`, `entity`, `visible`,
`active`.

The app allows **8 live templates per card**; they go to the first 8 in the card (card, then rows, columns and
modules in order). Template conditions beyond that count as met, unified templates beyond that are ignored. Custom
`$variables` (Hub) aren't expanded. `bar` `ticks`/`left_label`/`right_label` and `graphs` `pie_fill` aren't used.

## Module options

Options not listed in a module's table are supported. "No" options of every module also include the hover options.

### text

| Option | Supported | Notes |
| --- | --- | --- |
| `text`, `icon`, `icon_color`, `icon_position`, `icon_size`, `font_size`, `text_size`, `color`, `alignment`, `bold`, `uppercase`, `text_transform`, actions, unified template | yes | |
| `rich_text_content` | partly | Shown as plain text with line breaks and list bullets; inline formatting is dropped (Text is never rich). |
| `font_weight` | partly | Four weights (regular, medium, semibold, bold). |
| `hide_if_no_link` | partly | Hidden when neither a link nor a tap action is set. |
| `link`, `link_underline` | no | URL links can't be opened. |
| `italic`, `underline`, `strikethrough`, `font_style`, `font_family`, `line_height`, `letter_spacing` | no | Not available on the app's Text. |

### separator

| Option | Supported | Notes |
| --- | --- | --- |
| `separator_style` | partly | line, double line, dotted, double dotted, blank; `shadow` is a soft wide line. |
| `width_percent` | partly | % or px. |
| `title_italic`, `title_strikethrough`, `title_underline` | no | Not available on Text. |

### image

| Option | Supported | Notes |
| --- | --- | --- |
| `image_type` | partly | `url` (with a `/local/…` path), `entity`, `attribute`, `none`. `upload` (stored under `/api/image/serve/…`) and `default` (a built-in picture) show a placeholder. |
| `image`, `image_url` | partly | `/local/…` paths, also as full HA URLs; other URLs: no (plugins can't load remote images). |
| `image_fit`, `object_fit` | partly | cover/fill → fill, contain/scale-down → fit. |
| `image_attribute` | partly | A `/local/` path in the attribute, else the entity's picture. |
| `single_url`, `link_enabled`, `link_url`, `link_target` | no | URLs can't be opened. |
| `box_shadow`, `filter_*` (6), `rotation`, `hover_enabled`, `hover_*` (10) | no | No shadows, filters, rotation or hover. |

### info and info items

| Option | Supported | Notes |
| --- | --- | --- |
| `alignment`, `allow_wrap` | partly | Items sit in equal grid cells (`columns`); each item's `overall_alignment` places it. |
| Item `click_action` | partly | All but `url`. |
| Item `unified_template` | partly | `name`, `state_text`, `icon`, `icon_color`, `name_color`, `state_color`. |
| Item `text_italic`, `text_strikethrough`, `name_italic`, `name_strikethrough`, `url`, `content_distribution`, `icon_alignment` | no | |

### bar

| Option | Supported | Notes |
| --- | --- | --- |
| `percentage_type` (entity, attribute, difference, time progress, range, template), min/max, `bar_direction`, `bar_size`, `height`, `bar_radius`, `bar_width`, `bar_alignment`, `border_radius`, value/percentage label, `left_*`/`right_*` (titles, entities, sizes, colours, actions), colours, `dot_color`, `limit_entity`, `limit_color`, `show_scale` with divisions, labels and custom ticks, range current marker | yes | |
| `bar_style` | partly | flat, outline and minimal (line with a dot) are drawn; glossy/embossed/glass/neon/metallic/neumorphic/dashed/dots are flat. |
| `use_gradient`, `gradient_stops`, `gradient_display_mode` | partly | The fill takes the gradient's colour at the value; a gradient fill isn't available. |
| `left_condition_type`, `right_condition_type` | partly | `entity` conditions; `template`: no. |
| `percentage_text_alignment` | partly | left / center / right; `follow-fill`: no. |
| `unified_template` | partly | `value`, `value_min`, `value_max`, `label`, `color`. |
| `glass_blur_amount`, `label_alignment`, `percentage_text_italic`, `percentage_text_strikethrough`, `minimal_icon_*` (7), `scale_mobile_*` (4), `animation`, `bar_animation_*` (19) | no | No blur, animations or minimal-style icons. |

### gauge

| Option | Supported | Notes |
| --- | --- | --- |
| Values (entity, attribute, template), min/max, size, thickness, `flip_horizontal`, colour modes, segments, zones, value/name position, size, colour, offsets, bold, uppercase, `value_format` (`%.1f`, `%d`, `{value}`), min/max labels, ticks, pointer (length, width, colour) | yes | |
| `gauge_style` | partly | Drawn as arcs: modern/basic/inset/3d/neon/block/lines 240°, speedometer 270°, arc/digital 180°, radial/minimal 360°; `lines` and `block` as segments. 3D, neon, inset and LCD looks: no. |
| `pointer_style` | partly | needle/triangle/arrow, line, circle/highlight/cap; `icon` and `custom` draw a needle. |
| `use_gradient`, `gradient_stops`, `gradient_display_mode` | partly | Colour at the value. |
| `unified_template` | partly | `value`, `value_min`, `value_max`, `gauge_color`. |
| `pointer_icon*` (3), `*_italic`, `*_underline`, `*_strikethrough` (6), `show_tick_labels`, `tick_label_font_size`, `gauge_animation_*` (3) | no | |

### icon and icon items

| Option | Supported | Notes |
| --- | --- | --- |
| `alignment`, `allow_wrap` | partly | Icons sit in `columns` equal cells; `allow_wrap: false` keeps them on one line. |
| `content_distribution`, `overall_alignment`, `name_alignment` | no | |
| Item states, attributes, icons, colours (incl. state and entity colours), show/hide per state, sizes, gaps, custom texts, `display_attribute`, units, `icon_background` + colour + padding, container background, actions, `user_visibility`, unified template (`icon`, `icon_color`, `name`, `name_color`, `state_text`, `state_color`, `container_background_color`, `active`) | yes | |
| Item `icon_background`, `container_background_shape` | partly | Circles are capped at a 24 pt corner radius. |
| Item `show_entity_picture` | partly | When the item sets no icon. |
| Item `icon_state_gap`, `vertical_alignment`, `background_repeat/position/size`, `active_icon_animation`, `inactive_icon_animation` | no | No animations. |
| Item legacy `click_action`, `double_click_action`, `hold_action_legacy`, `navigation_path`, `url`, `service`, `service_data` | no | The original resolves a missing tap action smartly; so does the plugin. |
| Item `*_locked`, `internal_name` | – | Editor-only. |

### graphs

| Option | Supported | Notes |
| --- | --- | --- |
| `data_source` (history, forecast), `forecast_*`, `entities` (entity, name, attribute, forecast attribute, colour, `fill_area`), `time_period`, title (size, colour), legend, info overlay, axes on/off, `y_axis_min`/`max`, `smooth_curves`, `chart_height`, `data_points_limit`, donut `inner_radius`, `start_angle`, `slice_gap`, `show_percentages` | yes | |
| `chart_type` | partly | line, area, bar, scatter, pie, donut; bubble → scatter, histogram/waterfall → bar, combo/radar/heatmap → line. |
| `time_period` | partly | 90d / 365d are capped at 31 days (the app's history limit). |
| `legend_position`, `use_fixed_y_axis`, item `chart_type_override` | partly | |
| `unified_template` | partly | `colors`, `global_color`. |
| Custom periods, grid and axis styling (labels, colours, grid lines), `normalize_values`, `data_aggregation`, zoom/pan/tooltips, line tension, fill opacity, points, bar sizes/stacking/orientation, exploded slices and labels, bubble/radar/heatmap/waterfall options, dual axes, `background_color`, `chart_width`, `chart_alignment`, `info_position`, item `show_points`, `line_width`, `line_style`, `is_primary`, `label_show_*` | no | The native chart has a fixed style. |

### markdown

| Option | Supported | Notes |
| --- | --- | --- |
| `markdown_content` | partly | Block elements (headings, paragraphs, lists incl. task lists, quotes, code blocks, tables, rules); inline formatting and links are shown as plain text. |
| `enable_html` | partly | HTML is shown as text. |
| `link`, `hide_if_no_link`, `font_family`, `line_height`, `letter_spacing`, `enable_code_highlighting` | no | |

### camera and camera_grid

| Option | Supported | Notes |
| --- | --- | --- |
| `entity`, name and position, size, aspect ratio, fit, radius, `refresh_interval`, `fallback_image` (`/local/`), unavailable state | yes | |
| `view_mode`, `live_view` | partly | Snapshots refreshed every 5–300 s; no live stream. |
| `tap_opens_fullscreen`, crop (4), controls, audio, mode badge, live/fullscreen triggers (6), `action_buttons*`, `image_quality`, `rotation`, `audio_enabled` | no | |
| Grid `tiles` (camera, image, text, clock), `columns`, `gap`, tile ratio and radius, names, refresh | yes | |
| Grid `layout`, `view_mode` | partly | Regular grid. |
| Grid spotlight (6), motion (3), paging (4), status badges, snapshot time, `fallback_image`, `name_position`, `min_tile_width`, `adaptive_streaming`, tile tap/hold | no | |

### Controls

| Module | Not supported | Partly |
| --- | --- | --- |
| `button` | legacy `action` (LinkAction) | `style`: flat and outline (other looks are flat) |
| `spinbox` | module actions | `button_style`, unified template (button and value colours) |
| `dropdown` | `control_alignment`, `menu_direction`, `visible_items`, unified template, module actions | `entity_option_customization` (icons), `control_icon` (left side), `closed_title_mode` |
| `toggle` | module actions; point `unified_template` | `visual_style`: all styles are segmented buttons |
| `slider_control` | overlay/outside/split layouts and positions (11 + 13 per bar), `slider_track_color`, glass, auto contrast, state line (5), bar label, toggle styling (4), colour picker (3), animation, haptics, `invert_direction`, deprecated light/cover modes (4), module actions | `slider_style`, `slider_radius`, gradients (light preset tracks), `attribute` bars (read-only) |
| `light` | `show_feedback`, module actions | `button_style` |
| `climate` | dial dragging, animations, `info_position`, `temp_control_size`, module actions | `temperature_unit` (label), fan/preset layout (menus) |
| `cover` | `layout_multi`, tilt buttons, module actions | `layout` |
| `fan` | `alignment`, module actions | `layout` |
| `lock` | `unlock_pattern`, `ask_code`, `alignment`, module actions | `unlock_style` (PIN; slide and pattern ask for confirmation), `layout` |
| `media_player` | `card_size`, sound mode, expandable, dynamic colours, blur (4), visualizers (2), `background_color`, `button_color`, module actions | `layout` |
| `humidifier` | `secondary_text_color`, `card_background_color`, module actions | – |
| `timer` | snooze / dismiss (2), module actions | `style`: circle, progress bar, digital; background fill is a thick bar |
| `clock` | `entity` | – |
| `weather` | wind direction, gust, precipitation, dew point, `card_background_color` | – |
| `status_summary` | auto filter (3, needs every entity), last-change header, row height, header background, unified template | – |
| `todo_list` | `card_background_color` | – |

### Helper inputs

| Module | Not supported | Partly |
| --- | --- | --- |
| `boolean_input` | module actions | `toggle_style` (a switch) |
| `button_input` | `button_style`, module actions | – |
| `counter_input` | module actions | – |
| `number_input` | `input_appearance`, `focus_color`, module actions | – |
| `slider_input` | `track_color`, `thumb_size`, module actions | – |
| `select_input` | module actions | `select_style` (segmented up to 5 options, chips, else a menu) |
| `text_input` | `input_appearance`, `multiline`, `rows`, prefix/suffix icons, clear button, `focus_color`, module actions | – |
| `datetime_input` | `focus_color`, module actions | – |
| `color_input` | `preview_size`, module actions | `color_mode`, `show_hex_input` (shown, picked from 7 swatches) |

"Module actions" are the tap/hold/double-tap of a module whose surface is itself a control.

### Layout modules

| Module | Not supported | Partly |
| --- | --- | --- |
| `horizontal` | `wrap` | `gap_unit` (px, rem, em) |
| `vertical` | `alignment` (vertical distribution) | `gap_unit` |
| `stack` | `clip_overflow` | – |
| `grid_layout` | `dense_packing` | `item_spans` (column spans) |
| `scroll_row` | `snap_align`, `show_arrows`, `fade_edges` | – |
| `state_switcher` | `transition`, `transition_duration` | – |
| `flip_card` | `flip_direction`, `flip_duration` | `flip_trigger: hover` flips on tap |
| `accordion` | `panel_width`, side headers (2), `expand_style`, `close_on_outside_click`, module actions | `expand_direction` (up/down) |
| `tabs` | hover switching and colours (3), `wrap_tabs` (tabs scroll), tab/content border styling (5), `tab_padding`, `track_background`, `font_weight`, `transition_duration`, module actions | `style` |
| `popup` | `trigger_module_id`, sheet layout, size, padding, radius, animations (4), close button styling (6), title/popup/overlay colours (6), `trigger_mode` / `trigger_conditions` / `auto_close` / `default_open` (the app opens a sheet only after a tap), `trigger_button_icon_size` | `trigger_type` (`page_load` / `logic` / `module` show the button), `trigger_button_style`, `trigger_image_type` |
| `drawer` | `drawer_background` | `drawer_position` / `drawer_size` (a sheet), `show_close_button` |
| `slider` | pagination size/overlay, arrow styling (4), transition effects (2), `pause_on_hover`, keyboard/mouse wheel, centred / several slides per view (4), `vertical_alignment`, module actions | `pagination_style` (dots, dash, numbers), `slider_direction` (vertical swipes) |

## Permissions

- **Entities** (read): entity ids written in the card config at these paths (the app reads nothing else). With
  `M` = `layout.rows[].columns[].modules[]` (30 paths, up to 8 levels):
  - every string of a module, of its nested objects and of its list items: `M.*`, `M.*.*` (actions' `entity`,
    `design.*_entity`), `M.*.*.*` (action `target.entity_id` / `data.entity_id`, responsive design), `M.*[].*`
    (icons, info items, graph entities, slider bars, light preset `entities`, toggle points, conditions, and the
    options of nested modules), `M.*[].*.*` and `M.*[].*.*.*` (actions of items and of nested modules, with targets);
  - modules one more level down (children of layout modules, and **modules inside `tabs`**, `sections[].modules[]`):
    `M.*[].*[].*`, `M.*[].*[].*.*`, `M.*[].*[].*[].*` (their options, actions' `entity`, design, items and conditions);
  - rows and columns: `layout.rows[].*.*`, `layout.rows[].*[].*`, `layout.rows[].*.*.*` and the same three for
    `layout.rows[].columns[]` (conditions, actions with targets, design), the card's `display_conditions[].entity`
    and `card_background_image_entity`;
  - the module paths and the row/column paths (without targets) under a top-level `rows`.
  The broad `*` paths are needed because Ultra Card has well over a hundred entity options; they only reach strings
  the user wrote into this card.
- **Sensitive domains**: `camera` (camera and camera-grid modules, pictures of camera entities), `lock` (lock module),
  `cover` (garage/gate/door covers in cover modules and sliders). They're read only when named in the card.
- **Services**: `homeassistant.toggle` (toggle actions, switches, smart default taps), and the services the control
  modules call on their own entities: `light.turn_on/turn_off/toggle`, `climate.set_temperature/set_hvac_mode/
  set_fan_mode/set_preset_mode`, `cover.open_cover/close_cover/stop_cover/set_cover_position/
  set_cover_tilt_position`, `fan.set_percentage/set_preset_mode/oscillate/set_direction`, `lock.lock/unlock/open`,
  `media_player.*` transport, volume, source, shuffle, repeat, seek, power (12), `humidifier.set_humidity/set_mode`,
  `input_number`/`number.set_value`, `input_select`/`select.select_option`, `input_text`/`text.set_value`,
  `input_datetime.set_datetime`, `input_button`/`button.press`, `counter.increment/decrement/reset`,
  `scene.turn_on`, `script.turn_on` (the original's default tap on scenes and scripts), `timer.start/pause/cancel`,
  `todo.get_items/update_item/add_item`. Every call targets an entity the card can read.
- **Services from the config** (20 paths): the `service` / `perform_action` of module, row and column actions and of
  item actions (icons, toggle points, dropdown options, bar sides, `on_expire_action`), of nested modules and their
  items (`M.*.service`, `M.*.perform_action`, `M.*[].*.service`, `M.*[].*.perform_action`, `M.*[].*[].*.service`,
  `M.*[].*[].*.perform_action`, legacy item `service`, image `single_service`), never `homeassistant.*`, `notify.*`,
  scripts, automations, locks or alarms from the config.
- **History**: the graphs module's history charts.
- **Templates**: unified templates, template conditions, markdown templates and row/column visibility templates
  written in this card's config.

## Limits (SDK gaps)

- **Config path depth.** `configKeys` and `servicesFromConfig` reach 8 levels; a module already sits 4 levels deep
  (`layout.rows[].columns[].modules[]`). Everything up to one nesting level below a module is granted, including
  tabs and action targets. What's still out of reach (9+ levels): the `target.entity_id` / `data.entity_id` of item
  actions inside nested modules or tabs (an icon in a `horizontal`), items of modules nested two layout levels deep
  (a `horizontal` inside a `vertical` inside a column), and modules inside tabs inside a layout module. Use the
  action's `entity` (or name the entity in a module option) there. Such entities look unavailable and their actions
  are refused; templates, time conditions and native cards work at any depth.
- **Services named deeper than 8 levels** are allowed only when they're in the manifest's service list.
- **8 templates per card** (see Templates).
- **No CSS**: shadows, gradients as fills, filters, transforms, animations, fonts, italics/underline, `custom_css`.
- **No URLs or network**: remote images, `url` actions, feeds, maps.
- **Sheets open only after a tap**: popups can't open on page load or by logic.
- **Whole-home modules** need entities that aren't named in the config.

## Credits

Based on the design and config format of [Ultra Card](https://github.com/WJDDesigns/Ultra-Card) (MIT, © 2024
WJDDesigns; see `LICENSE-ORIGINAL`). The code is a reimplementation.
