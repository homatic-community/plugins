# Presence Sensor Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Presence Sensor Card](https://github.com/ADNPolymerase/ha-presence-sensor-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Presence Sensor Card](https://github.com/ADNPolymerase/ha-presence-sensor-card) (ADNPolymerase)
for presence sensors (mmWave radar, PIR): the detection fan with the target at its distance, moving (blue) or still
(indigo), a plan view of targets and zones, and the sensor's other readings. It reads the same Lovelace config
(`type: custom:ha-presence-sensor-card`).

```yaml
type: custom:ha-presence-sensor-card
entity: binary_sensor.living_room_presence    # required: binary sensor, input_boolean, a word or a people count
name: Living room
movement_entity: sensor.living_room_movement   # movement / static / large… or a binary sensor
target_count_entity: sensor.living_room_targets
distance_entity: sensor.living_room_target_distance
range_entity: number.living_room_detection_range   # a gate number when its id says gate
detection_range: 6                             # metres, without a range entity
gate_size: 0.75
illuminance_entity: sensor.living_room_illuminance
temperature_entity: sensor.living_room_temperature
humidity_entity: sensor.living_room_humidity
heart_rate_entity: sensor.bedroom_heart_rate
breath_rate_entity: sensor.bedroom_breath_rate
battery_entity: sensor.living_room_battery
entities: [sensor.other, { entity: sensor.co2, name: CO2, icon: mdi:molecule-co2 }]
compact: false                                 # true / hide (an icon) | side
illustration_size: 1                           # 0.3 – 1.2
font_scale: 1
show_name: true
show_state: true
show_since: true
show_scale: true
distance_unit: m                               # or cm
tap_action: { action: more-info }
targets:                                       # plan view (LD2450, Everything Presence Lite)
  - { x: sensor.t1_x, y: sensor.t1_y, speed: sensor.t1_speed }
zones:
  - { x1: number.z1_x1, y1: number.z1_y1, x2: number.z1_x2, y2: number.z1_y2, count: sensor.z1_count, name: Desk }
  - { points: text.polygon_exclusion_1, type: filter }   # detection | filter | entry
show_plan: true
show_targets: true
flip_x: false
room: { left: 2.7, right: 3, depth: 6 }
exit_entity: sensor.den_entry_exit_last_decision
exit_zone_entity: sensor.den_entry_exit_last_entry_zone
angle_entity: number.den_installation_angle    # or installation_angle: 30
```

Not in this port: the history band (`show_history`), the breathing animation, `zone_type_entity`, `transparent`,
`fill_height` and the CSS colour variables.

## Permissions

- **Entities from the card config**: the entity ids written at the top level of the config, in `entities`, and in
  each target's and zone's keys. Nothing else is read.
