// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, energy, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });
const full = { ...energy, energy_consumption_rate: 0.2, energy_production_rate: 0.1, money_unit: "$" };
const battery = { battery_power_entity: "sensor.battery", battery_soc_entity: "sensor.soc" };

export default defineStories([
  s("Power view, producing to the grid"),
  s("Power view, consuming from the grid", {}, ents({ solar: 200, grid: -800 })),
  s("Separate grid sensors", { grid_power_entity: undefined, grid_power_consumption_entity: "sensor.grid_consumption", grid_power_production_entity: "sensor.grid_production" }),
  s("Energy view", { ...full, initial_view: "energy" }),
  s("Money view", { ...full, initial_view: "money", title_money: "Savings" }),
  s("Net grid energy and home energy", { solar_energy_entity: "sensor.solar_energy", grid_energy_entity: "sensor.energy_grid_net", home_energy_entity: "sensor.energy_home", initial_view: "energy" }),
  s("Auto toggle", { ...full, initial_auto_toggle_view: true, auto_toggle_view_period: 5 }),
  s("Custom icons, colours and decimals", { solar_icon: "mdi:white-balance-sunny", grid_icon: "mdi:flash", home_icon: "mdi:home-assistant", producing_color: "#dd5500", consuming_color: "#33ff33", invert_grid_colors: true, power_decimals: 1, active_arrow_color: "#ffff00" }),
  s("Without coloured icons", { color_icons: false }),
  s("Battery charging", battery, ents({ solar: 3000, grid: 0, battery: 600 })),
  s("Battery discharging", battery, ents({ solar: 0, grid: 0, battery: -700, soc: 38 })),
  s("Unavailable solar sensor", {}, ents({ unavailable: true })),
  s("Missing config", { solar_power_entity: undefined }),
]);
