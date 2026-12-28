import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { bucketMeans, cloudRatio, counterIncrements, dailyRange, liveCondition, nextView, toMs, viewOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, history, minimal, sensorsAll } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, history: history() as never, forecasts: mock.forecast as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;
const chart = (r: R, label: string) => r.findAll("Chart").find((c) => c.props.accessibilityLabel === label);

describe("weather-station-card model", () => {
  it("views, buckets, rain increments and the classifier", () => {
    expect(viewOf("hourly")).toBe("hourly");
    expect(viewOf("x")).toBe("daily");
    expect([nextView("daily"), nextView("today"), nextView("hourly")]).toEqual(["today", "hourly", "daily"]);
    const day = Date.UTC(2026, 5, 10, 12);
    const pts = [{ t: day, s: "1", v: 1 }, { t: day + 3600_000, s: "3", v: 3 }, { t: day + 7200_000, s: "0", v: 0 }, { t: day + 10_800_000, s: "0.5", v: 0.5 }];
    expect(counterIncrements(pts, "hour").map(([, v]) => v)).toEqual([2, 0.5]);
    expect(counterIncrements(pts, "day").reduce((a, [, v]) => a + v, 0)).toBeCloseTo(2.5);
    expect(dailyRange(pts)[0]).toMatchObject({ max: 3, min: 0 });
    expect(bucketMeans(pts, "hour")).toHaveLength(4);
    expect(toMs(36, "km/h")).toBe(10);
    expect(cloudRatio(100_000, "lx")).toBe(0);
    expect(cloudRatio(500, "W/m²")).toBe(0.5);
    expect(cloudRatio(undefined, "lx")).toBeUndefined();
    expect(liveCondition({ rainRate: 12 }, 0.5, false)).toBe("pouring");
    expect(liveCondition({ rainRate: 1, temp: 10 }, 0.5, false)).toBe("rainy");
    expect(liveCondition({ rainRate: 1, temp: -2 }, 0.5, false)).toBe("snowy");
    expect(liveCondition({ rainRate: 1, temp: 2 }, 0.5, false)).toBe("snowy-rainy");
    expect(liveCondition({ humidity: 98, temp: 5, dew: 4.5, windMs: 1 }, 0.5, false)).toBe("fog");
    expect(liveCondition({ gustMs: 30 }, 0.5, false)).toBe("exceptional");
    expect(liveCondition({ windMs: 9 }, 0.1, false)).toBe("windy");
    expect(liveCondition({}, 0.9, false)).toBe("cloudy");
    expect(liveCondition({}, 0.5, false)).toBe("partlycloudy");
    expect(liveCondition({}, 0.05, true)).toBe("clear-night");
    expect(liveCondition({}, undefined, false)).toBe("sunny");
  });
});

describe("weather-station-card", () => {
  it("draws station and forecast temperature and rain charts", async () => {
    const r = await setup();
    const t = chart(r, "Temperature")!;
    const names = (t.props.series as { name: string }[]).map((s) => s.name);
    expect(names).toEqual(["Station high", "Station low", "Forecast high", "Forecast low"]);
    const rain = chart(r, "Precipitation")!;
    expect((rain.props.series as { name: string }[]).map((s) => s.name)).toEqual(["Station", "Forecast"]);
    expect(r.requests.some((q) => q.kind === "history")).toBe(true);
    expect(r.text()).toContain("Daily");
  });
  it("days limits the history window, forecast_days the forecast", async () => {
    const r = await setup({ days: 3, forecast_days: 2 });
    const t = chart(r, "Temperature")!;
    const series = t.props.series as { name: string; x: number[] }[];
    expect(series.find((s) => s.name === "Station high")!.x.length).toBeLessThanOrEqual(4);
    expect(series.find((s) => s.name === "Forecast high")!.x).toHaveLength(2);
  });
  it("the mode button cycles daily, today and hourly", async () => {
    const r = await setup();
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Switch view"));
    expect(r.text()).toContain("Today");
    expect((chart(r, "Temperature")!.props.series as { name: string }[]).map((s) => s.name)).toEqual(["Station", "Forecast"]);
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Switch view"));
    expect(r.text()).toContain("Hourly");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Switch view"));
    expect(r.text()).toContain("Daily");
    expect((await setup({ forecast: { show_mode_toggle: false } })).findAll("Pressable").some((p) => p.props.accessibilityLabel === "Switch view")).toBe(false);
    expect((await setup({ forecast: { type: "hourly" } })).text()).toContain("Hourly");
  });
  it("station only and forecast only", async () => {
    const s = await setup({ show_forecast: false });
    expect((chart(s, "Temperature")!.props.series as unknown[]).length).toBe(2);
    expect(s.findAll("ScrollView")).toHaveLength(0);
    const f = await setup({ show_station: false });
    expect((chart(f, "Temperature")!.props.series as { name: string }[]).map((x) => x.name)).toEqual(["Forecast high", "Forecast low"]);
    expect(f.requests.some((q) => q.kind === "history")).toBe(false);
  });
  it("live panel: temperature, condition, clock, date and feels like", async () => {
    const r = await setup({ sensors: { ...sensorsAll, apparent_temperature: "sensor.temp" }, show_main: true, show_current_condition: true, show_time: true, show_date: true, show_day: true, show_apparent_temperature: true });
    const t = r.text();
    expect(t).toContain("17.4°C");
    expect(t).toMatch(/\d\d:\d\d/);
    expect(t).toContain("Feels like");
    expect(t).toContain("Partly cloudy");
    expect(r.findAll("Icon").some((i) => String(i.props.name).startsWith("mdi:weather-"))).toBe(true);
  });
  it("the condition follows the station: rain, wind, night", async () => {
    const rain = await setup({ sensors: sensorsAll, show_main: true, show_current_condition: true }, { ents: ents({ rate: 3 }) });
    expect(rain.text()).toContain("Rainy");
    const wind = await setup({ sensors: sensorsAll, show_main: true, show_current_condition: true }, { ents: ents({ wind: 40, lux: 90000 }) });
    expect(wind.text()).toContain("Windy");
  });
  it("attributes: opt-out and opt-in defaults", async () => {
    const r = await setup({ sensors: sensorsAll, show_attributes: true });
    const t = r.text();
    expect(t).toContain("1,014 hPa");
    expect(t).toContain("4.2");
    expect(t).toContain("12 km/h");
    expect(t).toContain("SW");
    expect(t).not.toContain("62 %");
    expect(t).not.toContain("25 km/h");
    const all = await setup({ sensors: sensorsAll, show_attributes: true, show_humidity: true, show_dew_point: true, show_wind_gust_speed: true, show_illuminance: true, show_sun: true, show_pressure: false });
    expect(all.text()).toContain("62 %");
    expect(all.text()).toContain("25 km/h");
    expect(all.text()).toContain("30,000 lx");
    expect(all.text()).not.toContain("1,014");
    expect(all.findAll("Icon").some((i) => i.props.name === "mdi:weather-sunset")).toBe(true);
    expect((await setup({ sensors: sensorsAll })).text()).not.toContain("hPa");
  });
  it("falls back to the weather entity without station sensors", async () => {
    const r = await setup({ sensors: undefined as never, show_main: true, show_attributes: true });
    expect(r.text()).toContain("18°C");
    expect(r.text()).toContain("1,016");
  });
  it("tap actions and a failing one", async () => {
    const r = await setup({ tap_action: { action: "navigate", navigation_path: "/garden" }, hold_action: { action: "more-info", entity: "sensor.temp" } });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Weather station"));
    expect(r.actions[0]!.action).toMatchObject({ action: "navigate" });
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Weather station"));
    expect(r.actions[1]).toEqual({ action: { action: "more-info", entity: "sensor.temp" }, entity: "sensor.temp" });
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.x" } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable", (p) => p.props.accessibilityLabel === "Weather station"));
    expect(f.text()).toContain("The tap action failed");
  });
  it("colours and rounding options", async () => {
    const r = await setup({ forecast: { temperature1_color: "#ff0000", temperature2_color: "#0000ff", round_temp: false, chart_height: 200 } });
    const t = chart(r, "Temperature")!;
    expect(t.props.height).toBe(200);
    expect((t.props.series as { color: string }[])[0]!.color).toBe("#ff0000");
    expect(r.text()).toMatch(/\d+\.\d°/);
  });
  it("missing config, unavailable weather, hungarian", async () => {
    expect((await setup({ weather_entity: undefined as never, sensors: undefined as never })).text()).toContain("Set `sensors.temperature`");
    expect((await setup({ sensors: undefined as never }, { ents: ents({ unavailableWeather: true }) })).text()).toContain("not available");
    expect((await setup({}, { language: "hu" })).text()).toContain("Napi");
  });
});
