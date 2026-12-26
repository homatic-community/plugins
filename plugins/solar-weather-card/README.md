# Solar Weather Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> card's documentation and configuration format. It contains no code from [solar-weather-card](https://github.com/doanlong1412/solar-weather-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of [solar-weather-card](https://github.com/doanlong1412/solar-weather-card) (doanlong1412): a clock and
weather header with a sun arc, above an animated power flow between solar, battery, inverter, grid and home, room
consumption tiles, a Solcast forecast chart with the live curve, today's and tomorrow's kWh, stats circles (with the
money saved from tiered prices) and a battery bar with the time to full or empty. It reads the same Lovelace config
(`type: custom:solar-weather-card`).

```yaml
type: custom:solar-weather-card
language: en                  # en, hu (others show English)
time_format: 24h              # 24h or 12h
time_zone: Asia/Ho_Chi_Minh   # optional (Homatic addition); default: the device's
temp_unit: C                  # C or F
flow_style: particle          # particle, wave, bubble, line
background_opacity: 45
bg_preset: default            # default, night, sunset, forest, aurora, desert, ocean, custom
bg_color1: "#001e2b"          # custom preset
bg_color2: "#002832"
show_clock: true
show_weather_info: true
show_tomorrow: true
show_hourly_forecast: true
show_node_glow: true
show_battery_node: true
show_rooms_section: true
show_forecast_chart: true
show_stats_circles: true
show_battery_bar: true
minimal_mode: false           # no animated flows
node_scale: 1.0               # 0.5–1.2
particle_mult: 1.0            # 0.2–1.0, flow speed
currency: đ
pricing_tiers: "50:1984, 100:2050, 200:2380, 300:2998, 400:3350, ∞:3460"
# weather
weather_entity: weather.forecast_home
temperature_entity: sensor.outdoor_temperature
humidity_entity: sensor.outdoor_humidity
pressure_entity: sensor.outdoor_pressure
uv_entity: sensor.uv_index
hourly_forecast_entity: sensor.tomorrow_raw_hourly   # Tomorrow.io; without it the weather entity's hourly forecast
# solar
solar_pv1_entity: sensor.pv1_power
solar_pv2_entity: sensor.pv2_power
solar_live_entity: sensor.pv_total_power            # instead of pv1 + pv2
solar_unit: auto                                    # auto, W, kW (same for battery_unit, grid_unit, home_unit)
solar_today_entity: sensor.solar_today_kwh
solar_dailyuse_entity: sensor.solar_used_by_home_today
solar_live_curve_entity: input_text.solar_live_curve # "hour:W,hour:W,…" written by an automation
solcast_today_entity: sensor.solcast_pv_forecast_forecast_today
solcast_tomorrow_entity: sensor.solcast_pv_forecast_forecast_tomorrow
solcast_detail_entity: sensor.solcast_pv_forecast_forecast_today
solar_design_wp: 8000                               # chart maximum
# battery
battery_soc_entity: sensor.battery_soc
battery_mode: single                                # single (flow: + charge / − discharge) or dual
battery_flow_entity: sensor.battery_power
battery_invert: false
battery_charge_entity: sensor.battery_charge_power  # dual
battery_discharge_entity: sensor.battery_discharge_power
battery_voltage_entity: sensor.battery_voltage
battery_capacity_entity: sensor.battery_capacity_ah
battery_capacity_wh: 26880                          # wins over Ah × V
battery_temp_entity: sensor.bms_temperature
# grid and home
grid_mode: single                                   # single (flow: + export / − import) or dual
grid_flow_entity: sensor.grid_power
grid_invert: false
grid_import_entity: sensor.grid_import_power        # dual
grid_export_entity: sensor.grid_export_power
grid_today_entity: sensor.grid_import_today
home_consumption_entity: sensor.home_power
consumption_today_entity: sensor.consumption_today
inverter_switch_entity: switch.inverter              # on = grid-direct mode
grid_direct_entity: sensor.grid_direct_power
inverter_status_entity: sensor.inverter_status
inverter_temp_entity: sensor.inverter_temperature
# rooms
room_count: 4                                       # 2–6
rooms:
  - name: Living Room
    entity: sensor.living_room_power
    icon: "🛋️"                                       # emoji or mdi:… (blank: a built-in icon)
```

Differences from the original: the diagram has a fixed layout scaled to the card (`node_bat_x`, `node_grd_x`,
`node_inv_y`, `node_hom_y` and `room_offsets` are accepted and ignored), the background is a solid colour of the
preset, and the ticker is a static sentence. Without `hourly_forecast_entity` the hourly strip uses the weather
entity's hourly forecast.

## Permissions

- Entities named in the config's top-level keys (every `*_entity`) and in `rooms[].entity`, plus `sun.sun` for the
  sun arc. Read-only: the card calls no services; taps open the entity's more-info sheet.
