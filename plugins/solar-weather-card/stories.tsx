// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, full } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...full, ...config }, entities: e as never, locale: en, forecasts: mock.forecast as never, ...extra });

export default defineStories([
  s("Default (particle flow)", {}),
  s("Discharging, exporting", {}, ents({ battery: -1500, grid: 1200, pv: 6100 })),
  s("Night: battery powers the home", {}, ents({ pv: 0, battery: -2200, grid: 0, soc: 18 })),
  s("Wave flow, sunset background", { flow_style: "wave", bg_preset: "sunset" }),
  s("Bubble flow, ocean, larger nodes", { flow_style: "bubble", bg_preset: "ocean", node_scale: 1.2 }),
  s("Line flow, custom colours", { flow_style: "line", bg_preset: "custom", bg_color1: "#1b1b1b", bg_color2: "#333333", color_flow_solar: "#ff6d00", color_node_bat: "rgba(0, 200, 83, 1)" }),
  s("Minimal mode (no animation)", { minimal_mode: true }),
  s("Inverter off, grid direct", { inverter_switch_entity: "sensor.inverter_status", grid_direct_entity: "sensor.home_power" }, { ...ents({ inverter: "on" }) }),
  s("Two rooms", { room_count: 2 }),
  s("Six rooms", { room_count: 6, rooms: [...full.rooms, { name: "Laundry", entity: "sensor.living_power" }, { name: "Garage", entity: "sensor.office_power" }] }),
  s("12-hour clock, Fahrenheit", { time_format: "12h", temp_unit: "F" }),
  s("Without clock and weather", { show_clock: false, show_weather_info: false, show_tomorrow: false, show_hourly_forecast: false }),
  s("Energy only", { show_clock: false, show_forecast_chart: false, show_stats_circles: false, show_rooms_section: false }),
  s("Pricing in forint", { currency: "Ft", pricing_tiers: "210:36, ∞:70" }),
  s("Hungarian", { language: "hu" }),
  s("Narrow card", {}, ents(), { layout: { width: 300 } }),
  s("Entities unavailable", {}, {}),
  s("Not configured", Object.fromEntries(Object.keys(full).filter((k) => k !== "type").map((k) => [k, undefined]))),
]);
