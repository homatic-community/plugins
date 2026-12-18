// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx). A stack has no entities or services of its own, so there
// is no "unavailable" or "service error" story: the child cards (drawn by the app) handle those.
import { defineStories } from "@homatic/testing";

const cards = [
  { type: "glance", entities: ["sensor.temperature_sensor", "sensor.humidity_sensor"] },
  { type: "entities", entities: ["switch.livingroom_tv", "light.ambient_lights"] },
];
const config = { type: "custom:vertical-stack-in-card", title: "My Card", cards };
const childCards = { "cards[0]": "Temperature 21 °C, Humidity 40 % (glance)", "cards[1]": "Living room TV, Ambient lights (entities)" };
const locale = { language: "en", uses24h: true };

export default defineStories([
  { name: "Vertical (default)", config, childCards, locale },
  { name: "Hungarian", config: { ...config, title: "Nappali" }, childCards, locale: { language: "hu", uses24h: true } },
  { name: "No title", config: { ...config, title: undefined as never }, childCards, locale },
  { name: "Horizontal", config: { ...config, horizontal: true }, childCards, locale },
  { name: "styles (no effect)", config: { ...config, styles: { "box-shadow": "none" } }, childCards, locale },
  { name: "Card without type", config: { ...config, cards: [cards[0], { entities: [] }] }, childCards, locale },
  { name: "No cards", config: { type: "custom:vertical-stack-in-card" }, locale },
]);
