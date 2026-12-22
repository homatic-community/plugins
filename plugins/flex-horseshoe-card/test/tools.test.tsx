import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { aggregate, binned } from "../src/tools.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const ents = () => ({
  ...entities(),
  ...mock.entities(mock.light("light.desk", { brightness: 128 }), mock.switch("switch.fan", true)),
  "input_number.target": { state: "21", attributes: { friendly_name: "Target", min: 10, max: 30, step: 0.5, unit_of_measurement: "°C" } },
  "input_select.mode": { state: "eco", attributes: { friendly_name: "Mode", options: ["eco", "comfort", "boost"] } },
});
const setup = (config: Record<string, JSONValue>, o: { serviceError?: "EFAILED" } = {}) => render(Card, { manifest, config: { type: "custom:flex-horseshoe-card", ...config } as never, entities: ents() as never, history: mock.history.auto, serviceError: o.serviceError });
const ctl = (c: Record<string, JSONValue>, entityList: JSONValue[] = ["input_number.target"]) => setup({ entities: entityList, layout: { controls: [{ xpos: 50, ypos: 50, ...c }] } });

describe("history helpers", () => {
  it("aggregate functions", () => {
    const v = [1, 5, 3];
    expect(["avg", "median", "max", "min", "first", "last", "sum", "delta", "diff"].map((f) => aggregate(v, f as never))).toEqual([3, 3, 5, 1, 1, 3, 9, 4, 2]);
    expect(aggregate([1, 2, 3, 4], "median")).toBe(2.5);
  });
  it("binned: points into equal intervals, gaps are null, out of range dropped", () => {
    const p = [{ t: 0, s: "", v: 1 }, { t: 4, s: "", v: 3 }, { t: 12, s: "", v: 10 }, { t: 99, s: "", v: 7 }, { t: 5, s: "", v: null as never }];
    expect(binned(p, 0, 20, 4, "avg")).toEqual([2, null, 10, null]);
    expect(binned(p, 0, 20, 2, "max")).toEqual([3, 10]);
  });
});

describe("sparklines", () => {
  const sp = (extra: Record<string, JSONValue> = {}, sparkline: Record<string, JSONValue> = {}) => setup({ entities: ["sensor.living_room_temperature", "sensor.living_room_humidity"], layout: { sparklines: [{ xpos: 50, ypos: 50, width: 80, height: 35, entity_index: 0, sparkline: { show: { chart_type: "line" }, ...sparkline }, ...extra }] } });
  it("a line chart of the history of the entity, with its window and size", async () => {
    const r = await sp();
    const c = r.find("Chart");
    expect(c.props.kind).toBe("line");
    expect((c.props.series as { y: unknown[] }[])[0]!.y.length).toBeGreaterThan(10);
    expect(Number(c.props.width)).toBeGreaterThan(250);
    const q = r.requests.find((x) => x.kind === "history")!;
    expect((q.payload as { entity_ids: string[] }).entity_ids).toEqual(["sensor.living_room_temperature"]);
  });
  it("chart types, smoothing, line width, axes", async () => {
    const kinds: [string, string][] = [["area", "area"], ["bar", "bar"], ["dots", "scatter"], ["barcode", "heatStrip"], ["graded", "bar"]];
    for (const [t, k] of kinds) expect((await sp({}, { show: { chart_type: t } })).find("Chart").props.kind).toBe(k);
    const c = (await sp({}, { show: { chart_type: "line", axis: { x: true, y: true } }, line: { line_width: 3 }, state_values: { smoothing: false } })).find("Chart").props;
    expect(c).toMatchObject({ axes: "both", lineWidth: 3, smooth: false });
    expect((await sp({}, { show: { grid: { y: true } } })).find("Chart").props.axes).toBe("y");
    expect((await sp()).find("Chart").props.axes).toBe("none");
  });
  it("periods: calendar offset, rolling window, real time (no request), bins and aggregation", async () => {
    const q = async (period: Record<string, JSONValue>, sparkline: Record<string, JSONValue> = {}) => (await sp({ period }, sparkline)).requests.find((x) => x.kind === "history")?.payload as { hours?: number; start?: number; end?: number; maxPoints?: number } | undefined;
    const today = await q({ type: "calendar" });
    const yesterday = await q({ type: "calendar", calendar: { offset: -1 } });
    expect(yesterday!.end).toBeLessThanOrEqual(today!.start!);
    expect(yesterday!.start).toBe(today!.start! - 86_400_000);
    const roll = await q({ type: "rolling_window", rolling_window: { duration: { hour: 6 } } });
    expect(roll).toBeDefined();
    expect(await q({ type: "real_time" })).toBeUndefined();
    const fine = await q({ type: "calendar", calendar: { bins: { per_hour: 12 } } });
    const coarse = await q({ type: "calendar", calendar: { bins: { density: "low" } } });
    expect(fine!.maxPoints).toBeGreaterThan(coarse!.maxPoints!);
    const real = await sp({ period: { type: "real_time" } });
    expect((real.find("Chart").props.series as { y: unknown[] }[])[0]!.y).toHaveLength(2);
    expect((await sp({}, { aggregate_func: "max" })).find("Chart")).toBeDefined();
  });
  it("several series with colours, a legend and colour stops", async () => {
    const r = await setup({ entities: ["sensor.living_room_temperature", "sensor.living_room_humidity"], layout: { sparklines: [{ xpos: 50, ypos: 50, width: 80, height: 30, series: [{ id: "t", entity_index: 0, color: "#ff0000", name: "Temp" }, { id: "h", entity_index: 1, name: "Humidity" }], sparkline: { show: { legend: true } } }] } });
    const series = r.find("Chart").props.series as { color: string; name: string }[];
    expect(series).toHaveLength(2);
    expect(series[0]).toMatchObject({ color: "#ff0000", name: "Temp" });
    expect(r.text()).toContain("Humidity");
    const bottom = await sp({ series: [{ id: "t", entity_index: 0 }] }, { show: { legend: true }, legend: { position: "bottom" } });
    expect(bottom.text()).toContain("Living room");
    const stops = await sp({ color_stops: { 0: "#0000ff", 20: "#ff0000" } }, { show: { item_style: "colorstop" } });
    expect((stops.find("Chart").props.series as { color: string }[])[0]!.color).toBe("#ff0000");
    const strip = await sp({ color_stops: { 0: "#0000ff", 20: "#ff0000" } }, { show: { chart_type: "barcode" } });
    expect(strip.find("Chart").props.thresholds).toHaveLength(2);
  });
  it("an entity without history shows a dash", async () => {
    const r = await render(Card, { manifest, config: { type: "custom:flex-horseshoe-card", entities: ["sensor.nope"], layout: { sparklines: [{ xpos: 50, ypos: 50, entity_index: 0 }] } } as never, entities: {}, history: {} });
    expect(r.findAll("Chart")).toHaveLength(0);
  });
});

describe("controls", () => {
  it("toggle: switches the entity", async () => {
    const r = await ctl({ type: "toggle", entity_index: 0, width: 24 }, ["switch.fan"]);
    expect(r.find("Toggle").props.value).toBe(true);
    await r.toggle(r.find("Toggle"), false);
    expect(r.calls).toEqual([{ domain: "switch", service: "toggle", data: {}, target: { entity_id: "switch.fan" } }]);
  });
  it("button: icon and text, default toggle, custom tap, hold, style", async () => {
    const content = { mode: "content_horizontal", content_horizontal: { icon: { icon: "mdi:information-outline" }, text: { text: "Details" } } };
    const r = await ctl({ type: "button", entity_index: 0, content, width: 40, height: 12 }, ["light.desk"]);
    expect(r.text()).toContain("Details");
    expect(r.find("Icon").props.name).toBe("mdi:information-outline");
    await r.press(r.find("Pressable"));
    expect(r.calls[0]).toMatchObject({ domain: "light", service: "toggle" });
    const t = await ctl({ type: "button", entity_index: 0, content, tap_action: { action: "more-info" }, hold_action: { action: "navigate", navigation_path: "/a" }, show: { item_style: "outlined_round" } }, ["light.desk"]);
    await t.press(t.find("Pressable"));
    await t.longPress(t.find("Pressable"));
    expect(t.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate"]);
    expect(t.find("Pressable").props.borderColor).toBe("accent");
    const none = await ctl({ type: "button", entity_index: 0, content: { mode: "content_text", content_text: { text: "Go" } }, tap_action: { action: "none" } }, ["light.desk"]);
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
  });
  it("slider: reads min/max/step from the entity, shows the value, writes on release; thumb option", async () => {
    const r = await ctl({ type: "slider", entity_index: 0, width: 60, height: 10 });
    const sl = r.find("Slider");
    expect(sl.props).toMatchObject({ value: 21, min: 10, max: 30, step: 0.5, thumb: true, orientation: "horizontal" });
    expect(r.text()).toContain("21 °C");
    await r.slide(sl, 25);
    expect(r.calls).toEqual([{ domain: "input_number", service: "set_value", data: { value: 25 }, target: { entity_id: "input_number.target" } }]);
    const bare = await ctl({ type: "slider", entity_index: 0, orientation: "vertical", scale: { min: 0, max: 50, step: 5 }, value: { show: false }, linear: { thumb: { show: false } } });
    expect(bare.find("Slider").props).toMatchObject({ thumb: false, orientation: "vertical", min: 0, max: 50, step: 5 });
    expect(bare.text()).not.toContain("21");
    const failed = await setup({ entities: ["input_number.target"], layout: { controls: [{ type: "slider", entity_index: 0, xpos: 50, ypos: 50 }] } }, { serviceError: "EFAILED" });
    await failed.slide(failed.find("Slider"), 12);
    expect(failed.text()).toContain("failed");
  });
  it("range slider: two sliders, one per entity", async () => {
    const r = await setup({ entities: [{ entity: "fhs_input_number.lo", initial: 20, min: 0, max: 100 }, { entity: "fhs_input_number.hi", initial: 80, min: 0, max: 100 }], layout: { controls: [{ type: "slider", xpos: 50, ypos: 50, show: { item_variant: "range" }, values: [{ entity_index: 0 }, { entity_index: 1 }] }] } });
    expect(r.findAll("Slider").map((s) => s.props.value)).toEqual([20, 80]);
    await r.slide(r.findAll("Slider")[0]!, 35);
    expect(r.findAll("Slider")[0]!.props.value).toBe(35);
  });
  it("circular slider: a drag over the ring sets the value on release", async () => {
    const r = await ctl({ type: "slider", entity_index: 0, show: { item_viz: "circular" }, width: 30, height: 30 });
    const p = r.find("Pressable");
    await r.drag(p, [[0.5, 0.05], [0.95, 0.5]]);
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]).toMatchObject({ service: "set_value" });
    expect(Number(r.calls[0]!.data.value)).toBeGreaterThan(21);
    await r.drag(p, [[0.1, 0.9]]);
    expect(Number(r.calls[1]!.data.value)).toBe(10);
  });
  it("select: options from the entity; a pick calls select_option", async () => {
    const r = await ctl({ type: "select", entity_index: 0, width: 60 }, ["input_select.mode"]);
    expect(r.find("Picker").props.options).toEqual([{ value: "eco", label: "eco" }, { value: "comfort", label: "comfort" }, { value: "boost", label: "boost" }]);
    expect(r.find("Picker").props.style).toBe("segmented");
    await r.pick(r.find("Picker"), "boost");
    expect(r.calls[0]).toMatchObject({ domain: "input_select", service: "select_option", data: { option: "boost" } });
    const mapped = await ctl({ type: "select", entity_index: 0, option_map: [{ value: "eco", label: "Eco" }] }, ["input_select.mode"]);
    expect((mapped.find("Picker").props.options as { label: string }[])[0]!.label).toBe("Eco");
  });
  it("number: plus and minus by step within the range", async () => {
    const r = await ctl({ type: "number", entity_index: 0, width: 40 });
    expect(r.text()).toContain("21 °C");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "+"));
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "−"));
    expect(r.calls.map((c) => c.data.value)).toEqual([21.5, 20.5]);
  });
  it("local inputs (fhs_input_*) hold their own state without calling Home Assistant", async () => {
    const r = await setup({
      entities: [{ entity: "fhs_input_number.days", initial: 3, min: 1, max: 5, step: 1, unit: "d" }, { entity: "fhs_input_boolean.show" }, { entity: "fhs_input_select.kind", options: ["line", "area"], initial: "line" }],
      layout: { controls: [{ type: "number", entity_index: 0, xpos: 50, ypos: 20 }, { type: "toggle", entity_index: 1, xpos: 50, ypos: 50 }, { type: "select", entity_index: 2, xpos: 50, ypos: 80 }] },
    });
    expect(r.text()).toContain("3 d");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "+"));
    expect(r.text()).toContain("4 d");
    await r.toggle(r.find("Toggle"), true);
    expect(r.find("Toggle").props.value).toBe(true);
    await r.pick(r.find("Picker"), "area");
    expect(r.find("Picker").props.value).toBe("area");
    expect(r.calls).toHaveLength(0);
  });
  it("hidden and unavailable controls, unknown types, missing entities", async () => {
    expect((await ctl({ type: "toggle", entity_index: 0, width: 20, visibility: "hidden" }, ["switch.fan"])).findAll("Toggle")).toHaveLength(0);
    expect((await ctl({ type: "toggle", entity_index: 0, width: 20, visibility: "unavailable" }, ["switch.fan"])).find("Toggle").props.disabled).toBe(true);
    expect((await ctl({ type: "dial", entity_index: 0 })).findAll("Slider")).toHaveLength(0);
    expect((await ctl({ type: "toggle", entity_index: 5, width: 20 })).find("Toggle").props.disabled).toBe(true);
    expect((await ctl({ type: "select", entity_index: 0 }, ["sensor.living_room_temperature"])).findAll("Picker")).toHaveLength(0);
  });
});
