import { mock } from "@homatic/testing";

const at = (seconds: number) => new Date(mock.NOW + seconds * 1000).toISOString();
export const entities = () => ({
  ...mock.entities(
    mock.sensor("sensor.washer_progress", 64, { unit: "%" }),
    mock.battery("sensor.phone_battery", 15),
    mock.sensor("sensor.cpu", 93, { unit: "%" }),
    mock.sensor("sensor.temp", 26.5, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.balance", -35, { unit: "%" }),
    mock.sensor("sensor.max_limit", 200),
    mock.light("light.desk", { brightness: 128 }),
    mock.cover("cover.blind", { position: 30 }),
  ),
  "fan.bedroom": { state: "on", attributes: { friendly_name: "Bedroom fan", percentage: 66 } },
  "timer.kettle": { state: "active", attributes: { friendly_name: "Kettle", duration: "0:03:00", finishes_at: at(45) } },
  "input_number.target": { state: "7", attributes: { friendly_name: "Target", min: 5, max: 15 } },
  "sensor.attrs": { state: "ok", attributes: { friendly_name: "Attrs", level: 40, unit_of_measurement: "kg", mode: "eco" } },
});
export const card = { type: "custom:entity-progress-card", entity: "sensor.washer_progress", name: "Washing machine", icon: "mdi:washing-machine" };
