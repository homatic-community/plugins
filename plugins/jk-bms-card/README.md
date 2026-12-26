# JK BMS Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [jk-bms-card](https://github.com/Pho3niX90/jk-bms-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [jk-bms-card](https://github.com/Pho3niX90/jk-bms-card) (Pho3niX90): the JK BMS screen for ESPHome
JK BMS (and Seplos V3) batteries. Total voltage, current, power, SoC, capacity, cycles, cell delta and temperatures,
a cell grid with the lowest cell in red, the highest in blue, balancing cells in green and an animated line from
the highest to the lowest cell while the balancer runs. It reads the same Lovelace config (`type: custom:jk-bms-card`).

```yaml
type: custom:jk-bms-card
prefix: jk_bms            # entity ids are <domain>.<prefix>_<key>, e.g. sensor.jk_bms_total_voltage
cellCount: 16
cellColumns: 2            # 1–8
cellLayout: bankMode      # bankMode (1|9, 2|10 …) or incremental
layout: default           # default, core-reactor or bank-overview
bmsModel: jk              # jk, seplos_v3_modbus, seplos_v3_ble
title: Server room        # replaces the capacity / HW / SW line
batteryName: Garage
deltaVoltageUnit: mV      # V or mV
resistanceUnit: mΩ        # Ω or mΩ
deltaWarningMv: 30        # bank overview: worst delta turns orange
tempSensorsCount: 2       # 0–4
hasHeater: 1
socDecimals: 0
customDecimals: 0
showTitle: true
showButtons: true         # charge / discharge / balance (/ heater) states
showMain: true
showMainStats: true       # core reactor stat tiles
showCondensed: true       # value right after the label; false = right aligned
showCells: true
showResistances: true
entities:                 # override any key with a full id or a suffix
  current: sensor.other_current
  cell_prefix: sensor.jk_bms_cell_voltage_
  cell_resistance_prefix: sensor.jk_bms_cell_resistance_
cells: [sensor.pack_cell_a, sensor.pack_cell_b]           # explicit cell list instead of the numbered scheme
cellResistances: [sensor.pack_cell_a_resistance, sensor.pack_cell_b_resistance]
packs:                    # bank-overview: one entry per pack, each with the keys above
  - name: Pack 1 · JK
    prefix: jk_bms_1
  - name: Pack 2 · Seplos V3
    bmsModel: seplos_v3_ble
    prefix: seplos_bms_v3_ble
    packIndex: 1
    navigationPath: /lovelace/battery
```

Keys looked up under the prefix (with ESPHome v3 aliases such as `mosfet_temperature` for `power_tube_temperature`):
`total_voltage`, `current`, `power`, `charging_power`, `discharging_power`, `state_of_charge`, `capacity_remaining`,
`total_battery_capacity_setting`, `total_charging_cycle_capacity`, `charging_cycles`, `average_cell_voltage`,
`min_cell_voltage`, `max_cell_voltage`, `min_voltage_cell`, `max_voltage_cell`, `delta_cell_voltage`,
`balancing_current`, `balancer_status_bitmask`, `power_tube_temperature`, `temperature_sensor_1…4`,
`total_runtime_formatted`, `hardware_version`, `software_version`, `errors`, `cell_voltage_N`, `cell_resistance_N`;
switches `charging`, `discharging`, `balancer`, `heater` and the binary sensor `balancing`.

Tapping a value opens the entity's more-info sheet. Differences from the original: `titleAction: device` opens the
more-info sheet (the app has no device pages), and switches are shown, not toggled, like in the original.

## Permissions

- Entities whose id starts with the configured `prefix` (and `cell_prefix`, `cell_resistance_prefix`, per pack too),
  in the `sensor`, `switch`, `binary_sensor` and `number` domains (`entities.prefixes`), plus the ids written under
  `entities`, `cells` and `cellResistances`. Set `prefix` explicitly: without it the card reads nothing.
- `history`: the six hours of voltage, current, MOS temperature and delta drawn as sparklines in the core-reactor
  layout.
