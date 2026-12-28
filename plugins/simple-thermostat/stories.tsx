// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });

export default defineStories([
  s("Default"),
  s("Dual setpoints", {}, ents({ dual: true })),
  s("Compact: sensors and control only", { header: false, control: false, layout: { step: "row" } }),
  s("Sensors as list", { layout: { sensors: { type: "list" } }, sensors: [{ entity: "sensor.hvac_energy", name: "Energy", decimals: 1 }, { attribute: "min_temp", name: "Min" }] }),
  s("Relative time sensor", { sensors: [{ entity: "sensor.last_run", name: "Last run", type: "relativetime" }] }),
  s("Header toggle and faults", { header: { name: "Living room", toggle: { entity: "switch.pump", name: "Pump" }, faults: [{ entity: "binary_sensor.fault" }, { entity: "binary_sensor.fault_ok", icon: "mdi:battery-low" }] } }),
  s("Control: custom modes", { control: { hvac: { _name: "Mode", cool: false, off: { name: "Stop", icon: "mdi:stop" } }, preset: true, fan: true } }),
  s("Layout: icons only", { layout: { mode: { names: false, headings: false } } }),
  s("Unit and decimals", { unit: "°F", decimals: 0, step_size: 1 }),
  s("Hide temperature and state", { hide: { temperature: true, state: true } }),
  s("Unavailable", {}, ents({ state: "unavailable" })),
  s("Missing entity", { entity: undefined }),
]);
