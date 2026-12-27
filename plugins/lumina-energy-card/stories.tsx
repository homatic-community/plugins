// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, cfg, home } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });
const full = { ...cfg, card_title: "Energy", sensor_car_power: "sensor.car_power", sensor_car_soc: "sensor.car_soc", sensor_house_temperature: "sensor.house_temperature", sensor_grid_import_daily: "sensor.grid_import_today", sensor_grid_export_daily: "sensor.grid_export_today" };

export default defineStories([
  s("Minimal: sunny, charging, exporting", cfg, home()),
  s("Everything: car, temperature, day totals", full, home()),
  s("Evening: discharging, importing (dots), Hungarian", { ...cfg, animation_style: "dots" }, home({ pv: 0, bat: -1200, grid: 2100 }), { locale: { language: "hu", uses24h: true } }),
  s("PV strings, kW display, custom colours", { ...cfg, sensor_pv1: "sensor.pv_string_1", sensor_pv2: "sensor.pv_string_2", display_unit: "kW", pv_primary_color: "#ff9800", grid_export_color: "#00e676" }, home()),
  s("Grid only", { sensor_grid_power: "sensor.grid_power", sensor_home_load: "sensor.home_consumption" }, home({ grid: 1650 })),
  s("Missing sensors", {}, {}),
]);
