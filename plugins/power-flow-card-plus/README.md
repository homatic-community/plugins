# Power Flow Card Plus

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [power-flow-card-plus](https://github.com/flixlix/power-flow-card-plus) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [power-flow-card-plus](https://github.com/flixlix/power-flow-card-plus) (flixlix), card type
`custom:power-flow-card-plus`: live power between grid, solar, battery and home, a low-carbon share, an auxiliary node
and up to four individual devices, with flow dots that move at a speed following the power.

```yaml
type: custom:power-flow-card-plus
entities:
  grid:
    entity: sensor.grid_power
  solar:
    entity: sensor.solar_power
  battery:
    entity: sensor.battery_power
    state_of_charge: sensor.battery_soc
  individual:
    - entity: sensor.wallbox_power
      name: Car
```

Circles are `Path` rings with the icon and values on top; each line is a thin base line plus a dotted `Path` whose
`flowSpeed` the app animates natively (no JS timer). Line speeds use the original's formulas on a 175 px line.

## Permissions

- The entities named in `entities` (including split `consumption` / `production`, `state_of_charge`, power outage, secondary info and visibility conditions), `buttons[].entity` and action targets.
- `homeassistant.toggle` for `toggle` actions and the services named in `tap_action` / `hold_action` / `double_tap_action` (`perform_action`, `service`).
- `templates`: the Jinja `secondary_info.template` texts of up to 8 nodes (the app renders HA templates; the plugin only points at its config).

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `entities` (`grid`, `solar`, `battery`, `individual`, `auxiliary`, `home`, `fossil_fuel_percentage`) | required | yes | |
| `title`, `buttons` (`name`, `icon`, `entity`, `tap_action`, `hold_action`, `double_tap_action`), `dashboard_link`, `dashboard_link_label`, `second_dashboard_link`, `second_dashboard_link_label` | | yes | `url` actions are refused by the app and show an error line |
| `kilo_decimals`, `base_decimals`, `keep_trailing_zeros`, `kilo_threshold` | `1`, `1`, `false`, `0` | yes | Values switch to kW at 1000 W unless `kilo_threshold` is set above 0 (the original's text for `0` contradicts how the card behaves; I follow the behaviour) |
| `min_flow_rate`, `max_flow_rate`, `min_expected_power`, `max_expected_power`, `flow_rate_model`, `use_new_flow_rate_model` | see original | yes | `duration`, `speed` and `relative` formulas |
| `dot_animation` | `auto` | no | The app always animates natively (no choice of renderer) |
| `clickable_entities`, `tap_action`, `hold_action`, `double_tap_action` (per node) | `true` | yes | Without an action a tap opens more-info |
| `display_zero_lines` (`mode`, `transparency`, `grey_color`, `grey_out_circles`) | `show` | yes | |
| `full_size`, `style_ha_card`, `style_card_content`, card-mod CSS, `grid_options` | | no | The app owns the card frame and its size; no CSS |
| `sort_individual_devices`, `allow_layout_break` | `true`, `false` | yes | Up to 2 devices on narrow cards (under 300 pt), 4 on wider ones or with `allow_layout_break`; the 3rd and 4th sit in an extra column |
| `topology` | `standard` | yes | `battery_hub`, `isolated_battery` |
| Grid: `entity` (single or `consumption` / `production`), `name`, `icon`, `color` (`production`, `consumption`, `idle`), `color_icon`, `display_state`, `color_circle`, `secondary_info`, `display_zero_tolerance`, `power_outage`, `color_value`, `invert_state`, `unit_of_measurement`, `unit_white_space`, `decimals` | | yes | `power_outage.calculate_flow_rate` is ignored; `display_zero_tolerance` only decides the idle colour |
| Solar: `entity`, `name`, `icon`, `color`, `color_icon`, `color_value`, `secondary_info`, `display_zero`, `display_zero_state`, `invert_state`, `unit_of_measurement`, `unit_white_space`, `decimals` | | yes | |
| Battery: `entity`, `state_of_charge`, `state_of_charge_unit`, `state_of_charge_unit_white_space`, `state_of_charge_decimals`, `name`, `icon` (dynamic by level), `color`, `color_icon`, `display_state`, `color_state_of_charge_value`, `color_circle`, `color_value`, `invert_state`, units, `decimals` | | yes | The dynamic icon follows the level (`mdi:battery-60`), not the charging state |
| Individual: `entity`, `name`, `icon`, `color`, `color_idle`, `color_icon`, `unit_of_measurement`, `inverted_animation`, `accept_negative`, `secondary_info`, `display_zero`, `display_zero_tolerance`, `display_zero_state`, `color_value`, `decimals`, `visibility` | | yes | Visibility conditions: `state`, `numeric_state`, `screen` (viewport width), `and`, `or`, `not`; `user` conditions are treated as true |
| Auxiliary: all individual options but `visibility`, plus `connect_to` (`grid`, `battery`, `none`) | `grid` | yes | |
| Home: `entity`, `name`, `icon`, `color_icon`, `color_value`, `secondary_info`, `subtract_individual`, `override_state` | | yes | |
| Fossil fuel: `entity`, `name`, `icon`, `color`, `color_icon`, `display_zero`, `display_zero_state`, `state_type`, `invert_state`, `unit_white_space`, `calculate_flow_rate` | | yes | |
| `secondary_info` (`entity`, `unit_of_measurement`, `icon`, `unit_white_space`, `display_zero`, `display_zero_tolerance`, `decimals`, `template`, `accept_negative`, `sum_total`) | | yes | At most 8 templates per card (SDK limit); the text is drawn under the circle, not inside it |
| `secondary_info.tap_action`, `.hold_action`, `.double_tap_action` | | no | The secondary text isn't tappable on its own; the circle's action applies |
| `name` as a list of structured parts (`area`, `device`, ...) | | no | A list name falls back to the default label. SDK gap: no entity/device/area names in the registry |

Unavailable or non-numeric readings count as 0 W, a missing `grid` / `solar` / `battery` shows a setup message, and a
failed action shows an error line.
