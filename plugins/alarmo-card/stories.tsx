// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { alarmo, config, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const label = (l: string) => (b: { props: Record<string, unknown> }) => b.props.accessibilityLabel === l;
const open = { open_sensors: { "binary_sensor.front_door": "open", "binary_sensor.kitchen_window": "open" } };

export default defineStories([
  { name: "Disarmed", config, entities: entities(), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Disarmed, Hungarian", config, entities: entities(), integrations: { alarmo: alarmo() }, locale: { language: "hu", uses24h: true } },
  { name: "Disarmed, not ready", config, entities: entities(), integrations: { alarmo: alarmo({ ready: ["away"] }) }, locale: en },
  { name: "Arming options", config, entities: entities(), integrations: { alarmo: alarmo() }, locale: en, play: async (r: Rendered) => { await r.press(r.find("Pressable", label("Arming options"))); } },
  { name: "Armed away", config, entities: entities("armed_away"), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Armed with bypassed sensors", config, entities: entities("armed_home", { bypassed_sensors: ["binary_sensor.garage_door"] }), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Arming countdown", config, entities: entities("arming", { delay: 30 }), integrations: { alarmo: alarmo({ remaining: 22 }) }, locale: en },
  { name: "Pending countdown", config, entities: entities("pending", { delay: 30 }), integrations: { alarmo: alarmo({ remaining: 12, delay: 20 }) }, locale: en },
  { name: "Triggered", config, entities: entities("triggered", open), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Cannot arm: open sensors", config, entities: entities("disarmed", open), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Messages hidden", config: { ...config, show_messages: false, show_ready_indicator: false }, entities: entities("disarmed", open), integrations: { alarmo: alarmo() }, locale: en },
  { name: "No code needed", config, entities: entities(), integrations: { alarmo: alarmo({ codeArm: false, codeDisarm: false }) }, locale: en },
  { name: "Keypad kept visible", config: { ...config, keep_keypad_visible: true }, entities: entities(), integrations: { alarmo: alarmo({ codeArm: false }) }, locale: en },
  { name: "Big buttons", config: { ...config, button_scale_actions: 1.6, button_scale_keypad: 1.4 }, entities: entities(), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Keypad hidden", config: { ...config, hide_keypad: true }, entities: entities(), integrations: { alarmo: alarmo() }, locale: en },
  { name: "Text code", config, entities: entities(), integrations: { alarmo: alarmo({ format: "text" }) }, locale: en },
  { name: "Code dialog", config: { ...config, use_code_dialog: true }, entities: entities(), integrations: { alarmo: alarmo() }, locale: en, play: async (r: Rendered) => { await r.press(r.find("Pressable", label("Away"))); } },
  {
    name: "Customized states",
    config: { ...config, name: "House alarm", states: { armed_home: { hide: true }, armed_away: { button_label: "Turn on", state_label: "Enabled", button_icon: "mdi:lock", color: "#ff5722" }, armed_night: { button_order: -1 }, disarmed: { button_label: "Turn off", state_label: "Disabled" } } },
    entities: entities(), integrations: { alarmo: alarmo() }, locale: en,
  },
  { name: "Few modes", config, entities: entities(), integrations: { alarmo: alarmo({ modes: ["away", "home"] }) }, locale: en },
  { name: "Wrong code", config, entities: entities(), integrations: { alarmo: alarmo() }, serviceError: "EFAILED", locale: en, play: async (r: Rendered) => { await r.type(r.find("TextField"), "0000"); await r.press(r.find("Pressable", label("Away"))); } },
  { name: "No code entered", config, entities: entities(), integrations: { alarmo: alarmo() }, locale: en, play: async (r: Rendered) => { await r.press(r.find("Pressable", label("Away"))); } },
  { name: "Missing integration", config, entities: entities(), locale: en },
  { name: "Integration unavailable", config, entities: entities(), integrations: { alarmo: { ws: () => { throw new Error("not loaded"); } } }, locale: en },
  { name: "Unavailable", config, entities: { "alarm_control_panel.alarmo": { state: "unavailable", attributes: { friendly_name: "Alarmo" } } } as never, integrations: { alarmo: alarmo() }, locale: en },
  { name: "Missing entity option", config: { type: "custom:alarmo-card" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { type: "custom:alarmo-card", entity: "switch.x" }, entities: {}, locale: en },
  { name: "Entity not found", config: { type: "custom:alarmo-card", entity: "alarm_control_panel.none" }, entities: {}, locale: en },
]);
