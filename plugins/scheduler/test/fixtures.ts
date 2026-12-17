// The Scheduler integration and the entities it acts on, as the Fűtés dashboard has them; shared by the tests and
// stories.tsx.
import type { JSONValue } from "@homatic/sdk";
import type { Schedule } from "../src/model.ts";

export const slot = (start: string, stop: string, service: string, entity_id: string, service_data: Record<string, JSONValue>, conditions: JSONValue[] = []) =>
  ({ start, stop, actions: [{ service, entity_id, service_data }], conditions, condition_type: conditions.length ? "and" : null, track_conditions: false });

export const auto = [{ entity_id: "input_select.house_operation_mode", attribute: "state", value: "Auto", match_type: "is" }];
export const base = { enabled: true, weekdays: ["daily"], repeat_type: "repeat", start_date: null, end_date: null, tags: [], next_entries: [], timestamps: [] };

export function schedules(): Schedule[] {
  return [
    { ...base, schedule_id: "9bd0da", entity_id: "switch.schedule_9bd0da", name: "Háló schedule", timeslots: [
      slot("00:00:00", "06:00:00", "number.set_value", "number.halo_comfort", { value: 21.5 }),
      slot("06:00:00", "19:00:00", "number.set_value", "number.halo_comfort", { value: 22 }),
      slot("19:00:00", "00:00:00", "number.set_value", "number.halo_comfort", { value: 21.5 }),
    ] },
    { ...base, schedule_id: "f9dc3e", entity_id: "switch.schedule_dhw_circulation", name: "DHW Circulation schedule", enabled: false, timeslots: [
      slot("00:00:00", "07:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "away" }, auto),
      slot("07:00:00", "09:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "home" }, auto),
      slot("09:00:00", "00:00:00", "climate.set_preset_mode", "climate.dhw_circulation", { preset_mode: "away" }, auto),
    ] },
    { ...base, schedule_id: "0e7f12", entity_id: "switch.schedule_0e7f12", name: "DHW schedule", weekdays: ["mon", "tue", "wed", "thu", "fri"], start_date: "2026-12-01", timeslots: [
      slot("00:00:00", "07:00:00", "climate.set_temperature", "climate.hmv", { temperature: 42 }),
      slot("07:00:00", "00:00:00", "climate.set_temperature", "climate.hmv", { temperature: 47 }),
    ] },
  ] as unknown as Schedule[];
}

export const entities = {
  "switch.schedule_9bd0da": { state: "on", attributes: { friendly_name: "Scheduler Háló schedule", icon: "mdi:calendar-clock" } },
  "switch.schedule_dhw_circulation": { state: "off", attributes: { friendly_name: "Scheduler DHW Circulation" } },
  "switch.schedule_0e7f12": { state: "on", attributes: {} },
  "number.halo_comfort": { state: "22", attributes: { friendly_name: "Háló Comfort", min: 7, max: 26, step: 0.5, unit_of_measurement: "°C" } },
  "climate.dhw_circulation": { state: "heat", attributes: { friendly_name: "Circulation", preset_modes: ["none", "away", "home", "activity"] } },
  "climate.hmv": { state: "heat", attributes: { friendly_name: "HMV", min_temp: 40, max_temp: 60, target_temp_step: 1, temperature_unit: "°C" } },
  "input_select.house_operation_mode": { state: "Auto", attributes: { options: ["Auto", "Away"] } },
};

export const config = {
  type: "custom:scheduler-card", title: "",
  include: ["number.halo_comfort", "climate.dhw_circulation", "climate.hmv", "input_select.house_operation_mode"],
  sort_by: ["state", "title"], display_options: { primary_info: "default", secondary_info: ["days"] },
};

export function scheduler(list = schedules()) {
  const edits: Record<string, JSONValue>[] = [];
  let fetches = 0;
  return {
    edits,
    get fetches() { return fetches; },
    list,
    ws: (m: Record<string, JSONValue>) => {
      if (m.type !== "scheduler") throw new Error("unknown");
      fetches++;
      return JSON.parse(JSON.stringify(list)) as JSONValue;
    },
    rest: (_method: string, path: string, body: Record<string, JSONValue>) => {
      if (path !== "scheduler/edit") throw new Error("unknown");
      edits.push(body);
      return { success: true };
    },
  };
}
