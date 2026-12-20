import { mock } from "@homatic/testing";

type P = { unit?: string; name?: string };
const sensors: [string, number | string, P][] = [
  ["sensor.sunsynk_pv1_power", 1850, { unit: "W" }], ["sensor.sunsynk_pv2_power", 1210, { unit: "W" }], ["sensor.sunsynk_pv3_power", 640, { unit: "W" }], ["sensor.sunsynk_pv4_power", 0, { unit: "W" }],
  ["sensor.sunsynk_pv5_power", 120, { unit: "W" }], ["sensor.sunsynk_pv6_power", 80, { unit: "W" }],
  ["sensor.sunsynk_day_pv_energy", 18.4, { unit: "kWh" }], ["sensor.sunsynk_battery_power", -1300, { unit: "W" }], ["sensor.sunsynk_battery_soc", 64, { unit: "%" }],
  ["sensor.sunsynk_battery_voltage", 52.4, { unit: "V" }], ["sensor.sunsynk_battery_current", 25, { unit: "A" }], ["sensor.sunsynk_battery_temperature", 27, { unit: "°C" }],
  ["sensor.sunsynk_day_battery_charge", 9.2, { unit: "kWh" }], ["sensor.sunsynk_day_battery_discharge", 4.1, { unit: "kWh" }],
  ["sensor.sunsynk_overall_state", "2", {}], ["sensor.sunsynk_inverter_power", 2400, { unit: "W" }], ["sensor.sunsynk_grid_power", 600, { unit: "W" }], ["sensor.sunsynk_grid_ct_power", 950, { unit: "W" }],
  ["sensor.sunsynk_load_frequency", 50, { unit: "Hz" }], ["sensor.sunsynk_inverter_voltage", 231, { unit: "V" }], ["sensor.sunsynk_inverter_current", 10.4, { unit: "A" }],
  ["sensor.sunsynk_radiator_temperature", 42, { unit: "°C" }], ["sensor.sunsynk_dc_transformer_temperature", 38, { unit: "°C" }],
  ["sensor.sunsynk_day_load_energy", 14.7, { unit: "kWh" }], ["sensor.sunsynk_aux_power", 350, { unit: "W" }], ["sensor.sunsynk_day_grid_import", 6.3, { unit: "kWh" }], ["sensor.sunsynk_day_grid_export", 2.2, { unit: "kWh" }],
  ["sensor.battery2_power", 500, { unit: "W" }], ["sensor.battery2_soc", 41, { unit: "%" }],
  ["sensor.heater", 1200, { unit: "W" }], ["sensor.pump", 0, { unit: "W" }], ["sensor.ev", 7400, { unit: "W" }], ["sensor.oven", 2100, { unit: "W" }], ["sensor.dryer", 800, { unit: "W" }], ["sensor.fridge", 90, { unit: "W" }], ["sensor.washer", 300, { unit: "W" }],
  ["sensor.heater_kwh", 3.2, { unit: "kWh" }], ["sensor.nonessential1", 700, { unit: "W" }], ["sensor.nonessential2", 0, { unit: "W" }], ["sensor.aux1", 250, { unit: "W" }],
  ["sensor.outdoor_temp", 18.5, { unit: "°C" }], ["sensor.solcast_left", 6.3, { unit: "kWh" }], ["sensor.pv_lifetime", 8210, { unit: "kWh" }], ["sensor.grid_buy_cost", 0.31, { unit: "€" }], ["sensor.grid_sell_cost", 0.08, { unit: "€" }],
  ["sensor.battery_soh", 96, { unit: "%" }], ["sensor.prepaid", 42.5, { unit: "kWh" }], ["sensor.max_sell", 5000, { unit: "W" }], ["sensor.battery_energy", 15960, { unit: "Wh" }], ["sensor.max_battery", 4500, { unit: "W" }],
  ["sensor.grid_l2", 300, { unit: "W" }], ["sensor.grid_l3", 280, { unit: "W" }], ["sensor.load_l1", 900, { unit: "W" }], ["sensor.load_l2", 800, { unit: "W" }], ["sensor.load_l3", 700, { unit: "W" }],
  ["sensor.broken", "unavailable", {}], ["sensor.icon_name", "mdi:ev-station", {}], ["sensor.load_name", "Garage", {}], ["sensor.prog_time", "05:00", {}], ["sensor.prog_cap", 80, { unit: "%" }],
];
export const ents = () => ({
  ...mock.entities(...sensors.map(([id, v, p]) => mock.sensor(id, v as never, { unit: p.unit }))),
  "switch.sunsynk_toggle_system_timer": { state: "on", attributes: { friendly_name: "Use timer" } },
  "switch.sunsynk_toggle_priority_load": { state: "off", attributes: { friendly_name: "Priority load" } },
  "switch.sunsynk_toggle_solar_sell": { state: "on", attributes: { friendly_name: "Solar sell" } },
  "binary_sensor.sunsynk_grid_connected_status": { state: "on", attributes: { friendly_name: "Grid connected" } },
  "switch.heater_switch": { state: "off", attributes: { friendly_name: "Heater switch" } },
  "switch.prog_charge": { state: "on", attributes: { friendly_name: "Charge" } },
});
