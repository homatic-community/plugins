# HA Appliance Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card) (ADNPolymerase): your
appliances from their real state. It reads the same Lovelace config (`type: custom:ha-appliance-card`).

The original draws each of its 85 appliance types as an animated illustration. This port shows the appliance's
icon in a ring that fills with the cycle's progress and turns while the appliance works, coloured by the state
(blue running, orange heating, green finished, red error, amber paused, purple delayed).

```yaml
type: custom:ha-appliance-card
appliance_type: washer               # auto (default): from the entity id / name, then its domain
name: Washer                         # default: the state entity's name
state_entity: sensor.washer_operation_state
state_map: { "7": spinning, "*": idle }  # raw state → idle | running | preheating | keep_warm | paused | done | delayed | error, or a step
state_show_raw: false
phase_entity: sensor.washer_program_phase
phase_map: { "4": rinsing }
program_entity: select.washer_program
active_program_entity: sensor.washer_active_program
program_format: clean                # or raw
remaining_time_entity: sensor.washer_remaining_program_time
remaining_time_unit: auto            # seconds | minutes | hours | timestamp
remaining_time_hide_when_idle: false
progress_entity: sensor.washer_progress
delay_entity: sensor.washer_start_in
door_entity: binary_sensor.washer_door
door_open_state: [open]              # default on / open
door_invert: false
door_hide_in_list: false
door_corner: false                   # the door as a corner icon instead of a line
current_temperature_entity: sensor.oven_temperature
target_temperature_entity: number.oven_setpoint
spin_speed_entity: sensor.washer_spin_speed   # any other *_entity becomes a line
power_entity: sensor.washer_plug_power
power_on_threshold: 10               # default per type
heat_threshold: 1000                 # washer / dishwasher / dryer on a plug
spin_threshold: 200
source: plug                         # or integration
energy_entity: sensor.washer_plug_energy
energy_price: 0.25                   # or an entity
alerts_entity: sensor.washer_alerts  # every attribute that is on / true / active
alerts_entities:
  - { entity: binary_sensor.washer_i_dos_1_fill_level_poor, label: i-Dos 1 low }
info_entities:
  - { entity: sensor.washer_energy, label: This cycle, icon: mdi:lightning-bolt, hide_unit: false, value_map: { on: Yes }, color_on: green }
info_state_color: true
corner_entities: [switch.washer_child_lock]
connectivity_entity: binary_sensor.washer_connectivity
connectivity_connected_state: "on"
start_entity: button.washer_start     # button, script, automation, scene, select (+ start_option), number (+ start_value), switch
pause_entity: button.washer_pause
resume_entity: button.washer_resume
stop_entity: button.washer_stop
toggle_entity: switch.washer_power
toggle_icon: mdi:power
hide_when_off: false
toggle_hide_when_off: false
controls_activation: tap             # confirm | hold | "off"
controls_always: false
show_unavailable_controls: false
compact: false                       # true (no drawing) | side
illustration_size: 1                 # 0.3 – 1.6
illustration_backdrop: state         # neutral | state
done_alert: true
animations: true
font_scale: 1                        # 0.7 – 1.4
show_name: true
show_state: true
show_lines: true
show_controls: true
show_state_duration: false
lines_layout: list                   # columns | tiles
lines_order: [remaining, program]
hidden_lines: [power]
language: auto                       # en / hu in the app; others fall back to English
tap_action: { action: more-info }
illustration_tap_action: { action: toggle }
```

Not in this port: the illustrations and their per-type options (layouts, colours, models), the history graph,
*Today* / *Last cycle* / *Elapsed* lines, the maintenance sheet, setting a program or a delayed start from the card,
`transparent`, `fill_height` and `values_right`. Those options are accepted and ignored.

## Permissions

- **Entities from the card config**: every entity id written at the top level of the card's config, in its lists
  (`alerts_entities`, `corner_entities`) and in their `entity` keys, since every appliance type has its own
  `*_entity` options. Sensitive domains (locks, cameras, garage doors…) are not readable.
- **Services**: pressing the configured control buttons (`button.press`, `script.turn_on`, `automation.trigger`,
  `select.select_option`, `number.set_value`, switches on / off / toggle, vacuum and lawn mower start / pause / dock)
  and toggling the power and corner switches, only on entities named in the config.
