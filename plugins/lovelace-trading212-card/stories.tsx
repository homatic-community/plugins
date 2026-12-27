// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { account, portfolio } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, type: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { type: `custom:${type}`, ...config }, entities: entities as never, locale: en, ...extra });
const pre = { prefix: "sensor.trading212_" };

export default defineStories([
  s("Health (zero config)", "investment-health-card", {}, account()),
  s("Overview, Hungarian", "investment-overview-card", {}, account(), { locale: { language: "hu", uses24h: true } }),
  s("Positions", "investment-positions-card", pre, portfolio()),
  s("Positions without prefix", "investment-positions-card", {}, account()),
  s("Pies", "investment-pies-card", pre, portfolio()),
  s("Portfolio", "investment-portfolio-card", pre, portfolio()),
  s("Allocation: positions", "investment-allocation-card", { ...pre, treemap_height: 300 }, portfolio()),
  s("Allocation: one pie, names", "investment-allocation-card", { ...pre, pie: "thematic", label: "name", treemap_height: 200 }, portfolio()),
  s("Allocation: pies", "investment-allocation-card", { ...pre, mode: "pies", treemap_height: 160 }, portfolio()),
]);
