# Frankys_Stuff Climate Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [frankys-stuff-climate-card](https://github.com/Franz1302/frankys-stuff-climate-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Frankys_Stuff Climate Card](https://github.com/Franz1302/frankys-stuff-climate-card) (Franz1302): a dial
thermostat with current and target temperature, OFF / AUTO / MANUAL mode buttons, a heater switch for manual
operation, a measured heating state and a 24 hour trend. It reads the same Lovelace config
(`type: custom:frankys-stuff-climate-card`).

```yaml
type: custom:frankys-stuff-climate-card
name: Bathroom
profile: thermostat
display_entity: climate.bathroom
heater_entity: switch.bathroom_heater
heating_status_entity: binary_sensor.bathroom_heating_active
min_temp: 10
max_temp: 28
step: 0.5
```

```yaml
type: custom:frankys-stuff-climate-card
profile: thermostat
display_entity: climate.bedroom
mode_entity: input_select.bedroom_mode      # options OFF / AUTO / MANUAL
target_entity: input_number.bedroom_target
mode_auto_action:
  action: climate.set_hvac_mode
  target: { entity_id: climate.bedroom }
  data: { hvac_mode: auto }
```

The target is sent half a second after the last tap on the plus and minus buttons or the last drag on the dial.
The trend is the last 24 hours of the temperature sensor (or of the climate entity's `current_temperature`).

## Permissions

- Entities named in the config: `display_entity`, `control_entity`, `manual_entity`, `temperature_entity`, `target_entity`, `mode_entity`, `heater_entity`, `heating_status_entity` and the targets of mode actions.
- Services: `climate.set_temperature`, `climate.set_hvac_mode`, `climate.turn_off`, `number.set_value`, `input_number.set_value`, `input_select.select_option`, `select.select_option`, `switch.toggle`, `switch.turn_off` (the heater switch) and `input_boolean.turn_on` (`manual_entity`), plus the services named in `mode_*_action`.
- `history`: the 24 hour trend.
- No storage. This card sends real service calls and can switch heating devices; use it only with suitable control and safety logic.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `display_entity`, `control_entity`, `name`, `profile` (`thermostat`, `pool_heatpump`, `advanced`) | yes | The profiles differ in the mode logic only |
| `min_temp`, `max_temp`, `step`, `language` (`auto`, `de`, `en`, plus Hungarian) | yes | |
| `temperature_entity`, `target_entity`, `mode_entity`, `heater_entity`, `heating_status_entity`, `manual_entity` | yes | As described in the original; `auto_hvac_mode: auto` selects `auto` instead of `heat` |
| `mode_off_action`, `mode_auto_action`, `mode_manual_action` | partly | A service object (`action`/`service`/`perform_action` as `domain.service`, `data`, `target`) or a `script.<name>` entity id (called as that script's service). Other kinds of action are rejected like in the original |
| `off_script`, `manual_script` | no | They call `script.turn_on`, which plugins can't use. Use `mode_off_action` / `mode_manual_action` with a `script.<name>` instead |
| `schedule_entity` and the schedule editor | no | The editor reads and writes Home Assistant schedule helpers over the websocket API, which plugins can't use |
| 24 hour trend | yes | |
| Legacy `scale`, `jarvis-*` element aliases | no | |

A missing or unknown climate entity shows a message; failed commands show the original's error text.
