# Sankey Chart

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [ha-sankey-chart](https://github.com/MindFreeze/ha-sankey-chart) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [ha-sankey-chart](https://github.com/MindFreeze/ha-sankey-chart) (MindFreeze), card type
`custom:sankey-chart`: nodes (entities) in sections and the flows between them, for energy, power, water or anything
that splits up.

```yaml
type: custom:sankey-chart
show_names: true
nodes:
  - id: sensor.grid_power
    section: 0
  - id: sensor.house_power
    section: 1
  - id: sensor.kitchen_power
    section: 2
  - id: other
    type: remaining_parent_state
    name: Other
    section: 2
links:
  - source: sensor.grid_power
    target: sensor.house_power
  - source: sensor.house_power
    target: sensor.kitchen_power
  - source: sensor.house_power
    target: other
```

Boxes and ribbons are `Path` shapes (one path per colour for the boxes, one per link), labels are `Text` over them.
The layout is computed in the plugin: sections come from `section` (the original's explicit sections), so the SDK's
`sankeyLayout` (which derives its own layers from the links) isn't used. Nodes without `section` get one from the link depth.

## Permissions

- The entities named by `nodes[].id`, `entity_id`, `add_entities`, `subtract_entities`, link `value` entities and action targets.
- `history`: only when `time_period_from` (or `energy_date_selection`) is set; the totals then come from long-term statistics (`change` summed over the period; the app limits a window to 31 days and 16 entities).
- `homeassistant.toggle` and the services named in node actions.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `nodes`, `links`, `sections` (`sort_by`, `sort_dir`, `sort_group_by_parent`, `min_width`) | | yes | |
| `autoconfig` | | no | SDK gap: it builds the chart from the energy dashboard's configuration, which a plugin can't read. A message is shown |
| `layout` | `auto` | yes | `auto` flips to vertical when the card is narrower than the sum of the sections' `min_width` (150 each) |
| `energy_date_selection`, `energy_collection_key` | `false` | partly | SDK gap: no access to the energy panel's date picker. `energy_date_selection: true` shows today; use `time_period_from` for other periods. The key is ignored |
| `title`, `round`, `height`, `show_icons`, `show_names`, `show_states`, `show_units`, `min_box_size`, `min_box_distance`, `box_thickness`, `connection_margin`, `min_state`, `static_scale`, `sort_by`, `sort_dir`, `unit_prefix`, `ignore_missing_entities` | see original | yes | |
| `throttle` | | no | The app already batches updates |
| `convert_units_to` (`energy`, `cost`, `carbon`), `electricity_price`, `gas_price`, `monetary_unit`, `gas_co2_intensity` | | yes | kWh / Wh / MWh values and gas in ft³, m³, CCF |
| `co2_intensity_entity` | `sensor.co2_signal_co2_intensity` | partly | Must be named in the config to be readable (the default id is not granted automatically) |
| `time_period_from`, `time_period_to` | | yes | Grafana syntax (`now-1d/d+23h`); at most the last 31 days (note shown) |
| Node: `id`, `entity_id`, `section`, `attribute`, `type` (`entity`, `passthrough`, `remaining_parent_state`, `remaining_child_state`), `name`, `icon`, `unit_of_measurement`, `color` (colour, ranges, `random`), `add_entities`, `subtract_entities`, `filters`, `tap_action`, `hold_action`, `double_tap_action`, `children_sum`, `parents_sum` | | yes | Actions: `more-info`, `zoom` (shows the node with its ancestors and descendants), `navigate`, `toggle`, `call-service`; `url` is refused by the app and `fire-dom-event` isn't supported. A list `name` falls back to the default |
| Node: `type: high_carbon_energy` / `low_carbon_energy` | | no | SDK gap: needs HA's `energy/fossil_energy_consumption` API (no integration profile) |
| Link: `source`, `target`, `value` | | yes | Links that would form a loop are ignored with a note |

Missing entities show `Entity not found` (unless `ignore_missing_entities`), unavailable readings count as 0 and an empty
chart says so, statistics that aren't available show a note, and a failed action shows an error line.
