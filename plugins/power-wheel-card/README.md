# Power Wheel Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [power-wheel-card](https://github.com/gurbyz/power-wheel-card) (Apache-2.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [power-wheel-card](https://github.com/gurbyz/power-wheel-card) (gurbyz): the power and energy your home
consumes or produces, as a wheel of solar, home and grid with animated arrows, in a *power view*, an *energy view* and a
*money view*. It reads the same Lovelace config (`type: custom:power-wheel-card`). The original is Apache-2.0 licensed;
this port is MIT.

```yaml
type: custom:power-wheel-card
title: Power wheel
solar_power_entity: sensor.solar_power
grid_power_entity: sensor.grid_power
production_is_positive: true
solar_energy_entity: sensor.solar_energy_today
grid_energy_consumption_entity: sensor.grid_consumed_today
grid_energy_production_entity: sensor.grid_produced_today
energy_consumption_rate: 0.20
energy_production_rate: 0.15
money_unit: '$'
battery_power_entity: sensor.battery_power
battery_soc_entity: sensor.battery_soc
initial_view: power
initial_auto_toggle_view: false
auto_toggle_view_period: 10
```

Tap the unit in the middle of the wheel to switch views, and the sync icon in the corner to toggle automatically. The
home value is calculated as solar plus grid consumption minus grid production, minus the battery's charging power.

## Permissions

- The entities named in the config: the power, energy, battery and icon entities listed above.
- No services, no history, no storage.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `title`, `title_power`, `title_energy`, `title_money` | yes | |
| `solar_power_entity`, `grid_power_entity` or `grid_power_consumption_entity` + `grid_power_production_entity`, `production_is_positive` | yes | Power sensors in W or kW (do not mix) |
| `solar_energy_entity`, `grid_energy_consumption_entity` + `grid_energy_production_entity`, or `grid_energy_entity` + `home_energy_entity` | yes | Without the separate grid sensors the arrows between the nodes aren't coloured, like in the original |
| `energy_consumption_rate`, `energy_production_rate`, `money_unit` | yes | The solar and home values are valued at the consumption rate |
| `power_decimals`, `energy_decimals`, `money_decimals` | yes | 0, 3 and 2 by default |
| `initial_view`, `initial_auto_toggle_view`, `auto_toggle_view_period` | yes | |
| `color_icons`, `consuming_color`, `producing_color`, `invert_grid_colors`, `active_arrow_color` | yes | CSS colours (hex, `rgb()`, names, theme variables) |
| `solar_icon`, `grid_icon`, `home_icon`, `home_power_entity`, `home_energy_entity` icons | yes | The sensor's own icon is used when set |
| `battery_power_entity`, `charging_is_positive`, `battery_soc_entity`, `battery_icon` | yes | Beta in the original too; the battery shows while it charges or discharges in the power view |
| `debug`, `style` (card-mod) | no | |

A missing configuration shows what to set; unavailable sensors show "Unavailable".
