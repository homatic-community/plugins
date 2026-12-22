# AlertTicker Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [AlertTicker-Card](https://github.com/djdevil/AlertTicker-Card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [AlertTicker Card](https://github.com/djdevil/AlertTicker-Card): alerts that appear when an entity
matches a condition, with a theme per alert, cycling through the active ones, snooze, dismiss, history and an all-clear
state (message, clock, weather or forecast). The card type is `custom:alert-ticker-card` and it reads the same Lovelace
config, so an existing card works as is for the options marked "yes".

```yaml
type: custom:alert-ticker-card
show_when_clear: true
clear_message: All quiet
alerts:
  - entity: binary_sensor.front_door
    state: "on"
    message: "{name} is open"
    theme: door
    priority: 2
  - device_class: smoke
    state: "on"
    message: "Smoke: {name}"
    theme: fire
    priority: 1
    persistent: true
  - entity_filter: battery
    attribute: battery_level
    operator: "<="
    state: "20"
    message: "Low battery: {name} ({state}%)"
    theme: battery
```

Every theme gets a colour by its level (critical red, warning amber, info blue, ok green) and its emoji; the animated
backgrounds of the original (pulses, flames, rain, 3D effects) are not drawn, and `cycle_animation` always swaps
instantly. Side effects outside the card (speaking, push notifications, sounds, writing to helpers, floating overlays)
are not supported; the table gives the reason for each.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `cycle_interval`, `show_counter`, `show_dismiss_bar`, `show_when_clear`, `clear_message`, `clear_badge_label`, `clear_icon`, `clear_icon_color`, `history_max_events`, `show_history_button`, `show_snooze_button`, `show_snooze_bar`, `snooze_default_duration`, `snooze_menu_dismiss`, `large_buttons`, `swipe_to_snooze`, `vertical`, `text_align`, `card_height`, `compact`, `font_scale`, `severity_border`, `test_mode`, `alerts` | see the original | yes | `snooze_default_duration` in hours; `swipe_to_snooze`: a left swipe snoozes. Snoozed and dismissed alerts are kept in the plugin's storage per server and are shared between the cards of the plugin |
| `cycle_animation`, `disable_animation`, `clear_disable_animation` | `fold` | partly | Accepted; slides always swap instantly and nothing animates |
| `card_background`, `card_border`, `ha_theme`, `font_scale_mode` |  | no | The card frame, themes and CSS belong to the app |
| `card_height_fill` | `false` | no | A fixed card height is applied but the alert block doesn't stretch to it |
| `clear_theme` | `success` | partly | Accepted; the all-clear card is always the green level |
| `clear_display_mode` | `message` | yes | `message`, `clock`, `weather`, `weather_clock`, `forecast`, `weather_forecast` |
| `clear_clock_style`, `clear_weather_style` |  | no | Clock and weather badge styles (aurora, gold, matrix, stage, split...) are not drawn; a plain clock and weather block is shown |
| `clear_clock_show_date`, `clear_clock_show_seconds`, `clear_clock_12h`, `clear_clock_size`, `clear_clock_date_position`, `clear_weather_entity`, `clear_forecast_show_date`, `clear_forecast_show_rain`, `weather_forecast_interval`, `clear_weather_temperature_entity`, `clear_weather_humidity_entity`, `clear_weather_temp_high_entity`, `clear_weather_temp_low_entity`, `clear_weather_aqi_entity`, `show_widget_in_cycle` |  | yes | The forecast shows five days |
| `clear_icon_size` |  | no | The all-clear icon has a fixed size |
| `clear_tap_action`, `clear_hold_action`, `clear_double_tap_action` |  | yes |  |
| `snooze_action`, `alerts[].snooze_action` |  | yes | Runs when 💤 snoozes |
| `active_state_entity` |  | no | Writes `on`/`off` to a helper from the dashboard; a plugin card has no fixed service to grant for it, and the original only works while a browser tab is open |
| `overlay_mode`, `overlay_position`, `overlay_layout`, `overlay_stack`, `overlay_stack_max`, `overlay_tap_action`, `overlay_width`, `overlay_height`, `overlay_margin`, `overlay_padding`, `overlay_border_radius`, `overlay_opacity`, `overlay_ha_theme`, `overlay_duration`, `overlay_scale`, `overlay_dismissible`, `overlay_rotation`, `overlay_rotation_interval`, `overlay_min_priority`, `alerts[].overlay`, `alerts[].overlay_thumbnail`, `alerts[].overlay_thumbnail_width`, `alerts[].overlay_thumbnail_height`, `alerts[].overlay_source_name`, `alerts[].overlay_source_logo`, `alerts[].overlay_source_icon` |  | no | SDK gap: a plugin card can't draw outside its own frame (no floating banner or toast over other views); a `Modal` only opens right after a tap in the card |
| `tts_enabled`, `tts_entity`, `tts_engine`, `tts_notify_service`, `tts_language`, `alerts[].tts`, `alerts[].tts_entity`, `alerts[].tts_engine`, `alerts[].tts_notify_service`, `alerts[].tts_notify_type`, `alerts[].tts_message` |  | no | Out of scope: speaking an alert is a side effect on speakers (`tts.speak`, notify services) that a display card shouldn't trigger on its own; the manifest grants no such services |
| `push_notify_enabled`, `alerts[].push_notify`, `alerts[].push_notify_service`, `alerts[].push_notify_title`, `alerts[].push_notify_message`, `alerts[].push_notify_data` |  | no | Out of scope: push notifications are a side effect (`notify.*` services); use a Home Assistant automation |
| `alerts[].sound`, `alerts[].sound_url` |  | no | Plugins can't play sounds |
| `alerts[].show_player_controls`, `alerts[].music_player_color`, `alerts[].music_show_art`, `alerts[].music_show_title`, `alerts[].music_show_artist`, `alerts[].music_show_controls`, `alerts[].music_show_power`, `alerts[].music_show_player_picker`, `alerts[].music_compact_layout` |  | no | The music player mode needs media player service calls the manifest can't name; the alert still shows as a normal alert |
| `alerts[].camera_entity`, `alerts[].camera_live`, `alerts[].camera_in_card` |  | no | Cameras are a sensitive domain the card doesn't request; live streams and snapshots behind alerts aren't supported |
| `alerts[].name`, `alerts[].entity`, `alerts[].entity_filter`, `alerts[].entity_filter_exclude`, `alerts[].device_class`, `alerts[].area_filter`, `alerts[].show_filter_name`, `alerts[].show_filter_state`, `alerts[].attribute`, `alerts[].operator`, `alerts[].state`, `alerts[].enabled`, `alerts[].on_change`, `alerts[].trigger_delay`, `alerts[].auto_dismiss_after`, `alerts[].persistent`, `alerts[].disable_animation`, `alerts[].time_range`, `alerts[].visible_to`, `alerts[].message`, `alerts[].secondary_text`, `alerts[].theme`, `alerts[].priority`, `alerts[].icon`, `alerts[].use_ha_icon`, `alerts[].use_entity_picture`, `alerts[].icon_image`, `alerts[].icon_size`, `alerts[].icon_color`, `alerts[].show_badge`, `alerts[].badge_label`, `alerts[].secondary_entity`, `alerts[].secondary_attribute`, `alerts[].show_secondary_name`, `alerts[].snooze_duration`, `alerts[].battery_trim_name`, `alerts[].history_message`, `alerts[].secondary_value_align`, `alerts[].conditions_logic`, `alerts[].conditions`, `alerts[].tap_action`, `alerts[].hold_action`, `alerts[].double_tap_action` |  | yes | Operators `= != > < >= <= contains not_contains older newer`; `attribute` with dot paths (`forecast.0.level`); `state` and `message` may be Home Assistant templates (at most 8 templates per card); placeholders `{name} {entity} {state} {device} {area} {timer} {trigger_state} {trigger_attribute} {trigger_time}`; `visible_to` is `admin`, `non_admin` or names; icons are emoji, `mdi:` names, the entity icon, `/local/` images or the entity picture |
| `alerts[].label_filter`, `alerts[].label_filter_exclude` |  | no | SDK gap: Home Assistant entity labels aren't readable; an alert that only uses `label_filter` never matches |
| `{device} placeholder` |  | partly | Needs the device registry (SDK gap); it's the entity's `device_name` attribute when there is one, otherwise empty |
| `alerts[].tap_action.action` |  | partly | `call-service` / `perform-action`, `navigate`, `more-info`, `dismiss`, `undismiss`, `dismiss-group`, `none`; `toggle` works on any readable entity (the manifest allows `homeassistant.toggle`); `url`, `fire-dom-event` and `assist` do nothing |
| `alerts[].tap_action.confirmation` |  | yes | The app asks before running |
| `theme` | `emergency` | partly | All 50+ theme names map to their emoji and colour level; their animated looks, the `battery3d` fill bar and `charging_*` options are not drawn |
| `Visual editor`, `alert templates`, `language list` |  | no | The app has no card editor for plugins; texts are English and Hungarian |

## Permissions

- The entities named in the config: `entity`, `secondary_entity`, `conditions[].entity`, the weather entities of the
  all-clear widget and the entities of actions.
- **Whole-home entity grants** (`entities.domains`, shown as their own consent line): all `binary_sensor`, `sensor`,
  `switch`, `light`, `input_boolean` and `timer` entities. Alerts defined by `entity_filter`, `device_class` or
  `area_filter` have to look through the home to find their entities (for example every smoke detector or every low
  battery), and an alert exists to watch states you haven't listed one by one. Sensitive domains are never granted this
  way.
- **Sensitive domains** `lock`, `alarm_control_panel` and `cover` (shown separately in the consent sheet), only for entities
  you name in an alert (`entity`) or condition: "the door is unlocked", "the alarm is triggered" and "the garage is open"
  are the most common alerts. Nothing else is read from them and they can't be found by a filter.
- Services named in the actions (`servicesFromConfig`: `tap_action`, `hold_action`, `double_tap_action`, `snooze_action`,
  `clear_*_action`); no fixed services.
- Templates (`templates: true`): only the `state` and `message` strings of an alert that contain `{{ }}`, at most 8, rendered
  by Home Assistant.
- Storage (16 KB): snoozed and dismissed alerts, persistent alerts and the history, kept per Home Assistant server (the
  original uses the browser's local storage).
- No history or statistics.

- Service `homeassistant.toggle`, so a `toggle` action works on any entity the card can read; no other fixed service.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
