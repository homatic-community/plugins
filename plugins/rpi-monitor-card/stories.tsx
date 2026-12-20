// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { NOW, config, entities, unavailable } from "./test/fixtures.ts";

const base = { entities: entities(), locale: { language: "en", uses24h: true }, now: NOW };
const busy = entities({ state: "2026-12-20T08:00:00+00:00", attributes: { fs_used_prcnt: 92, mem_used_prcnt: 80, temperature_c: 83, ux_release: "jessie", reporter: "ISP-RPi-mqtt-daemon v1.2.0", ux_updates: 140 } });

export default defineStories([
  { name: "Full", config, ...base },
  { name: "Glance", config: { ...config, card_style: "glance" }, ...base },
  { name: "Glance in Fahrenheit", config: { ...config, card_style: "glance", temp_scale: "f" }, ...base },
  { name: "Full in Fahrenheit", config: { ...config, temp_scale: "F" }, ...base },
  { name: "Custom name", config: { ...config, name: "Living room gateway" }, ...base },
  { name: "Custom name prefix", config: { ...config, name_prefix: "Pi" }, ...base },
  { name: "No title", config: { ...config, show_title: false }, ...base },
  { name: "Everything in the red", config, ...base, entities: busy },
  { name: "Glance in the red", config: { ...config, card_style: "glance" }, ...base, entities: busy },
  { name: "Own severity colours", config: { ...config, fs_severity: [{ color: "Green", from: 0, to: 25 }, { color: "Orange", from: 26, to: 50 }, { color: "Red", from: 51, to: 100 }], temp_severity: [{ color: "#2e7d32", from: 0, to: 40 }], memory_severity: [{ color: "orange", from: 10, to: 30 }], os_age: [{ os: "bullseye", color: "orange" }], os_update_severity: [{ from: 0, to: 20, color: "red" }] }, ...base },
  { name: "Indicators hidden", config: { ...config, show_os_age: false, show_update_age: false, show_daemon_upd: false, show_os_upd_count: false }, ...base },
  { name: "No daemon info", config, ...base, entities: entities({ attributes: { reporter: "", reporter_releases: "NOT-LOADED", ux_updates: 0 } }) },
  { name: "Memory computed from size", config, ...base, entities: entities({ attributes: { mem_used_prcnt: "", memory: { size_mb: "1849", free_mb: "1508" } as never } }) },
  { name: "Hold and double tap actions", config: { ...config, hold_action: { action: "more-info" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/pi" } }, ...base },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable", config, ...base, entities: unavailable() },
  { name: "Unknown state", config, ...base, entities: entities({ state: "unknown" }) },
  { name: "Missing entity option", config: { type: "custom:rpi-monitor-card" }, ...base },
  { name: "Wrong card_style", config: { ...config, card_style: "tiny" }, ...base },
  { name: "Wrong temp_scale", config: { ...config, temp_scale: "k" }, ...base },
  { name: "Entity not found", config: { ...config, entity: "sensor.none" }, ...base },
]);
