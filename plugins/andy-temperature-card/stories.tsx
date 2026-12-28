// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, history: mock.history.auto as never, ...extra });
const cols = [{ entity: "sensor.temp", name: "Indoor" }, { entity: "sensor.outdoor", name: "Outdoor", min: -30 }];

export default defineStories([
  s("Default"),
  s("Cold", {}, ents({ temp: -8 })),
  s("Hot", {}, ents({ temp: 34 })),
  s("Scale and glass off", { show_scale: true, glass: false, min: 0, max: 50 }),
  s("Value inside, no decimals", { value_position: "inside", decimals: 0 }),
  s("Value bottom left, large", { value_position: "bottom_left", value_font_size: 34 }),
  s("Gradient interval", { intervals: [{ to: 15, color: "#39c0ff" }, { to: 100, color: "#ef4444", gradient: { enabled: true, from: "#f59e0b", to: "#ef4444" } }] }),
  s("Min/avg/max and graph", { show_stats: true, show_graph: true, stats_hours: 24, graph_hours: 24 }),
  s("Yesterday's statistics", { show_stats: true, stats_period: "yesterday" }),
  s("Extra entities", { extra_entity_1: "sensor.humidity", extra_label_1: "Hum", extra_entity_2: "sensor.battery", extra_position_2: "below", extra_icon_2: "mdi:battery" }),
  s("Horizontal", { orientation: "horizontal", show_stats: true }),
  s("Two columns", { entity: undefined, title: "Temperatures", columns: cols }),
  s("Two columns, shared graph", { entity: undefined, columns: cols, graph_mode: "shared", show_shared_graph: true, show_shared_stats: true }),
  s("Unavailable", {}, ents({ unavailable: true })),
  s("Unknown entity", { entity: "sensor.nope" }),
  s("Missing entity", { entity: undefined }),
]);
