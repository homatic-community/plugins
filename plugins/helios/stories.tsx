// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const energy = {
  solar: { power: "sensor.solar_power", energy: "sensor.solar_energy" },
  grid: { power: "sensor.grid_power", import_energy: "sensor.grid_import_energy", export_energy: "sensor.grid_export_energy" },
  battery: { power: "sensor.battery_power", soc: "sensor.battery_soc", charge_energy: "sensor.battery_in_energy", discharge_energy: "sensor.battery_out_energy" },
};
const base = { type: "custom:helios-card", "home-latitude": 47.5, "home-longitude": 19.04, energy };
const c = (extra: Record<string, unknown> = {}) => ({ ...base, ...extra });
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, statistics: mock.statistics, locale: en, ...extra });
const devices = [{ entity: "sensor.heat_pump", energy: "sensor.heat_pump_energy" }, { entity: "sensor.washer", energy: "sensor.washer_energy" }, { entity: "sensor.ev", energy: "sensor.ev_energy" }];

export default defineStories([
  s("Daytime, partly cloudy", c({ "weather-entity": "weather.home", "solar-irradiance-entity": "sensor.irradiance" })),
  s("Hungarian", c({ "weather-entity": "weather.home" }), { locale: { language: "hu", uses24h: true } }),
  s("Dark mode", c({ "weather-entity": "weather.home" }), { theme: { colorScheme: "dark" } }),
  s("Night with the moon", c({ "moon-display": "night" }), { entities: ents({ sun: "below_horizon", el: -30, az: 10 }) as never, now: Date.UTC(2026, 5, 15, 23, 30) }),
  s("Moon always", c({ "moon-display": "always" })),
  s("Moon hidden at night", c({ "moon-display": "hidden" }), { entities: ents({ sun: "below_horizon", el: -30 }) as never, now: Date.UTC(2026, 5, 15, 23, 30) }),
  s("Without a home location (sunrise and sunset)", { type: "custom:helios-card", energy }),
  s("Rain", c({ "weather-entity": "weather.home" }), { entities: ents({ weather: "rainy" }) as never }),
  s("Snow", c({ "weather-entity": "weather.home" }), { entities: ents({ weather: "snowy" }) as never }),
  s("Thunderstorm", c({ "weather-entity": "weather.home" }), { entities: ents({ weather: "lightning-rainy" }) as never }),
  s("Weather from local sensors", c({ "cloud-cover-entity": "sensor.cloud_cover", "precipitation-entity": "sensor.rain", "snowfall-entity": "sensor.snow", "temperature-entity": "sensor.outdoor_temp", "humidity-entity": "sensor.outdoor_humidity" })),
  s("Weather disabled", c({ "weather-enabled": false, "weather-entity": "weather.home" })),
  s("Fahrenheit temperature sensor", c({ "temperature-entity": "sensor.outdoor_temp_f" })),
  s("Cost chip", c({ energy: { ...energy, price: { entity: "sensor.price" } } })),
  s("Cost, temperature and humidity hidden", c({ "show-cost": false, "show-temperature": false, "show-humidity": false, "weather-entity": "weather.home", energy: { ...energy, price: { entity: "sensor.price" } } })),
  s("Chips: position and state of charge", c({ "sun-chip-mode": "position", "battery-chip-mode": "soc" })),
  s("Chips: hidden and recoloured", c({ "chip-grid-visible": false, "chip-home-visible": false, "chip-production-color": "#e91e63", "chip-production-icon": "mdi:weather-sunny", "chip-battery-icon": "mdi:battery-charging", "chip-home-color": "#00bcd4" })),
  s("Units: W, Wh, W/ft²", c({ "power-unit": "W", "energy-unit": "Wh", "irradiance-unit": "W/ft²", "solar-irradiance-entity": "sensor.irradiance", "value-decimals": 0 })),
  s("Units: adaptive and kW/m²", c({ "power-unit": "adaptive", "energy-unit": "adaptive", "irradiance-unit": "kW/m²", "solar-irradiance-entity": "sensor.irradiance", "value-decimals": 2 })),
  s("Battery sign: inverted and hidden", c({ "battery-sign": "inverted" })),
  s("Battery sign: hidden", c({ "battery-sign": "hidden" })),
  s("Scene zoom 2 and shadows off", c({ "scene-zoom": 2, "shadows-enabled": false })),
  s("Shadow opacity and sun times hidden", c({ "shadow-opacity": 0.7, "show-sun-times": false })),
  s("Flow speed: max expected power", c({ "max-expected-power": 30000 })),
  s("Timeline period: yesterday", c({}), { play: async (r: any) => { await r.press(r.findAll("Pressable").find((p: any) => r.text(p) === "Yesterday")); } }),
  s("Timeline period: week", c({}), { play: async (r: any) => { await r.press(r.findAll("Pressable").find((p: any) => r.text(p) === "Week")); } }),
  s("Timeline period: month", c({}), { play: async (r: any) => { await r.press(r.findAll("Pressable").find((p: any) => r.text(p) === "Month")); } }),
  s("Scrubbing the timeline", c({}), { play: async (r: any) => { await r.slide(r.find("Slider"), 10); } }),
  s("Update frequency: 1 per hour", c({ "display-update-frequency-per-hour": 1 })),
  s("Timeline hidden", c({ "show-timeline": false })),
  s("Detail panel for the production chip", c({}), { play: async (r: any) => { await r.press(r.findAll("Pressable").find((p: any) => r.text(p).includes("Production"))); } }),
  s("Detail panel disabled", c({ "show-detail-panel": false }), { play: async (r: any) => { await r.press(r.findAll("Pressable").find((p: any) => r.text(p).includes("Production"))); } }),
  s("Monitoring groups", c({ devices, "monitoring-groups": { "sensor.heat_pump": 1, "sensor.washer": 2, "sensor.ev": 2 }, "monitoring-group-names": { 1: "Heating", 2: "Appliances" }, "monitoring-group-colors": { 1: "#ff7043", 2: "#7e57c2" }, "monitoring-group-icons": { 1: "mdi:radiator" } })),
  s("Monitoring groups: hidden device and group", c({ devices, "monitoring-groups": { "sensor.heat_pump": 1, "sensor.washer": 2, "sensor.ev": 3 }, "hidden-devices": ["sensor.washer"], "monitoring-group-hidden": { 3: true } })),
  s("No UI mode (auto hide)", c({ "auto-hide-ui": true, "no-ui-delay": 1 }), { play: async (r: any) => { await r.advance(3000); } }),
  s("Grid and solar only", c({ energy: { solar: energy.solar, grid: energy.grid } })),
  s("Unavailable sensors", c({ energy: { solar: { power: "sensor.broken", energy: "sensor.solar_energy" }, grid: { power: "sensor.broken" }, battery: { power: "sensor.broken", soc: "sensor.broken" } } })),
  s("Inverted grid and battery", c({ energy: { ...energy, grid: { ...energy.grid, inverted: true }, battery: { ...energy.battery, inverted: true } } })),
  s("No statistics", c({}), { statistics: (() => []) as never }),
  s("Statistics not allowed", c({}), { statistics: (() => { throw new Error("no"); }) as never }),
  s("Nothing configured", { type: "custom:helios-card" }, { entities: {} as never }),
]);
