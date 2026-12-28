// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, entities, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });

export default defineStories([
  s("Heating"),
  s("Hot water run", {}, ents({ mode: "Hot water", valve: true })),
  s("Defrost", { entities: { ...entities, defrost: "binary_sensor.defrost" } }, { ...ents(), "binary_sensor.defrost": "on" }),
  s("Standby", {}, ents({ mode: "Standby", power: 20 })),
  s("Battery as a source", { entities: { ...entities, battery: "sensor.battery" } }),
  s("Two circuits, radiator", { hc_count: 2, hc2_type: "radiator", hc2_name: "Attic", entities: { ...entities, hc2_flow: "sensor.hc2_flow", hc2_room: "sensor.room2" } }),
  s("Circuits from a list", { circuits: [{ name: "Ground floor", type: "underfloor" }, { name: "Upper floor", type: "column" }, { name: "Garage", type: "radiator" }] }),
  s("Ground source, tank scale", { source_type: "brine", dhw_scale: [30, 60] }),
  s("Only the basics", { entities: { power: "sensor.hp_power", flow: "sensor.hp_flow", return: "sensor.hp_return" } }),
  s("Unavailable sensors", { entities: { power: "sensor.nope", flow: "sensor.nope2", mode: "sensor.nope3" } }, {}),
  s("Nothing mapped", { entities: {} }),
]);
