# Solar Energy Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [lovelace-solar-card](https://github.com/victorigualada/lovelace-solar-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [Solar Energy Card](https://github.com/victorigualada/lovelace-solar-card) (Victor Igualada, `custom:solar-card`):
solar production and the current consumption of the house, yield and grid consumption today, up to eight custom totals,
the grid feed, a weather and solar forecast panel and trend graphs. It reads the same Lovelace config
(`type: custom:solar-card`).

```yaml
type: custom:solar-card
production_entity: sensor.pv_production_now
current_consumption_entity: sensor.house_consumption
total_yield_entity: sensor.pv_total_yield
total_grid_consumption_entity: sensor.grid_total
grid_feed_entity: sensor.grid_feed_now
show_today_metrics: true
totals_metrics:
  - entity: sensor.battery_total_throughput
    label: Battery throughput
show_solar_forecast: true
weather_entity: weather.home
solar_forecast_today_entity: sensor.solar_forecast_today
show_trend_graphs: true
trend_graph_hours_to_show: 24
trend_graph_entities:
  - sensor.pv_yield_today
```

The two today values are the cumulative totals minus their first recorded value of the day (from `useHistory`), as in
the original when no daily sensors exist.

## Permissions

- Entities named in the config: production, consumption, grid feed, the totals, the weather and forecast entities, the custom metrics and the trend entities.
- `history`: the first value of the day of the two totals, and the trend graphs (only when switched on).
- No services, no storage. Tapping production or consumption opens the more-info sheet.

## Options

| Option | Supported | Notes |
| --- | --- | --- |
| `production_entity`, `current_consumption_entity` | yes | W or kW; required |
| `total_yield_entity`, `total_grid_consumption_entity`, `show_today_metrics` | yes | |
| `totals_metrics` (`entity`, `label`, `unit`, `icon`, `use_entity_icon`) | yes | Up to 8, in the given order |
| `grid_feed_entity`, `grid_feed_charging_entity` | partly | A grid row, tinted while charging; not at the start of a devices row |
| `show_solar_forecast`, `weather_entity`, `solar_forecast_today_entity` | yes | |
| `show_trend_graphs`, `trend_graph_entities`, `trend_graph_hours_to_show` | yes | Drawn as area charts instead of Tile trend graph features |
| `image_url` | no | Plugins can't load images from a URL |
| `show_energy_flow` (the Energy Sankey) | no | Needs the Energy dashboard's configuration, which plugins can't read |
| `show_top_devices`, `top_devices_max`, `excluded_device_ids`, `excluded_device_stats`, `device_badge_intensity` | no | They list the Energy preferences' individual devices, which plugins can't read |

Without the two required entities the card says what to set.
