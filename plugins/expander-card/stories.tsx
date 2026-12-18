// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx). The card has no entities or services, so there is no
// "unavailable" or "service error" story: the child cards (drawn by the app) handle those.
import { defineStories, type Rendered } from "@homatic/testing";

const cards = [
  { type: "entities", entities: ["light.bed_light", "light.ceiling_lights"] },
  { type: "markdown", content: "Second card" },
];
const config = { type: "custom:expander-card", title: "Lights", cards };
const childCards = { "cards[0]": "Bed light, Ceiling lights (entities)", "cards[1]": "Second card" };
const locale = { language: "en", uses24h: true };
const expand = async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Expand")); };
const titleCard = { type: "button", entity: "light.bed_light" };

export default defineStories([
  { name: "Collapsed", config, childCards, locale },
  { name: "Expanded by tap", config, childCards, locale, play: expand },
  { name: "Hungarian", config: { ...config, expanded: true, title: "Lámpák" }, childCards, locale: { language: "hu", uses24h: true } },
  { name: "expanded", config: { ...config, expanded: true }, childCards, locale },
  { name: "icon", config: { ...config, icon: "mdi:menu-down" }, childCards, locale },
  { name: "icon-rotate-degree (0deg: no flip)", config: { ...config, "icon-rotate-degree": "0deg", expanded: true }, childCards, locale },
  { name: "auto-close", config: { ...config, expanded: true, "auto-close": 30 }, childCards, locale },
  { name: "storage-id", config: { ...config, "storage-id": "lights" }, childCards, locale, play: expand },
  { name: "Colours", config: { ...config, expanded: true, "arrow-color": "#ff6600", "header-color": "#3366ff", "button-background": "#33333333", "expander-card-background": "#223344", "expander-card-background-expanded": "#334455" }, childCards, locale },
  { name: "Spacing", config: { ...config, expanded: true, padding: "1em", "expanded-gap": "1em", "child-padding": "0.5em" }, childCards, locale },
  { name: "title-card", config: { ...config, "title-card": titleCard }, childCards: { ...childCards, '["title-card"]': "Living room (button)" }, locale },
  { name: "title-card-clickable", config: { ...config, "title-card": titleCard, "title-card-clickable": true, "title-card-padding": "4px" }, childCards: { ...childCards, '["title-card"]': "Living room (button)" }, locale },
  { name: "title-card-button-overlay", config: { ...config, "title-card": titleCard, "title-card-button-overlay": true, "overlay-margin": "8px", expanded: true }, childCards: { ...childCards, '["title-card"]': "Living room (button)" }, locale },
  { name: "show-button-users (listed)", config: { ...config, "show-button-users": ["Anna"] }, childCards, locale, user: { name: "Anna" } },
  { name: "show-button-users (not listed: no button)", config: { ...config, "show-button-users": ["Anna"] }, childCards, locale, user: { name: "Bob" } },
  { name: "start-expanded-users", config: { ...config, "start-expanded-users": ["Anna"] }, childCards, locale, user: { name: "Anna" } },
  { name: "min-width-expanded (wide window)", config: { ...config, "min-width-expanded": 600 }, childCards, locale, layout: { viewportWidth: 800 } },
  { name: "max-width-expanded (phone)", config: { ...config, "max-width-expanded": 500 }, childCards, locale },
  { name: "Template (unsupported)", config: { ...config, title: "{{ states('sensor.x') }}" }, childCards, locale },
  { name: "Card without type", config: { ...config, expanded: true, cards: [cards[0], { entities: [] }] }, childCards, locale },
  { name: "Invalid cards", config: { ...config, expanded: true, cards: "light.x" }, childCards, locale },
  { name: "No cards", config: { type: "custom:expander-card", title: "Empty", expanded: true }, locale },
]);
