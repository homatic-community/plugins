import { mock } from "@homatic/testing";

export const card = { type: "custom:ha-appliance-card" };
const iso = (minutesAgo: number) => new Date(mock.NOW - minutesAgo * 60_000).toISOString();

/** A Home Connect washer mid-cycle: 40 min run, 1 h 12 min left. */
export const washer = (state = "BSH.Common.EnumType.OperationState.Run", extra: Record<string, unknown> = {}) => ({
  "sensor.washer_operation_state": { state, attributes: { friendly_name: "Washer" }, last_changed: iso(40) },
  "select.washer_program": { state: "LaundryCare.Washer.Program.Cotton40", attributes: { friendly_name: "Washer Program", options: ["LaundryCare.Washer.Program.Cotton40", "LaundryCare.Washer.Program.Mix"] } },
  "sensor.washer_remaining_program_time": { state: "72", attributes: { friendly_name: "Washer Remaining program time", unit_of_measurement: "min" } },
  "binary_sensor.washer_door": { state: "off", attributes: { friendly_name: "Washer Door", device_class: "door" } },
  "sensor.washer_spin_speed": { state: "1200", attributes: { friendly_name: "Washer Spin speed", unit_of_measurement: "rpm" } },
  "binary_sensor.washer_i_dos_1_fill_level_poor": { state: "off", attributes: { friendly_name: "Washer i-Dos 1 fill level poor" } },
  "button.washer_start": { state: "unknown", attributes: { friendly_name: "Washer Start" } },
  "button.washer_pause": { state: "unknown", attributes: { friendly_name: "Washer Pause" } },
  "button.washer_resume": { state: "unknown", attributes: { friendly_name: "Washer Resume" } },
  "button.washer_stop": { state: "unknown", attributes: { friendly_name: "Washer Stop" } },
  "switch.washer_power": { state: "on", attributes: { friendly_name: "Washer Power" } },
  "binary_sensor.washer_connectivity": { state: "on", attributes: { friendly_name: "Washer Connectivity" } },
  "sensor.washer_energy": { state: "0.84", attributes: { friendly_name: "Washer energy", unit_of_measurement: "kWh" } },
  ...extra,
});

export const washerCfg = {
  appliance_type: "washer",
  state_entity: "sensor.washer_operation_state",
  program_entity: "select.washer_program",
  remaining_time_entity: "sensor.washer_remaining_program_time",
  door_entity: "binary_sensor.washer_door",
  spin_speed_entity: "sensor.washer_spin_speed",
  alerts_entities: [{ entity: "binary_sensor.washer_i_dos_1_fill_level_poor", label: "i-Dos 1 low" }],
  start_entity: "button.washer_start",
  pause_entity: "button.washer_pause",
  resume_entity: "button.washer_resume",
  stop_entity: "button.washer_stop",
  connectivity_entity: "binary_sensor.washer_connectivity",
};

/** A dumb washer on a metered smart plug. */
export const plug = (watts: number, sw = "on") => ({
  "switch.washer_plug": { state: sw, attributes: { friendly_name: "Washing machine plug" } },
  "sensor.washer_plug_power": { state: String(watts), attributes: { friendly_name: "Washing machine plug power", unit_of_measurement: "W", device_class: "power" } },
  "sensor.washer_plug_energy": { state: "12.4", attributes: { friendly_name: "Washing machine plug energy", unit_of_measurement: "kWh" } },
  "input_number.electricity_price": { state: "0.25", attributes: { unit_of_measurement: "EUR/kWh" } },
});

export const fridge = () => ({
  "sensor.fridge_temperature": { state: "4.2", attributes: { friendly_name: "Fridge temperature", unit_of_measurement: "°C", device_class: "temperature" } },
  "sensor.freezer_temperature": { state: "-18.5", attributes: { friendly_name: "Freezer temperature", unit_of_measurement: "°C", device_class: "temperature" } },
  "binary_sensor.fridge_door": { state: "on", attributes: { friendly_name: "Fridge door", device_class: "door" } },
  "switch.fridge_super_cool": { state: "off", attributes: { friendly_name: "Super cool", icon: "mdi:snowflake" } },
});

export const others = () => ({
  "climate.living_room": { state: "heat", attributes: { friendly_name: "Living room", hvac_action: "heating", current_temperature: 20.5, temperature: 22 } },
  "sensor.living_room_temperature": { state: "20.5", attributes: { friendly_name: "Living room temperature", unit_of_measurement: "°C" } },
  "vacuum.roborock": { state: "cleaning", attributes: { friendly_name: "Roborock S8", battery_level: 64 } },
  "sensor.roborock_battery": { state: "64", attributes: { friendly_name: "Roborock S8 Battery", unit_of_measurement: "%", device_class: "battery" } },
  "sensor.oven_state": { state: "Preheating", attributes: { friendly_name: "Oven" }, last_changed: iso(5) },
  "sensor.oven_current_temperature": { state: "142", attributes: { friendly_name: "Oven current temperature", unit_of_measurement: "°C" } },
  "number.oven_setpoint": { state: "200", attributes: { friendly_name: "Oven setpoint", unit_of_measurement: "°C" } },
  "sensor.dishwasher_status": { state: "delayed_start", attributes: { friendly_name: "Dishwasher" } },
  "sensor.dishwasher_start_in": { state: "95", attributes: { friendly_name: "Dishwasher start in", unit_of_measurement: "min" } },
  "sensor.dryer_status": { state: "end", attributes: { friendly_name: "Tumble dryer" } },
  "sensor.printer_state": { state: "error", attributes: { friendly_name: "P1S" } },
  "sensor.printer_print_error": { state: "filament_runout", attributes: { friendly_name: "P1S Print error", options: ["none", "filament_runout", "nozzle_clog"] } },
  "light.reading_lamp": { state: "on", attributes: { friendly_name: "Reading lamp" } },
});
