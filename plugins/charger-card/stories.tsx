// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, details, entities, full } from "./test/fixtures.ts";

const base = { entities: entities(), locale: { language: "en", uses24h: true } };
const open = (...labels: string[]) => async (r: Rendered) => {
  for (const l of labels) await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === l));
};

export default defineStories([
  { name: "Charging", config: full, ...base },
  { name: "Charging with smart charging", config: full, ...base, entities: entities({ smart: true }) },
  { name: "Disconnected", config: full, ...base, entities: entities({ state: "disconnected" }) },
  { name: "Awaiting start", config: full, ...base, entities: entities({ state: "awaiting_start" }) },
  { name: "Completed", config: full, ...base, entities: entities({ state: "completed" }) },
  { name: "Ready to charge", config: full, ...base, entities: entities({ state: "ready_to_charge" }) },
  { name: "Error", config: full, ...base, entities: entities({ state: "error" }) },
  { name: "Limits group", config: full, ...base, play: open("Limits") },
  { name: "Info group", config: full, ...base, play: open("Info") },
  { name: "Config group", config: full, ...base, play: open("Config") },
  { name: "All groups open", config: full, ...base, play: open("Limits", "Info", "Config") },
  { name: "Compact view", config: { ...full, compact_view: true }, ...base },
  { name: "Without name, status and LEDs", config: { ...full, show_name: false, show_status: false, show_leds: false }, ...base },
  { name: "Without stats, toolbar and groups", config: { ...full, show_stats: false, show_toolbar: false, show_collapsibles: false }, ...base },
  { name: "Charger colours", config: { ...full, chargerImage: "Anthracite" }, ...base },
  { name: "Custom image", config: { ...full, customImage: "\\local\\charger.png" }, ...base },
  { name: "Theme transparent blue", config: { ...full, customCardTheme: "theme_transp_blue" }, ...base },
  { name: "Theme light grey", config: { ...full, customCardTheme: "theme_lightgrey_blue" }, ...base },
  { name: "Theme custom", config: { ...full, customCardTheme: "theme_custom", chargerImage: "White" }, ...base },
  { name: "Own state texts", config: { ...full, details: { ...details, statetext: { charging: "_Juice flowing" } } }, ...base },
  { name: "Raw texts (localize off)", config: { ...full, localize: false }, ...base },
  { name: "Without details", config: { ...config, name: "Garage charger" }, ...base },
  { name: "Hungarian", config: full, ...base, locale: { language: "hu", uses24h: true }, play: open("Korlátok") },
  { name: "Service error", config: full, ...base, serviceError: "EFAILED", play: open("Pause") },
  { name: "Unavailable charger", config: full, ...base, entities: entities({ unavailable: true }) },
  { name: "Missing entity option", config: { type: "custom:charger-card" }, ...base },
  { name: "Entity not found", config: { ...config, entity: "sensor.none" }, ...base },
]);
