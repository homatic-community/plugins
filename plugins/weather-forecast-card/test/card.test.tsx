import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { attrItems, groupSlots, nameOf, tempColour, uvColour } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, forecasts, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; forecasts?: unknown; serviceError?: "EFAILED"; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? forecasts) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });

describe("weather-forecast-card model", () => {
  it("attribute items: true, string, list, objects", () => {
    const has = (n: string) => n !== "ozone";
    expect(attrItems(true, has).map((x) => x.name)).not.toContain("ozone");
    expect(attrItems("humidity", has)).toEqual([{ name: "humidity" }]);
    expect(attrItems(["humidity", { name: "pressure", entity: "sensor.p", label: "P", icon: "mdi:x" }, { entity: "sensor.q" }, { foo: 1 }, 3], has)).toHaveLength(3);
    expect(attrItems(false, has)).toEqual([]);
  });
  it("grouping aggregates", () => {
    const rows = [0, 1, 2, 3].map((i) => ({ t: i * 3600_000, temperature: 10 + i, precipitation: 1, precipitation_probability: i * 10, condition: i < 3 ? "rainy" : "sunny", uv_index: i }));
    const g = groupSlots(rows, 3);
    expect(g).toHaveLength(2);
    expect(g[0]).toMatchObject({ temperature: 11, precipitation: 3, precipitation_probability: 20, condition: "rainy", uv_index: 2 });
  });
  it("name parts and colours", () => {
    expect(nameOf("Outside", "Home")).toBe("Outside");
    expect(nameOf([{ type: "area" }, { type: "text", text: "-" }, { type: "entity" }], "Home")).toBe("- Home");
    expect(nameOf(undefined, "Home")).toBe("Home");
    expect(tempColour(-20)).toBe("#2196f3");
    expect(tempColour(20)).toBe("#4caf50");
    expect(tempColour(40)).toBe("#f44336");
    expect(uvColour(9)).toBe("#d8001d");
  });
});

describe("weather-forecast-card", () => {
  it("default: current weather, daily forecast with temperatures and precipitation", async () => {
    const r = await setup({});
    expect(r.text()).toContain("18°C");
    expect(r.text()).toContain("Partly cloudy");
    expect(r.text()).toContain("Home");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-partly-cloudy")).toBe(true);
    expect(r.text()).toMatch(/\d+°\d+°/);
  });
  it("missing / unavailable entity", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("weather entity");
    expect((await setup({ entity: "weather.x" }, { ents: {} })).text()).toContain("weather.x");
  });
  it("name string and list, show_current / show_forecast", async () => {
    expect((await setup({ name: "Outside" })).text()).toContain("Outside");
    expect((await setup({ name: [{ type: "text", text: "Out" }, { type: "entity" }] })).text()).toContain("Out Home");
    const noCur = await setup({ show_current: false });
    expect(noCur.text()).not.toContain("Partly cloudy");
    const noFc = await setup({ show_forecast: false });
    expect(noFc.findAll("ScrollView")).toHaveLength(0);
    expect(noFc.text()).toContain("Partly cloudy");
  });
  it("current attributes: all, list with entity override, label, icon, arbitrary entity, compact", async () => {
    const all = await setup({ current: { show_attributes: true } });
    expect(all.text()).toContain("Humidity");
    expect(all.text()).toContain("Pressure");
    expect(all.text()).toContain("Dew point");
    const custom = await setup({ current: { show_attributes: [{ name: "humidity", entity: "sensor.outdoor_humidity", label: "Outdoors", icon: "mdi:flower" }, { entity: "sensor.pollen", label: "Pollen" }, { name: "wind_speed" }] } });
    expect(custom.text()).toContain("Outdoors");
    expect(custom.text()).toContain("71%");
    expect(custom.text()).toContain("Pollen");
    expect(custom.text()).toContain("12 p/m³");
    expect(custom.text()).toContain("11 km/h SW");
    expect(custom.findAll("Icon").some((i) => i.props.name === "mdi:flower")).toBe(true);
    const compact = await setup({ current: { attributes_layout: "compact", show_attributes: ["humidity", "pressure", "visibility"] } });
    expect(compact.text()).not.toContain("Humidity");
    expect(compact.text()).toContain("62%");
  });
  it("temperature_entity, precision and secondary info", async () => {
    const r = await setup({ current: { temperature_entity: "sensor.outdoor_temp", temperature_precision: 1, secondary_info_attribute: "humidity" } });
    expect(r.text()).toContain("19.3°C");
    expect(r.text()).toContain("62%");
    const e = await setup({ current: { secondary_info_attribute: { entity: "sensor.pollen", icon: "mdi:flower" } } });
    expect(e.text()).toContain("12 p/m³");
    const legacy = await setup({ temperature_entity: "sensor.outdoor_temp" });
    expect(legacy.text()).toContain("19°C");
  });
  it("daily_slots, hourly view with sun times, hourly_slots, grouping, extra attributes", async () => {
    const d = await setup({ forecast: { daily_slots: 3, extra_attribute: "precipitation_probability" } });
    expect(d.findAll("VStack").filter((v) => v.props.width === 54)).toHaveLength(3);
    const h = await setup({ default_forecast: "hourly", forecast: { hourly_slots: 6 } });
    expect(h.findAll("VStack").filter((v) => v.props.width === 54).length).toBeGreaterThanOrEqual(6);
    const g = await setup({ default_forecast: "hourly", forecast: { hourly_group_size: 6, hourly_slots: 3, show_sun_times: false } });
    expect(g.findAll("VStack").filter((v) => v.props.width === 54)).toHaveLength(3);
    const sun = await setup({ default_forecast: "hourly", forecast: { hourly_slots: 12 } });
    expect(sun.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(true);
    const nosun = await setup({ default_forecast: "hourly", forecast: { hourly_slots: 12, show_sun_times: false } });
    expect(nosun.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(false);
    for (const [k, re] of [["wind_direction", /[NESW]{1,3}/], ["wind_bearing", /\d+°/], ["uv_index", /\d/]] as const) {
      const r = await setup({ forecast: { extra_attribute: k, daily_slots: 3 } });
      expect(r.text()).toMatch(re);
    }
  });
  it("forecast_types only subscribes to what it needs", async () => {
    const r = await setup({ forecast_types: "daily", default_forecast: "hourly" });
    expect(r.requests.filter((q) => q.kind === "forecast")).toHaveLength(1);
    const both = await setup({});
    expect(both.requests.filter((q) => q.kind === "forecast")).toHaveLength(2);
  });
  it("tap on the forecast toggles daily and hourly; forecast_action none disables it", async () => {
    const r = await setup({});
    const before = r.text();
    await r.press(r.findAll("Pressable")[1]!);
    await r.settle();
    expect(r.text()).not.toBe(before);
    expect(r.findAll("Text").some((t) => r.text(t) === "Mon")).toBe(true);
    const n = await setup({ forecast_action: { tap_action: { action: "none" } } });
    expect(n.findAll("Pressable")[1]!.props.onPress).toBeUndefined();
  });
  it("chart mode: temperature and precipitation, attribute selector and hold", async () => {
    const r = await setup({ forecast: { mode: "chart", show_attribute_selector: true, temperature_precision: 1 } });
    const charts = r.findAll("Chart");
    expect(charts.length).toBe(2);
    expect(charts[0]!.props.series).toHaveLength(2);
    expect(charts[1]!.props.kind).toBe("bar");
    const sel = r.find("Picker");
    expect(sel.props.options.map((o: { value: string }) => o.value)).toEqual(["temperature_and_precipitation", "apparent_temperature", "humidity", "pressure", "uv_index"]);
    await r.pick(sel, "uv_index");
    expect(r.find("Chart").props.kind).toBe("bar");
    const u = r.find("Chart").props.series[0];
    expect(u.color).toMatch(/^#/);
    await r.pick(r.find("Picker"), "humidity");
    expect(r.find("Chart").props.kind).toBe("line");
    const held = await setup({ forecast: { mode: "chart" } });
    expect(held.findAll("Picker")).toHaveLength(0);
    await held.longPress(held.findAll("Pressable")[1]!);
    expect(held.findAll("Picker")).toHaveLength(1);
    const d = await setup({ forecast: { mode: "chart", default_chart_attribute: "humidity", use_color_thresholds: false } });
    expect(d.find("Chart").props.series[0].name).toBe("humidity");
    const plain = await setup({ forecast: { mode: "chart", use_color_thresholds: false } });
    expect(plain.find("Chart").props.series[0].color).toBe("#ff9800");
  });
  it("custom icons from /local path", async () => {
    const r = await setup({ icons_path: "/local/img/wx/", forecast: { daily_slots: 2 } });
    expect(r.findAll("Image").some((i) => i.props.path === "/local/img/wx/partlycloudy.svg")).toBe(true);
    const bad = await setup({ icons_path: "https://x/y" });
    expect(bad.findAll("Image")).toHaveLength(0);
  });
  it("actions: tap, hold, double tap on the card, failures and url", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/lovelace/1" }, double_tap_action: { action: "more-info" } });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "weather.home" });
    await r.longPress(r.findAll("Pressable")[0]!);
    expect(r.actions[1]!.action.action).toBe("navigate");
    await r.doubleTap(r.findAll("Pressable")[0]!);
    expect(r.actions).toHaveLength(3);
    const u = await setup({ tap_action: { action: "url", url_path: "https://x.y" } });
    await u.press(u.findAll("Pressable")[0]!);
    expect(u.text()).toContain("web links");
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, { serviceError: "EFAILED" });
    await f.press(f.findAll("Pressable")[0]!);
    await f.settle();
    expect(f.text()).toContain("failed");
  });
  it("no forecast, unavailable entity states", async () => {
    const r = await setup({}, { forecasts: {} });
    expect(r.text()).toContain("No forecast");
    const u = await setup({}, { ents: { ...ents(), "weather.home": { state: "unavailable", attributes: { friendly_name: "Home" } } } });
    expect(u.text()).toContain("unavailable");
  });
  it("hungarian and narrow card", async () => {
    const r = await setup({ current: { show_attributes: ["humidity"] } }, { language: "hu", width: 220 });
    expect(r.text()).toContain("Részben felhős");
    expect(r.text()).toContain("Páratartalom");
  });
  it("unmount releases", async () => {
    const r = await setup({});
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
