# Sunsynk Power Flow Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [sunsynk-power-flow-card](https://github.com/slipx06/sunsynk-power-flow-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [sunsynk-power-flow-card](https://github.com/slipx06/sunsynk-power-flow-card) (slipx06), card type
`custom:sunsynk-power-flow-card`: the animated power flow of an inverter system (Sunsynk, Deye, Solis, Lux, Goodwe, ...) with
solar strings, one or two batteries, grid, essential and non-essential loads, an auxiliary node, daily totals, autarky, ratio and
battery runtime. The configuration format is the original's (`entities`, `inverter`, `solar`, `battery`, `load`, `grid`).

```yaml
type: custom:sunsynk-power-flow-card
cardstyle: lite
solar:
  mppts: 2
battery:
  battery_one:
    energy: 15960
    shutdown_soc: 20
entities:
  pv1_power_186: sensor.my_pv1_power
  battery_power_190: sensor.my_battery_power
  battery_soc_184: sensor.my_battery_soc
  grid_power_169: sensor.my_grid_power
  grid_ct_power_172: sensor.my_grid_ct_power
  inverter_power_175: sensor.my_inverter_power
```

The diagram is drawn natively: round nodes with icons and values, elbow lines and dotted `Path`s whose dots the app animates
(speed, direction and width follow the power). The original is a hand-drawn SVG with inverter/battery images; this port uses
icons and rings in the same arrangement (solar top left, grid top right, inverter in the middle, battery and essential load at
the bottom, non-essential load next to the grid, aux below the inverter).

## Permissions

- Entities named anywhere in `entities`, `inverter`, `solar`, `battery`, `load`, `grid` (sensors, switches, names/icons from sensors) and `card_height` / `card_width` sensors.
- The 31 default entity ids of the original (`sensor.sunsynk_*`, ...) are granted as fixed entities, so a card that keeps the default names works without listing them. Defaults beyond the first 31 (e.g. `pv5_voltage`) are not granted. A permission can only list 32 fixed entities.
- `homeassistant.toggle` for the timer, priority-load, solar-sell and load switches.
- No history.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `cardstyle` (`compact`, `lite`, `full`) | `lite` | yes | `compact` hides the per-string, daily and runtime details; `full` adds voltages, currents, temperatures, program rows, SOH, three-phase values |
| `large_font`, `title`, `title_colour`, `title_size` | | yes | |
| `wide` | `false` | partly | Enables the second battery next to the first and more loads; the layout is the same width (a phone card isn't 16:9) |
| `show_solar`, `show_battery`, `show_grid`, `center_no_grid` | `true` | yes | |
| `card_height`, `card_width` | `100%` | yes | Pixels / percent, or a sensor |
| `decimal_places`, `decimal_places_energy` | `2`, `1` | yes | |
| `dynamic_line_width`, `max_line_width`, `min_line_width` | `false`, `4`, `1` | yes | |
| `disable_animations` | `false` | yes | Lines stay, dots go |
| Inverter: `modern`, `colour`, `navigate`, `autarky` (`power`, `energy`, `no`), `label_autarky`, `label_ratio`, `three_phase` | | yes | `modern: false` / `model` don't change the picture (an icon is used) |
| Inverter: `model` | `sunsynk` | partly | Status texts for `sunsynk`, `deye`, `azzurro`, `powmr`, `goodwe`, `goodwe_gridmode`, `lux`; other models show the sensor's text. Solis codes (0-57), `battery_status`, `battery_current_direction` and `grid_voltage` behaviour of `solis`/`goodwe`/`huawei`: no |
| Inverter: `auto_scale` | `true` | yes | `false` shows the value with the sensor's unit |
| Solar: `colour`, `show_daily`, `display_mode` (1-3), `dynamic_colour`, `mppts`, `animation_speed`, `max_power`, `pvN_name`, `pvN_max_power`, `auto_scale`, `efficiency` (0-3), `off_threshold`, `navigate`, `invert_flow`, `custom_label` | | yes | `efficiency` 1 and 3 add the percentage to each string's line (no graphic bar) |
| Battery: `count`, `show_daily`, `animation_speed`, `max_power`, `path_threshold`, `label_daily_chrg`, `label_daily_dischrg` | | yes | Two batteries only with `wide: true` |
| Battery one / two: `energy`, `shutdown_soc`, `soc_end_of_charge`, `soc_decimal_places`, `invert_power`, `colour`, `charge_colour`, `dynamic_colour`, `show_absolute`, `auto_scale`, `hide_soc`, `show_remaining_energy`, `remaining_energy_to_shutdown`, `navigate`, `invert_flow` | | yes | `energy`, `shutdown_soc`, `soc_end_of_charge` may be sensors. `battery_rated_capacity`: no (use `energy`) |
| Battery: `shutdown_soc_offgrid`, `linear_gradient`, `animate` | | no | The SOC blocks of the battery drawing (gradient, animation) don't exist here: the icon shows the level; the off-grid shutdown isn't used |
| Load: `colour`, `off_colour`, `max_colour`, `dynamic_colour`, `dynamic_icon`, `invert_load`, `show_daily`, `show_aux`, `invert_aux`, `show_absolute_aux`, `animation_speed`, `max_power`, `aux_*`, `essential_name`, `additional_loads`, `loadN_name`, `loadN_icon`, `loadN_switch`, `loadN_max_threshold`, `auto_scale`, `off_threshold`, `path_threshold`, `navigate`, `invert_flow`, `label_daily_load` | | yes | Icons: a preset (`boiler`, `pump`, `aircon`, `oven`, `gen`, `inverter`, `default`), any `mdi:` name or a sensor giving the name. Up to 3 additional loads on `lite` / `compact`, 6 on `full` / `wide` |
| Load: `show_daily_aux` | `false` | yes | |
| Grid: `colour`, `grid_name`, `export_colour`, `no_grid_colour`, `grid_off_colour`, `show_daily_buy`, `show_daily_sell`, `show_nonessential`, `nonessential_icon`, `nonessential_name`, `additional_loads`, `loadN_name`, `loadN_icon`, `invert_grid`, `show_absolute`, `animation_speed`, `max_power`, `auto_scale`, `energy_cost_decimals`, `off_threshold`, `import_icon`, `export_icon`, `disconnected_icon`, `label_daily_grid_buy`, `label_daily_grid_sell`, `navigate`, `invert_flow` | | yes | Non-essential loads show as text lines under the node |
| Grid: `load3_*` / the third non-essential load | | yes | |
| Entities: every key of the Solar, Battery, Inverter, Load and Grid entity tables (PV power/voltage/current, battery 1 and 2, `inverter_status_59`, programs 1-6, `use_timer_248`, `priority_load_243`, `solar_sell_247`, temperatures, three-phase keys, loads and extras, aux, grid, costs, `prepaid_units`, `max_sell_power`, ...) | see original | yes | A key set to `none` hides it, `zero` shows a placeholder 0; a missing key uses the default entity id when it is in the granted list above. The switches (timer, priority, sell, `loadN_switch`) toggle on tap. Showing `use_timer_248` / `priority_load_243` as icons next to the inverter: yes |
| Entities: `essential_power`, `nonessential_power`, `pv_total`, `grid_ct_power_total` | `none` | yes | Computed with the original's formulas when not given |
| Runtime / time to full | | yes | From `energy`, the SOC, the shutdown SOC and the current power (the original's exact wording and rounding may differ) |
| Dynamic path and icon colours (`dynamic_colour`, `path_threshold`, `dynamic_icon`) | `true` | partly | The source share (solar, battery, grid) colours the battery and load; the original's colour blending between sources is a simple mix |
| Line speed (`animation_speed`, `max_power`) | | partly | Dots run faster with power up to `max_power`; the exact curve is mine (the app animates, the plugin only sets the speed) |
| Images of the inverter, battery and the solar panel; `modern` | | no | SDK gap: no images in the plugin (only `/local/` files through the host); icons are used instead |
| Clicking an element for more-info | | yes | Nodes open the main entity's more-info, or `navigate` when set |

Unavailable sensors show `–`, unknown entity ids count as 0, and a failed switch call shows an error line.
