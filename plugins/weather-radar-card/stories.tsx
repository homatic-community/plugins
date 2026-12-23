// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const tap = (label: string) => async (r: Rendered) => { await r.press(r.find("Button", (n) => n.children.some((c) => c.props.value === label))); };

export default defineStories([
  { name: "Default (home, RainViewer, colour bar)", config, entities: entities(), locale: en },
  { name: "Title, zoom 9, dark map, playback, zoom buttons", config: { ...config, card_title: "Rain radar", zoom_level: 9, map_style: "Dark", show_playback: true, show_zoom: true, show_scale: true }, entities: entities(), locale: en },
  { name: "Satellite, range rings, square map", config: { ...config, map_style: "Satellite", show_range: true, square_map: true }, entities: entities(), locale: en },
  { name: "Static map, 2 h history, slow frames, start paused", config: { ...config, static_map: true, past_minutes: 120, frame_delay: 1000, restart_delay: 3000, start_paused: true, radar_opacity: 0.6 }, entities: entities(), locale: en },
  { name: "Centre on coordinates, no colour bar, no timeline", config: { ...config, center_latitude: 51.5, center_longitude: -0.12, zoom_level: 6, show_color_bar: false, show_progress_bar: false }, entities: entities(), locale: en },
  { name: "Markers: home, person, tracker, zone", config: { ...config, markers: [{ entity: "zone.home" }, { entity: "person.anna", icon: "entity_picture" }, { entity: "device_tracker.van", icon: "mdi:car", color: "orange" }, { entity: "zone.office" }] }, entities: entities({ away: true }), locale: en },
  { name: "Track a person", config: { ...config, markers: [{ entity: "person.anna", track: "entity" }, { entity: "zone.home" }] }, entities: entities({ away: true }), locale: en },
  { name: "No markers", config: { ...config, markers: [] }, entities: entities(), locale: en },
  { name: "Legacy single marker", config: { ...config, show_marker: true, marker_latitude: 47.1, marker_longitude: 18.9 }, entities: entities(), locale: en },
  { name: "Snow, 300 px", config: { ...config, show_snow: true, height: "300px" }, entities: entities(), locale: en },
  { name: "View presets", config: { ...config, presets: [{ name: "Lake Balaton", latitude: 46.85, longitude: 17.7, zoom: 9 }, { name: "Country", latitude: 47.16, longitude: 19.5, zoom: 6 }] }, entities: entities(), locale: en, play: tap("Lake Balaton") },
  { name: "Legacy colour scheme (RainViewer-TITAN)", config: { ...config, data_source: "RainViewer-TITAN" }, entities: entities(), locale: en },
  { name: "NOAA source falls back", config: { ...config, data_source: "NOAA", show_alerts: true, show_lightning: true }, entities: entities(), locale: en },
  { name: "Hungarian", config: { ...config, card_title: "Radar", show_snow: true }, entities: entities(), locale: { language: "hu", uses24h: true } },
]);
