// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const base = { type: "custom:sunsynk-power-flow-card", cardstyle: "lite", entities: {} };
const cfg = (extra: Record<string, unknown> = {}, entities: Record<string, unknown> = {}) => ({ ...base, ...extra, entities: { ...entities } });
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, locale: en, ...extra });
const e = (o: Record<string, unknown> = {}) => o;
const loads = { load: { additional_loads: 3, load1_name: "Heater", load1_icon: "mdi:radiator", load1_switch: "switch.heater_switch", load2_name: "Pump", load2_icon: "pump", load3_name: "EV", load3_icon: "sensor.icon_name" } };
const loadEnt = { essential_load1: "sensor.heater", essential_load2: "sensor.pump", essential_load3: "sensor.ev", essential_load1_extra: "sensor.heater_kwh" };

export default defineStories([
  s("Lite, defaults", cfg()),
  s("Hungarian", cfg(), { locale: { language: "hu", uses24h: true } }),
  s("Dark", cfg(), { theme: { colorScheme: "dark" } }),
  s("Compact", cfg({ cardstyle: "compact", title: "Inverter one", title_colour: "#ff7043", title_size: "18px" })),
  s("Full", cfg({ cardstyle: "full", battery: { show_daily: true, battery_one: { energy: 15960, shutdown_soc: 20 } }, solar: { show_daily: true, efficiency: 3, mppts: 4, max_power: 5000, pv1_max_power: 2000, pv2_max_power: 1500 }, grid: { show_daily_buy: true, show_daily_sell: true }, load: { show_daily: true } },
    e({ pv_total: "none", battery_temp_182: "sensor.sunsynk_battery_temperature", prog1_time: "sensor.prog_time", prog1_capacity: "sensor.prog_cap", prog1_charge: "switch.prog_charge", environment_temp: "sensor.outdoor_temp" }))),
  s("Wide with two batteries", cfg({ wide: true, cardstyle: "lite", battery: { count: 2, battery_one: { energy: 10000, shutdown_soc: 20 }, battery_two: { energy: 5000, shutdown_soc: 10 } } }, e({ battery2_power_190: "sensor.battery2_power", battery2_soc_184: "sensor.battery2_soc" }))),
  s("Large font", cfg({ large_font: true })),
  s("show_solar, show_battery, show_grid off", cfg({ show_solar: false, show_battery: false })),
  s("No grid, centred", cfg({ show_grid: false, center_no_grid: true })),
  s("No battery and no solar", cfg({ show_solar: false, show_battery: false, show_grid: true })),
  s("Card height and width", cfg({ card_height: "500px", card_width: "80%" })),
  s("Decimal places", cfg({ decimal_places: 1, decimal_places_energy: 2, solar: { show_daily: true } })),
  s("Dynamic line width", cfg({ dynamic_line_width: true, max_line_width: 7, min_line_width: 2, solar: { max_power: 5000 } })),
  s("Animations disabled", cfg({ disable_animations: true })),
  s("Inverter: model status, autarky energy", cfg({ inverter: { model: "goodwe", autarky: "energy", label_autarky: "Self", label_ratio: "Used" } }, e({ inverter_status_59: "sensor.sunsynk_overall_state" }))),
  s("Inverter: autarky hidden, no status", cfg({ inverter: { autarky: "no" } }, e({ inverter_status_59: "none" }))),
  s("Inverter: three phase", cfg({ cardstyle: "full", inverter: { three_phase: true } }, e({ grid_ct_power_L2: "sensor.grid_l2", grid_ct_power_L3: "sensor.grid_l3", load_power_L1: "sensor.load_l1", load_power_L2: "sensor.load_l2", load_power_L3: "sensor.load_l3", inverter_voltage_L2: "sensor.sunsynk_inverter_voltage", inverter_current_L2: "sensor.sunsynk_inverter_current" }))),
  s("Inverter: colour and navigate", cfg({ inverter: { colour: "#66ff00", navigate: "/lovelace/1", modern: false } })),
  s("Solar: display mode 2 and 3", cfg({ solar: { show_daily: true, display_mode: 2, colour: "gold", custom_label: "Today / left" } }, e({ remaining_solar: "sensor.solcast_left" }))),
  s("Solar: display mode 3, MPPT names, dynamic colour off", cfg({ solar: { show_daily: true, display_mode: 3, mppts: 3, pv1_name: "Roof S", pv2_name: "Roof E", pv3_name: "Garage", dynamic_colour: false, efficiency: 2, pv1_max_power: 2000 } }, e({ total_pv_generation: "sensor.pv_lifetime" }))),
  s("Solar: off (below threshold)", cfg({ solar: { off_threshold: 99999 } })),
  s("Solar: efficiency graphic and text", cfg({ cardstyle: "full", solar: { efficiency: 3, max_power: 6000, mppts: 2, pv1_max_power: 2500, pv2_max_power: "sensor.max_sell" } })),
  s("Solar: sell toggle", cfg(), { play: async (r: any) => { await r.press(r.find("Pressable", (n: any) => n.props.accessibilityLabel === "Solar sell on")); } }),
  s("Battery: runtime, remaining energy to shutdown", cfg({ battery: { battery_one: { energy: "sensor.battery_energy", shutdown_soc: 20, remaining_energy_to_shutdown: true } } }, e({ battery_power_190: "sensor.sunsynk_battery_power" })), { entities: { ...(ents() as object), "sensor.sunsynk_battery_power": { state: "900", attributes: { unit_of_measurement: "W" } } } as never }),
  s("Battery: charging time to full", cfg({ battery: { battery_one: { energy: 15960, shutdown_soc: 20, soc_end_of_charge: 90 } } })),
  s("Battery: colours, charge colour, no dynamic colour", cfg({ battery: { colour: "#ba68c8", charge_colour: "#00e676", dynamic_colour: false } })),
  s("Battery: invert power, absolute, hide SOC", cfg({ battery: { battery_one: { invert_power: true, show_absolute: true, hide_soc: true, soc_decimal_places: 1 } } })),
  s("Battery: SOH and temperature", cfg({ cardstyle: "full" }, e({ battery_soh: "sensor.battery_soh" }))),
  s("Battery: daily labels", cfg({ battery: { show_daily: true, label_daily_chrg: "IN TODAY", label_daily_dischrg: "OUT TODAY" } })),
  s("Grid: import, export colours and icons", cfg({ grid: { export_colour: "#26a69a", import_icon: "mdi:flash", export_icon: "mdi:flash-outline", grid_name: "Mains", show_daily_buy: true, show_daily_sell: true, label_daily_grid_buy: "BOUGHT", label_daily_grid_sell: "SOLD" } }), { entities: { ...(ents() as object), "sensor.sunsynk_grid_power": { state: "-1500", attributes: { unit_of_measurement: "W" } } } as never }),
  s("Grid: invert and absolute", cfg({ grid: { invert_grid: true, show_absolute: true } })),
  s("Grid: disconnected", cfg({ grid: { grid_off_colour: "#e53935", disconnected_icon: "mdi:power-plug-off" } }), { entities: { ...(ents() as object), "binary_sensor.sunsynk_grid_connected_status": { state: "off", attributes: {} } } as never }),
  s("Grid: cost, prepaid, max sell", cfg({ cardstyle: "full", grid: { energy_cost_decimals: 3 } }, e({ energy_cost_buy: "sensor.grid_buy_cost", energy_cost_sell: "sensor.grid_sell_cost", prepaid_units: "sensor.prepaid", max_sell_power: "sensor.max_sell" }))),
  s("Non-essential loads", cfg({ grid: { nonessential_name: "Workshop", nonessential_icon: "oven", additional_loads: 2, load1_name: "Welder", load2_name: "Compressor", load1_icon: "oven" } }, e({ non_essential_load1: "sensor.nonessential1", non_essential_load2: "sensor.nonessential2", non_essential_load1_extra: "sensor.heater_kwh" }))),
  s("Non-essential hidden", cfg({ grid: { show_nonessential: false } })),
  s("Essential: additional loads", cfg(loads, loadEnt)),
  s("Essential: six loads (full)", cfg({ cardstyle: "full", load: { additional_loads: 6, load1_name: "A", load2_name: "B", load3_name: "C", load4_name: "D", load5_name: "E", load6_name: "F", off_colour: "#555555", max_colour: "#e53935", load1_max_threshold: 1000 } }, e({ essential_load1: "sensor.heater", essential_load2: "sensor.pump", essential_load3: "sensor.ev", essential_load4: "sensor.oven", essential_load5: "sensor.dryer", essential_load6: "sensor.fridge" }))),
  s("Essential: name from a sensor, dynamic icon", cfg({ load: { additional_loads: 1, load1_name: "sensor.load_name", dynamic_icon: true, essential_name: "House", show_daily: true, label_daily_load: "USED TODAY", colour: "#7e57c2" } }, e({ essential_load1: "sensor.heater" }))),
  s("Essential: off threshold and dynamic colour off", cfg({ load: { off_threshold: 99999, dynamic_colour: false, off_colour: "#444444" } })),
  s("Essential: invert load, power sensor", cfg({ load: { invert_load: true } }, e({ essential_power: "sensor.heater" }))),
  s("Aux", cfg({ load: { show_aux: true, aux_name: "Generator", aux_type: "gen", show_daily_aux: true, aux_daily_name: "GEN TODAY", aux_colour: "#ffb300" } }, e({ day_aux_energy: "sensor.sunsynk_day_load_energy", aux_connected_status: "binary_sensor.sunsynk_grid_connected_status" }))),
  s("Aux loads and custom icon", cfg({ load: { show_aux: true, aux_loads: 2, aux_load1_name: "EV", aux_load2_name: "Spa", aux_type: "mdi:ev-station", invert_aux: true, show_absolute_aux: true } }, e({ aux_load1: "sensor.ev", aux_load2: "sensor.pump", aux_load1_extra: "sensor.heater_kwh" }))),
  s("Aux with two batteries (wide)", cfg({ wide: true, load: { show_aux: true }, battery: { count: 2 } }, e({ battery2_power_190: "sensor.battery2_power", battery2_soc_184: "sensor.battery2_soc" }))),
  s("Entities: none hides, zero shows a placeholder", cfg({ solar: { show_daily: true }, grid: { show_daily_buy: true } }, e({ day_pv_energy_108: "zero", day_grid_import_76: "none", battery_soc_184: "none" }))),
  s("Entities: unavailable sensors", cfg({}, e({ pv1_power_186: "sensor.broken", battery_power_190: "sensor.broken", grid_power_169: "sensor.broken", battery_soc_184: "sensor.broken" }))),
  s("Entities: missing sensors", cfg({}, e({ pv1_power_186: "sensor.missing", grid_power_169: "sensor.missing" }))),
  s("Max power from sensors", cfg({ battery: { max_power: "sensor.max_battery" }, solar: { max_power: "sensor.max_sell" }, grid: { max_power: 3000 } })),
  s("Navigate and more-info taps", cfg({ solar: { navigate: "/lovelace/solar" }, grid: { navigate: "/lovelace/grid" }, battery: { navigate: "/lovelace/battery" }, load: { navigate: "/lovelace/load" } })),
  s("Action fails", cfg(), { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.find("Pressable", (n: any) => n.props.accessibilityLabel === "Use timer")); } }),
  s("No entities", { type: "custom:sunsynk-power-flow-card" }),
]);
