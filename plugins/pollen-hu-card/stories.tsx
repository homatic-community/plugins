// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, pollen, winter } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown> = pollen(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });

export default defineStories([
  s("Default (above level 2)", {}),
  s("All pollens (above_level 0), Hungarian", { above_level: 0, title: "Pollenek" }, pollen(), { locale: { language: "hu", uses24h: true } }),
  s("Many pollens", { above_level: -1 }, pollen({ parlagfu: 4, pazsitfufelek: 3, urom: 2, csalanfelek: 1, nyir: 0, eger: 1, mogyoro: 2, "ciprusfelek/tiszafafelek": 3, alternaria: 2 })),
  s("No pollens label", { no_pollens_label: "Clear air today" }, winter()),
  s("Winter, no data", {}, winter()),
  s("No title", { title: "" }),
  s("Custom sensor (sensor_name: sensor.pollen)", { sensor_name: "sensor.pollen" }, pollen(undefined, "sensor.pollen")),
  s("Missing sensor", { sensor_name: "pollen_adatok" }),
  s("Narrow card", { above_level: 0 }, pollen(), { layout: { width: 200 } }),
]);
