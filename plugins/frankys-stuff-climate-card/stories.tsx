// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, history: mock.history.auto as never, ...extra });

export default defineStories([
  s("Thermostat, ready"),
  s("Heating (measured)", { heating_status_entity: "binary_sensor.bath_heating" }, ents({ heating: true })),
  s("Off", {}, ents({ off: true })),
  s("Manual with a heater switch", { heater_entity: "switch.bath_heater" }, ents({ off: true })),
  s("Sensor and target helpers", { temperature_entity: "sensor.bath_temp", target_entity: "input_number.bath_target", min_temp: 10, max_temp: 28, step: 1 }),
  s("Mode helper (MANUAL)", { mode_entity: "input_select.bath_mode" }, ents({ helperMode: "MANUAL" })),
  s("Heat pump profile", { profile: "pool_heatpump", name: "Pool", manual_entity: "input_boolean.bath_manual" }),
  s("Mode action", { mode_auto_action: { action: "climate.set_hvac_mode", target: { entity_id: "climate.bath" }, data: { hvac_mode: "auto" } } }),
  s("German", {}, ents(), { locale: { language: "de", uses24h: true } }),
  s("Command failed", {}, ents(), { serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string, p?: (n: { props: Record<string, unknown> }) => boolean): unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "OFF")); } }),
  s("Unavailable", {}, ents({ unavailable: true })),
  s("Missing entity", { display_entity: undefined }),
]);
