// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";

const base = { type: "custom:digital-clock", timeZone: "Europe/Berlin" };
const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...base, ...config }, entities: {}, locale: en, ...extra });

export default defineStories([
  s("Default", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("12 hour clock (app setting)", {}, { locale: { language: "en", uses24h: false } }),
  s("Time zone: Tokyo", { timeZone: "Asia/Tokyo" }),
  s("Time zone: Kolkata, half hour offset", { timeZone: "Asia/Kolkata", firstLineFormat: "HH:mm ZZ" }),
  s("Locale: German", { locale: "de" }),
  s("firstLineFormat and secondLineFormat as Luxon strings", { firstLineFormat: "HH:mm:ss", secondLineFormat: "cccc, d LLLL yyyy" }),
  s("firstLineFormat and secondLineFormat as objects", { firstLineFormat: { hour: "numeric", minute: "2-digit", hour12: true }, secondLineFormat: { dateStyle: "full" } }),
  s("timeFormat and dateFormat override", { firstLineFormat: "HH", timeFormat: "H'h' mm'm'", secondLineFormat: "yyyy", dateFormat: { weekday: "long", day: "2-digit", month: "short" } }),
  s("Longest sensible lines", { timeFormat: "HH:mm:ss.SSS", dateFormat: "cccc, d LLLL yyyy 'week' W" }),
  s("Narrow card", { timeFormat: "HH:mm:ss" }, { layout: { width: 160 } }),
  s("Unknown time zone", { timeZone: "Mars/Olympus" }),
  s("Unknown locale", { locale: "x" }),
  s("Invalid format", { timeFormat: { hour: "bogus" } }),
]);
