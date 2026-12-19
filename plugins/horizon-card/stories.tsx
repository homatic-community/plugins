// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { allFields, ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, ...extra });
const only = (f: Record<string, boolean>) => ({ sunrise: false, sunset: false, dawn: false, noon: false, dusk: false, ...f });

export default defineStories([
  s("Default (home zone)", {}),
  s("Hungarian", { fields: allFields }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Title and icon", { title: "Horizon", icon: "mdi:weather-sunset" }),
  s("All fields", { title: "Everything", fields: allFields }),
  s("Graph only", { fields: false, title: "Sky" }),
  s("Fields only", { graph: false }),
  s("Only noon and Sun azimuth", { fields: { ...only({ noon: true }), sun_azimuth: true, sun_elevation: true } }),
  s("Moon fields", { fields: { ...only({}), moonrise: true, moonset: true, moon_azimuth: true, moon_elevation: true, moon_phase: true } }),
  s("No moon", { moon: false }),
  s("No sun", { sun: false }),
  s("No sunrise and sunset lines", { sunrise_sunset_lines: false }),
  s("Southern hemisphere (flipped)", { latitude: -33.9, longitude: 151.2, time_zone: "Australia/Sydney", fields: { azimuth: true } }),
  s("Southern hemisphere, no flip", { latitude: -33.9, longitude: 151.2, time_zone: "Australia/Sydney", southern_flip: false }),
  s("Own coordinates and zone", { latitude: 35.68, longitude: 139.69, time_zone: "Asia/Tokyo", title: "Tokyo" }, ents(null)),
  s("Midnight sun", { latitude: 78.2, longitude: 15.6, time_zone: "Arctic/Longyearbyen", now: "2026-06-21T22:00:00Z" }, ents(null)),
  s("Evening (now)", { now: "2026-06-15T17:30:00Z", fields: { ...allFields, moon_phase: true } }),
  s("Night (now)", { now: "2026-06-15T23:30:00Z", fields: { moonrise: true, moonset: true, moon_phase: true } }),
  s("Moon phase, default rotation", { now: "2026-06-22T20:00:00Z", fields: { moon_phase: true, moonrise: true, moonset: true } }),
  s("Moon phase rotation 90", { now: "2026-06-22T20:00:00Z", moon_phase_rotation: 90, fields: { moon_phase: true } }),
  s("12-hour clock", { time_format: "12" }),
  s("Decimal comma", { number_format: "decimal_comma", fields: { azimuth: true, elevation: true } }),
  s("Frozen clock (refresh 0)", { refresh_period: 0 }),
  s("Narrow card", { fields: allFields }, ents(), { layout: { width: 220 } }),
  s("No location", {}, ents(null)),
  s("Bad time zone", { time_zone: "Nope/Zone" }),
]);
