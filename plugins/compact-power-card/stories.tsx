// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });
const base = minimal.entities;
const devices = [
  { entity: "sensor.ev", icon: "mdi:car-electric", name: "Polestar", threshold: 50, switch_entity: "switch.car" },
  { entity: "sensor.pool", icon: "mdi:pool", threshold: 50, color: "#38bdf8" },
  { entity: "climate.garage", attribute: "temperature", unit: "C", icon: "mdi:garage", decimal_places: 0 },
];

export default defineStories([
  s("PV, grid and battery"),
  s("Importing from the grid at night", {}, ents({ pv: 0, grid: -1500, battery: 0 })),
  s("Battery discharging", {}, ents({ pv: 300, grid: 0, battery: 1200 })),
  s("Home sensor", { entities: { ...base, home: { entity: "sensor.home", icon: "mdi:home-lightning-bolt" } } }),
  s("Inverted sensors", { entities: { pv: { entity: "sensor.pv" }, grid: { entity: "sensor.grid", invert_state_values: true }, battery: [{ entity: "sensor.battery", invert_state_values: true }] } }),
  s("Separate import, export, charge and discharge sensors", { entities: { pv: { entity: "sensor.pv" }, grid: { import_entity: "sensor.import", export_entity: "sensor.export" }, battery: [{ charge_entity: "sensor.charge", discharge_entity: "sensor.discharge" }] } }),
  s("Labels and battery state of charge", { entities: {
    pv: { entity: "sensor.pv", labels: [{ entity: "sensor.energy_today", unit: "kWh", icon: "mdi:solar-power" }] },
    grid: { entity: "sensor.grid", labels: [{ entity: "sensor.voltage", unit: "V", icon: "mdi:lightning-bolt", decimal_places: 0 }] },
    battery: [{ entity: "sensor.battery", battery_soc: "sensor.soc", battery_capacity: 10, show_soc: true }, { entity: "sensor.battery", battery_soc: "sensor.soc2", battery_capacity: 10 }],
  } }),
  s("Devices, subtracted from home", { devices, subtract_devices_from_home: true }),
  s("Devices, small ones hidden", { devices: [{ ...devices[0], threshold: 50 }, { entity: "sensor.pool", force_hide_under_threshold: true, threshold: 50 }] }),
  s("Thresholds (calculations)", { entities: { ...base, grid: { entity: "sensor.grid", threshold: 500 } } }),
  s("Thresholds (display only)", { threshold_mode: "display_only", entities: { ...base, grid: { entity: "sensor.grid", threshold: 500 } } }),
  s("Units, colours and straight lines", { power_unit: "W", decimal_places: 2, curve_factor: 0, entities: { pv: { entity: "sensor.pv_kw", color: "#ff7a00" }, grid: { entity: "sensor.grid", color: "#00aaff" } } }),
  s("Grid and home only", { entities: { grid: { entity: "sensor.grid" } } }),
  s("Single colour home", { disable_home_gradient: true, entities: { ...base, home: { entity: "sensor.home", color: "#9b7de0" } } }),
  s("Unavailable PV", {}, ents({ unavailable: true })),
  s("Nothing configured", { entities: {} }),
]);
