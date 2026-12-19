import { mock } from "@homatic/testing";

export const config = { type: "custom:vacuum-card", entity: "vacuum.robot", battery_entity: "sensor.robot_battery" };

export const entities = (o: Parameters<typeof mock.vacuum>[1] = {}) => mock.entities(
  mock.vacuum("vacuum.robot", { name: "Robot", ...o, attributes: { cleaned_area: 23, cleaning_time: 14, filter_left: 120, ...(o.attributes ?? {}) } }),
  mock.battery("sensor.robot_battery", 64, { name: "Robot battery" }),
  mock.sensor("sensor.main_brush", 7200, { name: "Main brush" }),
  mock.switch("switch.other", true),
);

export const templates = (t: string, v: Record<string, unknown>) => (t.includes("/ 3600") ? String(Math.round((Number(v.value) / 3600) * 10) / 10) : undefined);
