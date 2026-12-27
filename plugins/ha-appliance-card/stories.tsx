// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, fridge, others, plug, washer, washerCfg } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });
const plugCfg = { appliance_type: "washer", name: "Washing machine", state_entity: "switch.washer_plug", power_entity: "sensor.washer_plug_power", toggle_entity: "switch.washer_plug", energy_entity: "sensor.washer_plug_energy", energy_price: "input_number.electricity_price" };

export default defineStories([
  s("Washer running (Home Connect)", { ...washerCfg, illustration_backdrop: "state" }, washer()),
  s("Washer idle, start button", washerCfg, washer("BSH.Common.EnumType.OperationState.Ready")),
  s("Washer paused with alert, Hungarian", washerCfg, washer("BSH.Common.EnumType.OperationState.Pause", { "binary_sensor.washer_i_dos_1_fill_level_poor": { state: "on", attributes: {} } }), { locale: { language: "hu", uses24h: true } }),
  s("Washer finished (done_alert)", { ...washerCfg, done_alert: true }, washer("BSH.Common.EnumType.OperationState.Finished")),
  s("Controls: confirm", { ...washerCfg, controls_activation: "confirm" }, washer()),
  s("Controls always", { ...washerCfg, controls_always: true }, washer()),
  s("Smart plug: spinning", plugCfg, plug(450)),
  s("Smart plug: off", plugCfg, plug(0, "off")),
  s("Lines as tiles", { ...washerCfg, lines_layout: "tiles" }, washer()),
  s("Lines in columns", { ...washerCfg, lines_layout: "columns" }, washer()),
  s("Compact: side", { ...washerCfg, compact: "side" }, washer()),
  s("Compact: no drawing", { ...washerCfg, compact: true }, washer()),
  s("Fridge with door open and corner switch", { appliance_type: "fridge", name: "Fridge", state_entity: "sensor.fridge_temperature", fridge_temperature_entity: "sensor.fridge_temperature", freezer_temperature_entity: "sensor.freezer_temperature", door_entity: "binary_sensor.fridge_door", corner_entities: ["switch.fridge_super_cool"] }, fridge()),
  s("Oven preheating", { state_entity: "sensor.oven_state", current_temperature_entity: "sensor.oven_current_temperature", target_temperature_entity: "number.oven_setpoint", illustration_backdrop: "neutral" }, others()),
  s("Dishwasher delayed start", { state_entity: "sensor.dishwasher_status", delay_entity: "sensor.dishwasher_start_in" }, others()),
  s("Dryer finished", { state_entity: "sensor.dryer_status" }, others()),
  s("Thermostat heating", { state_entity: "climate.living_room", current_temperature_entity: "sensor.living_room_temperature" }, others()),
  s("Robot vacuum cleaning", { state_entity: "vacuum.roborock", battery_entity: "sensor.roborock_battery", start_entity: "vacuum.roborock", pause_entity: "vacuum.roborock", stop_entity: "vacuum.roborock" }, others()),
  s("3D printer error", { appliance_type: "printer_3d", state_entity: "sensor.printer_state", alerts_entities: ["sensor.printer_print_error"] }, others()),
  s("Lamp, show_state_duration", { appliance_type: "lamp", state_entity: "light.reading_lamp", toggle_entity: "light.reading_lamp", show_state_duration: true, illustration_size: 0.7 }, others()),
  s("Info entities", { ...washerCfg, info_entities: [{ entity: "sensor.washer_energy", label: "This cycle", icon: "mdi:lightning-bolt" }, { entity: "switch.washer_power", label: "Power" }] }, washer()),
  s("Unavailable", washerCfg, {}),
  s("Missing state_entity", {}, {}),
  s("Narrow card", washerCfg, washer(), { layout: { width: 180 } }),
]);
