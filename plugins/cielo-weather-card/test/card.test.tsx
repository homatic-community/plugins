import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { arcFraction, moonPhase, skyBands, sunElevation, sunEvents } from "../src/sky.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const NIGHT = Date.UTC(2026, 5, 15, 23, 0);
const setup = (config: Record<string, unknown>, o: { ents?: Record<string, unknown>; language?: string; width?: number; forecasts?: unknown; now?: number } = {}) =>
  render(Card, { now: o.now, manifest, config: { ...minimal, ...config } as Record<string, JSONValue>, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? mock.forecast) as never,
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } });

describe("cielo sky model", () => {
  it("sun position, events, moon and colours", () => {
    const noon = Date.UTC(2026, 5, 21, 11, 0);
    expect(sunElevation(noon, 47.5, 19)).toBeGreaterThan(60);
    expect(sunElevation(Date.UTC(2026, 5, 21, 23, 0), 47.5, 19)).toBeLessThan(-10);
    const ev = sunEvents(noon, 47.5, 19);
    expect(new Date(ev.rise!).getUTCHours()).toBe(2);
    expect(new Date(ev.set!).getUTCHours()).toBe(18);
    expect(moonPhase(Date.UTC(2000, 0, 6, 18, 14))).toBeCloseTo(0, 3);
    expect(arcFraction(5, 0, 10)).toBe(0.5);
    expect(arcFraction(11, 0, 10)).toBeUndefined();
    expect(skyBands(40, "sunny")[0]).not.toBe(skyBands(-20, "sunny")[0]);
    expect(skyBands(40, "cloudy")).toHaveLength(12);
  });
});

describe("cielo-weather-card", () => {
  it("hero: name, temperature, condition, high/low, metrics, forecasts", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("Weather Home".length ? "Home" : "");
    expect(t).toContain("18°");
    expect(t).toContain("Partly cloudy");
    expect(t).toContain("Wind");
    expect(t).toContain("11 km/h");
    expect(t).toContain("62%");
    expect(t).toContain("Today");
    expect(r.findAll("Chart").length).toBeGreaterThan(0);
    expect(r.findAll("Path").some((p) => p.props.fill === "#fff6d8")).toBe(true);
  });
  it("needs a weather entity", async () => {
    expect((await setup({ entity: undefined })).text()).toContain("weather entity");
    expect((await setup({ entity: "sensor.x" })).text()).toContain("weather domain");
    expect((await setup({}, { ents: { ...ents(), "weather.home": "unavailable" } })).text()).toContain("unavailable");
  });
  it("sensors override the readings with unit conversion", async () => {
    const r = await setup({ sensors: { temperature: "sensor.outdoor_temperature", humidity: "sensor.outdoor_humidity" } });
    expect(r.text()).toContain("18°");
    expect(r.text()).toContain("48%");
  });
  it("metrics list, decimals, name, sunrise", async () => {
    const r = await setup({ metrics: ["feels_like", "sunrise", "sunset", "nonsense"], decimals: 1, name: "Cottage" });
    const t = r.text();
    expect(t).toContain("Cottage");
    expect(t).toContain("18.0°");
    expect(t).toContain("Sunrise");
    expect(t).toContain("19:10");
    expect(t).not.toContain("Humidity");
  });
  it("clock styles, 12h", async () => {
    expect((await setup({ show_clock: true })).text()).toContain("12:00");
    expect((await setup({ show_clock: true, time_format: "12h" })).text()).toContain("12:00 PM");
    const a = await setup({ show_clock: true, clock_style: "analog" });
    expect(a.findAll("Path").some((p) => p.props.fill === "#e53935")).toBe(true);
    expect((await setup({ show_clock: true, clock_style: "flip" })).text()).toContain("12");
  });
  it("night sky with stars and moon; rain animates", async () => {
    const n = await setup({}, { ents: ents({ sun: "below_horizon", condition: "clear-night" }), now: NIGHT });
    expect(n.findAll("Path").some((p) => p.props.fill === "#e8ecf5")).toBe(true);
    const r = await setup({}, { ents: ents({ condition: "pouring" }) });
    expect(r.findAll("Path").some((p) => p.props.flowSpeed === 120)).toBe(true);
  });
  it("tap opens more-info; scrubbing a day previews it and Now resets", async () => {
    const r = await setup({ show_hourly: false });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "weather.home" });
    const rows = r.findAll("Pressable").filter((p) => p.props.fillWidth);
    await r.press(rows[2]!);
    expect(r.text()).toContain("Now");
    await r.press(r.findAll("Pressable").filter((p) => JSON.stringify(p).includes("\"Now\"")).at(-1)!);
    expect(r.text()).not.toContain("Now");
  });
  it("hourly select previews the hour", async () => {
    const r = await setup({ show_daily: false });
    await r.select(r.findAll("Chart")[0]!, { series: 0, index: 3 });
    expect(r.text()).toContain("Now");
  });
  it("kiosk with extra entities and bulletin; hungarian", async () => {
    const r = await setup({ layout: "kiosk", extra_entities: ["sensor.living_room_temperature", { entity: "sensor.outdoor_humidity", name: "Outside", icon: "mdi:water" }], bulletin: "sensor.weather_report", bulletin_attribute: "text" }, { language: "hu" });
    const t = r.text();
    expect(t).toContain("Sunny spells");
    expect(t).toContain("Outside");
    expect(t).toContain("21.4 °C");
    expect(t).toContain("Részben felhős");
    expect(t).toContain("12:00");
  });
  it("no forecast", async () => {
    expect((await setup({}, { forecasts: {} })).text()).toContain("No forecast");
  });
});
