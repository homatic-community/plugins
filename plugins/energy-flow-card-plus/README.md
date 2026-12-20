# Energy Flow Card Plus

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [energy-flow-card-plus](https://github.com/flixlix/energy-flow-card-plus) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [energy-flow-card-plus](https://github.com/flixlix/energy-flow-card-plus) (flixlix), card type
`custom:energy-flow-card-plus`: the energy that flowed between grid, solar, battery and home in a period, with a
low-carbon share, an auxiliary node and individual devices.

```yaml
type: custom:energy-flow-card-plus
period: today
entities:
  grid:
    entity:
      consumption: sensor.grid_import_energy
      production: sensor.grid_export_energy
  solar:
    entity: sensor.solar_energy
  battery:
    entity:
      consumption: sensor.battery_in_energy
      production: sensor.battery_out_energy
    state_of_charge: sensor.battery_soc
```

The original follows the date picker of Home Assistant's energy panel. A plugin can't read that picker, so this port has
its own period: the extra option `period` (`today`, `yesterday`, `week`, `month`, `7d`, `30d`) and a row of period
buttons (hide it with `period_picker: false`). Each entity's total is the sum of its long-term statistics' `change` over the
period (`useStatistics`; the app limits a window to 31 days, so `month` is at most the last 31 days). The layout and the
drawing are those of the [power-flow-card-plus](../power-flow-card-plus) port: `Path` circles and lines, flow dots animated
by the app.

## Permissions

- The entities named in `entities` and the other config keys listed in `manifest.json` (secondary info, visibility, buttons, actions).
- `history`: long-term statistics of the energy entities (the card shows their period totals).
- `homeassistant.toggle` for `toggle` actions and the services named in the actions' config.
- `templates`: Jinja `secondary_info.template` texts of up to 8 nodes.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entities` (`grid`, `solar`, `battery`, `individual`, `auxiliary`, `home`, `fossil_fuel_percentage`) | required | yes | A single signed entity is read as net change |
| `title`, `buttons`, `dashboard_link`, `dashboard_link_label`, `second_dashboard_link`, `second_dashboard_link_label` | | yes | |
| `kilo_decimals`, `base_decimals`, `keep_trailing_zeros`, `kilo_threshold` | `1`, `1`, `false`, `0` | yes | Wh to kWh at 1000 unless `kilo_threshold` is above 0 |
| `min_flow_rate`, `max_flow_rate` | `0.75`, `6` | yes | Always the relative formula (like the original) |
| `dot_animation`, `full_size`, `style_ha_card`, `style_card_content`, card-mod CSS, `grid_options` | | no | The app animates natively and owns the frame; no CSS |
| `clickable_entities`, `tap_action`, `hold_action`, `double_tap_action` | `true` | yes | |
| `display_zero_lines`, `topology`, `sort_individual_devices`, `allow_layout_break` | | yes | Same behaviour as the power card |
| `collection_key` | | no | SDK gap: a card can't read or follow the energy panel's date collection. Use `period` instead |
| (not in the original) `period`, `period_picker` | `today`, `true` | extension | See above |
| Grid, solar, battery, individual, auxiliary, home, fossil fuel options (names, icons, colours, `display_state`, `color_*`, `invert_state`, units, `decimals`, `display_zero*`, `accept_negative`, `inverted_animation`, `color_idle`, `visibility`, `connect_to`, `subtract_individual`, `override_state`, `state_type`, `calculate_flow_rate`) | | yes | Same as the power card; units are `Wh` / `kWh` / `MWh`. `visibility` supports `state`, `numeric_state`, `screen`, `and`, `or`, `not` |
| `power_outage` (`entity`, `entity_generator`, `state_alert`, `icon_alert`, `color_alert`, `label_alert`) | | yes | The generator's energy replaces the grid import while the outage lasts |
| `secondary_info` (`entity`, `unit_of_measurement`, `icon`, `unit_white_space`, `display_zero`, `display_zero_tolerance`, `decimals`, `template`, `accept_negative`) | | yes | Secondary entities are read live (current state), not as period totals; `sum_total` uses that live value; actions on the secondary text: no |
| `name` as a list of structured parts | | no | Falls back to the default label |

Missing readings count as 0 Wh, a missing `grid` / `solar` / `battery` shows a setup message, statistics that aren't
available show a note, and a failed action shows an error line.
