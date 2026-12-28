// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";

const en = { language: "en", uses24h: true };
const ents = (uv: number | string) => mock.entities(mock.sensor("sensor.uv", uv, { name: "UV" }));
const minimal = { type: "custom:uv-index-card", entity: "sensor.uv" };
const s = (name: string, uv: number | string, config: Record<string, unknown> = {}) => ({ name, config: { ...minimal, ...config }, entities: ents(uv) as never, locale: en });

export default defineStories([
  s("Low", 1),
  s("Moderate", 4),
  s("High", 6.4),
  s("Very high", 9),
  s("Extreme", 12),
  s("Night (zero)", 0),
  s("Name and language", 6.4, { name: "UV Index kint", language: "hu" }),
  s("German", 3, { language: "de" }),
  s("Hold and double tap", 6.4, { hold_action: { action: "navigate", navigation_path: "/uv" }, double_tap_action: { action: "none" } }),
  s("Warning state", 6.4, { show_warning: true }),
  s("Error state", 6.4, { show_error: true }),
  s("Unavailable sensor", "unavailable"),
  { name: "Unknown entity", config: { ...minimal, entity: "sensor.nope" }, entities: {} as never, locale: en },
  { name: "Missing entity", config: { type: "custom:uv-index-card" }, entities: {} as never, locale: en },
]);
