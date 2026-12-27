// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, fp1e, fp1eCfg, ld2410, ld2450, ld2450Cfg, mr60 } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });

export default defineStories([
  s("Aqara FP1E: moving", fp1eCfg, fp1e()),
  s("Still", fp1eCfg, fp1e("on", "static")),
  s("Clear, Hungarian", fp1eCfg, fp1e("off"), { locale: { language: "hu", uses24h: true } }),
  s("Offline", fp1eCfg, fp1e("unavailable")),
  s("LD2410: gate range, distance in cm", { entity: "binary_sensor.office_radar_target", movement_entity: "binary_sensor.office_radar_moving_target", distance_entity: "sensor.office_radar_detection_distance", range_entity: "number.office_radar_max_move_distance_gate", distance_unit: "cm" }, ld2410()),
  s("MR60BHA2: two people, heart and breath", { entity: "binary_sensor.bedroom_has_target", heart_rate_entity: "sensor.bedroom_heart_rate", breath_rate_entity: "sensor.bedroom_breath_rate", target_count_entity: "sensor.bedroom_num_targets" }, mr60()),
  s("LD2450 plan view: targets, zones, room", ld2450Cfg, ld2450()),
  s("Plan view turned 30°, flipped", { ...ld2450Cfg, installation_angle: 30, flip_x: true }, ld2450()),
  s("Compact: icon", { ...fp1eCfg, compact: true }, fp1e()),
  s("Compact: side", { ...fp1eCfg, compact: "side" }, fp1e()),
  s("Extra entities, no scale, no since", { ...fp1eCfg, show_scale: false, show_since: false, entities: ["sensor.living_room_temperature", { entity: "sensor.living_room_illuminance", name: "Lux", icon: "mdi:sun-wireless" }] }, fp1e()),
  s("Missing entity", {}, {}),
]);
