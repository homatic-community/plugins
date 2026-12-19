// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { entities, mini, normal, range } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const n = (o: Record<string, unknown> = {}) => ({ ...normal, ...o });
const m = (o: Record<string, unknown> = {}) => ({ ...mini, ...o });
const warnings = { batteries: JSON.stringify({ "sensor.trv_battery": { battery: "8" } }), errors: JSON.stringify(["sensor.trv"]), degraded_mode: true };

export default defineStories([
  { name: "Normal", config: n(), entities: entities(), locale: en },
  { name: "Normal, Hungarian", config: n(), entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Normal, cooling", config: n(), entities: entities({ hvac_mode: "cool", hvac_action: "cooling", current_temperature: 26, temperature: 23 }), locale: en },
  { name: "Normal, off", config: n(), entities: entities({ hvac_mode: "off", hvac_action: "off" }), locale: en },
  { name: "Normal, current as primary", config: n({ show_current_as_primary: true }), entities: entities(), locale: en },
  { name: "Normal, buttons enabled", config: n({ disable_buttons: false }), entities: entities(), locale: en },
  { name: "Normal, dual range", config: n({ disable_buttons: false }), entities: range(), locale: en },
  { name: "Normal, active preset", config: n(), entities: entities({ preset_mode: "boost" }), locale: en },
  { name: "Normal, custom colors", config: n({ colors: { heat: "deep-orange", boost: "#ff00ff" } }), entities: entities({ preset_mode: "boost" }), locale: en },
  { name: "Normal, window open", config: n(), entities: entities({ attributes: { window_open: true } }), locale: en },
  { name: "Normal, summer", config: n(), entities: entities({ hvac_mode: "off", hvac_action: "off", attributes: { call_for_heat: false } }), locale: en },
  { name: "Normal, warnings", config: n(), entities: entities({ attributes: warnings }), locale: en },
  { name: "Normal, plain climate with sensors", config: n({ entity: "climate.plain", window_sensor: "binary_sensor.window", humidity_sensor: "sensor.humidity" }), entities: entities(), locale: en },
  { name: "Normal, minimal", config: n({ disable_menu: true, disable_all_buttons: true, disable_presets: true, show_secondary: false, disable_humidity: true, disable_slider: true }), entities: entities(), locale: en },
  { name: "Normal, only presets", config: n({ disable_all_buttons: true }), entities: entities(), locale: en },
  { name: "Normal, no setpoint", config: n(), entities: entities({ attributes: { temperature: null } }), locale: en },
  { name: "Normal, unavailable", config: n(), entities: entities({ unavailable: true }), locale: en },
  { name: "Normal, service error", config: n({ disable_buttons: false }), entities: entities(), serviceError: "EFAILED", locale: en, play: async (r) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Raise the target temperature")); } },
  { name: "Mini", config: m(), entities: entities(), locale: en },
  { name: "Mini, Hungarian", config: m(), entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Mini, temperature control", config: m({ show_temperature_control: true }), entities: entities(), locale: en },
  { name: "Mini, collapsed while off", config: m({ collapsible_controls: true }), entities: entities({ hvac_mode: "off", hvac_action: "off" }), locale: en },
  { name: "Mini, appearance", config: m({ name: "Lounge", icon: "mdi:radiator", primary_info: "state", secondary_info: "name" }), entities: entities(), locale: en },
  { name: "Mini, no controls", config: m({ disable_all_buttons: true, icon_type: "none" }), entities: entities(), locale: en },
  { name: "Mini, window open", config: m(), entities: entities({ attributes: { window_open: true } }), locale: en },
  { name: "Mini, warnings", config: m(), entities: entities({ attributes: warnings }), locale: en },
  { name: "Mini, preset active", config: m({ disable_eco: true }), entities: entities({ preset_mode: "away" }), locale: en },
  { name: "Mini, unavailable", config: m(), entities: entities({ unavailable: true }), locale: en },
  { name: "Mini, service error", config: m(), entities: entities(), serviceError: "EFAILED", locale: en, play: async (r) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Off")); } },
  { name: "Missing entity option", config: { type: normal.type }, entities: {}, locale: en },
  { name: "Wrong domain", config: n({ entity: "sensor.humidity" }), entities: entities(), locale: en },
  { name: "Entity not found", config: n({ entity: "climate.none" }), entities: {}, locale: en },
]);
