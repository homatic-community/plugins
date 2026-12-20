// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { VACUUM, calibrationPoints, config, entities, pointsMode, roomsMode, tapOf, xiaomiMap, zonesMode } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const fake = () => ({ xiaomi_map: xiaomiMap() });
const map = (r: Rendered) => r.find("Pressable", (n) => n.props.accessibilityLabel === "Vacuum map");
const chip = (label: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label)); };

export default defineStories([
  { name: "Default (zone cleanup, pin & go)", config, entities: entities(), integrations: fake(), locale: en },
  { name: "Hungarian", config, entities: entities(), integrations: fake(), locale: { language: "hu", uses24h: true } },
  { name: "Zone drawn, 2 repeats", config, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.drag(map(r), [tapOf(21500, 29500), tapOf(24500, 27500)]); await r.drag(map(r), [tapOf(26500, 25000), tapOf(30000, 22500)]); await chip("×1")(r); } },
  { name: "Pin & Go point", config, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await chip("Pin & Go")(r); await r.tapAt(map(r), ...tapOf(27500, 23500)); } },
  { name: "Rooms (predefined outlines, icons, labels)", config: { ...config, title: "Roborock", map_modes: [roomsMode, { template: "vacuum_clean_zone" }] }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.tapAt(map(r), ...tapOf(28250, 23000)); } },
  { name: "Rooms from the camera", config: { ...config, map_modes: [{ template: "vacuum_clean_segment" }] }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.tapAt(map(r), ...tapOf(28000, 28000)); } },
  { name: "Predefined zones", config: { ...config, map_modes: [zonesMode] }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.tapAt(map(r), ...tapOf(27100, 23100)); } },
  { name: "Predefined points", config: { ...config, map_modes: [pointsMode] }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await r.tapAt(map(r), ...tapOf(29500, 29000)); } },
  { name: "Custom mode: path", config: { ...config, map_modes: [{ name: "Path", icon: "mdi:map-marker-path", selection_type: "MANUAL_PATH", service_call_schema: { service: "script.vacuum_follow_path", service_data: { path: "[[selection]]", entity_id: "[[entity_id]]" } } }] }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { for (const p of [[22000, 23000], [25000, 23000], [25000, 26000], [28500, 26500]] as const) await r.tapAt(map(r), ...tapOf(p[0], p[1])); } },
  { name: "Dreame platform", config: { ...config, vacuum_platform: "Tasshack/dreame-vacuum" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Roborock (humbertogontijo) platform", config: { ...config, vacuum_platform: "humbertogontijo/homeassistant-roborock", map_modes: [roomsMode, { template: "vacuum_clean_zone" }] }, entities: entities(), integrations: fake(), locale: en },
  { name: "Unsupported platform", config: { ...config, vacuum_platform: "Hypfer/Valetudo" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Cleaning", config, entities: entities({ activity: "cleaning" }), integrations: fake(), locale: en },
  { name: "Presets with activate", config: { ...config, preset_name: "Ground floor", activate: { service: "select.select_option", service_data: { entity_id: "select.map", option: "Ground" } }, additional_presets: [{ ...config, preset_name: "Upstairs", map_modes: [roomsMode] }] }, entities: entities({ extra: { "select.map": { state: "Ground", attributes: { options: ["Ground", "Upstairs"] } } } }), integrations: fake(), locale: en },
  { name: "Icons, menu and tiles", config: { ...config, append_icons: true, append_tiles: true, icons: [
      { icon: "mdi:water", tooltip: "Mop", tap_action: { action: "call-service", service: "select.select_option", service_data: { entity_id: "select.mop", option: "high" } }, order: -1 },
      { type: "menu", menu_id: "water", icon: "mdi:water", tooltip: "Water", entity: "select.mop", available_values_attribute: "options", icon_mapping: { low: "mdi:water-minus", high: "mdi:water-plus" }, tap_action: { action: "call-service", service: "select.select_option", service_data: { option: "[[value]]", entity_id: "[[entity_id]]" } } },
    ], tiles: [{ label: "Filter", entity: VACUUM, attribute: "filter_left", multiplier: 60, unit: "min", icon: "mdi:air-filter" }] },
    entities: entities({ extra: { "select.mop": { state: "low", attributes: { options: ["low", "high"] } } } }), integrations: fake(), locale: en },
  { name: "Calibration points and /local/ image", config: { ...config, map_source: { image: "/local/vacuum/map.png", image_size: [600, 500] }, calibration_source: { calibration_points: calibrationPoints }, map_modes: [roomsMode] }, entities: entities(), locale: en },
  { name: "Service error", config, entities: entities(), integrations: fake(), locale: en, serviceError: "EFAILED", play: chip("Locate") },
  { name: "Camera not available", config, entities: entities({ camera: false }), integrations: fake(), locale: en },
  { name: "Calibration missing", config, entities: entities(), integrations: { xiaomi_map: xiaomiMap({ noCalibration: true }) }, locale: en },
  { name: "Image size unknown", config, entities: entities(), integrations: { xiaomi_map: xiaomiMap({ noSize: true }) }, locale: en },
  { name: "Integration unavailable", config, entities: entities(), locale: en },
  { name: "Vacuum unavailable", config, entities: entities({ unavailable: true }), integrations: fake(), locale: en },
  { name: "No map source", config: { type: "custom:xiaomi-vacuum-map-card", entity: VACUUM }, entities: entities(), locale: en },
  { name: "Missing entity option", config: { type: "custom:xiaomi-vacuum-map-card" }, entities: {}, locale: en },
  { name: "Entity not found", config: { ...config, entity: "vacuum.none" }, entities: {}, integrations: fake(), locale: en },
]);
