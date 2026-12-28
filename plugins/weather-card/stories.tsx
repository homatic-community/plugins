// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, forecasts: mock.forecast as never, ...extra });

export default defineStories([
  s("Default", { name: "Home" }),
  s("Night", {}, ents({ condition: "sunny", sun: "below_horizon" })),
  s("Current only", { details: false, forecast: false }),
  s("Details only", { current: false, forecast: false }),
  s("Forecast only", { current: false, details: false }),
  s("Hourly forecast", { forecast_type: "hourly", number_of_forecasts: 5 }),
  s("Seven days, scrolling", { number_of_forecasts: 7, details: false }),
  s("Without precipitation", { hide_precipitation: true }),
  s("Storm", {}, ents({ condition: "lightning-rainy" })),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, ents({ unavailable: true })),
  s("Hungarian", { name: "Otthon" }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Missing entity", { entity: undefined }),
]);
