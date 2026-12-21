import { mock } from "@homatic/testing";

export const entities = () => mock.entities(
  mock.sensor("sensor.living_room_temperature", 23.4, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.living_room_humidity", 48, { unit: "%", device_class: "humidity" }),
  mock.sensor("sensor.grid_power", -1200, { unit: "W", device_class: "power" }),
);
export const first = {
  type: "custom:flex-horseshoe-card",
  entities: [{ entity: "sensor.living_room_temperature", name: "Living room" }],
  layout: {
    icons: [{ id: "temperature", entity_index: 0, xpos: 50, ypos: 45, icon_size: 2 }],
    states: [{ id: "temperature", entity_index: 0, xpos: 50, ypos: 55, styles: { "font-size": "3em" } }],
    horseshoes: [{ id: "temperature", show: { style: "colorstopgradient" }, horseshoe_scale: { min: 0, max: 40 }, color_stops: { 0: "#2196f3", 20: "#4caf50", 30: "#ff9800", 40: "#f44336" } }],
  },
};

/** The entities of the control stories: a light, a switch, an input_number and an input_select. */
export const controlEntities = () => ({
  ...entities(),
  ...mock.entities(mock.light("light.desk", { brightness: 128 }), mock.switch("switch.fan", true)),
  "input_number.target": { state: "21", attributes: { friendly_name: "Target", min: 10, max: 30, step: 0.5, unit_of_measurement: "°C" } },
  "input_select.mode": { state: "eco", attributes: { friendly_name: "Mode", options: ["eco", "comfort", "boost"] } },
});
