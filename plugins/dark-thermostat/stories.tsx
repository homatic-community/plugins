// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, dual, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const edit = async (r: Rendered) => { await r.tapAt(r.find("Pressable", (b) => b.props.accessibilityLabel === "Thermostat dial"), 0.5, 0.5); };
const cfg = (o: Record<string, unknown> = {}) => ({ ...config, ...o });

export default defineStories([
  { name: "Heating", config: cfg(), entities: entities(), locale: en },
  { name: "Heating, light dashboard", config: cfg(), entities: entities(), locale: en, theme: { colorScheme: "light" } },
  { name: "Cooling", config: cfg(), entities: entities({ hvac_mode: "cool", hvac_action: "cooling", current_temperature: 26, temperature: 23 }), locale: en },
  { name: "Idle", config: cfg(), entities: entities({ hvac_action: "idle", current_temperature: 21.2 }), locale: en },
  { name: "Off", config: cfg(), entities: entities({ hvac_mode: "off", hvac_action: "off" }), locale: en },
  { name: "Dry", config: cfg(), entities: entities({ hvac_mode: "dry", hvac_action: "drying" }), locale: en },
  { name: "Editing", config: cfg(), entities: entities(), locale: en, play: edit },
  { name: "Dual setpoints", config: cfg(), entities: dual(), locale: en },
  { name: "Dual setpoints, editing", config: cfg(), entities: dual(), locale: en, play: edit },
  { name: "Hungarian", config: cfg(), entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Setpoint in the middle", config: cfg({ show_current_as_primary: false }), entities: entities(), locale: en },
  { name: "Step 1 and a range", config: cfg({ step: 1, range_min: 15, range_max: 28 }), entities: entities({ temperature: 21 }), locale: en },
  { name: "External sensor and status", config: cfg({ ambient_temperature: "sensor.ext_temp", status_entity: "sensor.status" }), entities: entities(), locale: en },
  { name: "Skin dark", config: cfg({ skin: "dark" }), entities: entities(), locale: en },
  { name: "Skin light", config: cfg({ skin: "light" }), entities: entities(), locale: en },
  { name: "Skin transparent", config: cfg({ skin: "transparent" }), entities: entities(), locale: en },
  { name: "Skin glassy", config: cfg({ skin: "glassy" }), entities: entities(), locale: en },
  { name: "Custom colors", config: cfg({ colors: { heating: "#d81b60", text: "#fff3e0" } }), entities: entities(), locale: en },
  { name: "Preset icons", config: cfg({ preset_icons: { vacation: "away" } }), entities: entities({ preset_mode: "vacation" }), locale: en },
  { name: "Hidden name, preset and power", config: cfg({ hide_name: true, show_preset_indicator: false, show_power_toggle: false }), entities: entities(), locale: en },
  { name: "Read only", config: cfg({ readonly: true }), entities: entities(), locale: en },
  { name: "Few, sparse ticks", config: cfg({ num_ticks: 50, tick_degrees: 240 }), entities: entities(), locale: en },
  { name: "No ticks", config: cfg({ show_ticks: false }), entities: entities(), locale: en },
  { name: "No current temperature", config: cfg(), entities: entities({ attributes: { current_temperature: null } }), locale: en },
  { name: "Unavailable", config: cfg(), entities: entities({ unavailable: true }), locale: en },
  { name: "Service error", config: cfg(), entities: entities(), serviceError: "EFAILED", locale: en, play: async (r) => { await edit(r); await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Raise the temperature")); } },
  { name: "Missing entity option", config: { type: "custom:thermostat-dark-card" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { type: "custom:thermostat-dark-card", entity: "sensor.status" }, entities: entities(), locale: en },
  { name: "Entity not found", config: { type: "custom:thermostat-dark-card", entity: "climate.none" }, entities: {}, locale: en },
]);
