# Appliance Électroménager Cards

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> cards' documentation and configuration format. It contains no code from [Appliance Électroménager Cards](https://github.com/skyrotter/ha-appliance-electromenager-cards) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of eight cards of [Appliance Électroménager Cards](https://github.com/skyrotter/ha-appliance-electromenager-cards)
(skyrotter). They read the same Lovelace configs.

## Aquarium (`custom:appliance-aquarium-card`)

The tank's water turns blue / turquoise / orange / red with the temperature (alert outside `temp_min`–`temp_max`),
bubbles rise faster with the power, the lamp follows the light.

```yaml
type: custom:appliance-aquarium-card
name: Aquarium
entity_power: sensor.aquarium_plug_power
entity_energy: sensor.aquarium_plug_energy
entity_temperature: sensor.aquarium_temperature
entity_light: light.aquarium            # day / night
entity_cost: sensor.aquarium_cost       # or price_per_kwh: 0.25 (number or entity)
temp_min: 24                            # default 24–27 °C, in the display unit
temp_max: 27
temperature_unit: C                     # or F
max_power: 200
show_power: true                        # show_energy, show_temperature, show_cost
```

## Linky meter (`custom:appliance-linky-card`)

The meter with its LCD scrolling through power, indexes, tariff and cost every 3 seconds, the load against the
subscribed power (overload above 95 %), one bar per phase on a three-phase meter, and the export.

```yaml
type: custom:appliance-linky-card
entity_power: sensor.linky_sinsts       # W, VA, kW or kVA
entity_active_power: sensor.linky_power
entity_power_l1: sensor.linky_sinsts1   # three-phase: at least two phases
entity_power_l2: sensor.linky_sinsts2
entity_power_l3: sensor.linky_sinsts3
entity_hp: sensor.linky_east_hp         # Wh, kWh or MWh
entity_hc: sensor.linky_east_hc
indexes: [{ entity: sensor.linky_easf01, name: Bleu HC }]   # replaces HP / HC
entity_injection: sensor.linky_eait
entity_power_injection: sensor.linky_sinsti
entity_tariff: sensor.linky_ptec        # or hc_ranges: "01:00-07:00,12:30-14:30"
entity_cost: sensor.linky_cost_today
subscribed_power: 9                     # kVA
show_gauge: true                        # show_phases, show_index, show_injection, show_tariff, show_cost, show_subscribed
```

## Solar panels (`custom:appliance-solar-card`)

The sun grows with the production, its rays turn, light sweeps over the panels and energy runs along the cable
to the inverter; grey at night.

```yaml
type: custom:appliance-solar-card
power: sensor.solar_power
energy: sensor.solar_energy_today
cost: sensor.solar_savings_today        # or price_per_kwh
max_power: 3000                         # peak power (Wp)
```

## Washer, dryer, dishwasher, fridge, water heater

`custom:appliance-washer-card`, `custom:appliance-dryer-card`, `custom:appliance-dishwasher-card`,
`custom:appliance-fridge-card`, `custom:appliance-water-heater-card`: the appliance drawn from its state (the drum
turns, water and spray while washing, the tank fills with hot water), with value tiles, a progress bar and the
plug's power button. The status follows the original's rules: a descriptive `entity` state as it is, an
input_boolean / binary_sensor on = running, otherwise the power against `threshold` (10 W; fridge 20, water heater 50).

```yaml
type: custom:appliance-washer-card     # or -dryer- / -dishwasher- / -fridge- / -water-heater-
power: sensor.washer_plug_power
energy: sensor.washer_plug_energy
cost: sensor.washer_cost               # or price_per_kwh (number or entity), display: energy | cost | both
switch: switch.washer_plug             # power button (show_toggle: false hides it)
entity: sensor.washer_status           # optional status
threshold: 10
heating_power: 1000                    # washer / dishwasher on a plug: heating phase
spin_power: 200                        # washer on a plug: spinning
remaining: sensor.washer_remaining     # minutes, H:MM[:SS] or an end time
progress: sensor.washer_progress
progress_reverse: false
progress_position: bottom              # or top
estimate: true                         # with typical_duration (minutes): progress from the cycle's start
typical_duration: 150
program: sensor.washer_program
door: binary_sensor.washer_door
temperature: sensor.fridge_temperature # fridge, water heater (target_temperature too)
freezer_temperature: sensor.freezer_temperature
freezer_door: binary_sensor.freezer_door
max_temperature: 8                     # fridge too-warm alert
freezer_max_temperature: -12
humidity: sensor.wine_cooler_humidity
power_solar: sensor.router_power       # water heater
energy_solar: sensor.router_energy
hot_water_level: input_number.hot_water   # or hot_water_volume + tank_volume
tank_volume: 200
outlet_temperature: sensor.outlet_temperature
leak: binary_sensor.water_heater_leak
state_labels: { standby: Ready to go }
show_power: true                       # show_energy, show_cost, show_state, show_leak, show_outlet_temperature, hide_zero_power
```

Every card also takes `name`, `language` (en / hu; others fall back to English), `illustration_size` (%),
`animations`, `tile_sort`, `extra_tiles` (`{ entity, name, icon }`) and `tap_action`. Not in this port: the
other 182 card types of the collection (a plugin holds at most 8), the fridge `style` layouts, the history-based `estimate`, `energy_period` / `last_cycle` history, `phase_gauge`, `press_animation`,
`extra_controls` and the styling options (`transparent`, `tile_background`, colours, `layout`).

## Permissions

- **Entities from the card config**: every entity id at the top level of the config, in `indexes` and in
  `extra_tiles`.
- **Services**: toggle the `switch` (plug) of the washer, dryer, dishwasher, fridge and water heater cards.
