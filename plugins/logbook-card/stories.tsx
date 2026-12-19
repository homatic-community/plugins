// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { NOW, card, entities, history, multi } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, history: history as never, now: NOW, locale: en, ...extra });

export default defineStories([
  s("Single entity", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Multiple entities", multi),
  s("State map and hidden states", { hidden_state: ["unknown"], state_map: [{ value: "on", label: "Lit", icon: "mdi:lightbulb-on", icon_color: "#ffc107" }, { value: "off", label: "Dark", icon: "mdi:lightbulb-off", icon_color: "#9e9e9e" }] }),
  s("Attributes", { attributes: [{ value: "brightness", label: "Level" }, "color", { value: "since", type: "date" }], date_format: "D MMM HH:mm" }),
  s("Relative dates, full durations", { date_format: "relative", duration: { largest: "full" } }),
  s("Custom duration labels", { duration: { largest: 2, labels: { hour: "h", minute: "m", day: "d" } } }),
  s("Grouped by day with separators", { group_by_day: true, show: { separator: true }, hours_to_show: 100 }),
  s("Collapsed", { collapse: 2, max_items: 6 }),
  s("Oldest first, state only", { desc: false, show: { duration: false, start_date: false, end_date: false } }),
  s("Minimal duration", { minimal_duration: 3600 }),
  s("Numeric sensor", { entity: "sensor.temp", title: "Temperature" }),
  s("Multiple, per-entity options", { type: "custom:multiple-logbook-card", entity: undefined, title: "Home", entities: [{ entity: "light.hall", label: "Hall", hidden_state: ["unknown"] }, { entity: "sensor.door", label: "Door", state_map: [{ value: "open", label: "Opened", icon_color: "#f44336" }] }] }),
  s("Nothing in the period", { no_event: "No changes yet" }, { history: (() => []) as never }),
  s("Missing entity", { entity: undefined }),
  s("History not readable", {}, { entities: {} as never }),
  s("Failed action", { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED", play: async (r: R) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "light.hall")); } }),
]);
