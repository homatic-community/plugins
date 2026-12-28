// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { longPress(n: unknown): Promise<void>; find(t: string, p?: (n: { props: Record<string, unknown> }) => boolean): unknown; dragAt(n: unknown, x: number, y: number, phase: "changed" | "ended"): Promise<void>; press(n: unknown): Promise<void> };
const dial = (r: R) => r.find("Pressable", (p) => String(p.props.accessibilityLabel ?? "").includes("°"));
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, ...extra });
const extras = { label: "Living", weather: "weather.home", outdoor: "sensor.outdoor", humidity: "sensor.humidity", heating: "binary_sensor.burner", power: "sensor.power" };

export default defineStories([
  s("Default"),
  s("Status line, label and heating", extras),
  s("Open window", { window: ["binary_sensor.window"] }),
  s("SET mode", {}, ents(), { play: async (r: R) => { await r.longPress(dial(r)); await r.dragAt(dial(r), 0.8, 0.1, "changed"); } }),
  s("Heat/cool range", {}, ents({ range: true })),
  s("SET mode, range", {}, ents({ range: true }), { play: async (r: R) => { await r.longPress(dial(r)); } }),
  s("Off", {}, ents({ off: true })),
  s("Cooling room followed by the user", { follow: { Anna: "sensor.anna_area" }, rooms: { Terrace: "climate.terrace" }, label: "auto" }),
  s("Several thermostats, tap cycles", { tap_action: "cycle", rooms: { Bedroom: ["climate.bed_ac", "climate.bed_trv"] } }),
  s("Preset menu hidden", { preset_menu: false }),
  s("Unavailable", {}, ents({ unavailable: true })),
  s("Missing entity", { entity: undefined }),
  s("Unknown entity", { entity: "climate.nope" }),
]);
