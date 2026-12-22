# Helios

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [Helios](https://github.com/ReikanYsora/Helios) (GPL-3.0). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).
>
> Like the original, this plugin is licensed under **GPL-3.0** (the full text is in `LICENSE-ORIGINAL`), unlike
> the rest of this repository (MIT).

A native port of [Helios](https://github.com/ReikanYsora/Helios) (ReikanYsora), card type `custom:helios-card`: your home
under the real sun, moon and weather, with live production, grid, battery and home chips, flows that move at the speed of
the power, a scrubbable energy timeline and monitoring groups. The original renders a tilted 2.5D map; this port draws a
**2D scene** (sky, ground, house with roof panels, the sun's arc for the day, cast shadow, clouds, rain, snow, lightning,
moon with its phase) from `Path` shapes.

```yaml
type: custom:helios-card
home-latitude: 47.5
home-longitude: 19.04
weather-entity: weather.home
energy:
  solar:
    power: sensor.solar_power
    energy: sensor.solar_energy
  grid:
    power: sensor.grid_power
    import_energy: sensor.grid_import_energy
    export_energy: sensor.grid_export_energy
  battery:
    power: sensor.battery_power
    soc: sensor.battery_soc
    charge_energy: sensor.battery_in_energy
    discharge_energy: sensor.battery_out_energy
```

## What differs from the original (SDK gaps)

- **Energy dashboard:** the original wires itself from the Energy dashboard's configuration. A plugin can't read it, so
  the sources go in the card (the extra `energy` and `devices` options below, which don't exist in the original). A power
  sensor gives the live chip, an energy (kWh) meter the curves and totals (long-term statistics, `change` per bucket).
  Battery power is positive while discharging (like the original's `default` sign); `inverted: true` on a source flips it.
- **Home location:** Home Assistant's location isn't available to plugins either. Set `home-latitude` / `home-longitude`
  for the exact sun position and arc at any time (also when scrubbing). Without them the live position comes from
  `sun.sun` and the arc from its sunrise and sunset (an approximation).
- **Weather:** the original calls Open-Meteo itself (no network for plugins). Use a Home Assistant `weather` entity or your own sensors
  (`weather-entity`, `cloud-cover-entity`, ...); there is no forecast for future hours.
- **Map, terrain and buildings:** no OpenFreeMap tiles, terrain horizon or building footprints (no network, no 3D).

## Permissions

- The entities named in `energy` and `devices`, the weather and irradiance sensors (`weather-entity`, `temperature-entity`, … `solar-irradiance-entity`), and `sun.sun` (fixed).
- `history`: long-term statistics of the energy meters (the timeline, scrubbing and detail panel).
- `storage` (2 KB): the selected period and chip per `cache-id`.
- No services.

## Options

| Option | Default | Supported | Notes |
| --- | --- | --- | --- |
| `home-latitude`, `home-longitude` | | yes | Used for the sun, the arc, the shadow and the moon |
| `auto-rotate-enabled`, `camera-pitch-deg`, `camera-bearing-deg`, `camera-locked`, `degraded-render`, `scene-zoom` | | partly | There is no camera in a 2D scene: all of them but `scene-zoom` (1, 1.5, 2: the house is drawn larger) are accepted and ignored |
| `auto-hide-ui`, `no-ui-delay` | `false`, `5` | yes | The timeline and its controls fade (are removed) after the idle delay; a tap on the scene or a chip brings them back |
| `show-timeline`, `show-detail-panel`, `show-sun-times` | `true` | yes | |
| `display-radius`, `building-count`, `building-real-size`, `building-height`, `building-cluster-radius`, `building-opacity`, `building-color` | | no | Needs building footprints (OSM data, network) and a 3D scene |
| `shadows-enabled`, `shadow-opacity` | `true`, `0.32` | partly | The house casts a skewed shadow away from the sun; surrounding buildings don't exist |
| `display-update-frequency-per-hour` | `4` | yes | Buckets per hour of the day views (1 per hour from hourly statistics, others from 5-minute statistics) |
| `value-decimals`, `power-unit`, `energy-unit`, `irradiance-unit`, `battery-sign`, `max-expected-power` | see original | yes | |
| `weather-enabled`, `show-temperature`, `show-humidity`, `show-cost`, `moon-display` | `true`, ..., `night` | yes | The moon sits opposite the sun (a drawing, as in the original it carries no reading) |
| `show-horizon-line`, `horizon-line-color` | | no | No terrain data |
| `temperature-entity`, `humidity-entity`, `cloud-cover-entity`, `precipitation-entity`, `snowfall-entity`, `weather-entity` | | yes | `°C`, `°F` and `K` temperatures; the weather entity's condition drives the sky |
| `sun-chip-mode`, `battery-chip-mode`, `chip-irradiance-visible`, `chip-production-visible`, `chip-grid-visible`, `chip-battery-visible`, `chip-home-visible`, `chip-<slot>-color`, `chip-<slot>-icon` | | yes | Slots: `irradiance`, `production`, `grid`, `battery`, `home`, `temperature`, `humidity`, `cost` |
| `map-theme-mode`, `map-color-<layer>`, `map-show-<layer>` | | no | No basemap |
| `solar-irradiance-entity` | | yes | Feeds the sun chip; the irradiance chart and sun-arc colouring: no |
| `monitoring-group-names`, `monitoring-group-colors`, `monitoring-group-icons`, `monitoring-groups`, `monitoring-group-hidden`, `hidden-devices` | | yes | Up to 4 groups of the devices you list in `devices` (extension: entity ids or `{ entity, energy }`) |
| `chip-home-color` | `primary` | yes | |
| `cache-id` | auto | yes | Remembers the selected period and chip |
| (extension) `energy` (`solar`, `grid`, `battery`, `price`), `devices` | | extension | See above |

Chips show live power; scrubbing the timeline (slider, or tapping the chart) moves the sun to that time and the chips show
that bucket's energy. A chip tap opens its detail chart (long press: more-info of its sensor).

Missing sources hide their chips, unavailable sensors show `–`, no statistics show `No data in this period`, and statistics
that aren't allowed show a note. Without any source, location or sun entity the card asks for a setup.
