// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { env } from "./test/fixtures.ts";

const config = { type: "custom:bkk-stop-card", entity: "sensor.bkk7u" };
const hu = { language: "hu", uses24h: true };

export default defineStories([
  { name: "Default", config, entities: env() as never },
  { name: "Minutes and scheduled time", config: { ...config, hide_at_time: false }, entities: env() as never },
  { name: "Estimated times", config: { ...config, hide_in_mins: true, hide_predicted_at_time: false }, entities: env() as never },
  { name: "max_items and name", config: { ...config, max_items: 2, name: "Home stop" }, entities: env() as never },
  { name: "Budapest GO layout", config: { ...config, layout_bpgo: true }, entities: env() as never },
  { name: "Magyar", config, entities: env() as never, locale: hu },
  { name: "No departures", config, entities: env([]) as never },
  { name: "Sensor unavailable", config, entities: { "sensor.bkk7u": "unavailable" } },
  { name: "No entity", config: { type: "custom:bkk-stop-card" }, entities: {} },
]);
