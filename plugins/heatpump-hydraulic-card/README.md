# Heat Pump Hydraulic Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [heatpump-hydraulic-card](https://github.com/Sturmi77/heatpump-hydraulic-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [heatpump-hydraulic-card](https://github.com/Sturmi77/heatpump-hydraulic-card) (Sturmi77), the animated hydraulic
schematic for heat pumps: electricity from PV, battery and grid flowing into the heat pump, the diverter valve switching
between hot water and heating, colour-coded tank temperatures and up to six heating circuits. It reads the same
Lovelace config (`type: custom:heatpump-hydraulic-card`, also the old `custom:heatpump-flow-card`), with your own
sensors under `entities`.

```yaml
type: custom:heatpump-hydraulic-card
title: Heat pump
source_type: air
hc_count: 2
hc_type: underfloor
hc2_type: radiator
hc2_name: Attic
entities:
  mode: sensor.hp_operating_mode
  power: [sensor.hp_power]
  heat: sensor.hp_heat_output
  flow: sensor.hp_flow_temperature
  return: sensor.hp_return_temperature
  outdoor: sensor.outdoor_temperature
  dhw_top: sensor.dhw_top
  dhw_bottom: sensor.dhw_bottom
  valve: binary_sensor.diverter_valve
  pv: sensor.hp_power_from_pv
  grid: sensor.hp_power_from_grid
  hc_pump: binary_sensor.heating_circuit_pump
  room: sensor.living_room_temperature
  hc2_room: sensor.attic_temperature
mode_map:
  Heating: heating
  Hot water: dhw
  Defrost: defrost
  Standby: idle
```

The schematic is drawn with vector paths whose dashes move with the power: the pipes animate while the heat pump runs
and the source lines while a source delivers more than 10 W.

## Permissions

- Entities named under `entities` (single ids or lists) and in `rooms`.
- No services (the card is read-only), no history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `title`, `source_type`, `hc_count` (1 to 6), `hc_type`/`hc2_type`.., `hc_name`/`hc2_name`.. and `circuits` (`name`, `type`) | yes | `air`, `brine`, `water`, `exhaust` change the source icon |
| `entities`: `mode`, `compressor`, `defrost`, `power`, `heat`, `pv`, `battery`, `grid`, `flow`, `return`, `outdoor`, `source_in`, `source_out`, `valve`, `dhw_top`, `dhw_middle`, `dhw_bottom`, `dhw_target`, `hc_flow`, `hc_return`, `hc_pump`, `room`, `room_target` and the `hc2_`..`hc6_` versions | yes | Power keys take W, kW or MW and a list of entities is summed; temperatures take °C, °F and `climate` / `water_heater` entities |
| `mode_map`, `valve_map`, `power_threshold`, `dhw_scale` | yes | |
| `preset` (Lambda, Vaillant, Viessmann, ...) and the device-based entity detection | no | Presets read the integration's entities from the entity and device registry, which plugins can't. Map the sensors yourself |
| Statistics tiles, timeline, details drawer, quick controls, heat loss | no | The card shows the live schematic only |
| Buffers, series buffers, boilers, cascades (`units`), circulation, indoor unit, pump options, outdoor-unit styles | no | The schematic has one heat pump, a diverter valve, a hot water tank and the circuits |
| `layout`, `theme`, `texts`, `fullscreen`, `animations` | no | |

Without a mapped entity the card tells you what to map.
