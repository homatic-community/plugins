// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { areas, card, entities, floors } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...card, ...config }, entities: entities() as never, areas: areas as never, floors: floors as never, locale: en, ...extra });
const tap = (label: string) => async (r: R) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };

export default defineStories([
  s("Standard", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Totals", { show_total_entities: true, show_total_number: true }),
  s("Horizontal, square, no names", { content_layout: "horizontal", square: true }),
  s("No background, compact", { no_background: true, display_mode: "compact" }),
  s("Wrapped (no scroll)", { no_scroll: true }),
  s("Customization", { badge_color: "#e91e63", badge_text_color: "#ffffff", customization: [{ type: "light", name: "Lamps", icon: "mdi:lamp", icon_color: "#ffc107" }, { type: "climate", invert: "true", name: "Idle heating" }] }),
  s("Group and extra entity", { content: ["ground_lights", "switch.pump"], extra_entities: ["switch.pump"], rulesets: [{ group_id: "ground_lights", group_icon: "mdi:floor-plan", domain: "light", floor: ["ground"] }] }),
  s("Area filter", { content: ["light", "switch"], area: "kitchen" }),
  s("Popup grouped by area", { content: ["light"] }, { play: tap("Light") }),
  s("Popup as a list", { content: ["binary_sensor - motion"], list_mode: true, ungroup_areas: true }, { play: tap("Motion") }),
  s("Nothing active", { content: ["binary_sensor - window"] }),
  s("No content", { content: [] }),
  s("Nothing readable", {}, { entities: {} as never }),
  s("Failed action", { content: ["light"], tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.hall" } } }, { serviceError: "EFAILED", play: tap("Light") }),
]);
