# Google TV Remote Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [google-tv-remote-card](https://github.com/YounesN/google-tv-remote-card) (MIT License). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Google TV Remote Card](https://github.com/YounesN/google-tv-remote-card) (YounesN) for TVs, NVIDIA
Shield and Google TV Streamer that use Home Assistant's Android TV Remote integration. It reads the same Lovelace
config (`type: custom:google-tv-remote-card`, and the old `custom:tcl-remote-card`).

```yaml
type: custom:google-tv-remote-card
entity: media_player.living_room_tv
remote_entity: remote.living_room_tv     # needed in Homatic, see below
name: Living Room
show_header: true
rows:
  - [power, source, home, back, menu]
  - volume: slider
  - dpad:
      style: gesture
      toggle: true
      top_left: back
      top_right: home
  - [previous, play_pause, next]
  - buttons:
      - channel_down
      - icon: mdi:movie-open
        name: Movie mode
        service: script.movie_mode
      - icon: mdi:television-guide
        command: GUIDE
        hold_command: MENU
  - apps:
      - netflix
      - youtube
      - name: Kodi
        activity: org.xbmc.kodi
        color: "#17b2e7"
```

Several devices become tabs: `entities: [{entity: media_player.tv, name: Living room, icon: mdi:television, remote_entity: remote.tv}]`.

## Differences from the original

- **Set `remote_entity`.** The original guesses the `remote.` entity from the media player. In Homatic a plugin
  may only call entities named in its card config, so name the remote (per device when you use `entities`).
  Without it the card tries `remote.<same name>` and shows an error if the app refuses. SDK gap, see
  `GAPS-telemetry-b.md`.
- Supported: all documented rows (button lists, `dpad` with corners, `style: gesture` and `toggle`, `volume` buttons
  and slider, `media`, `apps` with `center`), the 29 built-in buttons, the 15 built-in apps as coloured tiles with a
  letter or badge (no brand logos), custom buttons (`command`, `service`, `data`, `repeat`, `hold_command`,
  `hold_service`, `hold_data`), custom apps (`activity`, `name`, `color`, `text_color`, `icon`), the keyboard
  buttons (`keyboard`, `keyboard_live`) as a text box under the remote, device tabs (`name`, `icon`).
- Not supported: the CSS variables of the Styling section, the remembered tab and D-pad style per browser (they reset
  when the card reloads), edge-hold repeat while swiping on the gesture pad (one step per swipe).
- Holding a repeating key (arrows, volume, channel, rewind, fast forward) repeats about three times a second until
  you lift your finger.

## Permissions

- **The entities in `entity`, `entities` and `remote_entity`** (read the state and the current app).
- **`remote.send_command`, `remote.turn_on`** on the remote: keys and launching apps.
- **`media_player.toggle`, `media_player.volume_set`** on the media player: the power button and the volume slider.
- **Services of custom buttons** in your config (`service`, `hold_service`), only in the `buttons:` form of a row (custom buttons inside a plain `[...]` list can send keys but not call services).
