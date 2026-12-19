// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, history, minimal, statistics } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, history: history as never, statistics: statistics as never, ...extra });
const two = [{ entity: "sensor.wind_speed", name: "Wind", current_speed_arrow: true }, { entity: "sensor.wind_gust", name: "Gust", output_speed_unit: "kph", speed_range_beaufort: false, speed_range_step: 20, speed_range_max: 80 }];

export default defineStories([
  s("Default", {}),
  s("Hungarian", { title: "Szél" }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Title, 8 directions, lower opacity", { title: "Wind", rose_config: { wind_direction_count: 8, rose_opacity: 0.6 } }),
  s("32 directions", { rose_config: { wind_direction_count: 32 } }),
  s("Circles and outer percentage", { rose_config: { cirlce_count: 6, outer_circle_percentage: 30 } }),
  s("North offset 45", { rose_config: { windrose_draw_north_offset: 45 } }),
  s("First segment in the leaves", { rose_config: { first_segment_in_leaves: true } }),
  s("Centre circle text and size", { rose_config: { center_circle: { size: 80, text: "${match-count}", text_size: 30 } } }),
  s("No centre circle", { rose_config: { center_circle: { enabled: false } } }),
  s("Background image", { rose_config: { background_image: "/local/windrose-bg.png" } }),
  s("Direction labels: all and custom", { direction_labels: { cardinal_direction_letters: "NOZW", show_intercardinal_directions: true, show_secondary_intercardinal_directions: true, custom_labels: { N: "É" } } }),
  s("Direction letters sensor", { wind_direction_entity: { entity: "sensor.wind_letters" } }),
  s("Direction from an attribute with compensation", { wind_direction_entity: { entity: "sensor.wind_attr", attribute: "bearing", direction_compensation: 30 } }),
  s("Statistics data, hourly", { data_period: { use_statistics: true, statistics_period: "hour", period_back: "-7d", statistics_type: "max" } }),
  s("Two speed bars with current speed arrows", { windspeed_entities: two }),
  s("Speed bar on the right", { windspeed_bar_location: "right", windspeed_entities: two.slice(0, 1) }),
  s("Speed bars hidden", { hide_windspeed_bar: true }),
  s("Custom speed ranges in knots", { windspeed_entities: [{ entity: "sensor.wind_speed", name: "Wind", output_speed_unit: "knot", speed_range_beaufort: false, speed_ranges: [{ from_value: 0, color: "#cfe8ff" }, { from_value: 4, color: "#6fb1ff" }, { from_value: 11, color: "#2b6fd6" }, { from_value: 17, color: "#d33" }] }] }),
  s("Dynamic ranges and speed compensation", { windspeed_entities: [{ entity: "sensor.wind_speed", name: "Wind", speed_range_beaufort: false, speed_compensation_factor: 1.5, dynamic_speed_ranges: [{ average_above: 0, step: 3, max: 15 }, { average_above: 10, step: 6, max: 36 }] }] }),
  s("Beaufort output", { windspeed_entities: [{ entity: "sensor.wind_speed", name: "Wind", output_speed_unit: "bft" }] }),
  s("Current direction arrow (in, from)", { current_direction: { show_arrow: true, arrow_size: 60 } }),
  s("Current direction arrow (out, to)", { current_direction: { show_arrow: true, arrow_direction: "out", arrow_locatoin: "to" }, colors: { rose_current_direction_arrow: "#0066ff" } }),
  s("Arrow hidden below speed", { current_direction: { show_arrow: true, hide_direction_below_speed: 10 } }),
  s("Compass rotation", { compass_direction: { auto_rotate: true, entity: "sensor.compass" } }),
  s("Corner info", { corner_info: {
    top_left: { entity: "sensor.wind_speed", label: "Speed", unit: " kn", input_unit: "mps", output_unit: "knots", precision: 1 },
    top_right: { entity: "sensor.wind_dir", label: "Direction", input_unit: "degrees", output_unit: "letters", color: "#d33" },
    bottom_left: { entity: "sensor.temp", label: "Temperature", unit: "°C" },
    bottom_right: { entity: "sensor.wind_letters", label: "Bearing", input_unit: "letters", output_unit: "degrees", unit: "°" },
  } }),
  s("Text blocks", { text_blocks: { top: { text: "Matches: ${match-count} of ${direction-count}", text_size: 14 }, bottom: { text: "Max ${max-speed} m/s, median ${median-speed}, calm ${calm-percentage}% (${wind-description})", text_color: "#2b6fd6" } } }),
  s("Buttons: periods, shift and speed", { data_period: undefined, windspeed_entities: two, buttons_config: { location: "bottom", default_colors: { active_color: "#000000", active_bg_color: "#ffe066", color: "#2b6fd6" }, buttons: [
    { type: "period_selector", button_text: "6h", period_back: "-6h" },
    { type: "period_selector", button_text: "24h", period_back: "-24h", active: true },
    { type: "period_selector", button_text: "7d", period_back: "-7d" },
    { type: "period_shift", button_text: "-1d", shift_period: "-1d", new_row: true },
    { type: "period_shift", button_text: "+1d", shift_period: "+1d" },
    { type: "windrose_speed_selector", button_text: "Wind", windspeed_entity_index: 0, active: true },
    { type: "windrose_speed_selector", button_text: "Gust", windspeed_entity_index: 1 },
  ] } }),
  s("Buttons on top below text", { buttons_config: { location: "top-below-text", buttons: [{ type: "period_selector", button_text: "12h", period_back: "-12h", active: true }, { type: "period_selector", button_text: "3d", period_back: "-3d" }] }, text_blocks: { top: { text: "Period ${period-hours} h" } } }),
  s("Period presets and dates", { data_period: { preset_period: "yesterday" }, text_blocks: { top: { text: "${start-date} ${start-time} to ${end-time}" } } }),
  s("Period over 31 days", { data_period: { preset_period: "last_6_months" } }),
  s("Matching strategy time-frame", { matching_strategy: { name: "time-frame", time_interval: 600 } }),
  s("Colours", { colors: { rose_lines: "#7a8aa0", bar_border: "#7a8aa0", rose_center_background: "#ffe066", rose_center_percentage: "#222222", rose_percentages: "#2b6fd6", bar_name: "#d33", rose_cardinal_direction_labels: "#2b6fd6" }, windspeed_entities: two.slice(0, 1) }),
  s("Actions", { corner_info: { top_left: { entity: "sensor.temp", label: "T" } }, actions: { windrose: { tap_action: { action: "more-info", entity: "sensor.wind_dir" } }, top_left: { tap_action: { action: "more-info" } } } }),
  s("Action fails", { actions: { windrose: { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } } } }, ents(), {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("No data in the period", {}, ents(), { history: (() => []) as never }),
  s("Direction entity unavailable", {}, { ...ents(), "sensor.wind_dir": "unavailable" }),
  s("Narrow card", {}, ents(), { layout: { width: 240 } }),
  s("Missing direction entity", { wind_direction_entity: undefined }),
  s("Missing speed entities", { windspeed_entities: [] }),
]);
