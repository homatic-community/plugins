import { mock } from "@homatic/testing";

export const card = { type: "custom:ha-gate-card" };
const ago = (min: number) => new Date(mock.NOW - min * 60_000).toISOString();

export const gates = (state = "closed", position = 0) => ({
  "cover.portail": { state, attributes: { friendly_name: "Gate", device_class: "gate", current_position: position }, last_changed: ago(42) },
  "cover.garage": { state, attributes: { friendly_name: "Garage", device_class: "garage", current_position: position }, last_changed: ago(42) },
  "input_select.portail_etat": { state: state === "open" ? "Ouvert" : state === "opening" ? "En cours d'ouverture" : "Fermé", attributes: { friendly_name: "Portail" }, last_changed: ago(42) },
  "switch.gate_relay": { state: "off", attributes: { friendly_name: "Gate relay" } },
  "binary_sensor.gate_contact": { state: state === "closed" ? "off" : "on", attributes: { friendly_name: "Gate contact", device_class: "opening" }, last_changed: ago(42) },
  "button.gate_pedestrian": { state: "unknown", attributes: { friendly_name: "Pedestrian" } },
  "light.gate_spot": { state: "on", attributes: { friendly_name: "Gate spot" } },
  "sensor.gate_battery": { state: "76", attributes: { unit_of_measurement: "%", device_class: "battery" } },
  "lock.front_door": { state: state === "closed" ? "locked" : state === "open" ? "unlocked" : state, attributes: { friendly_name: "Front door" }, last_changed: ago(42) },
  "binary_sensor.front_door_contact": { state: "off", attributes: { device_class: "door" } },
});
