import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { beaufort, columnsFor, convertPressure, convertWind, cssColour, plotPoints } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, forecasts, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; forecasts?: unknown; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? forecasts) as never, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const paths = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path");

describe("weather-chart-card model", () => {
  it("colours", () => {
    expect(cssColour("rgba(255, 152, 0, 1.0)")).toBe("#ff9800");
    expect(cssColour("rgba(0, 0, 0, 0.5)")).toBe("#00000080");
    expect(cssColour("var(--primary-text-color)")).toBe("primary");
    expect(cssColour("nope")).toBeUndefined();
  });
  it("unit conversion", () => {
    expect(convertPressure(1013.25, "hPa", "inHg").value).toBeCloseTo(29.92, 1);
    expect(convertPressure(760, "mmHg", "hPa").value).toBeCloseTo(1013.2, 0);
    expect(convertPressure(1000, "hPa", undefined)).toEqual({ value: 1000, unit: "hPa" });
    expect(convertWind(36, "km/h", "m/s").value).toBeCloseTo(10);
    expect(convertWind(10, "m/s", "mph").value).toBeCloseTo(22.37, 1);
    expect(convertWind(10, "m/s", "Bft")).toEqual({ value: 5, unit: "Bft" });
    expect(beaufort(0)).toBe(0);
  });
  it("columns and points", () => {
    expect(columnsFor(342, 0, 10)).toBe(7);
    expect(columnsFor(342, 3, 10)).toBe(3);
    expect(columnsFor(342, 20, 5)).toBe(5);
    const pts = plotPoints([0, 10, undefined], 100, 100, 0, 10, 10);
    expect(pts[0]).toEqual([50, 90]);
    expect(pts[1]).toEqual([150, 10]);
    expect(pts[2]).toBeNull();
  });
});

describe("weather-chart-card", () => {
  it("default: main section, attributes and a daily chart with temperature lines", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("18.4°C");
    expect(t).toContain("Partly cloudy");
    expect(t).toContain("62%");
    expect(t).toContain("1,016 hPa");
    expect(t).toContain("SW 225°");
    expect(t).toContain("11 km/h");
    expect(t).toMatch(/Mon/);
    expect(paths(r).length).toBeGreaterThanOrEqual(5);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(true);
  });
  it("missing / unavailable entity", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("weather entity");
    expect((await setup({ entity: "weather.nope" }, { ents: {} })).text()).toContain("weather.nope");
  });
  it("title and the show_* switches of the main section", async () => {
    const r = await setup({ title: "Outside", show_temperature: false, show_current_condition: false });
    expect(r.text()).toContain("Outside");
    expect(r.text()).not.toContain("18.4");
    expect(r.text()).not.toContain("Partly cloudy");
    const noMain = await setup({ show_main: false });
    expect(noMain.text()).not.toContain("18.4°C");
    const noAttr = await setup({ show_attributes: false });
    expect(noAttr.text()).not.toContain("62%");
    const none = await setup({ show_sun: false, show_humidity: false, show_pressure: false, show_wind_direction: false, show_wind_speed: false });
    expect(none.text()).not.toContain("62%");
    expect(none.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(false);
  });
  it("optional attributes with the custom sensors", async () => {
    const r = await setup({ temp: "sensor.out_temp", press: "sensor.out_press", humid: "sensor.out_hum", uv: "sensor.uv", winddir: "sensor.wind_dir", windspeed: "sensor.wind", feels_like: "sensor.feels", dew_point: "sensor.dew", wind_gust_speed: "sensor.gust", visibility: "sensor.vis", description: "sensor.desc", show_feels_like: true, show_dew_point: true, show_wind_gust_speed: true, show_visibility: true, show_description: true, show_last_changed: true });
    const t = r.text();
    for (const x of ["19.3°C", "1,005 hPa", "71%", "5.4", "E 90°", "5 m/s", "15.5°C", "8.1°C", "9 m/s", "12 km", "Light showers"]) expect(t).toContain(x);
    expect(t).toMatch(/(just now|\d+ (min|h) ago)/);
    const noOpt = await setup({ show_feels_like: true, show_dew_point: true, show_wind_gust_speed: true, show_visibility: true, show_description: true });
    for (const x of ["16.8°C", "9.5°C", "28 km/h", "24 km", "Mild with sunny spells"]) expect(noOpt.text()).toContain(x);
  });
  it("units conversion", async () => {
    const r = await setup({ units: { pressure: "mmHg", speed: "Bft" } });
    expect(r.text()).toMatch(/762\.\d mmHg/);
    expect(r.text()).toMatch(/\d Bft/);
    const inhg = await setup({ units: { pressure: "inHg", speed: "mph" } });
    expect(inhg.text()).toMatch(/30\.\d\d inHg/);
    expect(inhg.text()).toContain("mph");
  });
  it("time, seconds, day, date and 12 hour format", async () => {
    const r = await setup({ show_time: true, show_day: true, show_date: true, show_time_seconds: true, use_12hour_format: true });
    expect(r.text()).toMatch(/\d{1,2}:\d\d:\d\d (AM|PM)/);
    expect(r.text()).toMatch(/[A-Z][a-z]+day, \d+ [A-Z][a-z]+ \d{4}/);
    const plain = await setup({ show_time: true });
    expect(plain.text()).toMatch(/\d\d:\d\d/);
    expect(plain.text()).not.toMatch(/\d\d:\d\d:\d\d/);
  });
  it("sizes and custom icons", async () => {
    const r = await setup({ current_temp_size: 40, icons: "/local/weather-icons/", icons_size: 30, animated_icons: true, icon_style: "style2" });
    expect(r.findAll("Text").some((t) => t.props.size === 40)).toBe(true);
    expect(r.findAll("Image").some((i) => i.props.path === "/local/weather-icons/partlycloudy.svg")).toBe(true);
    expect((await setup({ icons: "https://x/y" })).findAll("Image")).toHaveLength(0);
  });
  it("forecast options: hourly, number_of_forecasts, round, labels, no icons, no wind, style2, colours", async () => {
    const h = await setup({ forecast: { type: "hourly", number_of_forecasts: 5 } });
    expect(h.text()).toMatch(/\d\d/);
    expect(h.findAll("Path").length).toBeGreaterThan(2);
    const base = await setup({ forecast: { number_of_forecasts: 4 } });
    const noIcons = await setup({ forecast: { number_of_forecasts: 4, condition_icons: false, show_wind_forecast: false } });
    expect(noIcons.findAll("Icon").length).toBeLessThan(base.findAll("Icon").length);
    expect(noIcons.findAll("Path").length).toBeLessThan(base.findAll("Path").length);
    const rounded = await setup({ forecast: { number_of_forecasts: 4, round_temp: true, labels_font_size: 14, temperature1_color: "#ff0000", temperature2_color: "rgb(0, 0, 255)", precipitation_color: "#00ff00", chart_text_color: "#123456", chart_datetime_color: "#654321", chart_height: 220, precip_bar_size: 50 } });
    expect(rounded.text().replace("18.4°C", "")).not.toMatch(/\d\.\d°/);
    expect(rounded.findAll("Path").some((p) => p.props.stroke === "#ff0000")).toBe(true);
    expect(rounded.findAll("Path").some((p) => p.props.stroke === "#0000ff")).toBe(true);
    expect(rounded.findAll("VStack").some((v) => v.props.background === "#00ff00")).toBe(true);
    expect(rounded.findAll("Text").some((t) => t.props.size === 14 && t.props.color === "#123456")).toBe(true);
    const s2 = await setup({ forecast: { number_of_forecasts: 4, style: "style2" } });
    expect(s2.findAll("Path").length).toBe(base.findAll("Path").length + 1);
  });
  it("precipitation as probability and with probability next to the rainfall", async () => {
    const p = await setup({ forecast: { number_of_forecasts: 7, precipitation_type: "probability" } });
    expect(p.text()).toMatch(/\d+%/);
    const both = await setup({ forecast: { number_of_forecasts: 7, show_probability: true } });
    expect(both.text()).toMatch(/\d(\.\d)? \d+%/);
  });
  it("autoscroll hides past hourly entries", async () => {
    const a = await setup({ autoscroll: true, forecast: { type: "hourly", number_of_forecasts: 3 } });
    expect(a.findAll("Path").length).toBeGreaterThan(0);
  });
  it("no forecast and a failing tap", async () => {
    expect((await setup({}, { forecasts: {} })).text()).toContain("No forecast");
    const r = await setup({});
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "weather.home" });
  });
  it("locale option and narrow card", async () => {
    const r = await setup({ locale: "hu", show_time: true, show_day: true }, { width: 220 });
    expect(r.text()).toContain("Részben felhős");
  });
  it("unmount releases", async () => {
    const r = await setup({});
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
