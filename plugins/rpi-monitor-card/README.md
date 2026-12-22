# RPi Monitor Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-rpi-monitor-card](https://github.com/ironsheep/lovelace-rpi-monitor-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [lovelace-rpi-monitor-card](https://github.com/ironsheep/lovelace-rpi-monitor-card) (Iron Sheep
Productions): the status of a Raspberry Pi reported by the
[RPi Reporter MQTT2HA daemon](https://github.com/ironsheep/RPi-Reporter-MQTT2HA-Daemon), as a full card or a compact
glance card, with storage, memory and temperature coloured by severity and a row of health indicators. It reads the
same Lovelace config, so an existing `custom:rpi-monitor-card` works as is.

```yaml
type: custom:rpi-monitor-card
entity: sensor.rpi_monitor_hostname   # the sensor.rpi_monitor_{hostname} sensor, not the daemon's other sensors
card_style: full
temp_scale: C
fs_severity:
  - { color: Green, from: 0, to: 25 }
  - { color: Orange, from: 26, to: 50 }
  - { color: Red, from: 51, to: 100 }
```

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `type` | required | yes | `custom:rpi-monitor-card` |
| `entity` | required | yes | The `sensor.rpi_monitor_{hostname}` sensor (state = last report time, attributes = the daemon's data) |
| `name` | `RPi monitor {fqdn}` | yes | |
| `name_prefix` | `RPi monitor` | yes | |
| `card_style` | `full` | yes | `full` (nine rows) or `glance` (six values in two rows of three); anything else is an error, like the original |
| `temp_scale` | `C` | yes | `C` or `F`; anything else is an error |
| `fs_severity`, `temp_severity`, `memory_severity` | see below | yes | Lists of `from` / `to` / `color`; the last matching range wins |
| `os_update_severity` | see below | yes | Colour of the pending OS updates count |
| `os_age` | stretch, jessie, wheezy red | yes | Lists of `os` / `color` for the OS release name |
| `show_title`, `show_os_age`, `show_update_age`, `show_daemon_upd`, `show_os_upd_count` | `true` | yes | The title and the four health indicators |
| `tap_action`, `hold_action`, `double_tap_action` | tap: `more-info` | yes | Not in the original's README, but the original runs them: `more-info`, `toggle`, `perform-action`, `navigate`, `none` (`url` can't open web addresses) |
| `show_debug`, `show_warning`, `show_error`, `test_gui`, `theme` | | no | Debug and editor options of the original |
| Colours | | partly | Colour names (green, orange, red, yellow, ...), `#rgb`, `#rrggbb` and `rgb()` work; `red`/`orange`/`yellow`/`green` become the app's error/warning/success colours |
| Languages | | partly | English and Hungarian (the original is English only) |
| Visual editor, `card_mod` | | no | The app has no card editor for plugins; no CSS |

Default thresholds (percent / degrees C): storage 60 orange, 85 red; temperature 60 orange, 80 red (the original's
README says 80, its code 85); memory 61 orange, 75 red; pending updates 25 orange, 100 red; report age more than 3
minutes orange from 4, red from 6.

The daemon version indicator turns orange when a newer release exists and red when the running version isn't even one
of the recent releases.

## Permissions

- The sensor named in `entity` (and entities named in the actions' `entity` / `target`).
- The services named in `tap_action`, `hold_action` and `double_tap_action` (`perform_action` / `service`), never the
  ones the app always denies.
- No templates, no history.

## Original license

The original project is MIT licensed; its notice is in [LICENSE-ORIGINAL](LICENSE-ORIGINAL). This plugin is a
reimplementation and contains none of its code.
