// Storybook scenarios (`npm run storybook`): the Fűtés dashboard's schedules, every config option and error state.
// CI renders every story (registry/test/stories.test.tsx), so they can't silently break.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, scheduler, schedules } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const edit = (name: string) => async (r: Rendered) => {
  await r.press(r.find("Button", (b) => String(b.props.accessibilityLabel).endsWith(`: ${name}`)));
};

export default defineStories([
  { name: "List", config, entities, locale: en, integrations: { scheduler: scheduler() } },
  { name: "Hungarian", config, entities, locale: { language: "hu", uses24h: true }, integrations: { scheduler: scheduler() } },
  {
    name: "Title, tags and header toggle",
    config: { ...config, title: "Fűtés", tags: "heating", show_header_toggle: true },
    entities, locale: en,
    integrations: { scheduler: scheduler(schedules().map((s, i) => ({ ...s, tags: i < 2 ? ["heating"] : [] }))) },
  },
  {
    name: "Secondary info: time and relative time",
    config: { ...config, sort_by: ["relative-time"], display_options: { secondary_info: ["time", "relative-time", "additional-tasks"] } },
    entities, locale: en,
    integrations: { scheduler: scheduler(schedules().map((s) => ({ ...s, next_entries: [1], timestamps: ["", "2030-01-01T06:00:00Z"] }))) },
  },
  { name: "Editor", config, entities, locale: en, integrations: { scheduler: scheduler() }, play: edit("Háló schedule") },
  { name: "Editor: presets and conditions", config, entities, locale: en, integrations: { scheduler: scheduler() }, play: edit("DHW Circulation schedule") },
  {
    name: "Save error",
    config, entities, locale: en,
    integrations: { scheduler: { ws: scheduler().ws, rest: () => { throw new Error("boom"); } } },
    play: async (r) => {
      await edit("Háló schedule")(r);
      await r.press(r.find("Button", (b) => b.props.accessibilityLabel === "Háló Comfort +"));
      await r.press(r.getByText("Save"));
    },
  },
  { name: "Empty", config, entities, locale: en, integrations: { scheduler: scheduler([]) } },
  { name: "Missing integration", config, entities, locale: en },
  {
    name: "Integration unavailable",
    config, entities, locale: en,
    integrations: { scheduler: { ws: () => { throw new Error("not loaded"); } } },
  },
]);
