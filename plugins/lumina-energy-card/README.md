# Lumina Energy Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Lumina Energy Card](https://github.com/Giorgio866/lumina-energy-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Lumina Energy Card](https://github.com/Giorgio866/lumina-energy-card) (Giorgio866): a house with
its solar panels, battery, grid, car and heat pump, and the energy flowing between them. It reads the same
Lovelace config (`type: custom:lumina-energy-card`). The original draws a photo-realistic (or 3D) scene behind
the flows; the app draws a flat house instead.

```yaml
type: custom:lumina-energy-card
card_title: Energy
sensor_pv1: sensor.solar_production      # sensor_pv1 … sensor_pv9, sensor_pv_array2_1 … 3, or sensor_pv_total (+ _secondary)
sensor_daily: sensor.daily_production
sensor_bat1_soc: sensor.battery_soc      # up to sensor_bat4_soc / sensor_bat4_power
sensor_bat1_power: sensor.battery_power  # positive = charging
battery_power_mode: flow                 # or charge_discharge with sensor_battery_charge / sensor_battery_discharge
sensor_battery_flow: sensor.battery_flow
invert_battery: false
sensor_grid_power: sensor.grid_power     # positive = import; or sensor_grid_import / sensor_grid_export
invert_grid: false
sensor_grid_import_daily: sensor.grid_import_today
sensor_grid_export_daily: sensor.grid_export_today
sensor_home_load: sensor.home_consumption   # left out: what balances the others
sensor_car_power: sensor.car_power
sensor_car_soc: sensor.car_soc
show_car: true
show_car_soc: true
sensor_heat_pump_consumption: sensor.heat_pump_power
sensor_house_temperature: sensor.living_room_temperature
sensor_solar_forecast_today: sensor.forecast_today
display_unit: kW                         # W | kW (default: kW from 1000 W)
animation_style: dashes                  # dots | shimmer | comet | lightning | arrows | plasma
flow_activity_threshold: 10              # W
pv_primary_color: "#facc15"              # battery_charge_color, battery_discharge_color, grid_import_color, grid_export_color, load_flow_color, car_flow_color, heat_pump_flow_color
language: hu                             # en / hu; others fall back to English
```

Not in this port: background and overlay images, the 3D / PRO features, popups, house management (cameras,
lights, keypad), custom flows and texts, the clock, per-text positions and fonts, the gallery and the editor.

## Permissions

- **Entities from the card config**: every entity id at the top level of the config. The card only reads.
