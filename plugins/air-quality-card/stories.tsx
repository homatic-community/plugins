// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, history: mock.history.auto as never, ...extra });

export default defineStories([
  s("Default"),
  s("Poor air: purifier advice", {}, ents({ co2: 1100, pm25: 40 })),
  s("Carbon monoxide danger", { co_entity: "sensor.co" }, ents({ co: 120 })),
  s("CO from µg/m³ (converted)", { co_entity: "sensor.co_ugm3" }),
  s("Outdoor comparison", { outdoor_pm25_entity: "sensor.out_pm25", outdoor_co2_entity: "sensor.out_co2" }, ents({ co2: 1100 })),
  s("Outdoor only", { co2_entity: undefined, pm25_entity: undefined, humidity_entity: undefined, temperature_entity: undefined, outdoor_pm25_entity: "sensor.out_pm25" }),
  s("More sensors: tVOC, radon, oxygen, noise", { tvoc_entity: "sensor.tvoc_index", radon_entity: "sensor.radon", o2_entity: "sensor.o2", noise_entity: "sensor.noise" }),
  s("Custom thresholds", { co2_thresholds: [300, 400, 500, 600], pm25_thresholds: [3, 8, 15, 25] }),
  s("Fahrenheit with decimals", { temperature_entity: "sensor.temp_f", temperature_unit: "F", temperature_decimals: true }),
  s("Order and automatic y scale", { order: ["temperature", "humidity"], y_scale: "auto", hours_to_show: 48 }),
  s("Compact with alert chips", { display: "compact" }, ents({ co2: 1200, pm25: 30 })),
  s("Expandable (collapsed)", { display: "expandable" }),
  s("Expandable (expanded)", { display: "expandable" }, ents(), { play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("Recommendation button", { recommendation_action: { action: "perform-action", perform_action: "fan.turn_on", target: { entity_id: "fan.purifier" } } }, ents({ co2: 1200 })),
  s("Air quality index entity", { air_quality_entity: "sensor.aqi", air_quality_thresholds: [1, 2, 3, 4] }),
  s("Without banner", { show_status_banner: false }),
  s("Unavailable sensor", {}, ents({ unavailable: true })),
  s("Hungarian", { name: "Nappali" }, ents({ co2: 1200 }), { locale: { language: "hu", uses24h: true } }),
  s("No sensors", { co2_entity: undefined, pm25_entity: undefined, humidity_entity: undefined, temperature_entity: undefined }),
]);
