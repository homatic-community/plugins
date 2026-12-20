import { mock } from "@homatic/testing";

export const config = { type: "custom:charger-card", entity: "sensor.garage_status", brand: "easee" };

const E = (id: string) => `sensor.garage_${id}`;
export const details = {
  name: { entity_id: "sensor.garage_status", attribute: "name" },
  location: { entity_id: "sensor.garage_status", attribute: "site_name" },
  status: { entity_id: "sensor.garage_status" },
  substatus: { entity_id: E("reason_for_no_current") },
  smartcharging: { entity_id: "switch.garage_smart_charging" },
  currentlimits: [0, 6, 10, 16, 20, 25, 32],
  statetext: { disconnected: "disconnected", awaiting_start: "awaiting_start", charging: "charging", completed: "completed", error: "error", ready_to_charge: "ready_to_charge" },
  collapsiblebuttons: { group1: { text: "click_for_group1", icon: "mdi:speedometer" }, group2: { text: "click_for_group2", icon: "mdi:information" }, group3: { text: "click_for_group3", icon: "mdi:cog" } },
  info_left: [{ entity_id: "binary_sensor.garage_online", text: "online" }],
  info_right: [{ entity_id: E("voltage"), text: "voltage", unit_show: true }, { entity_id: E("power"), text: "power", unit_show: true }],
  group1: [
    { entity_id: E("dynamic_charger_limit"), text: "dyn_charger_limit", service: "number.set_value", service_data: { entity_id: "number.garage_charger_limit", value: "#SERVICEVAL#" } },
    { entity_id: E("max_charger_limit"), text: "max_charger_limit", service: "number.set_value", service_data: { value: "#SERVICEVAL#" }, dropdownitems: [6, 16, 32] },
  ],
  group2: [
    { entity_id: "binary_sensor.garage_online", text: "online" },
    { entity_id: E("voltage"), text: "voltage", unit_show: true },
    { entity_id: E("session_energy"), text: "session_energy", unit_show: true, round: 2 },
  ],
  group3: [
    { entity_id: "switch.garage_smart_charging", text: "smart_charging", type: "service", service: "switch.toggle" },
    { entity_id: "binary_sensor.garage_update_available", text: "update_available" },
  ],
  stats: {
    default: [{ entity_id: E("session_energy"), text: "session_energy", unit_show: true }],
    charging: [
      { entity_id: E("session_energy"), text: "session_energy", unit_show: true },
      { entity_id: E("power"), text: "power", unit_show: true, round: 0 },
      { entity_id: "calculated", text: "used_limit", unit: "A", unit_show: true, calc_function: "min", calc_entities: [{ entity_id: E("dynamic_charger_limit") }, { entity_id: E("max_charger_limit") }] },
    ],
  },
  toolbar_left: {
    default: [{}],
    charging: [{ service: "button.press", service_data: { entity_id: "button.garage_pause" }, text: "pause", icon: "hass:pause" }, { service: "button.press", service_data: { entity_id: "button.garage_stop" }, text: "stop", icon: "hass:stop" }],
    awaiting_start: [{ service: "button.press", service_data: { entity_id: "button.garage_resume" }, text: "resume", icon: "hass:play" }],
  },
  toolbar_right: {
    default: [{ service: "button.press", service_data: { entity_id: "button.garage_update" }, text: "update", icon: "mdi:file-download", conditional_entity: "binary_sensor.garage_update_available" }],
  },
};

export const entities = (o: { state?: string; unavailable?: boolean; smart?: boolean; update?: boolean } = {}) => mock.entities(
  mock.sensor("sensor.garage_status", o.state ?? "charging", { name: "Garage status", unavailable: o.unavailable, attributes: { name: "Garage", site_name: "Home" } }),
  mock.sensor("sensor.garage_reason_for_no_current", "pending_schedule", { name: "Reason" }),
  mock.switch("switch.garage_smart_charging", o.smart ?? false, { name: "Smart charging" }),
  mock.sensor("sensor.garage_voltage", 231.4, { unit: "V", device_class: "voltage" }),
  mock.sensor("sensor.garage_power", 7.2349, { unit: "kW", device_class: "power" }),
  mock.sensor("sensor.garage_session_energy", 12.3456, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.garage_dynamic_charger_limit", 16, { unit: "A" }),
  mock.sensor("sensor.garage_max_charger_limit", 32, { unit: "A" }),
  mock.binarySensor("binary_sensor.garage_online", true, { device_class: "connectivity", name: "Online" }),
  mock.binarySensor("binary_sensor.garage_update_available", o.update ?? true, { name: "Update available" }),
  mock.switch("button.garage_pause", true), mock.switch("button.garage_stop", true), mock.switch("button.garage_resume", true), mock.switch("button.garage_update", true),
  mock.switch("number.garage_charger_limit", true),
);
export const full = { ...config, details };
