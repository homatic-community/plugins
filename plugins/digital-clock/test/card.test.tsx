import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { format } from "../src/format.ts";
import manifest from "../manifest.json" with { type: "json" };

const base = { type: "custom:digital-clock", timeZone: "Europe/Berlin" };
const setup = (config: Record<string, JSONValue> = {}, o: { language?: string; uses24h?: boolean; width?: number } = {}) =>
  render(Card, { manifest, config: { ...base, ...config }, entities: {}, locale: { language: o.language ?? "en", uses24h: o.uses24h ?? true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const lines = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Text").map((t) => r.text(t));
const ctx = { locale: "en", timeZone: "UTC" };
const T = Date.UTC(2026, 5, 15, 12, 4, 9, 70); // Monday 15 June 2026, week 25, day 166

describe("digital-clock", () => {
  it("shows the default time and date lines in the configured zone", async () => {
    const r = await setup();
    expect(lines(r)).toEqual(["14:00", "Mon, Jun 15"]);
  });

  it("timeZone changes the wall clock; no zone uses the device zone", async () => {
    expect((await setup({ timeZone: "Asia/Tokyo" })).text()).toContain("21:00");
    expect((await setup({ timeZone: "America/New_York" })).text()).toContain("08:00");
    const r = await setup({ timeZone: undefined as never });
    expect(lines(r)[0]).toMatch(/^\d\d:\d\d$/);
  });

  it("locale picks names and number order; the default is the app language", async () => {
    expect(lines(await setup({ locale: "de" }))[1]).toContain("Juni");
    expect(lines(await setup({}, { language: "hu" }))[1]).toContain("jún");
  });

  it("follows the app's 12/24 hour setting unless a locale or hour12 is configured", async () => {
    expect(lines(await setup({}, { uses24h: false }))[0]).toMatch(/^02:00\s?PM$/);
    expect(lines(await setup({ firstLineFormat: { hour: "2-digit", minute: "2-digit", hour12: false } }, { uses24h: false }))[0]).toBe("14:00");
  });

  it("firstLineFormat and secondLineFormat take Luxon strings", async () => {
    const r = await setup({ firstLineFormat: "HH:mm:ss", secondLineFormat: "cccc, d LLLL yyyy" });
    expect(lines(r)).toEqual(["14:00:00", "Monday, 15 June 2026"]);
  });

  it("timeFormat and dateFormat override the first and second line formats", async () => {
    const r = await setup({ firstLineFormat: "HH", timeFormat: "H'h' m'm'", secondLineFormat: "yyyy", dateFormat: { weekday: "long", day: "2-digit", month: "short" } });
    expect(lines(r)).toEqual(["14h 0m", "Monday, Jun 15"]);
  });

  it("a format with seconds ticks every second; one without flips on the minute", async () => {
    const r = await setup({ timeFormat: "HH:mm:ss" });
    await r.advance(1000);
    expect(lines(r)[0]).toBe("14:00:01");
    await r.advance(59_000);
    expect(lines(r)[0]).toBe("14:01:00");
    const m = await setup();
    await m.advance(60_000);
    expect(lines(m)[0]).toBe("14:01");
  });

  it("rolls the date over at midnight in the zone", async () => {
    const r = await setup({ timeZone: "Pacific/Kiritimati" }); // UTC+14: 02:00 on the 16th
    expect(lines(r)).toEqual(["02:00", "Tue, Jun 16"]);
  });

  it("luxon tokens", () => {
    const f = (s: string) => format(s, T, ctx);
    expect(f("S SSS")).toBe("70 070");
    expect(f("s ss m mm h hh H HH")).toBe("9 09 4 04 12 12 12 12");
    expect(f("a")).toBe("PM");
    expect(f("d dd c ccc cccc E")).toBe("15 15 1 Mon Monday 1");
    expect(f("L LL LLL LLLL M MM MMM MMMM")).toBe("6 06 Jun June 6 06 Jun June");
    expect(f("y yy yyyy")).toBe("2026 26 2026");
    expect(f("W WW o ooo q kkkk")).toBe("25 25 166 166 2 2026");
    expect(f("Z ZZ ZZZ z")).toBe("+0 +00:00 +0000 UTC");
    expect(f("X x")).toBe(`${Math.floor(T / 1000)} ${T}`);
    expect(f("'at' HH 'o''clock'")).toBe("at 12 oclock");
    expect(format("HH:mm Z", T, { locale: "en", timeZone: "Asia/Kolkata" })).toBe("17:34 +5:30");
    expect(f("t")).toBe("12:04 PM");
    expect(f("T")).toBe("12:04");
    expect(f("DD")).toBe("Jun 15, 2026");
    expect(f("DDDD")).toContain("Monday");
  });

  it("iso weeks at the year boundaries", () => {
    const f = (y: number, m: number, d: number) => format("kkkk-'W'WW", Date.UTC(y, m - 1, d, 12), ctx);
    expect(f(2021, 1, 1)).toBe("2020-W53");
    expect(f(2024, 12, 30)).toBe("2025-W01");
    expect(f(2026, 1, 1)).toBe("2026-W01");
  });

  it("an unknown zone, locale or format shows a message instead of the clock", async () => {
    expect((await setup({ timeZone: "Mars/Olympus" })).text()).toContain("Unknown time zone");
    expect((await setup({ locale: "x" })).text()).toContain("Unknown locale");
    expect((await setup({ timeFormat: { hour: "bogus" } })).text()).toContain("not valid");
    expect((await setup({ timeZone: "Mars/Olympus" }, { language: "hu" })).text()).toContain("Ismeretlen időzóna");
  });

  it("ignores empty or wrongly typed options and falls back to the defaults", async () => {
    const r = await setup({ timeFormat: "", firstLineFormat: 5 as never, dateFormat: [] as never, locale: "" });
    expect(lines(r)).toEqual(["14:00", "Mon, Jun 15"]);
  });

  it("scales the text with the card width and keeps long formats on one line", async () => {
    const narrow = await setup({ timeFormat: "HH:mm:ss" }, { width: 160 });
    const wide = await setup({ timeFormat: "HH:mm:ss" }, { width: 358 });
    const size = (r: Awaited<ReturnType<typeof setup>>) => Number(r.findAll("Text")[0]!.props.size);
    expect(size(narrow)).toBeLessThan(size(wide));
    expect(size(wide) * 8 * 0.58).toBeLessThanOrEqual(358);
    for (const t of wide.findAll("Text")) expect(t.props.lineLimit).toBe(1);
  });

  it("uses the mock clock", () => { expect(mock.NOW).toBe(T - (4 * 60 + 9) * 1000 - 70); });
});
