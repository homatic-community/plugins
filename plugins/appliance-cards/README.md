# Appliance Électroménager Cards

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> cards' documentation and configuration format. It contains no code from [Appliance Électroménager Cards](https://github.com/skyrotter/ha-appliance-electromenager-cards) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of three cards of [Appliance Électroménager Cards](https://github.com/skyrotter/ha-appliance-electromenager-cards)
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

Every card also takes `name`, `language` (en / hu; others fall back to English), `illustration_size` (%),
`animations`, `tile_sort`, `extra_tiles` (`{ entity, name, icon }`) and `tap_action`. Not in this port: the
other 138 cards of the collection, `energy_period` / `last_cycle` history, `phase_gauge`, `press_animation`,
`extra_controls` and the styling options (`transparent`, `tile_background`, colours, `layout`).

## Permissions

- **Entities from the card config**: every entity id at the top level of the config, in `indexes` and in
  `extra_tiles`. The cards only read.
