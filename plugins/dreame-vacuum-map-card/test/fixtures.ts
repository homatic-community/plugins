// A made-up flat: four rooms, vacuum coordinates in mm, a 570 × 510 px map image (16.7 mm per pixel, y flipped).
import { mock } from "@homatic/testing";
import { HomaticError, type JSONValue } from "@homatic/sdk";

export const VACUUM = "vacuum.dreame_l10s";
export const CAMERA = "camera.dreame_l10s_map";

export const calibrationPoints = [
  { vacuum: { x: 0, y: 0 }, map: { x: 240, y: 300 } },
  { vacuum: { x: 1000, y: 0 }, map: { x: 300, y: 300 } },
  { vacuum: { x: 0, y: 1000 }, map: { x: 240, y: 240 } },
];
export const cameraRooms: Record<string, Record<string, JSONValue>> = {
  "1": { room_id: 1, name: "Living Room", icon: "mdi:sofa", x0: -3500, y0: -2500, x1: 1500, y1: 1500, x: -1000, y: -500 },
  "2": { room_id: 2, name: "Kitchen", icon: "mdi:chef-hat", x0: 1500, y0: -2500, x1: 5000, y1: 1000, x: 3250, y: -750 },
  "3": { room_id: 3, name: "Bedroom", icon: "mdi:bed", x0: -3500, y0: 1500, x1: 1500, y1: 4000, x: -1000, y: 2750 },
  "4": { room_id: 4, name: "Bathroom", icon: "mdi:shower", x0: 1500, y0: 1000, x1: 5000, y1: 4000, x: 3250, y: 2500 },
};
export const IMAGE = { width: 570, height: 510 };

export const config = { type: "custom:dreame-vacuum-map-card", entity: VACUUM, map_entity: CAMERA };

export function entities(o: { activity?: "cleaning" | "docked" | "idle" | "paused" | "returning" | "error"; unavailable?: boolean; camera?: boolean; cameraAttrs?: Record<string, JSONValue> } = {}) {
  return {
    ...mock.entities(mock.vacuum(VACUUM, {
      name: "Dreame L10s", activity: o.activity ?? "docked", battery: 87, unavailable: o.unavailable,
      fan_speed_list: ["Silent", "Standard", "Strong", "Turbo"], fan_speed: "Standard",
      attributes: {
        status: o.activity === "cleaning" ? "Room cleaning" : undefined as never,
        rooms: { "Ground floor": Object.values(cameraRooms).map((r) => ({ id: r.room_id!, name: r.name!, icon: r.icon! })) },
      },
    })),
    ...(o.camera === false ? {} : {
      [CAMERA]: { state: "idle", attributes: { friendly_name: "Dreame L10s map", calibration_points: calibrationPoints, rooms: cameraRooms, vacuum_position: { x: 200, y: 300, a: 90 }, charger_position: { x: -3000, y: -2000, a: 0 }, ...(o.cameraAttrs ?? {}) } },
    }),
  };
}

export interface Fake { requests: Record<string, JSONValue>[]; ws: (m: Record<string, JSONValue>) => JSONValue }
/** The app's `dreame_map` profile: the named camera's calibration, rooms (as a list) and image size. */
export function dreameMap(o: { noCalibration?: boolean; noSize?: boolean; fail?: boolean } = {}): Fake {
  const requests: Record<string, JSONValue>[] = [];
  return {
    requests,
    ws: (m) => {
      requests.push(m);
      if (o.fail) throw new HomaticError("EFAILED");
      if (m.type !== "dreame_map/calibration" || m.entity_id !== CAMERA) throw new HomaticError("EDENIED");
      return {
        calibration_points: o.noCalibration ? [] : calibrationPoints,
        rooms: Object.values(cameraRooms).map((r) => ({ id: String(r.room_id), name: r.name!, x0: r.x0!, y0: r.y0!, x1: r.x1!, y1: r.y1!, x: r.x!, y: r.y! })),
        ...(o.noSize ? {} : { image: IMAGE }),
      };
    },
  };
}
