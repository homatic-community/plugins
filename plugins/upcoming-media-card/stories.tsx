// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { config, data, sensor } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const base = { entities: sensor(), locale: en, now: Date.parse("2026-12-20T12:00:00Z") };

export default defineStories([
  { name: "Poster", config, ...base },
  { name: "Fanart", config: { ...config, image_style: "fanart", corner_radius: 12 }, ...base },
  { name: "Fanart transparency", config: { ...config, image_style: "fanart", enable_transparency: true, accent_color: "#2a4d8f" }, ...base },
  { name: "Rounded corners and max", config: { ...config, corner_radius: 12, max: 2 }, ...base },
  { name: "Custom lines, sizes and colours", config: { ...config, title_text: "$studio: $title", line1_text: "$number - $episode", line2_text: "$day $date $time", line3_text: "$genres", line4_text: "$empty", title_size: "medium", line_size: "small", title_color: "accent", line_color: "secondary", date: "dd.mm.yyyy", clock: 24 }, ...base },
  { name: "Sorted by title, descending", config: { ...config, sort_by: "title", sort_ascending: false }, ...base },
  { name: "Filter flag=true", config: { ...config, filter: "flag=true" }, ...base },
  { name: "Hide flagged", config: { ...config, hide_flagged: true }, ...base },
  { name: "Flag colour and icon", config: { ...config, flag_color: "#ff9500", icon: "mdi:television-play", icon_color: "yellow" }, ...base },
  { name: "Flag off, no icon", config: { ...config, flag: false, icon: "none" }, ...base },
  { name: "Collapse after 2", config: { ...config, collapse: 2 }, ...base },
  { name: "Collapse flag=true", config: { ...config, collapse: "flag=true", sort_by: "number" }, ...base },
  { name: "Collapse without a match", config: { ...config, collapse: "flag=maybe" }, ...base },
  { name: "Overflow columns", config: { ...config, overflow: true, max_columns: 2 }, ...base, layout: { width: 600 } } as never,
  { name: "Tooltip on long press", config: { ...config, enable_tooltips: true }, ...base,
    play: async (r) => { await r.longPress(r.find("Pressable")); } },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "No items", config, ...base, entities: sensor([data[0]!]) },
  { name: "Hidden when empty", config: { ...config, hide_empty: true }, ...base, entities: sensor([data[0]!]) },
  { name: "Unavailable", config, ...base, entities: sensor(data, { unavailable: true }) },
  { name: "No data attribute", config, ...base, entities: sensor([]) },
  { name: "Missing entity option", config: { type: "custom:upcoming-media-card" }, ...base },
  { name: "Wrong domain", config: { ...config, entity: "light.kitchen" }, ...base },
  { name: "Entity not found", config: { ...config, entity: "sensor.none" }, ...base },
]);
