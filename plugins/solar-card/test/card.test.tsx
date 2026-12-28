import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { HistoryPoint, JSONValue } from "@homatic/sdk";
import Card, { power, todayFrom } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const entities = (o: { prod?: number | string; cons?: number } = {}) => mock.entities(
  mock.sensor("sensor.prod", o.prod ?? 3450, { unit: "W", device_class: "power", name: "Production" }),
  mock.sensor("sensor.cons", o.cons ?? 0.82, { unit: "kW", device_class: "power", name: "Consumption" }),
  mock.sensor("sensor.feed", -1200, { unit: "W" }),
  mock.binarySensor("binary_sensor.ev", true),
  mock.sensor("sensor.yield_total", 1250.5, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.grid_total", 880.25, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.battery_total", 410, { unit: "kWh", name: "Battery throughput", attributes: { icon: "mdi:battery-charging" } } as never),
  mock.sensor("sensor.daily", 7.4, { unit: "kWh" }),
  mock.sensor("sensor.fc", 18.2, { unit: "kWh" }),
  mock.weather("weather.home", { condition: "sunny", temperature: 24 }),
);
const history = (): Record<string, HistoryPoint[]> => {
  const start = mock.NOW - 6 * 3600_000;
  const mk = (base: number, step: number): HistoryPoint[] => Array.from({ length: 5 }, (_, i) => ({ t: start + i * 3600_000, s: String(base + i * step), v: base + i * step }));
  return { "sensor.yield_total": mk(1243.1, 1.5), "sensor.grid_total": mk(879, 0.3), "sensor.daily": mk(0, 1.8) };
};
const minimal = { type: "custom:solar-card", production_entity: "sensor.prod", current_consumption_entity: "sensor.cons" };
const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? entities()) as never, history: history() as never, locale: { language: o.language ?? "en", uses24h: true } });

describe("solar-card model", () => {
  it("power formatting and the value since midnight", () => {
    const e = entities();
    expect(power(e["sensor.prod"], "en")).toMatchObject({ text: "3.45", unit: "kW", watts: 3450 });
    expect(power(e["sensor.cons"], "en")).toMatchObject({ text: "820", unit: "W", watts: 820 });
    expect(power(undefined, "en")).toBeUndefined();
    expect(power({ ...e["sensor.prod"]!, state: "unavailable" }, "en")).toBeUndefined();
    expect(todayFrom(10, 7.5)).toBe(2.5);
    expect(todayFrom(5, 7)).toBe(0);
    expect(todayFrom(undefined, 1)).toBeUndefined();
  });
});

describe("solar-card", () => {
  it("shows production, consumption and the today metrics from the history", async () => {
    const r = await setup({ total_yield_entity: "sensor.yield_total", total_grid_consumption_entity: "sensor.grid_total" });
    const t = r.text();
    expect(t).toContain("3.45");
    expect(t).toContain("820");
    expect(t).toContain("Production");
    expect(t).toContain("Yield today");
    expect(t).toContain("7.4");
    expect(t).toContain("Grid today");
    expect(t).toContain("1.25");
    expect(r.requests.some((q) => q.kind === "history")).toBe(true);
  });
  it("hiding the today metrics skips the history", async () => {
    const r = await setup({ total_yield_entity: "sensor.yield_total", show_today_metrics: false });
    expect(r.text()).not.toContain("Yield today");
    expect(r.requests.some((q) => q.kind === "history")).toBe(false);
  });
  it("custom totals with labels, units and icons", async () => {
    const r = await setup({ totals_metrics: [{ entity: "sensor.battery_total" }, { entity: "sensor.yield_total", label: "Lifetime", unit: "MWh", use_entity_icon: false, icon: "mdi:sigma" }, { entity: "sensor.nope" }] });
    expect(r.text()).toContain("Battery throughput");
    expect(r.text()).toContain("410");
    expect(r.text()).toContain("Lifetime");
    expect(r.text()).toContain("MWh");
    expect(r.text()).toContain("—");
    const icons = r.findAll("Icon").map((i) => i.props.name);
    expect(icons).toEqual(expect.arrayContaining(["mdi:battery-charging", "mdi:sigma"]));
  });
  it("grid feed row and its charging tint", async () => {
    const r = await setup({ grid_feed_entity: "sensor.feed", grid_feed_charging_entity: "binary_sensor.ev" });
    expect(r.text()).toContain("1.2 kW".replace("1.2", "1.2"));
    expect(r.findAll("HStack").some((h) => h.props.background === "success")).toBe(true);
    const off = await setup({ grid_feed_entity: "sensor.feed" });
    expect(off.findAll("HStack").some((h) => h.props.background === "success")).toBe(false);
  });
  it("forecast panel with weather and solar forecast", async () => {
    const r = await setup({ show_solar_forecast: true, weather_entity: "weather.home", solar_forecast_today_entity: "sensor.fc" });
    expect(r.text()).toContain("Sunny");
    expect(r.text()).toContain("24°");
    expect(r.text()).toContain("Solar forecast: 18.2 kWh");
    expect((await setup({ weather_entity: "weather.home" })).text()).not.toContain("Sunny");
  });
  it("trend graphs for the chosen entities", async () => {
    const r = await setup({ show_trend_graphs: true, trend_graph_entities: ["sensor.daily"], trend_graph_hours_to_show: 12 });
    expect(r.findAll("Chart")).toHaveLength(1);
    expect(r.text()).toContain("sensor.daily");
    expect((await setup({ trend_graph_entities: ["sensor.daily"] })).findAll("Chart")).toHaveLength(0);
  });
  it("tapping opens more-info", async () => {
    const r = await setup();
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Production"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sensor.prod" });
  });
  it("missing config, unavailable sensors and hungarian", async () => {
    expect((await setup({ production_entity: undefined as never })).text()).toContain("Set `production_entity`");
    expect((await setup({}, { ents: entities({ prod: "unavailable" }) })).text()).toContain("–");
    expect((await setup({}, { language: "hu" })).text()).toContain("Termelés");
  });
});
