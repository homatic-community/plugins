// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { attic, entities, plan } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const by = (label: string) => (n: { props: Record<string, unknown> }) => n.props.accessibilityLabel === label;

export default defineStories([
  { name: "Flat", config: plan, entities: entities(), locale: en },
  { name: "Flat, Hungarian", config: plan, entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Doors closed, lamp off", config: plan, entities: entities({ door: false, lamp: false, fridge: false }), locale: en },
  { name: "Hot: state colour rule", config: plan, entities: entities({ temp: 27 }), locale: en },
  { name: "Fixed overlay scale", config: { ...plan, overlayScale: "fixed" }, entities: entities(), locale: en },
  { name: "Rotated 90°", config: { ...plan, rotation: 90 }, entities: entities(), locale: en },
  { name: "Room tints and palette", config: { ...plan, roomTints: "auto", background: "var(--fp-color-paper)", palette: [{ name: "paper", color: "#fff8e1" }], areas: plan.areas.map((a) => ({ ...a, color: undefined, opacity: 0.3 })) }, entities: entities(), locale: en },
  { name: "Floors", config: { ...plan, ...attic }, entities: entities(), locale: en },
  { name: "Floors: upstairs via the stairs", config: { ...plan, ...attic }, entities: entities(), locale: en, play: async (r: Rendered) => { await r.press(r.find("Pressable", by("Go to Attic"))); } },
  { name: "Floor background image", config: { type: "custom:easy-floorplan-card", title: "Traced plan", floors: [{ id: "g", name: "Ground", image: "/local/floorplan/ground.png", imageOpacity: 0.6, items: plan.items.slice(0, 2) }] }, entities: entities(), locale: en },
  { name: "Offline device struck as dim", config: { ...plan, offlineStyle: "strike" }, entities: entities(), locale: en },
  { name: "Action failed", config: plan, entities: entities(), locale: en, serviceError: "EFAILED", play: async (r: Rendered) => { await r.press(r.find("Pressable", by("Floor lamp"))); } },
  { name: "Empty plan", config: { type: "custom:easy-floorplan-card", overlayScale: "plan" }, entities: {}, locale: en },
]);
