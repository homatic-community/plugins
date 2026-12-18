// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const row = { type: "custom:multiple-entity-row", entity: "sensor.bedroom_temperature", name: "Bedroom" };
const locale = { language: "en", uses24h: true };
const more = ["sensor.bedroom_min_temp", { entity: "sensor.bedroom_max_temp", name: "Max" }];
const unavailable = (id: string, name: string) => ({ ...entities, [id]: { state: "unavailable", attributes: { friendly_name: name } } });

export default defineStories([
  { name: "One entity", config: { ...row, entities: ["sensor.bedroom_max_temp"] }, entities, locale },
  { name: "Hungarian", config: { type: row.type, entity: "switch.livingroom_tv", name: "TV", entities: [{ entity: "sensor.power", name: "Teljesítmény" }] }, entities, locale: { language: "hu", uses24h: true } },
  { name: "Three entities", config: { ...row, secondary_info: "last-changed", entities: [{ entity: "sensor.bedroom_max_temp", name: "humidity" }, ...more] }, entities, locale },
  { name: "attribute and unit", config: { type: row.type, entity: "vacuum.xiaomi", name: "Attributes", entities: [{ attribute: "battery_level", name: "Battery", unit: "%" }, { attribute: "status", name: "Status" }] }, entities, locale },
  { name: "secondary_info: object", config: { type: row.type, entity: "vacuum.xiaomi", name: "Vacuum", secondary_info: { attribute: "battery_level", name: "Battery", unit: "%" } }, entities, locale },
  { name: "show_state: false", config: { ...row, show_state: false, entities: more }, entities, locale },
  { name: "show_state_first and state_header", config: { ...row, show_state_first: true, state_header: "current", entities: more }, entities, locale },
  { name: "Hide headers (name: false)", config: { ...row, entities: more.map((m) => (typeof m === "string" ? { entity: m, name: false } : { ...m, name: false })) }, entities, locale },
  { name: "toggle", config: { type: row.type, entity: "switch.livingroom_tv", name: "Toggle", toggle: true, entities: [{ entity: "sensor.power", name: "Power" }, { entity: "switch.livingroom_light", name: "toggle2", toggle: true }] }, entities, locale },
  { name: "Icons with tap_action", config: { ...row, entity: "light.living_room", name: "Icons", entities: [{ entity: "light.living_room", icon: "mdi:palette" }, { icon: "mdi:lightbulb-off-outline", tap_action: { action: "toggle" } }] }, entities, locale },
  { name: "icon, icon_color, state_icon, name_gap", config: { type: row.type, entity: "binary_sensor.back_door", name: "Door", icon_color: "#ff6600", name_gap: 8, state_icon: { off: "mdi:door-closed", on: "mdi:door-open" } }, entities, locale },
  { name: "color, state_color", config: { type: row.type, entity: "switch.livingroom_tv", name: "TV", color: "deep-purple", entities: [{ entity: "switch.livingroom_tv", icon: true, state_color: { on: "green" } }, { entity: "sensor.power", state_color: { "1500": "red" } }] }, entities, locale },
  { name: "unit and format", config: { type: row.type, entity: "sensor.power", name: "Power", format: "kilo", unit: "kW", entities: [{ entity: "sensor.bedroom_max_temp", format: "precision0" }, { entity: "sensor.bedroom_max_temp", format: "celsius_to_fahrenheit", unit: "°F", name: "F" }] }, entities, locale },
  { name: "Timers", config: { ...row, name: "Kitchen", entities: ["timer.pasta", "timer.egg"] }, entities, locale },
  { name: "column and align", config: { ...row, column: true, align: "top", entities: more }, entities, locale },
  { name: "wrap", config: { ...row, wrap: true, entities: [...more, "sensor.power", "sensor.bedroom_min_temp"] }, entities, locale },
  { name: "reserve_header (no effect)", config: { ...row, reserve_header: false, entities: more }, entities, locale },
  { name: "hide_if", config: { ...row, entities: [{ entity: "sensor.bedroom_max_temp", hide_if: { above: 20 } }, { entity: "sensor.bedroom_min_temp", hide_if: { entity: "switch.livingroom_light", value: "on" } }] }, entities, locale },
  { name: "default", config: { ...row, entities: [{ entity: "sensor.bedroom_min_temp", hide_unavailable: true, default: "n/a" }] }, entities: unavailable("sensor.bedroom_min_temp", "Min"), locale },
  { name: "Unavailable entity", config: { ...row, entities: more }, entities: unavailable("sensor.bedroom_max_temp", "Max"), locale },
  { name: "hide_unavailable", config: { ...row, entities: [{ entity: "sensor.bedroom_max_temp", hide_unavailable: true }] }, entities: unavailable("sensor.bedroom_max_temp", "Max"), locale },
  { name: "Entity that doesn't exist", config: { ...row, entities: [{ entity: "sensor.gone", name: "Gone" }] }, entities, locale },
  { name: "Service error", config: { type: row.type, entity: "switch.livingroom_tv", name: "TV", toggle: true }, entities, locale, serviceError: "EFAILED", play: async (r) => { await r.toggle(r.find("Toggle"), false); } },
  { name: "styles (ignored)", config: { ...row, styles: { width: "80px" }, entities: more }, entities, locale },
  { name: "Templates: name, icon, icon_color, secondary_info", config: { ...row, name: "Bedroom {{ states('sensor.bedroom_max_temp') }}", icon: "{{ 'mdi:fire' if is_state('switch.livingroom_tv', 'on') else 'mdi:snowflake' }}", icon_color: "{{ '#ff6600' }}", secondary_info: "Min {{ states('sensor.bedroom_min_temp') }}" }, entities, locale },
  { name: "Templates: template, vars, hide_if", config: { ...row, vars: { suffix: "min" }, entities: [{ entity: "sensor.bedroom_max_temp", name: "Max", template: "{{ states(entity) | round(0) }} {{ suffix }}" }, { entity: "sensor.bedroom_min_temp", name: "Hidden", hide_if: "{{ is_state('switch.livingroom_tv', 'on') }}" }] }, entities, locale },
  { name: "Template that fails", config: { ...row, name: "{% for x in y %}a{% endfor %}" }, entities, locale },
  { name: "No entity", config: { type: row.type }, entities, locale },
  { name: "Entities not a list", config: { ...row, entities: "sensor.x" }, entities, locale },
]);
