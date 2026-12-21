# Universal Remote Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [universal-remote-card](https://github.com/Nerwyn/universal-remote-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [universal-remote-card](https://github.com/Nerwyn/universal-remote-card) (Nerwyn; formerly "Android
TV Card"): buttons, circlepads, touchpads and sliders for Android TV, Fire TV, Apple TV, Roku, LG webOS, Samsung TV,
Kodi and generic remotes, with your own elements and layout. It reads the same Lovelace config (the card types
`custom:universal-remote-card` and the old `custom:android-tv-card`), so an existing card works as is for the options
marked "yes".

```yaml
type: custom:universal-remote-card
platform: Android TV
remote_id: remote.living_room_tv
media_player_id: media_player.living_room_tv
rows:
  - [power, input, settings]
  - - [volume_buttons]
    - [circlepad]
    - [channel_up, channel_down]
  - [back, home, menu]
  - [netflix, youtube, bright]
custom_actions:
  - name: bright
    type: slider
    entity_id: light.lamp
    value_attribute: brightness
    range: [0, 255]
    tap_action:
      action: perform-action
      perform_action: light.turn_on
      target: { entity_id: light.lamp }
      data: { brightness: '{{ value | int }}' }
```

## Layout

`rows` is a list of rows; a nested list is a column, one level deeper a row again. Names are default keys and sources
(`power`, `home`, `back`, `menu`, `up`..`right`, `center`, `volume_up`, `volume_down`, `volume_mute`, `channel_up`,
`channel_down`, `play`, `pause`, `play_pause`, `stop`, `rewind`, `fast_forward`, `next`, `previous`, `n0`..`n9`, `red`,
`green`, `yellow`, `blue`, `input`, `hdmi_1`..`hdmi_4`, `info`, `guide`, `search`, `netflix`, `youtube`, `disney`, `max`,
`hulu`, `primevideo`, `spotify`, `plex`, ...), shorthands (`volume_buttons`, `navigation_buttons`, `dpad`, `numpad`,
`dialpad`, `circlepad`, `clickwheel`, `touchpad`, `dragpad`, `slider`) or your custom elements. A key a platform
doesn't have leaves an empty space. A custom element named like a default one replaces it.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type`, `title` | | yes | `custom:universal-remote-card` and `custom:android-tv-card` |
| `platform` | `Android TV` | partly | All 15 names are accepted. Default keys: Android TV, Fire TV, Apple TV, Roku, LG webOS, Samsung TV, Kodi (basic), Generic Remote; default sources for Android TV (deep links) and the platforms with `select_source`. Sony BRAVIA, Philips TV, Jellyfin, Yamaha YNCA, Unfolded Circle, Denon AVR and Unified Remote have no default key lists here (use `custom_actions`; Unfolded Circle `key` actions work) |
| `remote_id`, `media_player_id`, `keyboard_id` | | yes | |
| `config_entry_id` | | no | Fills in the ids in the original's editor; plugins can't read the device registry |
| `device` | | yes | Sent with keys of `remote.send_command` |
| `mac` | | no | Used by the original for Wake-on-LAN only on some platforms; the service has no entity target |
| `rows` | default remote | yes | See Layout |
| `custom_actions` | | partly | `name`, `type` (`button`, `slider`, `touchpad`, `circlepad`), `label`, `icon`, `unit_of_measurement`, `entity_id`, `value_attribute`, `value_template`, `range`, `step`, `vertical`, actions (below), `styles` (only `color` and `background` are read, CSS rules and `::part` selectors aren't supported), directional `up` / `down` / `left` / `right` of touchpads and circlepads with their own `icon`, `label` and actions. Not: `haptics`, `keypress`, `card`, `value_from_hass_delay` |
| `custom_actions_file` | | no | Plugins can't fetch files |
| `custom_icons` (SVG paths) | | no | Plugins can't draw custom SVG icons from config |
| `styles` | | no | The app has no CSS |
| `hold_time`, `repeat_delay` | `500`, `100` | yes | Delay before a hold repeats and the time between repeats (never faster than 120 ms: the app limits requests to ten a second) |
| `haptics`, `double_tap_window` | | no | Haptics and the double tap window are the app's |
| Actions `tap_action`, `hold_action`, `double_tap_action` | | yes | `more-info`, `toggle`, `navigate`, `perform-action`, `key`, `source`, `keyboard`, `textbox`, `search`, `repeat` (hold: the tap action repeats while the finger stays down), `none` |
| Actions `momentary_start_action`, `momentary_repeat_action`, `momentary_end_action` | | yes | Start on finger down, repeat while held, end on finger up; `{{ hold_secs }}` in the data is the seconds held |
| Actions `multi_*`, `drag_action`, mousepad | | no | No multi-finger or continuous drag events; touchpad swipes and the tap work, `dragpad` and `mousepad` act as a swipe pad. Number keys are drawn as large text, app buttons show their name under the icon only in rows of up to three |
| Actions `url`, `assist`, `fire-dom-event`, `eval` | | no | The app doesn't open web addresses, Assist, browser events or run code; the card says so |
| `confirmation` | | partly | `more-info`, `toggle`, `navigate` use the app's own confirmation; the others don't ask |
| `{{ value }}` in action data | | partly | `value`, with `int`, `float` and `round(n)` filters, is filled in for sliders; other templates in data aren't allowed by the app |
| Templates in `label`, `icon`, `unit_of_measurement`, `value_template` | | partly | Rendered by Home Assistant, at most 8 at a time; the others show nothing |
| Keyboard, textbox, search dialogs | | partly | A text dialog that types into Roku (`Lit_` commands) and Fire TV (`input text`, on `keyboard_id` or `media_player_id`). Other platforms say text input isn't available |
| Circlepad outer ring (clickwheel rotation) | | no | No rotary events |
| Languages | | partly | English and Hungarian |
| Visual editor | | no | The app has no card editor for plugins |

## Permissions

- The entities named at `remote_id`, `media_player_id`, `keyboard_id`, the `entity_id` of custom elements, and the ids and
  targets of their actions.
- `remote.send_command`, `remote.turn_on`, `webostv.button`, `kodi.call_method`, `unfoldedcircle.send_button_command`,
  `media_player.select_source`, `play_media`, `volume_set` and `androidtv.adb_command`.
- The services named in `perform_action` of custom actions (never the ones the app always denies).
- Templates written in `custom_actions`.

## Original license

The original project is Apache-2.0 licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
