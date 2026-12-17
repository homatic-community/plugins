// Storybook scenarios (`npm run storybook`): one per documented config option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";

const config = { type: "custom:__ID__", entity: "sensor.x", title: "Hi" };

export default defineStories([
  { name: "Default", config, entities: { "sensor.x": { state: "42", attributes: { friendly_name: "X" } } } },
  { name: "No title", config: { ...config, title: undefined as never }, entities: { "sensor.x": "42" } },
  { name: "Unavailable", config, entities: { "sensor.x": "unavailable" } },
]);
