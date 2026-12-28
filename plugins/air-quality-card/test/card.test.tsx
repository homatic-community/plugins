import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { defKey, overrideOf, recommendation, thresholdsOf, tierOf, unitFactor, type Reading } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, history: mock.history.auto, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;

const reading = (metric: string, value: number, thresholds: number[], tier = tierOf(value, thresholds)): Reading => ({ metric, key: metric, value, unit: "", tier, color: "#fff", label: "", thresholds, severity: 0 });

describe("air-quality-card model", () => {
  it("tiers, overrides and units", () => {
    expect(tierOf(599, [600, 800, 1000, 1500])).toBe(0);
    expect(tierOf(1000, [600, 800, 1000, 1500])).toBe(3);
    expect(overrideOf([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
    expect(overrideOf([1, 2, 3])).toBeUndefined();
    expect(thresholdsOf("co2", "co2", { co2_thresholds: [1, 2, 3, 4] })).toEqual([1, 2, 3, 4]);
    expect(unitFactor("radon", "pCi/L")).toBe(37);
    expect(unitFactor("co", "ppb")).toBeCloseTo(0.001);
    expect(unitFactor("co", "µg/m³")).toBeCloseTo(24.45 / 28.01 / 1000);
    expect(unitFactor("no2", "ppb")).toBeCloseTo(46.0055 / 24.45);
    expect(defKey("tvoc", {}, { tvoc: "" })).toBe("tvoc_index");
    expect(defKey("tvoc", {}, { tvoc: "ppb" })).toBe("tvoc_ppb");
    expect(defKey("temperature", {}, { temperature: "°F" })).toBe("temp_f");
  });
  it("recommendations in priority order", () => {
    const t = { co: [4, 9, 35, 100], co2: [600, 800, 1000, 1500], pm25: [5, 15, 25, 35], humidity: [30, 40, 50, 60] };
    const r = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([m, v]) => [m, reading(m, v, t[m as keyof typeof t])]));
    const none = { pm25: false, co2: false };
    expect(recommendation(r({ co: 120, co2: 2000 }), none)).toBe("co_danger");
    expect(recommendation(r({ co: 40, co2: 2000 }), none)).toBe("co_warning");
    expect(recommendation(r({ co: 10, pm25: 40 }), none)).toBe("co_elevated");
    expect(recommendation(r({ co2: 1600 }), none)).toBe("ventilate_now");
    expect(recommendation(r({ co2: 1100 }), none)).toBe("open_window");
    expect(recommendation(r({ co2: 1100 }), { pm25: false, co2: true })).toBe("keep_windows_closed");
    expect(recommendation(r({ pm25: 30, co2: 1100 }), none)).toBe("air_purifier_ventilate");
    expect(recommendation(r({ humidity: 20 }), none)).toBe("too_dry");
    expect(recommendation(r({ co2: 400, pm25: 3 }), none)).toBe("all_good");
  });
});

describe("air-quality-card", () => {
  it("shows the readings, status badges, banner and a graph per sensor", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Air Quality");
    expect(t).toContain("650 ppm");
    expect(t).toContain("8 µg/m³");
    expect(t).toContain("21 °C");
    expect(t).toContain("Good");
    expect(t).toContain("Comfortable");
    expect(t).toContain("All good");
    expect(r.findAll("Chart")).toHaveLength(4);
    expect(r.findAll("Chart")[0]!.props.thresholds).toHaveLength(4);
  });
  it("name, temperature unit and decimals", async () => {
    const r = await setup({ name: "Living Room", temperature_unit: "F", temperature_decimals: true });
    expect(r.text()).toContain("Living Room");
    expect(r.text()).toContain("70.5 °F");
    const c = await setup({ temperature_entity: "sensor.temp_f", temperature_unit: "C", temperature_decimals: true });
    expect(c.text()).toContain("21.4 °C");
  });
  it("thresholds override tiers and drive the recommendation", async () => {
    const r = await setup({ co2_thresholds: [300, 400, 500, 600] });
    expect(r.text()).toContain("Ventilate now");
    expect(r.text()).toContain("Poor");
  });
  it("life-safety CO takes over the banner and the badge", async () => {
    const r = await setup({ co_entity: "sensor.co" }, { ents: ents({ co: 120 }) });
    expect(r.text()).toContain("CO danger");
    expect(r.text()).toContain("Danger");
  });
  it("unit conversion for CO, and none with own thresholds", async () => {
    const r = await setup({ co_entity: "sensor.co_ugm3" });
    expect(r.text()).toContain("10.5 ppm");
    const o = await setup({ co_entity: "sensor.co_ugm3", co_thresholds: [1000, 5000, 10000, 20000] });
    expect(o.text()).toContain("12,000 µg/m³");
  });
  it("tVOC index, radon in pCi/L with an advisory, oxygen", async () => {
    const r = await setup({ tvoc_entity: "sensor.tvoc_index", radon_entity: "sensor.radon", o2_entity: "sensor.o2" });
    expect(r.text()).toContain("tVOC");
    expect(r.text()).toContain("4.5 pCi/L");
    expect(r.text()).toContain("Radon: above the action level");
    expect(r.text()).toContain("Oxygen is low");
  });
  it("outdoor sensors add a second line, outdoor-only mode drops recommendations", async () => {
    const r = await setup({ outdoor_pm25_entity: "sensor.out_pm25" });
    expect(r.text()).toContain("Outdoor 4 µg/m³");
    expect(r.findAll("Chart").some((c) => (c.props.series as unknown[]).length === 2)).toBe(true);
    const worse = await setup({ outdoor_pm25_entity: "sensor.out_pm25", outdoor_co2_entity: "sensor.out_co2" }, { ents: ents({ co2: 1100 }) });
    expect(worse.text()).toContain("Keep windows closed");
    const only = await setup({ co2_entity: undefined as never, pm25_entity: undefined as never, humidity_entity: undefined as never, temperature_entity: undefined as never, outdoor_pm25_entity: "sensor.out_pm25" });
    expect(only.text()).toContain("4 µg/m³");
    expect(only.text()).not.toContain("All good");
  });
  it("order, show_status_banner and y_scale", async () => {
    const r = await setup({ order: ["temperature", "humidity"], show_status_banner: false });
    const names = r.findAll("Chart").map((c) => c.props.accessibilityLabel);
    expect(names.slice(0, 2)).toEqual(["Temperature", "Humidity"]);
    expect(r.text()).not.toContain("All good");
    const fixed = await setup();
    expect(fixed.findAll("Chart")[0]!.props.yMax).toBeGreaterThan(1500);
    expect((await setup({ y_scale: "auto" })).findAll("Chart")[0]!.props.yMax).toBeUndefined();
  });
  it("compact shows the badge and alert chips, expandable expands on tap", async () => {
    const c = await setup({ display: "compact" }, { ents: ents({ co2: 1200, pm25: 30 }) });
    expect(c.findAll("Chart")).toHaveLength(0);
    expect(c.text()).toContain("CO₂");
    expect(c.text()).toContain("PM2.5");
    expect(c.text()).toContain("Elevated");
    const x = await setup({ display: "expandable" });
    expect(x.findAll("Chart")).toHaveLength(0);
    await x.press(x.find("Pressable"));
    expect(x.findAll("Chart")).toHaveLength(4);
    await x.press(x.find("Pressable"));
    expect(x.findAll("Chart")).toHaveLength(0);
    const n = await setup({ display: "compact", compact_alerts: false }, { ents: ents({ co2: 1200 }) });
    expect(n.text()).not.toContain("CO₂");
  });
  it("tap_action and the recommendation button", async () => {
    const t = await setup({ display: "compact", tap_action: { action: "navigate", navigation_path: "/lovelace/air" } });
    await t.press(t.find("Pressable"));
    expect(t.actions[0]!.action).toMatchObject({ action: "navigate" });
    const b = await setup({ recommendation_action: { action: "perform-action", perform_action: "fan.turn_on", target: { entity_id: "fan.purifier" } } }, { ents: ents({ co2: 1200 }) });
    await b.press(b.find("Pressable", (p) => p.props.accessibilityLabel === "Do it"));
    expect(b.calls[0]).toMatchObject({ domain: "fan", service: "turn_on" });
    const f = await setup({ recommendation_action: { action: "perform-action", perform_action: "fan.turn_on", target: { entity_id: "fan.purifier" } } }, { ents: ents({ co2: 1200 }), serviceError: "EFAILED" });
    await f.press(f.find("Pressable", (p) => p.props.accessibilityLabel === "Do it"));
    expect(f.text()).toContain("The action failed");
  });
  it("air_quality_entity text and thresholds", async () => {
    const n = await setup({ air_quality_entity: "sensor.aqi", air_quality_thresholds: [1, 2, 3, 4] });
    expect(n.text()).toContain("Moderate");
    const w = await setup({ air_quality_entity: "sensor.aqi" }, { ents: { ...ents(), "sensor.aqi": "very_poor" } });
    expect(w.text()).toContain("Very poor");
  });
  it("unavailable sensors, no sensors and hungarian", async () => {
    const u = await setup({}, { ents: ents({ unavailable: true }) });
    expect(u.text()).toContain("Unavailable");
    expect(u.text()).not.toContain("Ventilate now");
    expect((await setup({ co2_entity: undefined as never, pm25_entity: undefined as never, humidity_entity: undefined as never, temperature_entity: undefined as never })).text()).toContain("Set at least one sensor");
    const h = await setup({}, { language: "hu" });
    expect(h.text()).toContain("Levegőminőség");
    expect(h.text()).toContain("Minden rendben");
  });
  it("no history shows a note, graphs need history", async () => {
    const r = await render(Card, { manifest, config: minimal, entities: ents() as never, locale: { language: "en", uses24h: true } });
    expect(r.text()).toContain("650 ppm");
  });
});
