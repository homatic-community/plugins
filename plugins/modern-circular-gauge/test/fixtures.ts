import { mock } from "@homatic/testing";

const at = (seconds: number) => new Date(mock.NOW + seconds * 1000).toISOString();
export const entities = () => ({
  ...mock.entities(
    mock.sensor("sensor.power", 523, { unit: "W", device_class: "power" }),
    mock.sensor("sensor.voltage", 231.4, { unit: "V", device_class: "voltage" }),
    mock.sensor("sensor.room_temp", 21.3, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.target_temp", 24, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.wind_dir", 225, { unit: "°" }),
    mock.sensor("sensor.max_number", 40),
    mock.sensor("sensor.humidity", 48, { unit: "%", device_class: "humidity" }),
  ),
  "timer.kettle": { state: "active", attributes: { friendly_name: "Kettle", duration: "0:03:00", finishes_at: at(90), remaining: "0:01:30" } },
  "sensor.next_alarm": { state: at(3725), attributes: { friendly_name: "Next alarm", device_class: "timestamp" } },
  "sensor.cook_time": { state: "90", attributes: { friendly_name: "Cook time", device_class: "duration", unit_of_measurement: "min" } },
  "sensor.attr": { state: "on", attributes: { friendly_name: "Attr", level: 65.5, unit_of_measurement: "kW" } },
});
export const simple = { type: "custom:modern-circular-gauge", entity: "sensor.power", max: 1000 };
export const segments = [
  { from: 0, color: [11, 182, 239] },
  { from: 300, color: "#2bff00" },
  { from: 600, color: "orange" },
  { from: 800, color: "var(--error-color)" },
];
