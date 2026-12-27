# Energy House Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Energy House Card](https://github.com/dresende/energy-house-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Energy House Card](https://github.com/dresende/energy-house-card) (dresende): your home's energy
on an isometric house, with flows between solar panels, home battery, house, electric car and grid. It reads the
same Lovelace config (`type: custom:energy-house-card`).

```yaml
type: custom:energy-house-card
entities:
  solar_power: sensor.solar_power          # W or kW
  home_power: sensor.home_power            # total consumption (includes the car)
  grid_power: sensor.grid_power            # + import, − export
  battery_power: sensor.battery_power      # + discharging, − charging
  battery_soc: sensor.battery_soc
  car_power: sensor.car_charger_power
  car_soc: sensor.car_battery_level
  car_plugged: binary_sensor.car_plugged
  solar_energy_today: sensor.solar_energy_today
  home_energy_today: sensor.home_energy_today
  grid_import_today: sensor.grid_import_today
  grid_export_today: sensor.grid_export_today
  car_energy_today: sensor.car_energy_today
  weather: weather.home
invert_grid: false
invert_battery: false
home_includes_car: true
names: { solar: Panels, home: House, grid: Utility, battery: Powerwall, car: EQS }
colors: { walls: "#3b4148", deck: "#a1887f", car: "#1f3a6b" }
show: { vegetation: false }                # solar, battery, car, grid, vegetation
static_flows: false
flow_threshold: 10
language: hu                               # en / hu; others fall back to English
places:                                    # x / y in % of the picture
  - { name: Living room, entity: sensor.living_room_temperature, icon: mdi:thermometer, decimals: 1, color: "#e5735a", x: 76, y: 52 }
  - { role: solar, x: 50, y: 10 }          # moves a block's value
```

Not in this port: the original's detailed house drawing, `full_screen`, `height`, custom `flows` points and
`edit_positions`.

## Permissions

- **Entities from the card config**: the ids under `entities` and in `places`.
- **`sun.sun`**, to draw the moon at night when a weather entity is set.
