// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const full = { grid: { entity: "sensor.grid_power" }, solar: { entity: "sensor.solar_power" }, battery: { entity: "sensor.battery_power", state_of_charge: "sensor.battery_soc" } };
const c = (entities: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ type: "custom:power-flow-card-plus", entities, ...extra });
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, locale: en, ...extra });
const dev = [{ entity: "sensor.wallbox_power", name: "Car", icon: "mdi:car-electric" }, { entity: "sensor.heat_pump_power", name: "Heat pump", icon: "mdi:heat-pump", color: "#ef6c00" }];

export default defineStories([
  s("Grid, solar, battery and home", c(full, { title: "Power flow" })),
  s("Hungarian", c(full), { locale: { language: "hu", uses24h: true } }),
  s("Dark", c(full), { theme: { colorScheme: "dark" } }),
  s("Only grid", c({ grid: { entity: "sensor.grid_power" } })),
  s("Grid and solar", c({ grid: { entity: "sensor.grid_power" }, solar: { entity: "sensor.solar_power" } })),
  s("Returning to the grid", c(full), { entities: ents({ grid: -1200, solar: 3800, battery: 500 }) as never }),
  s("Battery discharging, night", c(full), { entities: ents({ grid: 100, solar: 0, battery: -900 }) as never }),
  s("Split grid and battery entities", c({ grid: { entity: { consumption: "sensor.grid_consumption", production: "sensor.grid_production" } }, solar: { entity: "sensor.solar_power" }, battery: { entity: { consumption: "sensor.battery_power", production: "sensor.dryer_power" }, state_of_charge: "sensor.battery_soc" } })),
  s("Individual devices (2)", c({ ...full, individual: dev })),
  s("Individual devices (4)", c({ ...full, individual: [...dev, { entity: "sensor.pool_power", name: "Pool", icon: "mdi:pool" }, { entity: "sensor.dryer_power", name: "Dryer", display_zero: true, color_idle: "#888888" }] })),
  s("Individual: secondary info, negative, inverted", c({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", secondary_info: { entity: "sensor.car_soc", unit_of_measurement: "%", icon: "mdi:battery" }, accept_negative: true, inverted_animation: true }] })),
  s("Individual: visibility condition", c({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", visibility: [{ condition: "state", entity: "binary_sensor.car_plugged", state: "on" }] }, { entity: "sensor.pool_power", name: "Pool", visibility: [{ condition: "state", entity: "binary_sensor.car_plugged", state: "off" }] }] })),
  s("Individual: sum_total and subtract from home", c({ ...full, home: { subtract_individual: true }, individual: [{ entity: "sensor.wallbox_power", name: "Car", secondary_info: { entity: "sensor.pool_power", sum_total: true } }] })),
  s("Low-carbon share (power)", c({ ...full, fossil_fuel_percentage: { entity: "sensor.pool_power", name: "Green" } })),
  s("Low-carbon share (percentage)", c({ ...full, fossil_fuel_percentage: { entity: "sensor.fossil_percent", state_type: "percentage", color: "#00897b" } })),
  s("Auxiliary node to the grid", c({ ...full, auxiliary: { entity: "sensor.wind_power", name: "Wind stake", icon: "mdi:wind-turbine", inverted_animation: true } })),
  s("Auxiliary node to the battery", c({ ...full, auxiliary: { entity: "sensor.wind_power", connect_to: "battery", icon: "mdi:wind-turbine" } })),
  s("Home: override state and colours", c({ ...full, home: { entity: "sensor.home_power", override_state: true, color_icon: "solar", color_value: true, name: "House" } })),
  s("Solar: colour, no zero state", c({ ...full, solar: { entity: "sensor.solar_power", color: "#00e676", color_icon: true, color_value: true, display_zero_state: false, name: "PV" } })),
  s("Solar hidden when 0", c({ ...full, solar: { entity: "sensor.solar_power", display_zero: false } }), { entities: ents({ solar: 0 }) as never }),
  s("Grid display_state one_way", c({ ...full, grid: { entity: "sensor.grid_power", display_state: "one_way", color_circle: "color_dynamically", color_icon: "color_dynamically" } })),
  s("Grid invert_state and custom colours", c({ ...full, grid: { entity: "sensor.grid_power", invert_state: true, color: { production: "#00bcd4", consumption: "#e91e63" }, color_value: false } })),
  s("Battery: display one_way_no_zero, colours", c({ ...full, battery: { entity: "sensor.battery_power", state_of_charge: "sensor.battery_soc", display_state: "one_way_no_zero", color_state_of_charge_value: "color_dynamically", color_icon: "production", state_of_charge_decimals: 1, name: "Pack" } })),
  s("Units, decimals and thresholds", c({ ...full, grid: { entity: "sensor.grid_power", unit_of_measurement: "kW", decimals: 2, unit_white_space: false } }, { kilo_threshold: 5000, base_decimals: 0, kilo_decimals: 3, keep_trailing_zeros: true })),
  s("Secondary info with a template", c({ ...full, solar: { entity: "sensor.solar_power", secondary_info: { template: "{{ states('sensor.solar_power') | float / 1000 }} kW peak" } } })),
  s("Secondary info on every node", c({ grid: { entity: "sensor.grid_power", secondary_info: { entity: "sensor.fossil_percent", unit_of_measurement: "%", icon: "mdi:leaf" } }, solar: { entity: "sensor.solar_power", secondary_info: { entity: "sensor.car_soc", unit_of_measurement: "%" } }, battery: { entity: "sensor.battery_power", state_of_charge: "sensor.battery_soc", secondary_info: { entity: "sensor.heat_pump_power" } }, home: { secondary_info: { entity: "sensor.pool_power" } } })),
  s("Power outage with a generator", c({ ...full, grid: { entity: "sensor.grid_power", power_outage: { entity: "binary_sensor.grid_down", entity_generator: "sensor.generator_power", state_alert: "off", label_alert: "Outage", color_alert: "#db4437" } } })),
  s("Zero lines: hide", c({ ...full }, { display_zero_lines: { mode: "hide" } }), { entities: ents({ grid: 0, solar: 0, battery: 0 }) as never }),
  s("Zero lines: grey out", c({ ...full }, { display_zero_lines: { mode: "grey_out", grey_color: [120, 120, 160], grey_out_circles: true } }), { entities: ents({ grid: 0, solar: 3000, battery: 0 }) as never }),
  s("Zero lines: transparency", c({ ...full }, { display_zero_lines: { mode: "transparency", transparency: 80 } }), { entities: ents({ grid: 0, solar: 3000, battery: 0 }) as never }),
  s("Topology: battery hub", c(full, { topology: "battery_hub" })),
  s("Topology: isolated battery", c(full, { topology: "isolated_battery" })),
  s("Flow rate: speed and relative models", c({ ...full, individual: dev }, { flow_rate_model: "speed", min_flow_rate: 1, max_flow_rate: 8, max_expected_power: 4000 })),
  s("Flow rate: relative", c(full, { flow_rate_model: "relative" })),
  s("Buttons and dashboard links", c(full, { dashboard_link: "/energy", dashboard_link_label: "Energy", buttons: [{ name: "Solar", icon: "mdi:solar-power", tap_action: { action: "navigate", navigation_path: "/dashboard-energy/solar" } }, { name: "Force", icon: "mdi:home-battery", entity: "switch.battery_force", tap_action: { action: "toggle" } }] })),
  s("Actions on nodes", c({ ...full, grid: { entity: "sensor.grid_power", tap_action: { action: "navigate", navigation_path: "/grid" }, hold_action: { action: "more-info" } } }, { clickable_entities: false })),
  s("Action fails", c({ ...full, grid: { entity: "sensor.grid_power", tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.grid_power" } } } }), { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[0]); } }),
  s("Unavailable readings", c({ grid: { entity: "sensor.broken" }, solar: { entity: "sensor.broken" }, battery: { entity: "sensor.broken", state_of_charge: "sensor.broken" } })),
  s("Missing entities", c({ grid: { entity: "sensor.nope" }, solar: { entity: "sensor.nope2" } })),
  s("No entities", c({})),
]);
