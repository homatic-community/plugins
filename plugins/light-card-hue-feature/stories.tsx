// Storybook scenarios (`npm run storybook`): the feature in a light tile's place, one per state.
import { defineStories, mock } from "@homatic/testing";

const feature = { type: "custom:light-color-hue", entity: "light.color" };
const locale = { language: "en", uses24h: true };
const base = (...lights: ReturnType<typeof mock.light>[]) => ({ entities: mock.entities(...lights), locale });

export default defineStories([
  { name: "Blue light", config: feature, ...base(mock.light("light.color", { rgb: [0, 80, 255] })) },
  { name: "Dragged to green", config: feature, ...base(mock.light("light.color", { rgb: [0, 80, 255] })), play: async (r) => { await r.slide(r.find("Slider"), 120); } },
  { name: "Light off", config: feature, ...base(mock.light("light.color", { on: false, rgb: [255, 0, 0] })) },
  { name: "No colour support: nothing is drawn", config: { ...feature, entity: "light.plain" }, ...base(mock.light("light.plain", { color_mode: "onoff" })) },
  { name: "Unavailable: nothing is drawn", config: feature, ...base(mock.light("light.color", { unavailable: true })) },
  { name: "Service error", config: feature, ...base(mock.light("light.color", { rgb: [0, 80, 255] })), serviceError: "EFAILED", play: async (r) => { await r.slide(r.find("Slider"), 200); } },
  { name: "No entity", config: { type: "custom:light-color-hue" }, ...base() },
]);
