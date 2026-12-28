// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });
const sev = [{ from: 0, to: 25, color: "red" }, { from: 26, to: 50, color: "orange" }, { from: 51, to: 100, color: "green" }];

export default defineStories([
  s("Default", { title: "Default" }),
  s("Severity", { title: "Severity", severity: sev }),
  s("Severity with icons", { severity: [{ from: 0, to: 50, color: "red", icon: "mdi:battery-low" }, { from: 51, to: 100, color: "green", icon: "mdi:battery" }] }),
  s("Target marker", { target: 80, severity: sev }),
  s("Min and max from an entity", { entity: "sensor.power", max: "sensor.limit", positions: { minmax: "inside" }, unit_of_measurement: "W", decimal: 0 }),
  s("Complementary and limited", { complementary: true, limit_value: true }),
  s("Positions outside", { positions: { icon: "inside", name: "outside", value: "outside", minmax: "outside", indicator: "off" } }),
  s("Name and value inside only", { positions: { icon: "off", indicator: "off" }, height: "28px" }),
  s("Several bars", { entity: undefined, title: "Sensors", entities: ["sensor.battery", { entity: "sensor.power", max: 3000, name: "Load" }, { entity: "sensor.mode", name: "Mode" }] }),
  s("Two columns", { entity: undefined, columns: 2, positions: { icon: "off", indicator: "off" }, entities: ["sensor.battery", { entity: "sensor.power", max: 3000, name: "Load" }] }),
  s("Vertical bars", { entity: undefined, direction: "up", height: "180px", columns: 2, positions: { icon: "off", indicator: "off", name: "outside", value: "outside" }, entities: ["sensor.battery", { entity: "sensor.power", max: 3000, name: "Load" }] }),
  s("Tap action", { tap_action: { action: "more-info" } }),
  s("Unavailable sensor", { entity: "sensor.gone" }),
  s("Missing entity in a list", { entity: undefined, entities: ["sensor.battery", "sensor.nope"] }),
  s("Missing config", { entity: undefined }),
]);
