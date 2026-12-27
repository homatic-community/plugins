// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, entities, house } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, ents: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: ents as never, locale: en, ...extra });

export default defineStories([
  s("Sunny: solar, charging, car charging", { entities }, house()),
  s("Exporting, no car", { entities: { ...entities, car_power: undefined } }, house({ solar: 5200, grid: -2400, bat: -800, car: 0 })),
  s("Night: battery to house, rain, Hungarian", { entities }, house({ solar: 0, grid: 400, bat: 1200, car: 0, weather: "rainy", sun: "below_horizon" }), { locale: { language: "hu", uses24h: true } }),
  s("Custom names, colours, no vegetation", { entities, names: { battery: "Powerwall", car: "EQS" }, colors: { walls: "#3b4148", car: "#1f3a6b" }, show: { vegetation: false } }, house()),
  s("Static flows, places", { entities, static_flows: true, places: [{ name: "Living room", entity: "sensor.living_room_temperature", icon: "mdi:thermometer", decimals: 1, color: "#e5735a", x: 76, y: 52 }] }, house()),
  s("Missing config", {}, {}),
]);
