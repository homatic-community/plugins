import { mock } from "@homatic/testing";

export const ents = (o: { off?: boolean; heating?: boolean; unavailable?: boolean; helperMode?: string } = {}) => mock.entities(
  o.unavailable ? mock.climate("climate.bath", { unavailable: true }) : mock.climate("climate.bath", {
    hvac_mode: o.off ? "off" : "heat", hvac_modes: ["off", "heat", "auto"], current_temperature: 20.5, temperature: o.off ? 20 : 22, hvac_action: o.heating ? "heating" : o.off ? "off" : "idle",
    attributes: { min_temp: 10, max_temp: 28, target_temp_step: 0.5 },
  }),
  mock.sensor("sensor.bath_temp", 19.8, { unit: "°C", device_class: "temperature" }),
  mock.sensor("input_number.bath_target", 21, { unit: "°C" }),
  mock.binarySensor("binary_sensor.bath_heating", !!o.heating),
  mock.switch("switch.bath_heater", false),
  { entity_id: "input_select.bath_mode", state: o.helperMode ?? "AUTO", attributes: { options: ["OFF", "AUTO", "MANUAL"] }, last_changed: "", last_updated: "" } as never,
  mock.switch("input_boolean.bath_manual", false),
);
export const minimal = { type: "custom:frankys-stuff-climate-card", name: "Bathroom", profile: "thermostat", display_entity: "climate.bath" };
