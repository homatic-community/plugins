import { mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";

export const config = { type: "custom:purifier-card", entity: "fan.purifier" };

/** A Xiaomi-style air purifier (no mock builder for fans). */
export const fan = (o: { state?: string; attributes?: Record<string, JSONValue> } = {}) => ({
  state: o.state ?? "on",
  attributes: {
    friendly_name: "Purifier", percentage: 50, percentage_step: 25, preset_mode: "Auto", preset_modes: ["Auto", "Silent", "Favorite"],
    aqi: 12, filter_life_remaining: 71, motor_speed: 1200, supported_features: 57, ...(o.attributes ?? {}),
  },
});

export const entities = (o: Parameters<typeof fan>[0] = {}) => ({
  "fan.purifier": fan(o),
  ...mock.entities(mock.sensor("sensor.purifier_aqi", 35, { unit: "µg/m³", name: "Purifier AQI" }), mock.sensor("sensor.filter_life", 7200, { name: "Filter life" }), mock.switch("switch.other", true)),
});

export const templates = (t: string, v: Record<string, unknown>) => (t.includes("/ 3600") ? String(Math.round((Number(v.value) / 3600) * 10) / 10) : undefined);
