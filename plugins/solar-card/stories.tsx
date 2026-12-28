// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import type { HistoryPoint } from "@homatic/sdk";

const en = { language: "en", uses24h: true };
const entities = (prod: number | string = 3450) => mock.entities(
  mock.sensor("sensor.prod", prod, { unit: "W", device_class: "power", name: "Production" }),
  mock.sensor("sensor.cons", 0.82, { unit: "kW", device_class: "power", name: "Consumption" }),
  mock.sensor("sensor.feed", -1200, { unit: "W" }),
  mock.binarySensor("binary_sensor.ev", true),
  mock.sensor("sensor.yield_total", 1250.5, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.grid_total", 880.25, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.battery_total", 410, { unit: "kWh", name: "Battery throughput" }),
  mock.sensor("sensor.daily", 7.4, { unit: "kWh" }),
  mock.sensor("sensor.fc", 18.2, { unit: "kWh" }),
  mock.weather("weather.home", { condition: "sunny", temperature: 24 }),
);
const history = (): Record<string, HistoryPoint[]> => {
  const start = mock.NOW - 6 * 3600_000;
  const mk = (base: number, step: number): HistoryPoint[] => Array.from({ length: 5 }, (_, i) => ({ t: start + i * 3600_000, s: String(base + i * step), v: base + i * step }));
  return { "sensor.yield_total": mk(1243.1, 1.5), "sensor.grid_total": mk(879, 0.3), "sensor.daily": mk(0, 1.8) };
};
const base = { type: "custom:solar-card", production_entity: "sensor.prod", current_consumption_entity: "sensor.cons" };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = entities()) => ({ name, config: { ...base, ...config }, entities: e as never, locale: en, history: history() as never });
const totals = { total_yield_entity: "sensor.yield_total", total_grid_consumption_entity: "sensor.grid_total" };

export default defineStories([
  s("Production and consumption"),
  s("Today metrics", totals),
  s("Custom totals instead of today", { ...totals, show_today_metrics: false, totals_metrics: [{ entity: "sensor.battery_total" }, { entity: "sensor.yield_total", label: "Lifetime" }, { entity: "sensor.grid_total", label: "Grid", unit: "kWh" }] }),
  s("Grid feed while charging", { grid_feed_entity: "sensor.feed", grid_feed_charging_entity: "binary_sensor.ev" }),
  s("Forecast panel", { show_solar_forecast: true, weather_entity: "weather.home", solar_forecast_today_entity: "sensor.fc" }),
  s("Trend graphs", { show_trend_graphs: true, trend_graph_entities: ["sensor.daily", "sensor.yield_total"], trend_graph_hours_to_show: 12 }),
  s("Everything", { ...totals, totals_metrics: [{ entity: "sensor.battery_total" }], grid_feed_entity: "sensor.feed", show_solar_forecast: true, weather_entity: "weather.home", solar_forecast_today_entity: "sensor.fc", show_trend_graphs: true, trend_graph_entities: ["sensor.daily"] }),
  s("Unavailable production", {}, entities("unavailable")),
  s("Missing config", { production_entity: undefined }),
]);
