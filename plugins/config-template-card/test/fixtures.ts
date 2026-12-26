import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.bed_light"),
    mock.climate("climate.ecobee", { current_temperature: 23.4 }),
    mock.sensor("sensor.battery_a", 12, { unit: "%", device_class: "battery" }),
    mock.sensor("sensor.battery_b", 80, { unit: "%", device_class: "battery" }),
    mock.binarySensor("binary_sensor.front_door", true, { device_class: "door" }),
  ),
  "cover.garage_door": { state: "open", attributes: { device_class: "garage", friendly_name: "Garage" } },
  "alarm_control_panel.alarm": { state: "armed_home", attributes: { friendly_name: "Alarm" } },
};
