// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, floorplan, unplacedRule } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const withFp = (fp: Record<string, unknown>) => ({ ...config, config: { ...floorplan, ...fp } });
const by = (label: string) => (n: { props: Record<string, unknown> }) => n.props.accessibilityLabel === label;

export default defineStories([
  { name: "Home (PNG and positions)", config, entities: entities(), locale: en },
  { name: "Home, Hungarian", config, entities: entities(), locale: { language: "hu", uses24h: true } },
  { name: "Garage light off", config, entities: entities({ garage: false }), locale: en },
  { name: "Bigger markers, custom icon, text_set", config: withFp({ homatic: { ...floorplan.homatic, size: 44, icons: { "light.garage": "mdi:garage" } }, rules: [...floorplan.rules.slice(0, 3), { entity: "light.garage", element: "garage.label", state_action: { service: "floorplan.text_set", service_data: "GARAGE" } }] }), entities: entities(), locale: en },
  { name: "Floorplan service tapped", config, entities: entities(), locale: en, play: async (r: Rendered) => { await r.doubleTap(r.find("Pressable", by("TV"))); } },
  { name: "Action failed", config, entities: entities(), locale: en, serviceError: "EFAILED", play: async (r: Rendered) => { await r.press(r.find("Pressable", by("Living fan"))); } },
  { name: "SVG only (no PNG)", config: withFp({ homatic: { aspect_ratio: 1.6, positions: floorplan.homatic.positions } }), entities: entities(), locale: en },
  { name: "No aspect ratio", config: withFp({ homatic: { image: "/local/floorplan/examples/home/home.png", positions: floorplan.homatic.positions } }), entities: entities(), locale: en },
  { name: "Element without a position", config: withFp({ rules: [...floorplan.rules, unplacedRule] }), entities: entities(), locale: en },
  { name: "No positions", config: withFp({ homatic: { image: "/local/floorplan/examples/home/home.png", aspect_ratio: 1.6 } }), entities: entities(), locale: en },
  { name: "Config in a YAML file", config: { type: "custom:floorplan-card", title: "Home", config: "/local/floorplan/home.yaml" }, entities: {}, locale: en },
  { name: "Missing config", config: { type: "custom:floorplan-card" }, entities: {}, locale: en },
]);
