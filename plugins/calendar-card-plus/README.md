# Calendar Card Plus

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [calendar-card-plus](https://github.com/xBourner/calendar-card-plus) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Calendar Card Plus](https://github.com/xBourner/calendar-card-plus) (xBourner): the next events of
your calendars with an Apple CarPlay style date icon. It reads the same Lovelace config
(`type: custom:calendar-card-plus`), with one addition: **you name the calendars** in `entities`.

The original reads every calendar of the house. The app only lets a plugin read the calendars the card config
names (calendars are a sensitive domain), so list them:

```yaml
type: custom:calendar-card-plus
entities:                    # added for Homatic: the calendars to read
  - calendar.family
  - calendar.work
exclude_entities:
  - calendar.work
unfold_events: true          # list instead of the next event only
upcoming_events: true        # window of days / hours / minutes (default: the rest of today)
days: 3
show_date: false             # "12/30/2026" instead of the relative time
show_time: true
show_location: true
show_calendar_name: true
show_duration: false
show_weekday: true
show_weekday_long: false
icon_show_weekday: false     # weekday instead of the month on the icon
group_by_date: true
group_by_date_and_calendar: false
show_empty_days: true
empty_text: Nothing planned
max_lines: 4
show_divider: true
dark_mode: false             # dark date icon
calendar_icon_color: "#fa3e3e"
background_color: "#ffffff22"
calendar_colors:
  calendar.family: "#3dd68c"
calendar_background_colors:
  calendar.family: "#3dd68c22"
hide_if_no_events: true
hide_hours: 12
```

## Options

Supported: `entities` (new), `exclude_entities`, `upcoming_events`, `days`, `hours`, `minutes`,
`max_minutes_until_start`, `unfold_events`, `calendar_icon_color`, `show_divider`, `show_calendar_name`,
`show_date`, `show_location`, `show_duration`, `show_time`, `dark_mode`, `show_weekday`, `show_weekday_long`,
`icon_show_weekday`, `background_color`, `calendar_colors`, `calendar_background_colors`, `max_lines`,
`group_by_date`, `group_by_date_and_calendar`, `show_empty_days`, `empty_text`, `hide_if_no_events`, `hide_days`,
`hide_hours`, `hide_minutes`.

Not supported:

- Adding, editing and deleting events (`show_add_event`, `read_only_calendars`): the app has no write access to
  calendars for plugins.
- The look-ahead is at most 62 days.
- The popup of the original: a tap on the card unfolds and folds the full list inside the card instead.
- Colours as CSS variables or names; use `#rrggbb` (or `#rrggbbaa`).

## Permissions

- **The calendars in `entities`** (read their events). Calendars are a sensitive domain, so the app asks for them
  separately.
