// Storybook scenarios (`npm run storybook`): one per entry type, option and error state.
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const locale = { language: "en", uses24h: true };
const base = { entities, locale, templates: { "{{ states('input_select.mode') }} mode": "Eco mode" } };
const row = (entries: unknown[], extra: Record<string, unknown> = {}) => ({ type: "custom:service-call", entity: "light.ceiling", entries, ...extra });
const turnOn = (data: Record<string, unknown> = {}) => ({ action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.ceiling" }, data });
const select = (option: string) => ({ action: "perform-action", perform_action: "input_select.select_option", target: { entity_id: "input_select.mode" }, data: { option } });
const options = [
  { option: "Off", label: "Off", icon: "mdi:power", tap_action: select("Off") },
  { option: "Eco", label: "Eco", icon: "mdi:leaf", tap_action: select("Eco") },
  { option: "Comfort", label: "Comfort", icon: "mdi:sofa", tap_action: select("Comfort") },
];
const slider = { type: "slider", entity_id: "light.ceiling", value_attribute: "brightness", icon: "mdi:brightness-6", label: "{{ value }}%", tap_action: turnOn({ brightness_pct: "{{ value | float }}" }) };
const spinbox = { type: "spinbox", entity_id: "input_number.target", icon: "mdi:thermometer", label: "{{ value }}{{ unit }}", step: 0.5, range: [10, 30], tap_action: { action: "perform-action", perform_action: "input_number.set_value", target: { entity_id: "input_number.target" }, data: { value: "{{ value | float }}" } } };
const toggle = { type: "toggle", entity_id: "switch.fan", icon: "mdi:fan", label: "Fan", checked_icon: "mdi:fan", unchecked_icon: "mdi:fan-off", tap_action: { action: "toggle", target: { entity_id: "switch.fan" } } };

export default defineStories([
  { name: "Buttons: tap, hold, double tap", config: row([
    { type: "button", icon: "mdi:lightbulb", label: "On", tap_action: turnOn(), hold_action: { action: "toggle", target: { entity_id: "light.ceiling" } }, double_tap_action: turnOn({ brightness_pct: 100 }) },
    { type: "button", icon: "mdi:lightbulb-off", label: "Off", tap_action: { action: "toggle", target: { entity_id: "light.ceiling" } } },
    { type: "button", icon: "mdi:information", tap_action: { action: "more-info" } },
  ]), ...base },
  { name: "Button variants (thumb)", config: row([
    { label: "Default", thumb: "default" }, { label: "Filled", thumb: "md3-filled" }, { label: "Tonal", thumb: "md3-tonal" },
    { label: "Outlined", thumb: "md3-outlined" }, { label: "Text", thumb: "md3-text" },
  ]), ...base },
  { name: "Button: toggle_styles on an active entity", config: row([{ label: "Light", icon: "mdi:lightbulb", entity_id: "light.ceiling", toggle_styles: true, tap_action: { action: "toggle", target: { entity_id: "light.ceiling" } } }]), ...base },
  { name: "Button: label templates", config: row([{ label: "{{ value }} {{ unit }}", entity_id: "input_number.target" }, { label: "{{ states('input_select.mode') }} mode" }]), ...base },
  { name: "Slider", config: row([slider]), ...base },
  { name: "Slider: dragged", config: row([slider]), ...base, play: async (r) => { await r.slide(r.find("Slider"), 80); } },
  { name: "Slider: range and step", config: row([{ ...slider, entity_id: "input_number.target", value_attribute: "state", range: [10, 30], step: 0.5, label: "{{ value }}°", ticks: true, thumb: "round" }]), ...base },
  { name: "Slider: value_template", config: row([{ type: "slider", value_template: "{{ 30 + 5 }}", label: "{{ value }}", tap_action: { action: "none" } }]), ...base },
  { name: "Spinbox", config: row([spinbox]), ...base },
  { name: "Spinbox: custom increment and decrement", config: row([{ ...spinbox, increment: { icon: "mdi:arrow-up", tap_action: { action: "navigate", navigation_path: "/lovelace/0" } }, decrement: { icon: "mdi:arrow-down", tap_action: { action: "more-info" } } }]), ...base },
  { name: "Toggle", config: row([toggle]), ...base },
  { name: "Toggle: off with block list", config: row([{ ...toggle, entity_id: "switch.lamp", allow_list: false, checked_values: ["off"], check_numeric: false }]), ...base },
  { name: "Dropdown", config: row([{ type: "dropdown", entity_id: "input_select.mode", icon: "mdi:cog", label: "Mode", options }]), ...base },
  { name: "Dropdown: no selection", config: row([{ type: "dropdown", entity_id: "input_select.mode", icon: "mdi:cog", label: "Mode", options: [{ option: "A", label: "A" }] }]), ...base },
  { name: "Dropdown: options from an attribute", config: row([{ type: "dropdown", entity_id: "climate.hall", value_attribute: "preset_mode", icon: "mdi:thermostat", option_type: "attribute", option_entity: "climate.hall", option_attribute: "preset_modes" }]), ...base },
  { name: "Selector", config: row([{ type: "selector", entity_id: "input_select.mode", options }]), ...base },
  { name: "Selector: options from a template", config: row([{ type: "selector", entity_id: "input_select.mode", option_type: "template", options_template: "Off, Eco, Comfort", option_template: { tap_action: { ...select("{{ option }}") } } }]), ...base },
  { name: "Selector: option_template with labels", config: row([{ type: "selector", entity_id: "climate.hall", value_attribute: "hvac_mode", option_type: "attribute", option_attribute: "hvac_modes", option_template: { label: "{{ option | title }}" } }]), ...base },
  { name: "Input: text", config: row([{ type: "input", entity_id: "input_text.note", label: "Note", tap_action: { action: "perform-action", perform_action: "input_text.set_value", target: { entity_id: "light.ceiling" }, data: { value: "{{ value }}" } } }]), ...base },
  { name: "Input: number out of range", config: row([{ type: "input", thumb: "number", label: "Level", range: [0, 10], step: 1 }]), ...base, play: async (r) => { await r.type(r.find("TextField"), "42", { submit: true }); } },
  { name: "Input: time, date, datetime", config: row([{ type: "input", thumb: "time", entity_id: "input_datetime.alarm" }, { type: "input", thumb: "date" }, { type: "input", thumb: "datetime-local" }]), ...base },
  { name: "Mixed row", config: row([{ type: "button", icon: "mdi:lightbulb", tap_action: turnOn() }, slider, { type: "toggle", entity_id: "switch.fan", icon: "mdi:fan", tap_action: { action: "toggle", target: { entity_id: "switch.fan" } } }]), ...base },
  { name: "Custom features card", config: { type: "custom:custom-features-card", feature_height: 48, features: [
    { type: "custom:service-call", entries: [{ type: "button", icon: "mdi:lightbulb", label: "On", entity_id: "light.ceiling", tap_action: turnOn() }, { type: "button", icon: "mdi:lightbulb-off", label: "Off", tap_action: { action: "toggle", target: { entity_id: "light.ceiling" } } }] },
    { type: "custom:service-call", entries: [{ ...slider }] },
  ] }, ...base },
  { name: "Hungarian", config: row([{ type: "selector" }]), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Narrow", config: row([{ label: "Alpha" }, { label: "Beta" }, { label: "Gamma" }]), ...base, layout: { width: 200 } },
  { name: "Unavailable entity", config: row([slider]), ...base, entities: { ...entities, "light.ceiling": { state: "unavailable", attributes: { friendly_name: "Ceiling" } } } },
  { name: "Service error", config: row([{ ...slider, entity_id: "light.ceiling" }]), ...base, serviceError: "EFAILED", play: async (r) => { await r.slide(r.find("Slider"), 20); } },
  { name: "Service not allowed", config: row([{ label: "Restart", tap_action: { action: "perform-action", perform_action: "homeassistant.restart", target: { entity_id: "light.ceiling" } } }]), ...base, play: async (r) => { await r.press(r.find("Pressable")); } },
  { name: "No entries", config: row([]), ...base },
  { name: "Card without features", config: { type: "custom:custom-features-card", features: [] }, ...base },
]);
