// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { env } from "./test/fixtures.ts";

const config = { type: "custom:transmission-card" };

export default defineStories([
  { name: "Compact (default)", config, entities: env() as never },
  { name: "Full mode with ratio", config: { ...config, display_mode: "full" }, entities: env() as never },
  { name: "Active torrents, seeding hidden", config: { ...config, default_type: "active", hide_seeding: true, hide_type: false }, entities: env() as never },
  { name: "Sorted by progress, with selectors", config: { ...config, default_sort: "percent", default_order: "descending", hide_type: false, hide_limit: false }, entities: env() as never },
  { name: "Custom colours", config: { ...config, custom_colors: { downloading: "#00c853", seeding: "#2962ff", stopped: "#d50000" } }, entities: env() as never },
  { name: "Hidden parts", config: { ...config, hide_header: true, hide_turtle: true, hide_startstop: true, hide_eta: true }, entities: env() as never },
  { name: "Custom prefix", config: { ...config, sensor_entity_id: "nas_box", header_text: "NAS" }, entities: env("nas_box") as never },
  { name: "Magyar", config, entities: env() as never, locale: { language: "hu", uses24h: true } },
  { name: "No torrents", config, entities: env("transmission", {}) as never },
  { name: "Integration missing", config, entities: {} },
]);
