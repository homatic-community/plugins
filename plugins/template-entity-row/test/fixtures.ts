import { mock } from "@homatic/testing";
import manifest from "../manifest.json" with { type: "json" };

export { manifest };
export const type = "custom:template-entity-row";

export const entities = mock.entities(
  mock.light("light.bed_light", { on: true, brightness: 180, name: "Bed light" }),
  mock.sensor("sensor.temp", 21.5, { unit: "°C", device_class: "temperature", name: "Living room" }),
  mock.sensor("sensor.time", "07:42", { name: "Time" }),
  mock.switch("input_boolean.car_home", true, { name: "Car home" }),
  mock.sensor("sensor.camera_snapshot", "idle", { name: "Doorbell", attributes: { entity_picture: "/api/image/doorbell.png" } }),
);

/** The original README's example rows. */
export const readme = {
  type,
  icon: "mdi:lamp",
  name: "The light is {{states('light.bed_light')}} but nobody's",
  state: "{% if is_state('input_boolean.car_home', 'on')%} home {% else %} away {% endif %}",
  secondary: "It's {{states('sensor.time')}}",
  active: "{{ is_state('light.bed_light', 'off') }}",
};
