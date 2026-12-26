import { mock } from "@homatic/testing";

const s = (id: string, v: number | string, unit?: string, attributes?: Record<string, unknown>) => mock.sensor(id, v as never, { unit, attributes } as never);
const H = 3600_000;
const day = Date.UTC(2026, 5, 15);

export const ents = (o: { pv?: number; battery?: number; grid?: number; soc?: number; inverter?: string; rooms?: boolean } = {}) => ({
  ...mock.entities(
    mock.weather("weather.forecast_home", { condition: "sunny", temperature: 31, humidity: 58 }),
    s("sensor.outdoor_temperature", 31.6, "°C"),
    s("sensor.outdoor_humidity", 58, "%"),
    s("sensor.outdoor_pressure", 1009, "hPa"),
    s("sensor.uv_index", 7.2),
    s("sensor.pv1", (o.pv ?? 4200) * 0.6, "W"),
    s("sensor.pv2", (o.pv ?? 4200) * 0.4 / 1000, "kW"),
    s("sensor.solar_today", 18.4, "kWh"),
    s("sensor.solar_used_today", 11.2, "kWh"),
    s("sensor.solcast_today", 26.5, "kWh"),
    s("sensor.solcast_tomorrow", 22.1, "kWh", { }),
    s("sensor.solcast_detail", 26.5, "kWh", { detailedForecast: Array.from({ length: 13 }, (_, i) => ({ period_start: new Date(day + (6 + i) * H).toISOString(), pv_estimate: Number((Math.sin((i / 12) * Math.PI) * 6.2).toFixed(2)) })) }),
    mock.sensor("input_text.solar_live_curve", "6:150,7:900,8:2100,9:3300,10:4100,11:4600,12:4200" as never),
    s("sensor.battery_soc", o.soc ?? 76, "%"),
    s("sensor.battery_flow", o.battery ?? 1800, "W"),
    s("sensor.battery_voltage", 53.2, "V"),
    s("sensor.battery_temp", 29, "°C"),
    s("sensor.grid_flow", o.grid ?? -350, "W"),
    s("sensor.grid_today", 3.1, "kWh"),
    s("sensor.home_power", 2750, "W"),
    s("sensor.consumption_today", 14.3, "kWh"),
    s("sensor.inverter_status", o.inverter ?? "Normal"),
    s("sensor.inverter_temp", 41, "°C"),
    ...(o.rooms === false ? [] : [s("sensor.living_power", 640, "W"), s("sensor.kitchen_power", 1.25, "kW"), s("sensor.bedroom_power", 3, "W"), s("sensor.office_power", 180, "W")]),
  ),
  "sun.sun": { state: "above_horizon", attributes: { next_rising: "2026-06-16T03:40:00+00:00", next_setting: "2026-06-15T18:30:00+00:00", friendly_name: "Sun" } },
});

export const full = {
  type: "custom:solar-weather-card", language: "en", time_zone: "UTC",
  weather_entity: "weather.forecast_home", temperature_entity: "sensor.outdoor_temperature", humidity_entity: "sensor.outdoor_humidity",
  pressure_entity: "sensor.outdoor_pressure", uv_entity: "sensor.uv_index",
  solar_pv1_entity: "sensor.pv1", solar_pv2_entity: "sensor.pv2", solar_today_entity: "sensor.solar_today", solar_dailyuse_entity: "sensor.solar_used_today",
  solar_live_curve_entity: "input_text.solar_live_curve", solcast_today_entity: "sensor.solcast_today", solcast_tomorrow_entity: "sensor.solcast_tomorrow", solcast_detail_entity: "sensor.solcast_detail",
  battery_soc_entity: "sensor.battery_soc", battery_flow_entity: "sensor.battery_flow", battery_voltage_entity: "sensor.battery_voltage", battery_capacity_wh: 26880, battery_temp_entity: "sensor.battery_temp",
  grid_flow_entity: "sensor.grid_flow", grid_today_entity: "sensor.grid_today",
  home_consumption_entity: "sensor.home_power", consumption_today_entity: "sensor.consumption_today",
  inverter_status_entity: "sensor.inverter_status", inverter_temp_entity: "sensor.inverter_temp",
  room_count: 4,
  rooms: [{ name: "Living Room", entity: "sensor.living_power" }, { name: "Kitchen", entity: "sensor.kitchen_power" }, { name: "Bedroom", entity: "sensor.bedroom_power", icon: "🛏️" }, { name: "Office", entity: "sensor.office_power", icon: "mdi:desk" }],
};
