// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });
const full = { moon_entity: "sensor.moon", weather_entity: "weather.home", solar_entity: "sensor.solar", solar_decimals: 0, temperature_decimals: 1 };

export default defineStories([
  s("Classic, default times"),
  s("Classic, evening", {}, ents({ elevation: 18, azimuth: 285 })),
  s("Dawn", {}, ents({ elevation: 4, azimuth: 80 })),
  s("Calculated height", { view_mode: "calculated", ...full }),
  s("Arc with badges", { view_mode: "arc", ...full, state_position: "above", show_degrees: true }),
  s("Dome with compass", { view_mode: "dome", sun_size: 40 }),
  s("Night with the moon on the arc", { view_mode: "arc", show_night_arc: true, moon_entity: "sensor.moon", moon_phase_position: "above", show_moon_icon_in_text: true }, ents({ elevation: -14, azimuth: 330 })),
  s("Night, classic", { moon_entity: "sensor.moon", times_to_show: ["next_rising", "moon_phase"] }, ents({ elevation: -14, azimuth: 330, moon: "full_moon" })),
  s("All times", { ...full, times_to_show: ["next_dawn", "next_rising", "next_noon", "next_setting", "next_dusk", "next_midnight", "daylight_duration", "moon_phase", "weather"], show_degrees_in_list: true }),
  s("Times on the right, block", { time_position: "right", time_list_format: "block", view_mode: "arc", times_to_show: ["next_rising", "next_setting", "daylight_duration"] }),
  s("Times above, no dividers, 12 hour", { time_position: "above", show_dividers: false, use_12h_format: true }),
  s("Without image", { show_image: false, title: "Sun", ...full, times_to_show: ["next_rising", "next_setting", "weather"] }),
  s("Southern hemisphere", { hemisphere: "south", view_mode: "arc" }, ents({ elevation: 45, azimuth: 10 })),
  s("Custom thresholds", { morning_azimuth: 120, noon_azimuth: 170, afternoon_azimuth: 220, dusk_elevation: 3 }),
  s("German", { language: "de", ...full, times_to_show: ["next_rising", "next_setting", "moon_phase"] }),
  s("Unknown sun entity", { entity: "sun.nope" }, {}),
  s("Missing entity", { entity: undefined }),
]);
