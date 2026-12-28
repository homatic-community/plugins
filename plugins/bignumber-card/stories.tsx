// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";

const en = { language: "en", uses24h: true };
const entities = mock.entities(
  mock.sensor("sensor.humidity", 63.456, { unit: "%", name: "Humidity" }),
  mock.sensor("sensor.low", 12, { unit: "%", name: "Low" }),
  mock.sensor("sensor.high", 95, { unit: "%", name: "High" }),
  mock.sensor("sensor.offline", "unknown", { unit: "%" }),
  mock.climate("climate.hvac", { current_temperature: 21.5 }),
);
const sev = [{ value: 70, bnStyle: "var(--label-badge-green)" }, { value: 90, bnStyle: "var(--label-badge-yellow)" }, { value: 100, bnStyle: "var(--label-badge-red)", color: "#FFFFFF" }];
const base = { type: "custom:bignumber-card", entity: "sensor.humidity" };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = entities) => ({ name, config: { ...base, ...config }, entities: e as never, locale: en });

export default defineStories([
  s("Default", { title: "Humidity" }),
  s("Rounded, without unit", { title: "Humidity", round: 1, hideunit: true }),
  s("Scale", { title: "Small", scale: "30px" }),
  s("Attribute", { entity: "climate.hvac", attribute: "current_temperature", title: "Temperature", round: 0 }),
  s("Fill from the left", { title: "Humidity", min: 0, max: 100, bnStyle: "var(--label-badge-blue)" }),
  s("Fill from the bottom", { title: "Humidity", min: 0, max: 100, from: "bottom" }),
  s("Fill from the right", { title: "Humidity", min: 0, max: 100, from: "right" }),
  s("Severity: green", { title: "Humidity", min: 0, max: 100, severity: sev }),
  s("Severity: red, white text", { entity: "sensor.high", title: "High", min: 0, max: 100, severity: sev }),
  s("Severity without bar", { entity: "sensor.low", title: "Low", severity: sev, color: "#000000" }),
  s("None string", { entity: "sensor.offline", noneString: "Offline", title: "Humidity" }),
  s("Unavailable entity", { entity: "sensor.nope" }),
  s("Missing entity", { entity: undefined }),
]);
