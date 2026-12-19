// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, ...extra });

export default defineStories([
  s("Meteoalarm: yellow thunderstorms", {}),
  s("Meteoalarm: red wind", { entities: "binary_sensor.meteoalarm_red" }),
  s("Hungarian", { override_headline: true }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Override headline", { override_headline: true }),
  s("Two warnings with the slider", { entities: [{ entity: "binary_sensor.meteoalarm" }, { entity: "binary_sensor.meteoalarm_red" }] }),
  s("Slider on the second page", { entities: ["binary_sensor.meteoalarm", "binary_sensor.meteoalarm_red"] }, ents(), { play: async (r: { swipe(n: unknown, d: string): Promise<void>; find(t: string): unknown }) => { await r.swipe(r.find("Swipe"), "left"); } }),
  s("Slider disabled", { entities: ["binary_sensor.meteoalarm", "binary_sensor.meteoalarm_red"], disable_swiper: true }),
  s("Météo-France", { integration: "meteofrance", entities: "sensor.paris_weather_alert", disable_swiper: true }),
  s("DWD: current and advance", { integration: "dwd", entities: [{ entity: "sensor.dwd_weather_warnings_current_warning_level" }, { entity: "sensor.dwd_weather_warnings_advance_warning_level" }], disable_swiper: true }),
  s("DWD: caption hidden", { integration: "dwd", entities: ["sensor.dwd_weather_warnings_advance_warning_level"], hide_caption: true }),
  s("Environment Canada", { integration: "env_canada", entities: ["sensor.home_warnings", "sensor.home_watches", "sensor.home_advisories"], disable_swiper: true }),
  s("NINA", { integration: "nina", entities: "binary_sensor.warning_budapest_1" }),
  s("Burze.dzis.net", { integration: "burze_dzis_net", entities: "binary_sensor.burze_dzis_net_upal" }),
  s("weatheralerts", { integration: "weatheralerts", entities: "sensor.weatheralerts", disable_swiper: true }),
  s("Ignored levels", { entities: ["binary_sensor.meteoalarm", "binary_sensor.meteoalarm_red"], disable_swiper: true, ignored_levels: ["Red"] }),
  s("Ignored events", { entities: ["binary_sensor.meteoalarm", "binary_sensor.meteoalarm_red"], disable_swiper: true, ignored_events: ["Wind"] }),
  s("Scaling: headline", { scaling_mode: "headline", entities: "binary_sensor.meteoalarm_red" }, ents(), { layout: { width: 260 } }),
  s("Scaling: scale", { scaling_mode: "scale", entities: "binary_sensor.meteoalarm_red" }, ents(), { layout: { width: 260 } }),
  s("Scaling: disabled", { scaling_mode: "disabled", entities: "binary_sensor.meteoalarm_red" }, ents(), { layout: { width: 260 } }),
  s("No warnings", { entities: "binary_sensor.meteoalarm_clear" }),
  s("Entity unavailable", {}, { ...ents(), "binary_sensor.meteoalarm": "unavailable" }),
  s("Missing entities", { entities: undefined }),
  s("Unknown integration", { integration: "nope" }),
]);
