// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx). A stack has no entities or services of its own, so there
// is no "unavailable" or "service error" story: the child cards (drawn by the app) handle those.
import { defineStories } from "@homatic/testing";

const cards = [
  { type: "button", entity: "light.desk" },
  { type: "entities", entities: ["light.desk", "sensor.temp"] },
  { type: "markdown", content: "Third card" },
];
const config = { type: "custom:stack-in-card", cards };
const childCards = { "cards[0]": "Desk lamp (button)", "cards[1]": "Desk lamp, Temperature (entities)", "cards[2]": "Third card" };
const locale = { language: "en", uses24h: true };

export default defineStories([
  { name: "Vertical (default)", config, childCards, locale },
  { name: "Hungarian", config: { ...config, title: "Asztal" }, childCards, locale: { language: "hu", uses24h: true } },
  { name: "Title", config: { ...config, title: "My Stack In Card" }, childCards, locale },
  { name: "Horizontal", config: { ...config, mode: "horizontal" }, childCards, locale },
  { name: "keep.margin", config: { ...config, keep: { margin: true } }, childCards, locale },
  { name: "keep.margin without outer_padding", config: { ...config, keep: { margin: true, outer_padding: false } }, childCards, locale },
  { name: "keep.background, box_shadow, border_radius (no effect)", config: { ...config, keep: { background: true, box_shadow: true, border_radius: true } }, childCards, locale },
  { name: "Card without type", config: { ...config, cards: [cards[0], { entity: "light.desk" }] }, childCards, locale },
  { name: "No cards", config: { type: "custom:stack-in-card" }, locale },
]);
