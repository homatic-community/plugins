// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { areas, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...card, ...config }, entities: entities() as never, areas: areas as never, locale: en, ...extra });

export default defineStories([
  s("Default", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Colour background", { background_color: "teal" }),
  s("Picture background, darkened", { image: "/local/img/living-room.jpg", darken_image: true, shadow: true }),
  s("Area entities", { entities: undefined, area: "living_room", title: undefined }),
  s("Entity options", { entities: [{ entity: "sensor.mode", attribute: "level", prefix: "Level ", icon: "mdi:cog" }, { entity: "light.lamp", state_color: false, icon: "mdi:floor-lamp" }, "sensor.temp", { entity: "sensor.hum", show_state: false }] }),
  s("State colours off", { state_color: false }),
  s("Unavailable shown", { entities: ["light.gone", "light.lamp", "sensor.temp"] }),
  s("Unavailable hidden", { entities: ["light.gone", "light.lamp", "sensor.temp"], hide_unavailable: true }),
  s("Unknown area", { entities: undefined, area: "nowhere", title: "Nowhere" }),
  s("Nothing readable", {}, { entities: {} as never }),
  s("Failed toggle", {}, { serviceError: "EFAILED", play: async (r: { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Lamp: on")); } }),
]);
