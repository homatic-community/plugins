# Compact Power Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Compact-Power-Card](https://github.com/pacemaker82/Compact-Power-Card) (no licence file in the original repository; this port is MIT).

A native card for the Lovelace card [Compact-Power-Card](https://github.com/pacemaker82/Compact-Power-Card) (pacemaker82): PV, grid,
battery and home power in one compact card, with animated flow lines, labels, thresholds and extra power devices. It
reads the same Lovelace config (`type: custom:compact-power-card`).

> **Licence note.** The original repository carries no licence file, so no licence text can be reproduced and none of
> its code was used: this plugin was written from the README's description of the configuration. It is released under
> the MIT licence like the rest of this repository.

```yaml
type: custom:compact-power-card
threshold_mode: calculations
subtract_devices_from_home: true
curve_factor: 1
entities:
  pv:
    entity: sensor.solar_power
    labels:
      - entity: sensor.solar_energy_today
        unit: kWh
  grid:
    entity: sensor.grid_power
    threshold: 25
  battery:
    - entity: sensor.battery_power
      battery_soc: sensor.battery_soc
      show_soc: true
  home:
    entity: sensor.home_power
devices:
  - entity: sensor.ev_charger_power
    icon: mdi:car-electric
    threshold: 50
    switch_entity: switch.car_charger
    name: Car
```

The sign conventions are the original's: the grid sensor is positive when exporting and the battery sensor positive
when discharging (as GivTCP and most inverter integrations report them); `invert_state_values` flips either one, and
`import_entity` / `export_entity` and `charge_entity` / `discharge_entity` give separate sensors. Without a `home`
entity, home is PV plus battery minus grid.

## Permissions

- Entities named in the config: PV, grid (single or import and export), home, batteries (power, charge, discharge, state of charge), labels and devices (and their switches).
- Services: `switch.toggle`, `input_boolean.toggle`, `light.toggle`, `fan.toggle`, only used when you tap a device with a `switch_entity`.
- No history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `entities.pv`, `entities.grid`, `entities.home`, `entities.battery` (list) with `entity`, `color`, `threshold`, `decimal_places`, `unit`, `invert_state_values`, `tap_action` (`more-info`, `navigate` + `navigation_path`), `icon` | yes | |
| `import_entity`, `export_entity`, `charge_entity`, `discharge_entity` | yes | |
| `battery_soc`, `show_soc`, `battery_capacity` | yes | Several batteries: the capacity-weighted average, else the plain average |
| `labels` (pv, grid), `battery_labels` | yes | Two labels per element fit on a phone |
| `devices` (`entity`, `attribute`, `switch_entity`, `name`, `icon`, `color`, `threshold`, `subtract_from_home`, `force_hide_under_threshold`, `decimal_places`, `unit`) | yes | |
| `threshold_mode`, `decimal_places`, `subtract_devices_from_home`, `power_unit`, `curve_factor`, `disable_home_gradient` | yes | |
| `font_size_multiplier`, `show_device_power_lines`, `remove_glow_effects`, `hide_card_background` | no | The layout follows the card width; there are no glow effects or device lines |
| Sections grid sizing (the number of labels and devices depends on the card size) | no | Up to two labels per element and as many devices as fit in rows |

Without PV, grid or battery the card says what to add; an unavailable sensor shows a dash.
