import { mock } from "@homatic/testing";

export const ents = () => ({
  ...mock.entities(
    mock.sensor("sensor.living_temp", 21.5, { unit: "°C", device_class: "temperature", name: "Living room" }),
    mock.sensor("sensor.outdoor_temp", 8.2, { unit: "°C", device_class: "temperature", name: "Outdoor" }),
    mock.sensor("sensor.humidity", 48, { unit: "%", device_class: "humidity", name: "Humidity" }),
    mock.sensor("sensor.power", 1450, { unit: "W", device_class: "power", name: "Power" }),
    mock.sensor("sensor.solar", 3200, { unit: "W", device_class: "power", name: "Solar" }),
    mock.sensor("sensor.energy_daily", 12.4, { unit: "kWh", device_class: "energy", name: "Energy" }),
    mock.sensor("sensor.price", 0.31, { unit: "€/kWh", name: "Price" }),
    mock.sensor("sensor.battery_level", 74, { unit: "%", device_class: "battery", name: "Phone battery" }),
    mock.binarySensor("binary_sensor.door", true, { name: "Door" }),
    mock.sensor("sensor.broken", "unavailable"),
  ),
  "sensor.tv_activity": { state: "Netflix", attributes: { friendly_name: "TV activity" } },
  "sensor.setpoint": { state: "22", attributes: { friendly_name: "Setpoint", unit_of_measurement: "°C" } },
});
