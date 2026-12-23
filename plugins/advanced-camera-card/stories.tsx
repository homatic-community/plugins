// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { DOOR, GARDEN, PERSON, config, entities, frigate } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const fake = () => ({ frigate: frigate() });
const tap = (label: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label)); };
// Event labels end with the local time, so the viewer stories match on the start.
const tapStarts = (prefix: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith(prefix))); };
const seq = (...steps: ((r: Rendered) => Promise<void>)[]) => async (r: Rendered) => { for (const st of steps) await st(r); };
const single = { type: "custom:advanced-camera-card", cameras: [{ camera_entity: DOOR }] };

export default defineStories([
  { name: "Live, hidden menu (default)", config, entities: entities(), integrations: fake(), locale: en },
  { name: "Menu opened", config, entities: entities(), integrations: fake(), locale: en, play: tap("Menu") },
  { name: "Overlay menu at the bottom, right aligned", config: { ...config, menu: { style: "overlay", position: "bottom", alignment: "right", buttons: { image: { enabled: true }, ptz_controls: { enabled: true } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Outside menu, left", config: { ...config, menu: { style: "outside", position: "left" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "No menu, no chevrons, no title", config: { ...config, menu: { style: "none" }, live: { controls: { next_previous: { style: "none" }, title: { mode: "none" } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Next camera (chevron)", config, entities: entities(), integrations: fake(), locale: en, play: tap("Next") },
  { name: "Snapshot camera (live_provider: image)", config, entities: entities(), integrations: fake(), locale: en, play: seq(tap("Previous")) },
  { name: "Camera picker", config: { ...config, menu: { style: "overlay" } }, entities: entities(), integrations: fake(), locale: en, play: tap("Cameras") },
  { name: "Grid of cameras", config: { ...config, live: { display: { mode: "grid" } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Grid, 3 columns, trigger status", config: { ...config, view: { triggers: { show_trigger_status: true } }, live: { display: { mode: "grid", grid_columns: 3 } } }, entities: entities({ person: true }), integrations: fake(), locale: en },
  { name: "Triggered camera selected", config: { ...config, view: { triggers: { show_trigger_status: true, actions: { trigger: "live" } } } }, entities: entities(), integrations: fake(), locale: en,
    play: async (r: Rendered) => { await tap("Next")(r); await r.setEntity(PERSON, { state: "on" }); await r.settle(); } },
  { name: "PTZ (Frigate) with presets", config: single, entities: entities(), integrations: fake(), locale: en },
  { name: "PTZ from config, top left, vertical", config: { type: "custom:advanced-camera-card", live: { controls: { ptz: { position: "top-left", orientation: "vertical" } } }, cameras: [{ camera_entity: DOOR, ptz: {
      actions_left: { action: "perform-action", perform_action: "onvif.ptz", data: { entity_id: DOOR, pan: "LEFT" } },
      actions_right: { action: "perform-action", perform_action: "onvif.ptz", data: { entity_id: DOOR, pan: "RIGHT" } },
      actions_home: { action: "perform-action", perform_action: "onvif.ptz", data: { entity_id: DOOR, preset: "1" } },
      presets: { gate: { action: "perform-action", perform_action: "onvif.ptz", data: { entity_id: DOOR, preset: "2" } } } } }] },
    entities: entities(), locale: en },
  { name: "PTZ off", config: { ...single, live: { controls: { ptz: { mode: "off" } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Live with thumbnails below", config: { ...single, live: { controls: { thumbnails: { mode: "below", size: 90 }, ptz: { mode: "off" } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Live with thumbnails right", config: { ...single, live: { controls: { thumbnails: { mode: "right", size: 80, events_media_type: "snapshots" }, ptz: { mode: "off" } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Clips gallery", config: { ...config, view: { default: "clips" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Snapshots gallery", config: { ...config, view: { default: "snapshots" }, menu: { style: "none" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Clip viewer", config: { ...config, view: { default: "clips" } }, entities: entities(), integrations: fake(), locale: en, play: tapStarts("Person: Anna,") },
  { name: "Snapshot viewer, favourited", config: { ...config, view: { default: "snapshots" } }, entities: entities(), integrations: fake(), locale: en,
    play: seq(tapStarts("Car,"), tap("Add to favourites")) },
  { name: "Latest clip (view.default: clip)", config: { ...config, view: { default: "clip" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "No events", config: { ...config, view: { default: "clips" } }, entities: entities(), integrations: { frigate: frigate({ events: [] }) }, locale: en },
  { name: "Frigate unavailable", config: { ...config, view: { default: "clips" } }, entities: entities(), integrations: { frigate: frigate({ fail: true }) }, locale: en },
  { name: "Not a Frigate camera", config: { type: "custom:advanced-camera-card", cameras: [{ camera_entity: "camera.garage" }], view: { default: "clips" } }, entities: entities(), locale: en },
  { name: "Image view (camera snapshot)", config: { ...config, view: { default: "image" }, image: { mode: "camera", refresh_seconds: 10 } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Image view (/local/ url)", config: { ...config, view: { default: "image" }, image: { mode: "url", url: "/local/cctv/offline.png" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Elements: menu icons and picture elements", config: { ...single, live: { controls: { ptz: { mode: "off" } } }, menu: { style: "overlay" }, elements: [
      { type: "custom:advanced-camera-card-menu-state-icon", entity: "light.porch", title: "Porch light" },
      { type: "custom:advanced-camera-card-menu-icon", icon: "mdi:bell", title: "Ring", tap_action: { action: "fire-dom-event", advanced_camera_card_action: "camera_select", camera: GARDEN } },
      { type: "state-label", entity: "sensor.porch_temperature", style: { left: "85%", top: "12%" } },
      { type: "state-icon", entity: "light.porch", style: { left: "10%", top: "85%" } },
      { type: "custom:advanced-camera-card-conditional", conditions: [{ condition: "view", views: ["live"] }], elements: [{ type: "icon", icon: "mdi:record-rec", style: { left: "50%", top: "10%" } }] },
    ] }, entities: entities(), integrations: fake(), locale: en },
  { name: "4:3 aspect ratio, contain", config: { ...single, dimensions: { aspect_ratio: "4:3", layout: { fit: "contain" } }, live: { controls: { ptz: { mode: "off" } } } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Full screen sheet", config: { ...single, menu: { style: "overlay" }, live: { controls: { ptz: { mode: "off" } } } }, entities: entities(), integrations: fake(), locale: en, play: tap("Full screen") },
  { name: "Old name custom:frigate-card", config: { ...config, type: "custom:frigate-card" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Hungarian", config: { ...config, menu: { style: "overlay" } }, entities: entities(), integrations: fake(), locale: { language: "hu", uses24h: true } },
  { name: "Camera unavailable", config: single, entities: entities({ doorGone: true }), integrations: fake(), locale: en },
  { name: "No cameras", config: { type: "custom:advanced-camera-card" }, entities: {}, locale: en },
]);
