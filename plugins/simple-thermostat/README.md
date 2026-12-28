# Simple Thermostat

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [simple-thermostat](https://github.com/nervetattoo/simple-thermostat) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [simple-thermostat](https://github.com/nervetattoo/simple-thermostat) (Raymond Julin): setpoint up/down
buttons, the current temperature and state, extra sensors, mode buttons (`hvac`, `preset`, `fan`, `swing`), a header
with an optional toggle and fault icons. It reads the same Lovelace config (`type: custom:simple-thermostat`).

```yaml
type: custom:simple-thermostat
entity: climate.hvac
step_size: 1
sensors:
  - entity: sensor.hvac_energy
    name: Energy
    decimals: 1
header:
  toggle:
    entity: switch.pump_relay
    name: Pump
  faults:
    - entity: binary_sensor.hvac_fault
control:
  - hvac
  - preset
```

Changes of the setpoint are collected for half a second and sent as one `climate.set_temperature` call.

## Permissions

- Entities named in the config: `entity`, `header.toggle.entity`, `header.faults[].entity`, `sensors[].entity`.
- Services: `climate.set_temperature`, `climate.set_hvac_mode`, `climate.set_preset_mode`, `climate.set_fan_mode`, `climate.set_swing_mode`, and `turn_on`/`turn_off` of `switch`, `input_boolean`, `light` and `fan` for the header toggle (the original calls `homeassistant.turn_on`, which plugins can't).
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entity` | yes | Required |
| `header` (`false`, `name`, `icon`, `toggle`, `faults`) | yes | `icon` may be a string or a map of hvac actions/modes; the toggle works for switch, input_boolean, light and fan |
| `setpoints` (`temperature`, `target_temp_low`, `target_temp_high`, `hide`) | yes | Detected automatically (single or dual) |
| `layout.step` (`row`, `column`) | yes | |
| `layout.mode` (`names`, `icons`, `headings`) | yes | |
| `layout.sensors` (`type`: `list`/`table`, `labels`) | yes | |
| `service` (`domain`, `service`, `data`) | partly | Only services the manifest grants (the climate ones above) work; others fail with a message |
| `unit`, `decimals`, `fallback`, `step_size`, `label`, `hide` | yes | The default unit is °C, or °F when `max_temp` is 50 or more (the Home Assistant unit system isn't available to plugins) |
| `control` (`hvac`, `preset`, `fan`, `swing`, `_name`, `_hide_when_off`, per-mode `name`/`icon`/`false`) | yes | List or object form |
| `sensors` (`entity`, `name`, `icon`, `attribute`, `unit`, `decimals`, `type: relativetime`) | yes | |
| `version: 3` template sensors (`template`, `variables`, `show`, `id`, `label`) | no | Ignored; use the classic `sensors` form |
| card-mod / CSS variables | no | |

A missing or unavailable climate entity, and a failed service call, show a message.
