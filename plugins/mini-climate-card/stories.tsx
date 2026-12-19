// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const full = {
  ...config,
  name: "Air conditioner",
  secondary_info: "hvac-action",
  indicators: {
    humidity: { icon: "mdi:water", unit: "%", round: 1, source: { entity: "sensor.humidity" } },
    power: { icon: "mdi:flash", unit: "W", source: { entity: "sensor.power" } },
  },
  buttons: {
    power: { icon: "mdi:power-plug", state: { entity: "switch.ac_power" } },
    turbo: { icon: "mdi:weather-hurricane", state: { entity: "switch.turbo" } },
    swing_mode: { type: "dropdown", icon: "mdi:approximately-equal", state: { attribute: "swing_mode" }, source: { off: "Off", horizontal: "On" } },
  },
  toggle: { default: true },
};

export default defineStories([
  { name: "Default", config, entities: entities(), locale: en },
  { name: "Hungarian", config: full, entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Everything", config: full, entities: entities(), locale: en },
  { name: "Heating", config: { ...config, secondary_info: "hvac-action" }, entities: entities({ hvac_mode: "heat", hvac_action: "heating", current_temperature: 19, temperature: 21 }), locale: en },
  { name: "Off", config, entities: entities({ hvac_mode: "off" }), locale: en },
  { name: "Swapped temperatures, scale 1.3", config: { ...config, swap_temperatures: true, scale: 1.3 }, entities: entities(), locale: en },
  { name: "External temperature sensor", config: { ...config, temperature: { source: { entity: "sensor.room_temp" }, round: 1, tap_action: "more-info" } }, entities: entities(), locale: en },
  { name: "Target on a number entity", config: { ...config, target_temperature: { source: { entity: "input_number.target" }, step: 1, min: 10, max: 30 } }, entities: entities(), locale: en },
  { name: "Fan and HVAC dropdowns under the name", config: { ...config, secondary_info: "fan-mode-dropdown", fan_mode: { hide: true } }, entities: entities(), locale: en },
  { name: "HVAC dropdown under the name", config: { ...config, secondary_info: "hvac-mode-dropdown", hvac_mode: { hide: true } }, entities: entities(), locale: en },
  { name: "Fan mode in the top row", config: { ...config, fan_mode: { location: "main", icon: "mdi:fan-speed-2" } }, entities: entities(), locale: en },
  { name: "Hidden icon, temperature and toggle", config: { ...config, hide_icon: true, hide_current_temperature: true, toggle: { hide: true } }, entities: entities(), locale: en },
  { name: "Fan entity", config: { ...config, entity: "fan.bedroom", indicators: full.indicators }, entities: { ...entities(), "fan.bedroom": { state: "on", attributes: { friendly_name: "Bedroom fan" } } } as never, locale: en },
  { name: "Unavailable", config: full, entities: entities({ unavailable: true }), locale: en },
  { name: "Service error", config, entities: entities(), serviceError: "EFAILED", locale: en, play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Raise the target temperature")); } },
  { name: "Missing entity option", config: { type: "custom:mini-climate" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { type: "custom:mini-climate", entity: "switch.turbo" }, entities: entities(), locale: en },
  { name: "Entity not found", config: { type: "custom:mini-climate", entity: "climate.none" }, entities: {}, locale: en },
]);
