// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { calibrate } from "./src/map.ts";
import { VACUUM, calibrationPoints, config, dreameMap, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const fake = () => ({ dreame_map: dreameMap() });
const map = (r: Rendered) => r.find("Pressable", (n) => n.props.accessibilityLabel === "Vacuum map");
const at = (x: number, y: number) => { const m = calibrate(calibrationPoints)!.toMap({ x, y }); return [m.x / 570, m.y / 510] as const; };

export default defineStories([
  { name: "Docked", config, entities: entities(), integrations: fake(), locale: en },
  { name: "Docked, Hungarian", config, entities: entities(), integrations: fake(), locale: { language: "hu", uses24h: true } },
  { name: "All overlays", config: { ...config, map_overlays: ["room_labels", "vacuum", "charger"] }, entities: entities(), integrations: fake(), locale: en },
  { name: "Room labels scaled", config: { ...config, map_overlays: ["room_labels"], room_label_scale: 0.7 }, entities: entities(), integrations: fake(), locale: en },
  { name: "Rooms selected on the map", config: { ...config, default_mode: "room" }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.tapAt(map(r), ...at(3250, -750)); await r.tapAt(map(r), ...at(-1000, 2750)); } },
  { name: "Room list", config: { ...config, default_mode: "room", default_room_view: "list", room_names: { 2: "Kitchenette" } }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Bedroom")); } },
  { name: "Zones drawn", config: { ...config, default_mode: "zone" }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.drag(map(r), [[0.1, 0.1], [0.3, 0.3]]); await r.drag(map(r), [[0.6, 0.55], [0.85, 0.8]]); } },
  { name: "Cleaning", config: { ...config, map_overlays: ["vacuum", "charger"] }, entities: entities({ activity: "cleaning" }), integrations: fake(), locale: en },
  { name: "Paused, stop and dock", config: { ...config, buttons: [{ type: "stop", action: "stop_and_dock" }] }, entities: entities({ activity: "paused" }), integrations: fake(), locale: en },
  { name: "Map height capped", config: { ...config, map_height: 200, title: "Downstairs" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Service error", config, entities: entities(), integrations: fake(), locale: en, serviceError: "EFAILED",
    play: async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Clean all")); } },
  { name: "No map_entity", config: { type: "custom:dreame-vacuum-map-card", entity: VACUUM, default_mode: "room" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Camera not available", config, entities: entities({ camera: false }), integrations: fake(), locale: en },
  { name: "Calibration missing", config: { ...config, default_mode: "room" }, entities: entities(), integrations: { dreame_map: dreameMap({ noCalibration: true }) }, locale: en },
  { name: "Image size unknown", config, entities: entities(), integrations: { dreame_map: dreameMap({ noSize: true }) }, locale: en },
  { name: "Integration unavailable", config, entities: entities(), locale: en },
  { name: "Vacuum unavailable", config, entities: entities({ unavailable: true }), integrations: fake(), locale: en },
  { name: "Missing entity option", config: { type: "custom:dreame-vacuum-map-card" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { ...config, entity: "light.kitchen" }, entities: {}, locale: en },
  { name: "Entity not found", config: { ...config, entity: "vacuum.none" }, entities: {}, integrations: fake(), locale: en },
]);
