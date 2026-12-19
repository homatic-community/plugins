# Calendar Card Pro

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [calendar-card-pro](https://github.com/alexpfau/calendar-card-pro) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Calendar Card Pro](https://github.com/alexpfau/calendar-card-pro) (Alex Pfau): your Home Assistant
calendars as an agenda list, day columns or a month, with a date column, accent bars, per-calendar colours, labels,
filters and text replacement, countdowns, a progress bar for running events, multi-day handling, weather in the date
column, a toolbar (paging, layout switcher, refresh, calendar filter, own buttons) and an event details sheet. The card is
`custom:calendar-card-pro` and reads the same Lovelace config, so an existing card works as is for the options marked
"yes". What isn't in this version (to-do lists, the hour grid, editing events) is listed below with the reason.

```yaml
type: custom:calendar-card-pro
entities:
  - calendar.family
  - entity: calendar.work
    accent_color: "#ff6347"
    label: mdi:briefcase
    blocklist: Private|Conference
days_to_show: 3
show_countdown: true
toolbar:
  show: true
```

Colours are hex values (`#rrggbb`) or the card's CSS variables for text and primary colour (`var(--primary-text-color)`,
`var(--secondary-text-color)`, `var(--primary-color)`); other CSS (`color-mix()`, other variables) falls back to the
default. Sizes are `px` / `em` lengths; `calc()`, percentages and keywords fall back to the default. Options the original
reads inside a view block (`list:`, `column:`, `month:`) work there and at the top level, like in the original.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `config_version` |  | yes | Ignored (the editor's format marker) |
| `entities` | required | yes | Entity ids or objects; only `calendar.*` entities load events (others are skipped) |
| `view` | `list` | partly | `list`, `column` and `month`. `grid` (hour axis) shows the columns layout with a note: not in 0.1.0 |
| `start_date`, `days_to_show` | today, `3` | yes | `YYYY-MM-DD`, anchors (`today`, `start_of_week`, a weekday) with `+N`, `-N`, `+Nw`, `+sat` offsets; at most 31 days. SDK limit: a calendar window is at most 62 days |
| `compact_days_to_show`, `compact_events_to_show`, `compact_events_complete_days`, `list.compact_days_to_show`, `list.compact_events_to_show`, `list.compact_events_complete_days` |  | yes | List view; a Show more / Show less line expands the card |
| `event_order`, `skip_first_events`, `list.event_order`, `list.skip_first_events` | `earliest_first` | yes | `latest_first` reverses days and events |
| `show_empty_days`, `show_empty_today`, `empty_day_text` | `false` | yes | Column view starts with `show_empty_days: true` like the original |
| `hide_when_empty` | `false` | partly | The list renders nothing, but the app still draws the empty card frame |
| `filter_duplicates`, `duplicate_accent_color` | `false` | yes | `true`, `ignore_location`, `merge_locations` |
| `split_multiday_events` | `false` | yes | `true` by default in column view |
| `multiday_banners` | `true` | no | Banners across days exist only in grid and month view; the month here marks events per day |
| `lanes`, `min_lane_width`, `lane_separator_width`, `lane_separator_color`, `lanes_fallback`, `list.lanes_fallback`, `entities[].lane` |  | no | Lanes (a column per calendar inside each day) need a layout that shares widths between columns of different content; not in 0.1.0 |
| `event_type` | `all` | yes | Card wide and per calendar |
| `language` | system | partly | Dates follow the value; texts are English and Hungarian |
| `list`, `column`, `month` |  | yes | View blocks that override shared options, plus their own options below |
| `time_grid`, `time_grid.day_header_gap`, `time_grid.day_header_separator_width`, `time_grid.day_header_separator_color`, `time_grid.min_day_width`, `time_grid.min_days_to_show`, `time_grid.min_days_fallback`, `time_grid.start_time`, `time_grid.end_time`, `time_grid.slot_minutes`, `time_grid.weekend_background_color`, `time_grid.today_background_color`, `time_grid.hour_height`, `time_grid.hour_line_width`, `time_grid.hour_line_color`, `time_grid.allday_band_line_width`, `time_grid.allday_band_line_color`, `time_grid.axis_width`, `time_grid.show_axis_labels`, `time_grid.axis_label_minutes`, `time_grid.show_now_line`, `time_grid.overlap_layout`, `time_grid.max_simultaneous_events`, `time_grid.allday_band_max_rows` |  | no | The grid view isn't built in 0.1.0 (it needs overlapping event blocks on an hour axis) |
| `column.day_header_gap`, `column.min_day_width`, `column.min_days_to_show`, `column.min_days_fallback` | `8px`, `140`, `1`, `list` | yes | Columns are shed on narrow cards; `cramp` scrolls sideways, `list` falls back to the agenda |
| `column.day_header_separator_width`, `column.day_header_separator_color` |  | no | No rule under day headers |
| `month.start`, `month.weeks`, `month.min_day_width`, `month.weekend_background_color`, `month.today_background_color`, `month.cell_event_font_size` | `month`, `6`, `80` | yes | Below `min_day_width` per day the narrow form is drawn: coloured dots, and the picked day's events under the weeks |
| `month.card_height`, `month.card_max_height`, `month.narrow_card_height`, `month.narrow_card_max_height`, `month.cell_time_font_size` |  | partly | Heights become a scrolling cap (`card_max_height` / `card_height`); month cells don't show times |
| `list.date_vertical_alignment`, `date_vertical_alignment` | `middle` | yes |  |
| `list.today_indicator_position`, `today_indicator_position` | `15% 50%` | no | The dot sits left of the day number |
| `list.compact_card_height`, `list.compact_card_max_height`, `compact_card_height`, `compact_card_max_height` |  | no | Heights of the compact state aren't separate |
| `list.month_separator_label`, `list.month_separator_label_color`, `list.month_separator_label_font_size` | `false` | yes |  |
| `todo_lists`, `todo_lists.entity`, `todo_lists.name`, `todo_lists.color`, `todo_lists.label`, `todo_lists.label_type`, `todo_lists.label_icon_color`, `todo_lists.link_calendar`, `todo_lists.visibility`, `todo_lists.show_in_calendar`, `todo_lists.lane`, `day_line`, `todos`, `todos.show_completed`, `todos.show_notes`, `todos.sidebar`, `todos.sidebar_mode`, `todos.sidebar_min_rows`, `todos.sidebar_density`, `todos.sidebar_list_name_font_size`, `todos.sidebar_list_name_color`, `todos.sidebar_todo_font_size`, `todos.sidebar_todo_color`, `todos.sidebar_secondary_font_size`, `todos.sidebar_secondary_color`, `todos.sidebar_row_height`, `todos.allow_edit`, `todos.allow_delete`, `todos.view_in`, `toolbar.todos` |  | no | To-do lists. SDK gap: no way to read a `todo` list's items (they come from the `todo.get_items` service response) or to add, check off and edit them (`todo` entities aren't a readable item source) |
| `title`, `title_font_size`, `title_color` |  | yes | `title` with `{{ }}` is rendered by Home Assistant (needs the templates permission). With the toolbar on, the title is a small line and `title_font_size`/`title_color` style the month heading |
| `toolbar`, `toolbar.show`, `toolbar.navigation`, `toolbar.view_switcher`, `toolbar.view_switcher_layouts`, `toolbar.refresh`, `toolbar.legend`, `toolbar.size`, `toolbar.buttons`, `toolbar.buttons.icon`, `toolbar.buttons.name`, `toolbar.buttons.entity`, `toolbar.buttons.tap_action` | `false`, `true` | yes | Arrows page by `days_to_show` (month: by month), the home button returns to the start. `legend` (`menu` and `chips` both open a row of calendar chips) hides calendars on this device until the card reloads. The switcher choice is not remembered |
| `toolbar.reset`, `toolbar.search`, `toolbar.overlay`, `toolbar.add_event` |  | no | `reset`: the home button resets page and layout; `search` and `add_event`/`overlay`: no search, event editor or full-size overlay in 0.1.0. SDK gap for the full-size overlay: a plugin can't open a card as an app overlay |
| `background_color` |  | no | The card frame belongs to the app |
| `accent_color`, `vertical_line_width`, `day_spacing`, `event_gap`, `event_spacing`, `additional_card_spacing` | `2px`, `10px`, `0px`, `4px` | yes | `vertical_line_width` also takes `none`, `thin`, `medium`, `thick`; `accent_color: home-assistant` (the calendar's colour in HA) isn't readable and uses the app accent |
| `card_height`, `card_max_height`, `height`, `max_height` | `auto` | partly | Any pixel length becomes a scrolling cap on the events area (the smallest of them); no fixed minimum height |
| `show_week_numbers`, `show_current_week_number`, `week_number_font_size`, `week_number_color`, `first_day_of_week`, `day_separator_width`, `day_separator_color` |  | yes | `iso`, `us` (anything else counts as ISO); the week number shows above the first day of each week |
| `week_number_background_color`, `week_separator_width`, `week_separator_color`, `month_separator_width`, `month_separator_color` |  | no | No pills or rules between weeks and months |
| `month_separator_label`, `month_separator_label_color`, `month_separator_label_font_size` | `false` | yes |  |
| `today_indicator`, `today_indicator_color`, `today_indicator_size` | `tile` | partly | `tile`, `dot` (also `true`, `pulse`, `glow`: no animation), `false`; icons, emoji and images aren't drawn |
| `weekday_font_size`, `weekday_color`, `day_font_size`, `day_color`, `show_month`, `month_font_size`, `month_color`, `weekend_weekday_color`, `weekend_day_color`, `weekend_month_color`, `today_weekday_color`, `today_day_color`, `today_month_color`, `today_date_scale`, `today_date_font_weight`, `past_date_scale`, `past_date_font_weight`, `past_date_opacity` |  | yes | Weights: `bold`, `medium` or a number |
| `event_background_opacity`, `show_past_events`, `past_event_opacity`, `show_countdown_allday`, `countdown_max_days`, `countdown_exact_days`, `show_time_left`, `show_progress_bar`, `show_now_indicator`, `now_color`, `progress_bar_color`, `progress_bar_height`, `empty_day_color`, `event_font_size`, `title_max_lines`, `event_color`, `show_time`, `time_position`, `show_single_allday_time`, `show_multiday_allday_time`, `time_24h`, `time_two_digit_hours`, `show_end_time`, `show_duration`, `time_font_size`, `time_color`, `time_max_lines`, `show_location`, `show_location_allday`, `remove_location_country`, `location_icon_size`, `location_font_size`, `location_color`, `location_max_lines`, `show_description`, `show_description_allday`, `description_icon_size`, `description_font_size`, `description_color`, `description_max_lines` |  | yes | Month view shows no times, locations or descriptions in its day cells; the picked day's list does |
| `show_countdown` | `false` | partly | `true` works; `once_per_day` counts as `true` |
| `scroll_long_titles` | `false` | partly | Keeps the title on one line (no marquee scrolling) |
| `allday_badge` | `off` | partly | `title` draws a tinted pill; `time` is not drawn |
| `allday_badge_style`, `allday_badge_color`, `event_icon_vertical_alignment`, `progress_bar_width`, `time_icon_size` |  | no | No clock icon, no pill styles; icons align to the top and the bar fills the row |
| `weather_entity`, `weather`, `weather.entity`, `weather.position` | `none` | partly | The daily forecast icon and temperature in the date column (`position: date`, or unset); `event` placement isn't drawn |
| `weather.date`, `weather.date.show_conditions` |  | partly | Condition icon and high temperature |
| `weather.date.show_high_temp`, `weather.date.show_low_temp`, `weather.date.show_uv_index`, `weather.date.uv_index_threshold`, `weather.date.icon_size`, `weather.date.font_size`, `weather.date.color`, `weather.event`, `weather.event.show_conditions`, `weather.event.show_temp`, `weather.event.show_uv_index`, `weather.event.uv_index_threshold`, `weather.event.daily_forecast_fallback`, `weather.event.own_line`, `weather.event.max_lines`, `weather.event.icon_size`, `weather.event.font_size`, `weather.event.color`, `entities[].show_weather` |  | no | Per-event (hourly) weather and the detail options: not built in 0.1.0 |
| `tap_action`, `hold_action`, `day_tap_action`, `event_tap_action`, `event_hold_action` | `none`, `details` | partly | `more-info`, `perform-action`/`call-service`, `navigate`, `none`, `details` (event sheet; default for events). `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`). `url` is never allowed. In month view a tap on a day picks it. `overlay` isn't supported |
| `open_links`, `allow_event_edit`, `allow_event_delete`, `minute_step`, `overlay`, `overlay.view`, `overlay.days_to_show` |  | no | No event editor or full-size overlay. SDK gap for editing: no hook for the calendar create/update/delete websocket commands; links can't be opened (`url` actions are denied) |
| `refresh_interval` | `30` | yes | Minutes between reloads; also after a reconnect |
| `refresh_on_navigate` | `true` | no | Not needed: paging always loads the new dates |
| `entities[].entity`, `entities[].show_in_legend`, `entities[].hidden_by_default`, `entities[].label_type`, `entities[].label_icon_color`, `entities[].text_scale`, `entities[].show_time`, `entities[].show_location`, `entities[].location_icon`, `entities[].show_description`, `entities[].show_countdown`, `entities[].countdown_max_days`, `entities[].show_countdown_allday`, `entities[].countdown_exact_days`, `entities[].show_time_left`, `entities[].compact_events_to_show`, `entities[].blocklist`, `entities[].allowlist`, `entities[].filter_field`, `entities[].replace_field`, `entities[].replace_pattern`, `entities[].replace_with`, `entities[].split_multiday_events`, `entities[].event_type`, `entities[].starts_after`, `entities[].starts_before`, `entities[].allday_expires_at`, `entities[].days_of_week`, `entities[].private`, `entities[].accent_color`, `entities[].color` |  | yes | `blocklist` / `allowlist` / `replace_pattern` are case-insensitive regular expressions; a broken one is ignored. `allowlist` + `blocklist` both apply |
| `entities[].name` |  | partly | Used in the calendar filter and the event sheet |
| `entities[].label` |  | partly | Text, emoji and `mdi:` icons (also as a list); picture labels (`/local/...`, person photos, `home-assistant`) aren't drawn |
| `entities[].label_image_size`, `entities[].multiday_banners`, `entities[].visibility` |  | no | No picture labels; `visibility` (HA conditions by user, state, screen or time) isn't evaluated; no banners |
| `Visual editor` |  | no | The app has no card editor for plugins |

## Permissions

- The calendars named in `entities`. `calendar` is a **sensitive domain** in Homatic, so the manifest lists it in
  `entities.sensitiveDomains` (shown separately in the consent sheet): the card exists to show your calendar events. It
  reads only the calendars you list (at most 16), only for the dates on screen (at most about six weeks), and never writes.
- A `weather` entity named in `weather_entity` / `weather.entity` (forecast for the date column), and entities named in
  `toolbar.buttons[].entity` or in action configs, for those actions.
- Services named in `tap_action`, `hold_action`, `day_tap_action`, `event_tap_action`, `event_hold_action` and the
  toolbar buttons' `tap_action` (`servicesFromConfig`); no fixed services.
- Templates (`templates: true`) only for a `title` that contains `{{ }}`: Home Assistant renders that one config string.
- No history, no storage.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
