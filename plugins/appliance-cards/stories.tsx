// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { aquarium, aquariumCfg, boilerCfg, fridgeCfg, laundry, linky, linkyCfg, solar, solarCfg, washerCfg } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: entities as never, locale: en, ...extra });

export default defineStories([
  s("Aquarium: day, in range", aquariumCfg, aquarium()),
  s("Aquarium: too hot", aquariumCfg, aquarium("28.6")),
  s("Aquarium: night, Hungarian", aquariumCfg, aquarium("24.8", "off"), { locale: { language: "hu", uses24h: true } }),
  s("Aquarium: unavailable", aquariumCfg, {}),
  s("Linky: single phase, HP/HC", linkyCfg, linky()),
  s("Linky: overload", linkyCfg, linky("5900")),
  s("Linky: three phases, export, Tempo indexes", { ...linkyCfg, entity_power_l1: "sensor.linky_sinsts1", entity_power_l2: "sensor.linky_sinsts2", entity_power_l3: "sensor.linky_sinsts3", subscribed_power: 9, entity_injection: "sensor.linky_eait", entity_power_injection: "sensor.linky_sinsti", indexes: [{ entity: "sensor.linky_east_hp", name: "Bleu HP" }, { entity: "sensor.linky_east_hc", name: "Bleu HC" }] }, linky()),
  s("Linky: hc_ranges, no gauge", { ...linkyCfg, entity_tariff: undefined, hc_ranges: "01:00-07:00,12:30-14:30", show_gauge: false }, linky()),
  s("Solar: producing", solarCfg, solar()),
  s("Solar: low production", solarCfg, solar("280")),
  s("Solar: night, Hungarian", solarCfg, solar("0"), { locale: { language: "hu", uses24h: true } }),
  s("Washer: smart plug, spinning", washerCfg, laundry()),
  s("Washer: status, remaining, progress, Hungarian", { ...washerCfg, entity: "sensor.washer_status", remaining: "sensor.washer_remaining", progress: "sensor.washer_progress", program: "sensor.washer_program" }, laundry(), { locale: { language: "hu", uses24h: true } }),
  s("Washer: standby", washerCfg, laundry(3)),
  s("Dryer: drying", { ...washerCfg, type: "custom:appliance-dryer-card", name: "Dryer" }, laundry(900)),
  s("Dishwasher: washing", { ...washerCfg, type: "custom:appliance-dishwasher-card", name: "Dishwasher" }, laundry(120)),
  s("Fridge", fridgeCfg, laundry()),
  s("Fridge: door open, too warm", fridgeCfg, { ...laundry(), "sensor.fridge_temp": { state: "11", attributes: { unit_of_measurement: "°C" } }, "binary_sensor.fridge_door": { state: "on", attributes: {} } }),
  s("Water heater: heating, 65 %", boilerCfg, laundry()),
  s("Water heater: leak", boilerCfg, { ...laundry(), "binary_sensor.boiler_leak": { state: "on", attributes: {} }, "sensor.boiler_power": { state: "0", attributes: { unit_of_measurement: "W" } } }),
]);
