// Storybook scenarios (`npm run storybook`): one per option and error state.
import { defineStories } from "@homatic/testing";
import type { Rendered } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:time-picker-card", entity: "input_datetime.alarm", ...c });
const locale = { language: "en", uses24h: true };
const areas = [{ area_id: "bed", name: "Bedroom", floor_id: "up", icon: null, entities: ["input_datetime.alarm"] }];
const floors = [{ floor_id: "up", name: "Upstairs", level: 1, icon: null }];
const base = { entities, locale, areas, floors };
const press = (label: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label)); };

export default defineStories([
  { name: "Default: 24 hours with the name", config: card({}), ...base },
  { name: "Minutes up", config: card({}), ...base, play: press("Minutes +") },
  { name: "12 hours, no name", config: card({ hour_mode: 12, hide: { name: true }, entity: "input_datetime.both" }), ...base },
  { name: "12 hours, single AM/PM, controls right", config: card({ hour_mode: 12, layout: { hour_mode: "single", align_controls: "right" }, hide: { name: true }, entity: "input_datetime.both" }), ...base },
  { name: "Name inside, controls left", config: card({ layout: { name: "inside", align_controls: "left" } }), ...base },
  { name: "Name inside with the icon hidden", config: card({ layout: { name: "inside" }, hide: { icon: true } }), ...base },
  { name: "Time entity with steps", config: card({ entity: "time.alarm", minute_step: 15, hour_step: 2 }), ...base },
  { name: "With seconds", config: card({ hide: { seconds: false }, second_step: 10, entity: "input_datetime.both" }), ...base },
  { name: "link_values at 23:58", config: card({ entity: "time.alarm", link_values: true }), ...base, play: press("Minutes +") },
  { name: "delay", config: card({ delay: 1000 }), ...base },
  { name: "Structured name", config: card({ name: [{ type: "area" }, { type: "text", text: "alarm" }] }), ...base },
  { name: "Thin layout", config: card({ layout: { thin: true } }), ...base },
  { name: "Embedded layout", config: card({ layout: { embedded: true } }), ...base },
  { name: "Actions", config: card({ tap_action: { action: "navigate", navigation_path: "/lovelace/0" }, hold_action: { action: "none" }, double_tap_action: { action: "more-info" } }), ...base },
  { name: "Narrow card, 12 hours with seconds", config: card({ hour_mode: 12, hide: { seconds: false }, entity: "input_datetime.both" }), ...base, layout: { width: 250 } },
  { name: "Hungarian", config: card({ hour_mode: 12, entity: "input_datetime.both" }), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable", config: card({ entity: "time.gone" }), ...base },
  { name: "Service error", config: card({ entity: "time.alarm" }), ...base, serviceError: "EFAILED", play: press("Minutes +") },
  { name: "Wrong entity type", config: card({ entity: "sensor.temperature" }), ...base },
  { name: "input_datetime without time", config: card({ entity: "input_datetime.date_only" }), ...base },
  { name: "Entity not found", config: card({ entity: "time.nope" }), ...base },
  { name: "No entity", config: { type: "custom:time-picker-card" }, ...base },
]);
