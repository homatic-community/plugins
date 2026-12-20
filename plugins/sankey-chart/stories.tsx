// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const home = {
  type: "custom:sankey-chart", show_names: true,
  nodes: [
    { id: "sensor.grid_power", section: 0, name: "Grid", color: "#488fc2" }, { id: "sensor.solar_power", section: 0, name: "Solar", color: "#ff9800" },
    { id: "sensor.house_power", section: 1, name: "House", color: "#4db6ac" },
    { id: "sensor.kitchen_power", section: 2, name: "Kitchen" }, { id: "sensor.living_power", section: 2, name: "Living room" }, { id: "sensor.heat_pump_power", section: 2, name: "Heat pump" },
    { id: "other", type: "remaining_parent_state", section: 2, name: "Other", color: "#9e9e9e" },
  ],
  links: [{ source: "sensor.grid_power", target: "sensor.house_power" }, { source: "sensor.solar_power", target: "sensor.house_power" }, { source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.house_power", target: "sensor.living_power" }, { source: "sensor.house_power", target: "sensor.heat_pump_power" }, { source: "sensor.house_power", target: "other" }],
};
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, statistics: mock.statistics, locale: en, ...extra });

export default defineStories([
  s("Home flows (auto layout, narrow: vertical)", { ...home, title: "Power" }),
  s("Horizontal layout", { ...home, layout: "horizontal", height: 220, show_icons: true }),
  s("Hungarian", home, { locale: { language: "hu", uses24h: true } }),
  s("Dark", { ...home, layout: "horizontal" }, { theme: { colorScheme: "dark" } }),
  s("Wide card, auto layout is horizontal", { ...home }, { layout: { width: 600 } }),
  s("Section min_width forces vertical", { ...home, layout: "auto", sections: [{ min_width: 300 }, { min_width: 300 }, { min_width: 300 }] }, { layout: { width: 600 } }),
  s("Icons, names, states and units hidden", { ...home, layout: "horizontal", show_names: false, show_states: false, show_units: false }),
  s("Names and units only", { ...home, layout: "horizontal", show_states: false }),
  s("Round and unit prefix", { ...home, layout: "horizontal", round: 1, unit_prefix: "k" }),
  s("Unit prefix auto", { ...home, layout: "horizontal", round: 2, unit_prefix: "auto" }),
  s("Box thickness, distance, minimum size, margin", { ...home, layout: "horizontal", box_thickness: 6, min_box_distance: 14, min_box_size: 8, connection_margin: 6 }),
  s("min_state hides small nodes", { ...home, layout: "horizontal", min_state: 100 }),
  s("static_scale", { ...home, layout: "horizontal", static_scale: 10000 }),
  s("Sort by state, ascending", { ...home, layout: "horizontal", sort_by: "state", sort_dir: "asc" }),
  s("Sections: sort overrides and grouping", { ...home, layout: "horizontal", sort_by: "state", sections: [{ sort_by: "none" }, {}, { sort_dir: "asc", sort_group_by_parent: true }] }),
  s("Filters: split a signed sensor", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.solar_power", section: 0 }, { id: "sensor.battery_power", name: "Battery in", section: 0, filters: [{ multiply: -1 }] }, { id: "sensor.house_power", section: 1 }], links: [{ source: "sensor.solar_power", target: "sensor.house_power" }, { source: "sensor.battery_power", target: "sensor.house_power" }] }),
  s("Filters: divide and offset", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0, filters: [{ divide: 1000 }, { offset: 1 }], unit_of_measurement: "kW" }, { id: "sensor.kitchen_power", section: 1, filters: [{ divide: 1000 }], unit_of_measurement: "kW" }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power" }] }),
  s("add_entities and subtract_entities", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.grid_power", section: 0, add_entities: ["sensor.solar_power"], name: "Grid + solar" }, { id: "sensor.house_power", section: 1, subtract_entities: ["sensor.kitchen_power"], name: "House - kitchen" }], links: [{ source: "sensor.grid_power", target: "sensor.house_power" }] }),
  s("Attribute value", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0 }, { id: "light.kitchen_level", entity_id: "sensor.kitchen_power", section: 1, attribute: "battery_level", name: "Attribute" }], links: [{ source: "sensor.house_power", target: "light.kitchen_level" }] }),
  s("Synthetic ids with entity_id", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "a", entity_id: "sensor.house_power", section: 0, name: "House" }, { id: "b", entity_id: "sensor.house_power", section: 1, name: "House again" }], links: [{ source: "a", target: "b" }] }),
  s("Passthrough node", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.grid_power", section: 0 }, { id: "pass", type: "passthrough", section: 1, name: "" }, { id: "sensor.kitchen_power", section: 2 }], links: [{ source: "sensor.grid_power", target: "pass" }, { source: "pass", target: "sensor.kitchen_power" }] }),
  s("remaining_child_state (discrepancy)", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "diff", type: "remaining_child_state", section: 0, name: "Discrepancy" }, { id: "sensor.kitchen_power", section: 1 }, { id: "sensor.living_power", section: 1 }], links: [{ source: "diff", target: "sensor.kitchen_power" }, { source: "diff", target: "sensor.living_power" }] }),
  s("Link values from entities", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0 }, { id: "sensor.kitchen_power", section: 1 }, { id: "sensor.living_power", section: 1 }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power", value: "sensor.garage_power" }, { source: "sensor.house_power", target: "sensor.living_power", value: "sensor.split_share" }] }),
  s("children_sum reconcile: min", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0, children_sum: { should_be: "equal_or_less", reconcile_to: "min" } }, { id: "sensor.kitchen_power", section: 1 }, { id: "sensor.heat_pump_power", section: 1 }, { id: "sensor.living_power", section: 1 }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.house_power", target: "sensor.heat_pump_power" }, { source: "sensor.house_power", target: "sensor.living_power" }] }),
  s("Colour ranges and random colours", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0, color: { red: { from: 4000 }, green: { to: 4000 } } }, { id: "sensor.kitchen_power", section: 1, color: "random" }, { id: "sensor.living_power", section: 1, color: "rgb(200, 40, 120)" }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.house_power", target: "sensor.living_power" }] }),
  s("Convert units: energy, cost, carbon", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, convert_units_to: "cost", electricity_price: 0.3, monetary_unit: "€", round: 2, time_period_from: "now/d", nodes: [{ id: "sensor.grid_energy", section: 0 }, { id: "sensor.house_energy", section: 1 }], links: [{ source: "sensor.grid_energy", target: "sensor.house_energy" }] }),
  s("Time period: this week", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, time_period_from: "now/w", round: 1, nodes: [{ id: "sensor.mock_solar", section: 0 }, { id: "sensor.house_energy", section: 1 }, { id: "sensor.kitchen_energy", section: 2 }], links: [{ source: "sensor.mock_solar", target: "sensor.house_energy" }, { source: "sensor.house_energy", target: "sensor.kitchen_energy" }] }),
  s("Time period: yesterday 23:00 to 07:00", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, time_period_from: "now-1d/d+23h", time_period_to: "now/d+7h", round: 1, nodes: [{ id: "sensor.house_energy", section: 0 }, { id: "sensor.kitchen_energy", section: 1 }], links: [{ source: "sensor.house_energy", target: "sensor.kitchen_energy" }] }),
  s("Time period over 31 days", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, time_period_from: "now-3M", nodes: [{ id: "sensor.house_energy", section: 0 }, { id: "sensor.kitchen_energy", section: 1 }], links: [{ source: "sensor.house_energy", target: "sensor.kitchen_energy" }] }),
  s("energy_date_selection (today)", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, energy_date_selection: true, nodes: [{ id: "sensor.house_energy", section: 0 }, { id: "sensor.kitchen_energy", section: 1 }], links: [{ source: "sensor.house_energy", target: "sensor.kitchen_energy" }] }),
  s("Actions: zoom on tap", { ...home, nodes: home.nodes.map((n) => ({ ...n, tap_action: { action: "zoom" } })) }, { play: async (r: any) => { await r.press(r.findAll("Pressable")[2]); } }),
  s("Action fails", { ...home, nodes: home.nodes.map((n) => ({ ...n, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.grid_power" } } })) }, { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[0]); } }),
  s("Links forming a loop", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power", section: 0 }, { id: "sensor.kitchen_power", section: 1 }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.kitchen_power", target: "sensor.house_power" }] }),
  s("Sections by links (no section option)", { type: "custom:sankey-chart", layout: "horizontal", show_names: true, nodes: [{ id: "sensor.house_power" }, { id: "sensor.kitchen_power" }, { id: "sensor.garage_power" }], links: [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.kitchen_power", target: "sensor.garage_power" }] }),
  s("Missing entity (error)", { ...home, nodes: [...home.nodes, { id: "sensor.nope", section: 1 }] }),
  s("Missing entity ignored", { ...home, ignore_missing_entities: true, nodes: [...home.nodes, { id: "sensor.nope", section: 1 }] }),
  s("Unavailable entity", { type: "custom:sankey-chart", show_names: true, nodes: [{ id: "sensor.broken", section: 0 }, { id: "sensor.kitchen_power", section: 1 }], links: [{ source: "sensor.broken", target: "sensor.kitchen_power" }] }),
  s("Statistics not available", { type: "custom:sankey-chart", show_names: true, time_period_from: "now/d", nodes: [{ id: "sensor.house_energy", section: 0 }] }, { statistics: (() => { throw new Error("x"); }) as never }),
  s("autoconfig (not supported)", { type: "custom:sankey-chart", autoconfig: true }),
]);
