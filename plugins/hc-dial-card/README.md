# HC Dial Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [hc-dial-card](https://github.com/Gyuszko55/hc-dial-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [hc-dial-card](https://github.com/Gyuszko55/hc-dial-card) (Gyuszko55): a round wall-thermostat for any
`climate` entity, single target or heat/cool range. Nothing is sent while you turn the ring: long-press the dial to
enter SET mode, drag the ring (or use the minus and plus buttons), and long-press again to save. It reads the same
Lovelace config (`type: custom:hc-dial-card`).

```yaml
type: custom:hc-dial-card
entity: climate.living_room
label: Living
weather: weather.home
outdoor: sensor.outdoor_temperature
humidity: sensor.living_room_humidity
heating: binary_sensor.boiler_burning
window: [binary_sensor.living_window]
```

Room following works with a room sensor (for example from Bermuda) or one per user:

```yaml
type: custom:hc-dial-card
entity: climate.house
follow:
  Anna: sensor.anna_phone_area
rooms:
  Terrace: climate.terrace_ac
  Bedroom:
    - climate.bedroom_trv
    - climate.bedroom_ac
```

## Permissions

- Entities named in the config: `entity`, `weather`, `outdoor`, `humidity`, `heating`, `power`, `window`, the `follow` sensors and the `rooms` entities (with their `heating`, `humidity`, `window`).
- Services: `climate.set_temperature`, `climate.turn_on`, `climate.turn_off`, `climate.set_hvac_mode` (thermostats without on/off support) and `climate.set_preset_mode`.
- A per-user `follow` map asks the app which of its keys is the signed-in user (the plugin never learns the name).
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity` | yes | Required |
| `label` | partly | Text (6 characters), `area` (the thermostat's area, when it is known to the app) and `auto` (the room you are in) |
| `step` | yes | Else the entity's step, else 0.5 (1 in °F) |
| `weather`, `outdoor`, `humidity`, `heating`, `power`, `window` | yes | `humidity` falls back to the entity's `current_humidity`; the unit is °C unless `max_temp` is 50 or more |
| `tap_action` | yes | `auto`, `more-info`, `cycle`, `none` |
| `timeout`, `switch_back`, `preset_menu` | yes | The preset menu is a picker under the dial |
| `follow`, `rooms`, `room_map`, `away_states`, `area_labels` | yes | `follow_app_only` is ignored (the app is always the app) |
| `power_max`, `power_idle`, `heat_type`, `step_angle` | no | The dial drags to the touched angle and shows the mode and action icons |
| `manage`, `info`, `summary`, `decision`, `control`, `follow_choices`, `away_hold` | no | Thermostat management, HC Thermostat info panels and the per-device beacon menu are not available |
| Rotary ring physics, keyboard, own font | no | |

A missing or unavailable thermostat shows a message.
