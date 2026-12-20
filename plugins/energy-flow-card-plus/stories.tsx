// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const full = { grid: { entity: { consumption: "sensor.mock_grid_import", production: "sensor.mock_grid_export" } }, solar: { entity: "sensor.mock_solar" }, battery: { entity: { consumption: "sensor.battery_in", production: "sensor.battery_out" }, state_of_charge: "sensor.battery_soc" } };
const c = (entities: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ type: "custom:energy-flow-card-plus", entities, ...extra });
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, statistics: mock.statistics, locale: en, ...extra });
const dev = [{ entity: "sensor.wallbox_energy", name: "Car", icon: "mdi:car-electric" }, { entity: "sensor.heat_pump_energy", name: "Heat pump", icon: "mdi:heat-pump", color: "#ef6c00" }];

export default defineStories([
  s("Today: grid, solar, battery and home", c(full, { title: "Energy today" })),
  s("Hungarian", c(full), { locale: { language: "hu", uses24h: true } }),
  s("Dark", c(full), { theme: { colorScheme: "dark" } }),
  s("Period: yesterday", c(full, { period: "yesterday" })),
  s("Period: week", c(full, { period: "week" })),
  s("Period: last 30 days", c(full, { period: "30d" })),
  s("Period picker hidden", c(full, { period_picker: false })),
  s("Single signed grid entity", c({ grid: { entity: "sensor.mock_grid_import" }, solar: { entity: "sensor.mock_solar" } })),
  s("Only grid", c({ grid: { entity: { consumption: "sensor.mock_grid_import", production: "sensor.mock_grid_export" } } })),
  s("Grid and solar", c({ grid: full.grid, solar: full.solar })),
  s("Individual devices (2)", c({ ...full, individual: dev })),
  s("Individual devices (4)", c({ ...full, individual: [...dev, { entity: "sensor.pool_energy", name: "Pool", icon: "mdi:pool" }, { entity: "sensor.dryer_energy", name: "Dryer", display_zero: true }] })),
  s("Individual: secondary info and visibility", c({ ...full, individual: [{ entity: "sensor.wallbox_energy", name: "Car", secondary_info: { entity: "sensor.car_soc", unit_of_measurement: "%" }, visibility: [{ condition: "state", entity: "binary_sensor.car_plugged", state: "on" }] }] })),
  s("Low-carbon share (energy)", c({ ...full, fossil_fuel_percentage: { entity: "sensor.low_carbon_energy" } })),
  s("Low-carbon share (percentage)", c({ ...full, fossil_fuel_percentage: { entity: "sensor.fossil_percent", state_type: "percentage", color: "#00897b" } })),
  s("Auxiliary node", c({ ...full, auxiliary: { entity: "sensor.wind_energy", name: "Wind stake", icon: "mdi:wind-turbine", inverted_animation: true } })),
  s("Home: override state and colours", c({ ...full, home: { entity: "sensor.home_energy", override_state: true, color_icon: "solar", color_value: true } })),
  s("Grid: one_way, dynamic colour, invert", c({ ...full, grid: { ...full.grid, display_state: "one_way", color_circle: "color_dynamically" } })),
  s("Units and decimals", c({ ...full, grid: { ...full.grid, unit_of_measurement: "Wh", decimals: 0 } }, { kilo_decimals: 2, keep_trailing_zeros: true, kilo_threshold: 100000 })),
  s("Secondary info with a template", c({ ...full, solar: { entity: "sensor.mock_solar", secondary_info: { template: "{{ 1 + 1 }} peak" } } })),
  s("Power outage", c({ ...full, grid: { ...full.grid, power_outage: { entity: "binary_sensor.grid_down", state_alert: "off", entity_generator: "sensor.generator_energy", label_alert: "Outage" } } })),
  s("Zero lines: hide / grey out", c(full, { display_zero_lines: { mode: "grey_out", grey_color: "#9e9e9e" } }), { statistics: (() => []) as never }),
  s("Topology: battery hub", c(full, { topology: "battery_hub" })),
  s("Topology: isolated battery", c(full, { topology: "isolated_battery" })),
  s("Flow rate range", c(full, { min_flow_rate: 1, max_flow_rate: 10 })),
  s("Buttons and links", c(full, { dashboard_link: "/energy", buttons: [{ name: "Force", icon: "mdi:home-battery", entity: "switch.battery_force", tap_action: { action: "toggle" } }] })),
  s("Action fails", c({ ...full, grid: { ...full.grid, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.mock_solar" } } } }), { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[6]); } }),
  s("Statistics not allowed", c(full), { statistics: (() => { throw new Error("no"); }) as never }),
  s("No statistics yet", c(full), { statistics: (() => []) as never }),
  s("Unavailable entities", c({ grid: { entity: "sensor.broken" }, solar: { entity: "sensor.broken" } })),
  s("No entities", c({})),
]);
