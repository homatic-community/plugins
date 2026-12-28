// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";

const cover = (state: string, pos: number | undefined, name: string) => ({ state, attributes: { friendly_name: name, ...(pos === undefined ? {} : { current_position: pos }) } });
const entities = { "cover.left": cover("open", 60, "Left shutter"), "cover.bed": cover("closed", 0, "Bedroom"), "cover.up": cover("open", 100, "Terrace") };
const config = { type: "custom:shutter-card", title: "My shutters" };
const base = { entities: entities as never };

export default defineStories([
  { name: "Two shutters", config: { ...config, entities: ["cover.left", "cover.bed"] }, ...base },
  { name: "Buttons right, title bottom", config: { ...config, entities: [{ entity: "cover.left", buttons_position: "right", title_position: "bottom" }] }, ...base },
  { name: "Buttons top", config: { ...config, entities: [{ entity: "cover.left", buttons_position: "top" }] }, ...base },
  { name: "Buttons bottom", config: { ...config, entities: [{ entity: "cover.left", buttons_position: "bottom" }] }, ...base },
  { name: "Partial close and tilt", config: { ...config, entities: [{ entity: "cover.left", partial_close_percentage: 30, can_tilt: true }] }, ...base },
  { name: "Inverted percentage", config: { ...config, entities: [{ entity: "cover.left", invert_percentage: true }] }, ...base },
  { name: "Closed offset and always percentage", config: { ...config, entities: [{ entity: "cover.left", offset_closed_percentage: 70 }, { entity: "cover.up", always_percentage: true }] }, ...base },
  { name: "Disabled end buttons, narrow", config: { ...config, entities: [{ entity: "cover.up", disable_end_buttons: true, shutter_width_px: 90 }] }, ...base },
  { name: "Moving", config: { ...config, entities: ["cover.left"] }, entities: { "cover.left": cover("closing", 40, "Left shutter") } as never },
  { name: "Magyar", config: { ...config, entities: ["cover.left"] }, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Cover not found", config: { ...config, entities: ["cover.ghost"] }, entities: {} },
  { name: "No entities", config, entities: {} },
]);
