// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { at, config, entities, single, timer } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, cfg: Record<string, unknown>, ents: Record<string, unknown> = entities(), extra: Record<string, unknown> = {}) =>
  ({ name, config: cfg, entities: ents as never, locale: en, ...extra });

export default defineStories([
  s("Timers", { ...config, name: "Timers" }),
  s("Hungarian", config, entities(), { locale: { language: "hu", uses24h: true } }),
  s("Single timer", single),
  s("Filter and show_empty", { ...config, filter: true, entities: [...config.entities, "timer.alarm_three"] }),
  s("Nothing running", { ...config, entities: ["timer.alarm_three"], filter: true, show_empty: "Nothing running" }),
  s("Compressed with a header entity", { ...config, compressed: true, icon: "mdi:water-outline", active_icon: "mdi:water", header_entity: "binary_sensor.sprinklers", header_secondary: "last-changed" }),
  s("Rename entities and statuses", { ...config, entities: ["timer.alarm", { entity: "timer.alarm_three", name: "Alarm Three", icon: "mdi:circle", translations: { idle: "Gas, gas, gas!" } }] }),
  s("The sun", { type: "custom:timer-bar-card", name: "Sun", text_width: "5em", bar_radius: "4px", entities: [
    { entity: "sun.sun", name: "Sunrise", icon: "mdi:weather-sunset-up", active_state: "below_horizon", end_time: { attribute: "next_rising" }, translations: { above_horizon: "Not yet" } },
    { entity: "sun.sun", name: "Sunset", icon: "mdi:weather-sunset-down", active_state: "above_horizon", end_time: { attribute: "next_setting" }, translations: { below_horizon: "Not yet" } },
  ] }),
  s("Start and end time", { ...single, entity: "sensor.station", name: "Station 14" }),
  s("Durations from another entity", { ...single, entity: "switch.cat_toy", end_time: { fixed: at(10) }, duration: { entity: "input_number.slider", units: "seconds" } }),
  s("Duration from a script", { ...single, entity: "switch.cat_toy", name: "Cat toy", duration: { script: "script.on_10s" }, remain_time: { fixed: 10 } }),
  s("Guess mode", { ...single, entity: "sensor.washer", guess_mode: true, end_time: { attribute: "end" }, duration: { fixed: "1:00:00" } }),
  s("No entity, fixed state", { type: "custom:timer-bar-card", name: "Oven", state: { fixed: "active" }, start_time: { fixed: at(-45) }, duration: { fixed: "0:03:00" } }),
  s("Styled bar", { ...single, bar_height: "16px", bar_foreground: "orange", bar_background: "#444444", bar_radius: "8px", bar_width: "40%", text_width: "5em" }),
  s("Receding bar", { ...single, invert: true, bar_direction: "rtl", bar_radius: "4px" }),
  s("Only the bar", { ...single, layout: "full_row", text_width: "0px" }),
  s("Hidden name", { ...single, layout: "hide_name" }),
  s("Format", { ...single, format: "%MM:%SS / %dur:MM:%dur:SS" }),
  s("Modifications", { ...single, modifications: [{ elapsed: "40%", bar_foreground: "orange", active_icon: "mdi:fire", bar_height: "12px" }, { elapsed: "70%", bar_foreground: "red", active_icon: "mdi:fire-alert" }] }, { "timer.alarm": timer("Alarm", "active", 40) }),
  s("Image and state colour", { ...single, image: "/local/timer.png", state_color: true }),
  s("Actions", { ...single, tap_action: { action: "toggle", entity: "switch.cat_toy" }, hold_action: { action: "more-info" } }),
  s("Mushroom", { ...single, mushroom: { color: "green" } }),
  s("Mushroom, vertical", { ...single, mushroom: { layout: "vertical", secondary_info: "last-changed" } }),
  s("Paper buttons row", { ...config, extend_paper_buttons_row: { position: "right", buttons: [{ icon: "mdi:party-popper" }] } }),
  s("Debug", { ...single, debug: true }),
  s("Unavailable", single, { "timer.alarm": { state: "unavailable", attributes: { friendly_name: "Alarm" } } }),
  s("Action error", { ...single, tap_action: { action: "toggle", entity: "switch.cat_toy" } }, entities(), { serviceError: "EFAILED", play: async (r: import("@homatic/testing").Rendered) => { await r.press(r.find("Pressable")); } }),
  s("Missing entity option", { type: "custom:timer-bar-card" }, {}),
  s("Entity not found", { ...single, entity: "timer.none" }, {}),
]);
