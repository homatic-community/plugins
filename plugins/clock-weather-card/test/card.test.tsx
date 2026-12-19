import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { bandColour, colourOf, gradientAt, lengthOf, stopsOf, textOn } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; serviceError?: "EFAILED"; forecasts?: unknown } = {}) =>
  render(Card, { manifest, config: { ...minimal, time_zone: "UTC", ...config }, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? mock.forecast) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const only = (section: "header" | "forecast_strip" | "forecast_list") => ({ sections: { header: { hide: section !== "header" }, forecast_strip: { hide: section !== "forecast_strip" }, forecast_list: { hide: section !== "forecast_list" } } });

describe("clock-weather-card model", () => {
  it("css lengths", () => {
    const l = { width: 300, viewportWidth: 400, viewportHeight: 800 };
    expect(lengthOf("2rem", 0, l)).toBe(32);
    expect(lengthOf("10px", 0, l)).toBe(10);
    expect(lengthOf("50%", 0, l)).toBe(75);
    expect(lengthOf("10vh", 0, l)).toBe(80);
    expect(lengthOf("nonsense", 7, l)).toBe(7);
  });
  it("colours and gradient", () => {
    expect(colourOf("#F0f")).toBe("#ff00ff");
    expect(colourOf("var(--warning-color)")).toBe("warning");
    expect(colourOf("rgb(1, 2, 3)")).toBe("#010203");
    const stops = stopsOf({ 0: "#000000", 10: "#ffffff" });
    expect(gradientAt(stops, 5)).toBe("#808080");
    expect(gradientAt(stops, -5)).toBe("#000000");
    expect(gradientAt(stopsOf(undefined), 20)).toBe("#fcf570");
    expect(bandColour({ 0: "#00E400", 51: "#FFFF00" }, 60)).toBe("#ffff00");
    expect(bandColour({ 10: "#00E400" }, 5)).toBeUndefined();
    expect(textOn("#ffff00")).toBe("#000000");
    expect(textOn("#7e0023")).toBe("#ffffff");
  });
});

describe("clock-weather-card", () => {
  it("default: header with temperature, state, time and date, a strip and a list", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("18°");
    expect(t).toContain("Partly cloudy");
    expect(t).toContain("12:00");
    expect(t).toContain("Now");
    expect(t).toContain("Today");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-partly-cloudy")).toBe(true);
  });
  it("missing and unknown entity", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("weather entity");
    expect((await setup({ entity: "weather.nope" }, { ents: {} })).text()).toContain("weather.nope");
  });
  it("title, hide, hungarian", async () => {
    const r = await setup({ title: "Home", sections: { forecast_strip: { hide: true }, forecast_list: { hide: true } } }, { language: "hu" });
    expect(r.text()).toContain("Home");
    expect(r.text()).toContain("Részben felhős");
    expect(r.text()).not.toContain("Most");
  });
  it("temperature_unit converts and round_temperatures false keeps a decimal", async () => {
    const f = await setup({ temperature_unit: "fahrenheit", ...only("header") });
    expect(f.text()).toContain("64°");
    const d = await setup({ round_temperatures: false, ...only("header") }, { ents: ents({ temp: 18.46 }) });
    expect(d.text()).toContain("18.5°");
  });
  it("additional_sensors.temperature replaces the temperature and falls back when unavailable", async () => {
    const r = await setup({ additional_sensors: { temperature: "sensor.balcony" }, round_temperatures: false, ...only("header") });
    expect(r.text()).toContain("17.3°");
    const u = await setup({ additional_sensors: { temperature: "sensor.balcony" }, ...only("header") }, { ents: { ...ents(), "sensor.balcony": "unavailable" } });
    expect(u.text()).toContain("18°");
  });
  it("segments: time_pattern, date_pattern, time_zone, locale, weather attribute and units", async () => {
    const rows = [{ segments: [{ type: "time", time_pattern: "HH:mm" }, { type: "date", date_pattern: "yyyy-MM-dd" }, { type: "weather", attribute: "humidity" }, { type: "weather", attribute: "wind_speed" }, { type: "weather", attribute: "wind_speed", unit: " Bft" }, { type: "weather", attribute: "pressure", show_unit: false }] }];
    const r = await setup({ time_zone: "Asia/Tokyo", sections: { header: { rows }, forecast_strip: { hide: true }, forecast_list: { hide: true } } });
    const t = r.text();
    expect(t).toContain("21:00");
    expect(t).toContain("2026-06-15");
    expect(t).toContain("62%");
    expect(t).toContain("11 km/h");
    expect(t).toContain("11 Bft");
    expect(t).toContain("1,016");
  });
  it("entity, badge, icon, weather_icon, text, spacer and unit options", async () => {
    const rows = [{ segments: [
      { type: "entity", entity_id: "sensor.balcony" }, { type: "entity", entity_id: "sensor.balcony", unit: " C" }, { type: "entity", entity_id: "sensor.balcony", show_unit: false },
      { type: "badge", entity_id: "sensor.aqi", background_color: { 0: "#00E400", 51: "#FFFF00" } },
      { type: "icon", entity_id: "binary_sensor.front_door" }, { type: "icon", icon: "mdi:leaf" }, { type: "weather_icon" }, { type: "text", text: "Hi" }, { type: "spacer" },
    ] }];
    const r = await setup({ sections: { header: { rows }, forecast_strip: { hide: true }, forecast_list: { hide: true } } });
    const t = r.text();
    expect(t).toContain("17.3°C");
    expect(t).toContain("17.3 C");
    expect(t).toContain("Hi");
    const badge = r.findAll("Text").find((x) => r.text(x) === "38 AQI")!;
    expect(badge.props.background).toBe("#00e400");
    const names = r.findAll("Icon").map((i) => i.props.name);
    expect(names).toContain("mdi:door-open");
    expect(names).toContain("mdi:leaf");
  });
  it("template segment uses useTemplate", async () => {
    const rows = [{ segments: [{ type: "template", template: "Door {{ 'open' if is_state('binary_sensor.front_door', 'on') else 'closed' }}" }] }];
    const r = await setup({ sections: { header: { rows }, forecast_strip: { hide: true }, forecast_list: { hide: true } } });
    await r.settle();
    expect(r.text()).toContain("Door open");
  });
  it("strip: hourly with sunset column, attribute row, hide options", async () => {
    const r = await setup(only("forecast_strip"));
    expect(r.text()).toContain("Now");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(true);
    const h = await setup({ sections: { ...only("forecast_strip").sections, forecast_strip: { hide_sunrise_sunset: true, hide_attribute: true, count: 4 } } });
    expect(h.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset-down")).toBe(false);
    expect(h.findAll("VStack").filter((v) => v.props.spacing === 3)).toHaveLength(4);
  });
  it("strip: daily with low, custom attribute with unit and icon", async () => {
    const r = await setup({ sections: { ...only("forecast_strip").sections, forecast_strip: { forecast_type: "daily", attribute: "wind_speed", attribute_icon: "mdi:weather-windy", attribute_unit: "km/h", attribute_color: "#0288D1", count: 3 } } });
    expect(r.text()).toContain("Today");
    expect(r.text()).toMatch(/\d+(\.\d)?km\/h/);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-windy" && i.props.color === "#0288d1")).toBe(true);
  });
  it("strip: missing attribute and no forecast", async () => {
    const r = await setup({ sections: { ...only("forecast_strip").sections, forecast_strip: { forecast_type: "daily", attribute: "ozone" } } });
    expect(r.text()).toContain("ozone");
    const n = await setup(only("forecast_strip"), { forecasts: { "weather.home": { hourly: [] } } });
    expect(n.text()).toContain("No forecast");
  });
  it("list: daily rows, count, current dot and hide indicator", async () => {
    const r = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { count: 3 } } });
    expect(r.findAll("ZStack")).toHaveLength(3);
    expect(r.text()).toContain("Today");
    const hidden = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { count: 3, hide_current_temp_indicator: true } } });
    const dots = (x: typeof r) => x.findAll("VStack").filter((v) => v.props.borderWidth === 1).length;
    expect(dots(r)).toBe(1);
    expect(dots(hidden)).toBe(0);
  });
  it("list: hourly, other attribute and gradient", async () => {
    const h = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { forecast_type: "hourly", count: 4, time_pattern: "H" } } });
    expect(h.findAll("ZStack")).toHaveLength(4);
    expect(h.text()).toContain("Now");
    const a = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { attribute: "precipitation", attribute_unit: " mm", gradient: { 0: "#000000", 10: "#ffffff" }, count: 3 } } });
    expect(a.text()).toContain("mm");
    const none = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { attribute: "ozone" } } });
    expect(none.text()).toContain("ozone");
  });
  it("strip and list show wind gust, pressure and dew point from the forecast", async () => {
    const g = await setup({ sections: { ...only("forecast_strip").sections, forecast_strip: { forecast_type: "daily", attribute: "wind_gust_speed", count: 3 } } });
    expect(g.text()).toMatch(/\d+(\.\d)?km\/h/);
    const p = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { attribute: "pressure", count: 3 } } });
    expect(p.text()).toMatch(/\d,\d{3}hPa/);
    const d = await setup({ sections: { ...only("forecast_strip").sections, forecast_strip: { attribute: "dew_point", count: 3 } } });
    expect(d.text()).not.toContain("dew_point");
  });
  it("weather entity not supporting forecast shows a message", async () => {
    const r = await setup(only("forecast_list"), { forecasts: {} });
    expect(r.text()).toContain("No forecast");
  });
  it("weather_entity per section", async () => {
    const r = await setup({ sections: { ...only("forecast_list").sections, forecast_list: { weather_entity: "weather.tokyo", count: 2 } } });
    expect(r.findAll("ZStack")).toHaveLength(2);
  });
  it("tap action: default more-info, navigate, none, url message, failed call", async () => {
    const r = await setup(only("header"));
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "weather.home" }]);
    const n = await setup({ tap_action: { action: "none" }, ...only("header") });
    expect(n.findAll("Pressable")).toHaveLength(0);
    const u = await setup({ tap_action: { action: "url", url_path: "https://x.y" }, ...only("header") });
    await u.press(u.find("Pressable"));
    expect(u.text()).toContain("web links");
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } }, ...only("header") }, { ents: { ...ents(), ...mock.entities(mock.light("light.k")) }, serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    await f.settle();
    expect(f.text()).toContain("failed");
  });
  it("night icons and monochrome style", async () => {
    const r = await setup({ weather_icon_type: "monochrome", ...only("header") }, { ents: ents({ condition: "sunny", sun: "below_horizon" }) });
    const icon = r.findAll("Icon").find((i) => i.props.name === "mdi:weather-night");
    expect(icon?.props.color).toBe("primary");
  });
  it("unavailable weather entity", async () => {
    const r = await setup(only("header"), { ents: { ...ents(), "weather.home": "unavailable" } });
    expect(r.text()).toContain("weather.home");
  });
  it("releases subscriptions on unmount", async () => {
    const r = await setup({});
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
