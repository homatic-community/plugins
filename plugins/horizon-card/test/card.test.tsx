import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { moonDisc, visibleFields } from "../src/index.tsx";
import { moonEvents, moonSky, solarNoon, sunDay, sunSky } from "../src/astro.ts";
import manifest from "../manifest.json" with { type: "json" };
import { allFields, BUDAPEST, ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; uses24h?: boolean } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: o.uses24h ?? true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const hhmm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
const mins = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

describe("horizon-card astronomy", () => {
  it("Budapest, mid June: sunrise, noon and sunset within a few minutes of the known values", () => {
    const noon = solarNoon(mock.NOW, BUDAPEST.latitude, BUDAPEST.longitude);
    const d = sunDay(noon, BUDAPEST.latitude, BUDAPEST.longitude);
    expect(Math.abs(mins(hhmm(noon)) - (10 * 60 + 46))).toBeLessThan(6);
    expect(Math.abs(mins(hhmm(d.sunrise!)) - (2 * 60 + 52))).toBeLessThan(8);
    expect(Math.abs(mins(hhmm(d.sunset!)) - (18 * 60 + 40))).toBeLessThan(10);
    expect(d.dawn!).toBeLessThan(d.sunrise!);
    expect(d.dusk!).toBeGreaterThan(d.sunset!);
    expect(sunSky(noon, BUDAPEST.latitude, BUDAPEST.longitude).alt).toBeGreaterThan(64);
    expect(Math.abs(sunSky(noon, BUDAPEST.latitude, BUDAPEST.longitude).az - 180)).toBeLessThan(3);
  });
  it("polar day has no sunset; moon events are within the window", () => {
    const noon = solarNoon(Date.UTC(2026, 5, 21, 12), 78, 15);
    const d = sunDay(noon, 78, 15);
    expect(d.sunset).toBeUndefined();
    expect(d.sunrise).toBeUndefined();
    const m = moonEvents(mock.NOW - 12 * 3600_000, mock.NOW + 12 * 3600_000, BUDAPEST.latitude, BUDAPEST.longitude);
    for (const t of [m.rise, m.set]) if (t !== undefined) expect(Math.abs(t - mock.NOW)).toBeLessThanOrEqual(12 * 3600_000);
    expect(moonSky(mock.NOW, 47.5, 19.04).alt).toBeLessThan(91);
  });
  it("moon disc polygon rotates and mirrors", () => {
    const waxing = moonDisc(90, 24, 0), waning = moonDisc(270, 24, 0), rotated = moonDisc(90, 24, 45);
    expect(waxing).not.toBe(waning);
    expect(waxing).not.toBe(rotated);
    expect(waxing.endsWith("Z")).toBe(true);
  });
  it("fields: defaults, false, sun/moon fall back to the shared option", () => {
    expect(visibleFields(undefined)).toMatchObject({ sunrise: true, azimuth: false, moonrise: false });
    expect(Object.values(visibleFields(false)).every((v) => v === false)).toBe(true);
    expect(visibleFields({ azimuth: true, moon_azimuth: false })).toMatchObject({ sun_azimuth: true, moon_azimuth: false });
    expect(visibleFields({ elevation: true })).toMatchObject({ sun_elevation: true, moon_elevation: true });
  });
});

describe("horizon-card", () => {
  it("default: graph with sun, moon and the five times", async () => {
    const r = await setup({});
    const t = r.text();
    for (const x of ["Dawn", "Sunrise", "Noon", "Sunset", "Dusk"]) expect(t).toContain(x);
    expect(t).not.toContain("Azimuth");
    expect(t).not.toContain("Moonrise");
    expect(r.findAll("Path").length).toBeGreaterThan(5);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:white-balance-sunny")).toBe(true);
    expect(t).toMatch(/(\d\d:\d\d.*){5}/);
  });
  it("needs a location", async () => {
    expect((await setup({}, { ents: ents(null) })).text()).toContain("No location");
    expect((await setup({ latitude: 47.5, longitude: 19 }, { ents: ents(null) })).text()).toContain("Sunrise");
  });
  it("latitude and longitude override the home zone", async () => {
    const a = await setup({ latitude: -33.9, longitude: 151.2 });
    const b = await setup({});
    expect(a.text()).not.toBe(b.text());
  });
  it("title, icon, sun, moon, graph and lines switches", async () => {
    const r = await setup({ title: "Sky", icon: "mdi:weather-sunset" });
    expect(r.text()).toContain("Sky");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset")).toBe(true);
    const plain = await setup({});
    const noSun = await setup({ sun: false });
    expect(noSun.findAll("Icon").some((i) => i.props.name === "mdi:white-balance-sunny")).toBe(false);
    const noMoon = await setup({ moon: false });
    expect(noMoon.findAll("VStack").length).toBeLessThan(plain.findAll("VStack").length);
    expect((await setup({ graph: false })).findAll("Path")).toHaveLength(0);
    const noLines = await setup({ sunrise_sunset_lines: false });
    expect(noLines.findAll("Path").length).toBe(plain.findAll("Path").length - 2);
  });
  it("fields: everything on", async () => {
    const r = await setup({ fields: allFields });
    for (const x of ["Sun Azimuth", "Sun Elevation", "Moon Azimuth", "Moon Elevation", "Moonrise", "Moonset"]) expect(r.text()).toContain(x);
    expect(r.text()).toMatch(/\d+\.\d°/);
    expect(r.text()).toMatch(/Waxing|Waning|First|Last|New|Full/);
    expect((await setup({ fields: false })).text()).not.toContain("Sunrise");
    const some = await setup({ fields: { sunrise: false, sunset: false, dawn: false, dusk: false, noon: true, sun_azimuth: true } });
    expect(some.text()).toContain("Noon");
    expect(some.text()).not.toContain("Sunrise");
    expect(some.text()).toContain("Sun Azimuth");
    expect(some.text()).not.toContain("Moon Azimuth");
  });
  it("time_format, number_format, time_zone and language", async () => {
    const h12 = await setup({ time_format: "12", fields: { noon: true, sunrise: false, sunset: false, dawn: false, dusk: false } });
    expect(h12.text()).toMatch(/\d{1,2}:\d\d (AM|PM)/);
    const h24 = await setup({ time_format: "24", fields: { noon: true, sunrise: false, sunset: false, dawn: false, dusk: false } }, { uses24h: false });
    expect(h24.text()).toMatch(/\d\d:\d\d/);
    const comma = await setup({ number_format: "decimal_comma", fields: { azimuth: true, sunrise: false, sunset: false, dawn: false, dusk: false, noon: false } });
    expect(comma.text()).toMatch(/\d+,\d°/);
    const dot = await setup({ number_format: "comma_decimal", language: "hu", fields: { azimuth: true } } as never);
    expect(dot.text()).toMatch(/\d+\.\d°/);
    const tokyo = await setup({ time_zone: "Asia/Tokyo", fields: { noon: true, sunrise: false, sunset: false, dawn: false, dusk: false } });
    const utc = await setup({ fields: { noon: true, sunrise: false, sunset: false, dawn: false, dusk: false } });
    expect(tokyo.text()).not.toBe(utc.text());
    expect((await setup({ time_zone: "Nope/Zone" })).text()).toContain("Unknown time zone");
    expect((await setup({ language: "hu" })).text()).toContain("Napkelte");
  });
  it("now overrides the clock and refresh_period 0 freezes it", async () => {
    const a = await setup({ now: "2026-12-21T09:00:00Z", fields: { noon: true, sunrise: true, sunset: true, dawn: false, dusk: false } });
    const b = await setup({ fields: { noon: true, sunrise: true, sunset: true, dawn: false, dusk: false } });
    expect(a.text()).not.toBe(b.text());
    const f = await setup({ refresh_period: 0 });
    f.advance(5 * 60_000);
    await f.settle();
    expect(f.text()).toContain("Noon");
  });
  it("southern hemisphere flips the graph and the time order; southern_flip false keeps it", async () => {
    const north = await setup({ latitude: 47.5, longitude: 19 });
    const south = await setup({ latitude: -33.9, longitude: 151.2, time_zone: "Australia/Sydney" });
    const order = (r: typeof north) => ["Dawn", "Sunrise", "Noon", "Sunset", "Dusk"].map((l) => r.text().indexOf(l));
    expect(order(north)).toEqual([...order(north)].sort((x, y) => x - y));
    expect(order(south)).toEqual([...order(south)].sort((x, y) => y - x));
    const noflip = await setup({ latitude: -33.9, longitude: 151.2, southern_flip: false, time_zone: "Australia/Sydney" });
    expect(order(noflip)).toEqual([...order(noflip)].sort((x, y) => x - y));
  });
  it("moon_phase_rotation changes the moon", async () => {
    const a = await setup({ fields: { moon_phase: true }, moon_phase_rotation: 0 });
    const b = await setup({ fields: { moon_phase: true }, moon_phase_rotation: 90 });
    const d = (r: typeof a) => r.findAll("Path").map((p) => p.props.d).join("|");
    expect(d(a)).not.toBe(d(b));
  });
  it("narrow card, unmount", async () => {
    const r = await setup({ fields: allFields }, { width: 220 });
    expect(r.text()).toContain("Sunrise");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
