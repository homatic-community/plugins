import type { HassEntity, JSONValue } from "@homatic/sdk";
import type { MockIntegration } from "@homatic/testing";

export const DOOR = "camera.front_door";
export const GARDEN = "camera.garden";
export const GARAGE = "camera.garage";
export const PERSON = "binary_sensor.front_door_person";
// MOCK_NOW is 2026-12-17 12:00 UTC; events from that morning.
const T0 = Date.UTC(2026, 11, 17, 11, 0) / 1000;

export const entities = (o: { person?: boolean; doorGone?: boolean } = {}): Record<string, Partial<HassEntity>> => ({
  [DOOR]: o.doorGone ? { state: "unavailable", attributes: { friendly_name: "Front door" } } : { state: "streaming", attributes: { friendly_name: "Front door", camera_name: "front_door", client_id: "frigate", entity_picture: "/api/camera_proxy/camera.front_door?token=x" } },
  [GARDEN]: { state: "streaming", attributes: { friendly_name: "Garden", camera_name: "garden", client_id: "frigate" } },
  [GARAGE]: { state: "idle", attributes: { friendly_name: "Garage" } },
  [PERSON]: { state: o.person ? "on" : "off", attributes: { friendly_name: "Front door person", device_class: "occupancy" } },
  "light.porch": { state: "on", attributes: { friendly_name: "Porch light" } },
  "sensor.porch_temperature": { state: "3.5", attributes: { friendly_name: "Porch temperature", unit_of_measurement: "°C" } },
});

export const event = (id: string, camera: string, label: string, minutes: number, o: Record<string, JSONValue> = {}): Record<string, JSONValue> => ({
  id, camera, label, sub_label: null, zones: ["porch"], start_time: T0 + minutes * 60, end_time: T0 + minutes * 60 + 25,
  has_clip: true, has_snapshot: true, retain_indefinitely: false, data: { top_score: 0.87 }, ...o,
});
export const EVENTS = [
  event("1734430000.1-a1", "front_door", "person", 50, { sub_label: ["Anna", 0.9] }),
  event("1734429000.2-b2", "front_door", "car", 35, { has_clip: false }),
  event("1734428000.3-c3", "front_door", "dog", 20, { retain_indefinitely: true }),
  event("1734427000.4-d4", "front_door", "person", 5),
  event("1734426000.5-e5", "garden", "cat", 40),
];

export interface Fake extends MockIntegration { sent: Record<string, JSONValue>[] }
export function frigate(o: { events?: Record<string, JSONValue>[]; fail?: boolean; presets?: string[] } = {}): Fake {
  const evs = (o.events ?? EVENTS).map((e) => ({ ...e }));
  const sent: Record<string, JSONValue>[] = [];
  return {
    sent,
    ws(m): JSONValue {
      sent.push(m);
      if (o.fail) throw new Error("frigate unavailable");
      if (m.type === "frigate/events/get") {
        const cams = (m.cameras as string[] | undefined) ?? [];
        return evs.filter((e) => cams.includes(String(e.camera)) && (m.has_clip !== true || e.has_clip) && (m.has_snapshot !== true || e.has_snapshot)
          && (!Array.isArray(m.labels) || (m.labels as string[]).includes(String(e.label)))).slice(0, Number(m.limit ?? 50));
      }
      if (m.type === "frigate/event/retain") {
        const e = evs.find((x) => x.id === m.event_id);
        if (e) e.retain_indefinitely = m.retain === true;
        return { success: true };
      }
      if (m.type === "frigate/ptz/info") return m.camera === "front_door" ? { name: m.camera, features: ["pt", "zoom"], presets: o.presets ?? ["driveway", "porch"] } : { name: m.camera, features: [], presets: [] };
      throw new Error(`unexpected ${String(m.type)}`);
    },
  };
}

export const config = {
  type: "custom:advanced-camera-card",
  cameras: [
    { camera_entity: DOOR, triggers: { entities: [PERSON] } },
    { camera_entity: GARDEN },
    { camera_entity: GARAGE, live_provider: "image", title: "Garage (snapshots)" },
  ],
} as Record<string, JSONValue>;
