// A made-up flat for Xiaomi Cloud Map Extractor: vacuum coordinates in mm (around 25500), a 600 × 500 px map,
// 20 mm per pixel, y flipped.
import { mock } from "@homatic/testing";
import { HomaticError, type JSONValue } from "@homatic/sdk";

export const VACUUM = "vacuum.roborock_s5";
export const CAMERA = "camera.xiaomi_cloud_map_extractor";
export const IMAGE = { width: 600, height: 500 };

export const calibrationPoints = [
  { vacuum: { x: 25500, y: 25500 }, map: { x: 275, y: 275 } },
  { vacuum: { x: 26500, y: 25500 }, map: { x: 325, y: 275 } },
  { vacuum: { x: 25500, y: 26500 }, map: { x: 275, y: 225 } },
];
/** Vacuum → map pixels, the inverse of nothing: for tests and stories. */
export const toMap = (x: number, y: number) => ({ x: (x - 20000) / 20, y: (31000 - y) / 20 });
/** Vacuum → 0–1 of the map (for `tapAt`). */
export const tapOf = (x: number, y: number) => { const m = toMap(x, y); return [m.x / IMAGE.width, m.y / IMAGE.height] as const; };

export const cameraRooms: Record<string, Record<string, JSONValue>> = {
  16: { name: "Living room", x0: 21000, y0: 22000, x1: 26000, y1: 27000 },
  17: { name: "Kitchen", x0: 26000, y0: 22000, x1: 30500, y1: 25500 },
  18: { name: "Bedroom", x0: 21000, y0: 27000, x1: 26000, y1: 30000 },
  19: { name: "Bathroom", x0: 26000, y0: 25500, x1: 30500, y1: 30000 },
};

export const config = { type: "custom:xiaomi-vacuum-map-card", entity: VACUUM, map_source: { camera: CAMERA }, calibration_source: { camera: true } };

export const roomsMode = {
  template: "vacuum_clean_segment",
  predefined_selections: [
    { id: 16, outline: [[21000, 22000], [26000, 22000], [26000, 27000], [21000, 27000]], label: { text: "Living room", x: 23500, y: 24500, offset_y: 18 }, icon: { name: "mdi:sofa", x: 23500, y: 24500 } },
    { id: 17, outline: [[26000, 22000], [30500, 22000], [30500, 25500], [26000, 25500]], label: { text: "Kitchen", x: 28250, y: 23750, offset_y: 18 }, icon: { name: "mdi:chef-hat", x: 28250, y: 23750 } },
    { id: 18, outline: [[21000, 27000], [26000, 27000], [26000, 30000], [21000, 30000]], label: { text: "Bedroom", x: 23500, y: 28500, offset_y: 18 }, icon: { name: "mdi:bed", x: 23500, y: 28500 } },
  ],
};
export const zonesMode = {
  template: "vacuum_clean_zone_predefined",
  predefined_selections: [
    { zones: [[26200, 22200, 28000, 24000]], label: { text: "Under the table", x: 27100, y: 23100, offset_y: 16 }, icon: { name: "mdi:table-furniture", x: 27100, y: 23100 } },
    { zones: [[21200, 27200, 23000, 28500], [23200, 27200, 25800, 28000]], label: { text: "Bed", x: 23500, y: 27800, offset_y: 16 }, icon: { name: "mdi:bed", x: 23500, y: 27800 } },
  ],
};
export const pointsMode = {
  template: "vacuum_goto_predefined",
  predefined_selections: [
    { position: [22000, 22800], label: { text: "Bin", x: 22000, y: 22800, offset_y: 16 } },
    { position: [29500, 29000], label: { text: "Sofa", x: 29500, y: 29000, offset_y: 16 } },
  ],
};

export function entities(o: { activity?: "cleaning" | "docked" | "idle" | "paused" | "returning" | "error"; unavailable?: boolean; camera?: boolean; extra?: Record<string, unknown> } = {}) {
  return {
    ...mock.entities(mock.vacuum(VACUUM, {
      name: "Roborock S5", activity: o.activity ?? "docked", battery: 92, unavailable: o.unavailable,
      fan_speed_list: ["Silent", "Standard", "Medium", "Turbo", "Gentle"], fan_speed: "Standard",
      attributes: { status: o.activity === "cleaning" ? "Zoned cleaning" : "Charging", sensor_dirty_left: 18, filter_left: 120, main_brush_left: 240, side_brush_left: 160, cleaning_count: 312 },
    })),
    ...(o.camera === false ? {} : {
      [CAMERA]: { state: "idle", attributes: { friendly_name: "Map", calibration_points: calibrationPoints, rooms: cameraRooms, image: { dimensions: IMAGE } } },
    }),
    ...(o.extra ?? {}),
  };
}

export interface Fake { requests: Record<string, JSONValue>[]; ws: (m: Record<string, JSONValue>) => JSONValue }
/** The app's `xiaomi_map` profile: calibration, rooms (a list) and image size of a camera named in the config. */
export function xiaomiMap(o: { noCalibration?: boolean; noSize?: boolean; fail?: boolean; noRooms?: boolean } = {}): Fake {
  const requests: Record<string, JSONValue>[] = [];
  return {
    requests,
    ws: (m) => {
      requests.push(m);
      if (o.fail) throw new HomaticError("EFAILED");
      if (m.type !== "xiaomi_map/calibration" || m.entity_id !== CAMERA) throw new HomaticError("EDENIED");
      return {
        calibration_points: o.noCalibration ? [] : calibrationPoints,
        ...(o.noRooms ? {} : { rooms: Object.entries(cameraRooms).map(([id, r]) => ({ id, ...r })) }),
        ...(o.noSize ? {} : { image: IMAGE }),
      };
    },
  };
}
