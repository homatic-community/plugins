import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { hexOf } from "../src/index.tsx";
import { capacityWh, etaHours, liveCurve, tieredCost, tiersOf, tomorrowIoHours, watts } from "../src/energy.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, full } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, e: Record<string, unknown> = ents(), o: { language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...full, ...config } as Record<string, JSONValue>, entities: e as never, forecasts: mock.forecast as never, locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } });

describe("solar-weather-card model", () => {
  it("units, capacity, eta, pricing, curves, colours", () => {
    expect(watts(mock.sensor("sensor.a", 1.5, { unit: "kW" }))).toBe(1500);
    expect(watts(mock.sensor("sensor.a", 1.5, { unit: "W" }), "kW")).toBe(1500);
    expect(watts(mock.sensor("sensor.a", "unavailable" as never))).toBeUndefined();
    expect(capacityWh(26880, undefined, undefined)).toBe(26880);
    expect(capacityWh("", 100, 51.2)).toBeCloseTo(5120);
    expect(capacityWh("", undefined, undefined)).toBe(26880);
    expect(etaHours(50, 1000, 10000)).toBe(5);
    expect(etaHours(50, -2500, 10000)).toBe(2);
    expect(etaHours(50, 3, 10000)).toBeUndefined();
    const t = tiersOf("50:1984,100:2050,∞:3000");
    expect(tieredCost(120, t)).toBe(50 * 1984 + 50 * 2050 + 20 * 3000);
    expect(tiersOf("")).toHaveLength(6);
    expect(liveCurve("6:100,7.5:900,bad")).toEqual([[6, 100], [7.5, 900]]);
    expect(tomorrowIoHours(mock.sensor("sensor.t", 1, { attributes: { timelines: [{ intervals: [{ startTime: "2026-06-15T13:00:00Z", values: { temperature: 30, weatherCode: 4001 } }] }] } } as never))[0]?.condition).toBe("rainy");
    expect(hexOf("rgba(40, 230, 160, 0.9)")).toBe("#28e6a0");
    expect(hexOf("#ABC")).toBe("#aabbcc");
  });
});

describe("solar-weather-card", () => {
  it("weather, sun arc, diagram, rooms, chart, bars, stats, battery", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("12:00");
    expect(t).toContain("32°C");
    expect(t).toContain("Sunny");
    expect(t).toContain("Tomorrow");
    expect(t).toContain("4.20 kW");
    expect(t).toContain("Battery 76%");
    expect(t).toContain("Import");
    expect(t).toContain("2.75 kW");
    expect(t).toContain("Online");
    expect(t).toContain("Kitchen");
    expect(t).toContain("1.25 kW");
    expect(t).toContain("Actual today");
    expect(t).toContain("69%");
    expect(t).toContain("Saving");
    expect(r.findAll("Chart").length).toBe(1);
    expect(r.findAll("Path").filter((p) => p.props.flowSpeed).length).toBe(4);
    expect(t).toContain("to full");
  });
  it("directions: battery discharging, grid exporting, inverter off, dual modes", async () => {
    const r = await setup({}, ents({ battery: -1200, grid: 900, inverter: "OFF" }));
    expect(r.text()).toContain("Discharging");
    expect(r.text()).toContain("Export");
    expect(r.text()).toContain("Offline");
    const inv = await setup({ battery_invert: true, grid_invert: true });
    expect(inv.text()).toContain("Discharging");
    expect(inv.text()).toContain("Export");
    const dual = await setup({ battery_mode: "dual", battery_charge_entity: "sensor.pv1", battery_discharge_entity: "sensor.home_power", grid_mode: "dual", grid_import_entity: "sensor.home_power", grid_export_entity: "sensor.pv1" });
    expect(dual.text()).toContain("Discharging");
  });
  it("flow styles, minimal mode, hide toggles", async () => {
    const b = await setup({ flow_style: "bubble" });
    expect(b.findAll("Path").some((p) => p.props.strokeWidth === 8)).toBe(true);
    const m = await setup({ minimal_mode: true });
    expect(m.findAll("Path").every((p) => !p.props.flowSpeed)).toBe(true);
    const h = await setup({ show_clock: false, show_forecast_chart: false, show_stats_circles: false, show_battery_bar: false, show_rooms_section: false, show_tomorrow: false });
    expect(h.text()).not.toContain("Tomorrow");
    expect(h.text()).not.toContain("Kitchen");
    expect(h.findAll("Chart").length).toBe(0);
  });
  it("taps open more-info; 12h, Fahrenheit, Hungarian", async () => {
    const r = await setup({ time_format: "12h", temp_unit: "F" }, ents(), { language: "en" });
    expect(r.text()).toContain("PM");
    expect(r.text()).toContain("89°F");
    await r.press(r.findAll("Pressable").find((p) => JSON.stringify(p).includes("Kitchen"))!);
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "sensor.kitchen_power" });
    expect((await setup({ language: "hu" })).text()).toContain("Akkumulátor");
  });
  it("unconfigured card and missing entities", async () => {
    expect((await render(Card, { manifest, config: { type: "custom:solar-weather-card" } })).text()).toContain("Set the entities");
    const r = await setup({}, {});
    expect(r.text()).toContain("–");
  });
});
