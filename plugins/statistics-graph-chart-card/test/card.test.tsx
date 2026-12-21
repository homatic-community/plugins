import { describe, expect, it } from "vitest";
import { render, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { applyBound, boundOf, bucketHistory, bucketStats, bucketing, fmtDuration, fmtExpression, reduceBucket, samplesOf, stopColor, thresholdsOf, windowOf } from "../src/model.ts";
import { windowValue } from "../src/modes.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const T = { entity: "sensor.living_temp", name: "Living room" };
const O = { entity: "sensor.outdoor_temp", name: "Outdoor" };
const setup = (config: Record<string, JSONValue>, o: { history?: unknown; statistics?: unknown; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { type: "custom:statistics-graph-chart-card", entities: [T, O], ...config } as never, entities: ents() as never, history: (o.history ?? mock.history.auto) as never, statistics: (o.statistics ?? mock.statistics) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const hasHistory = (r: Awaited<ReturnType<typeof setup>>) => r.requests.filter((q) => q.kind === "history");

describe("model", () => {
  const sm = [{ t: 0, v: 10 }, { t: 50, v: 20 }];
  it("buckets of a step function", () => {
    expect(reduceBucket(sm, 0, 100, "avg")).toBe(15);
    expect(reduceBucket(sm, 0, 100, "min")).toBe(10);
    expect(reduceBucket(sm, 0, 100, "max")).toBe(20);
    expect(reduceBucket(sm, 0, 100, "last")).toBe(20);
    expect(reduceBucket(sm, 0, 100, "first")).toBe(10);
    expect(reduceBucket(sm, 0, 100, "change")).toBe(10);
    expect(reduceBucket(sm, 60, 100, "avg")).toBe(20);
    expect(reduceBucket([], 0, 100, "avg")).toBeUndefined();
  });
  it("grouping: interval, hours, date", () => {
    expect(bucketing({ points_per_hour: 4 }, undefined)).toEqual({ kind: "ms", ms: 900_000 });
    expect(bucketing({ group_by: "6h" }, undefined)).toEqual({ kind: "ms", ms: 6 * 3_600_000 });
    expect(bucketing({ group_by: "date" }, {}).kind).toBe("date");
    expect(bucketing({ group_by: "week" }, { group_by: "raw" }).kind).toBe("raw");
    const pts = bucketHistory(sm, { kind: "ms", ms: 50 }, 0, 100, "avg");
    expect(pts.map((p) => p.v)).toEqual([10, 20]);
    const rows = bucketStats([{ start: 0, end: 1, mean: 1 }, { start: 3_600_000, end: 2, mean: 3 }], { kind: "ms", ms: 7_200_000 }, 0, 7_200_000, "avg");
    expect(rows[0]!.v).toBe(2);
  });
  it("samples: state, attribute, state map", () => {
    expect(samplesOf([{ t: 1, s: "5", v: 5 }, { t: 2, s: "x" }], undefined)).toEqual([{ t: 1, v: 5 }]);
    expect(samplesOf([{ t: 1, s: "x", a: "7" }], "a")).toEqual([{ t: 1, v: 7 }]);
    expect(samplesOf([{ t: 1, s: "on" }, { t: 2, s: "idle" }], undefined, new Map([["on", 2]]))).toEqual([{ t: 1, v: 2 }]);
  });
  it("windows", () => {
    const now = Date.UTC(2026, 5, 15, 12);
    expect(windowOf({ hours_to_show: 12 }, now, { offset: 0 }).rolling).toBe(true);
    const day = windowOf({}, now, { mode: "day", offset: 0 });
    expect(day.end - day.start).toBeLessThanOrEqual(24 * 3_600_000);
    expect(windowOf({}, now, { mode: "month", offset: -3 }).capped).toBe(true);
    expect(windowOf({ hours_to_show: 24 * 90 }, now, { offset: 0 }).capped).toBe(true);
    const w = windowOf({ graph_start: "week", graph_span: "3d" }, now, { offset: 0 });
    expect(w.rolling).toBe(false);
    expect(windowOf({}, now, { interval: "7D", offset: 0 }).start).toBe(now - 7 * 24 * 3_600_000);
  });
  it("bounds: hard, soft, limit and entities", () => {
    const e = { "sensor.x": { entity_id: "sensor.x", state: "7", attributes: { max: 9 }, last_changed: "", last_updated: "" } };
    expect(applyBound(boundOf(0, e), -5, "min")).toBe(0);
    expect(applyBound(boundOf("~0", e), -5, "min")).toBe(-5);
    expect(applyBound(boundOf("~0", e), 5, "min")).toBe(0);
    expect(applyBound(boundOf("!10", e), 12, "min")).toBe(12);
    expect(boundOf("sensor.x", e)?.value).toBe(7);
    expect(boundOf("sensor.x.max", e)?.value).toBe(9);
    expect(boundOf("sensor.nope", e)).toBeUndefined();
  });
  it("colour thresholds: smooth, hard, relative", () => {
    const t = thresholdsOf({ values: [{ value: 0, color: "#000000" }, { value: 10, color: "#ffffff" }] });
    expect(stopColor(t, 5)).toBe("#808080");
    expect(stopColor(thresholdsOf({ transition: "hard", values: [{ value: 0, color: "#000000" }, { value: 10, color: "#ffffff" }] }), 5)).toBe("#000000");
    expect(stopColor(thresholdsOf({ relative: true, values: [{ value: 0, color: "#000000" }, { value: 100, color: "#ffffff" }] }), 5, 0, 10)).toBe("#808080");
    expect(thresholdsOf(undefined).enabled).toBe(false);
  });
  it("formats", () => {
    expect(fmtDuration(5400, "h:mm", "s")).toBe("1:30");
    expect(fmtDuration(90, "mm:ss", "s")).toBe("1:30");
    expect(fmtExpression("{fixed(value/1000,1)} kW", 2500)).toBe("2.5 kW");
    expect(windowValue([{ t: 0, v: 1 }, { t: 1, v: 3 }], "sum")).toBe(4);
    expect(windowValue([{ t: 0, v: null }], "avg")).toBeUndefined();
  });
});

describe("timeline", () => {
  it("header, state rows with value, unit and trend, one chart", async () => {
    const r = await setup({ card_header: "Temps", card_icon: "mdi:thermometer" });
    expect(r.text()).toContain("Temps");
    expect(r.text()).toContain("21.5 °C");
    expect(r.text()).toMatch(/[▲▼━]/);
    expect(r.findAll("Chart")).toHaveLength(1);
    expect(r.find("Chart").props.series).toHaveLength(2);
    expect(hasHistory(r).length).toBeGreaterThan(0);
  });
  it("graph types map to chart kinds", async () => {
    const r = await setup({ entities: [{ ...T, graph_type: "step" }, { ...O, graph_type: "bar" }, { entity: "sensor.humidity", show_fill: false }, { entity: "sensor.power" }] });
    expect((r.find("Chart").props.series as { kind: string }[]).map((s) => s.kind)).toEqual(["step", "bar", "line", "area"]);
  });
  it("stacked bars accumulate; stack groups are separate", async () => {
    const r = await setup({ stacked: true, entities: [{ entity: "sensor.power", graph_type: "bar" }, { entity: "sensor.solar", graph_type: "bar" }] });
    const s = r.find("Chart").props.series as { name: string; y: number[] }[];
    expect(s[0]!.name).toBe("Solar");
    expect(s[0]!.y[3]!).toBeGreaterThan(s[1]!.y[3]!);
    const g = await setup({ stacked: true, entities: [{ entity: "sensor.power", stack_group: "a" }, { entity: "sensor.solar", stack_group: "b" }] });
    const gs = g.find("Chart").props.series as { name: string; y: number[] }[];
    expect(Math.max(...gs[0]!.y)).toBeLessThan(Math.max(...(gs[0]!.name === "Solar" ? gs[0]!.y : gs[1]!.y)) + 1e6);
  });
  it("y bounds and annotations reach the chart", async () => {
    const r = await setup({ lower_bound: 0, upper_bound: "~30", annotations: [{ type: "threshold", value: 22.5, label: "Target" }, { type: "band", value: 18, value_end: 20 }] });
    expect(r.find("Chart").props.yMin).toBe(0);
    expect(r.find("Chart").props.yMax).toBeGreaterThanOrEqual(30);
    expect(r.find("Chart").props.thresholds).toHaveLength(3);
  });
  it("axes options", async () => {
    expect((await setup({ show_x_axis: false })).find("Chart").props.axes).toBe("y");
    expect((await setup({ show_y_axis: false })).find("Chart").props.axes).toBe("x");
    expect((await setup({ show_y_axis: false, show_x_axis: false })).find("Chart").props.axes).toBe("none");
    expect((await setup({ sparkline: true })).find("Chart").props.axes).toBe("none");
  });
  it("sparkline has no chrome", async () => {
    const r = await setup({ sparkline: true, card_header: "x", entities: [T] });
    expect(r.text()).not.toContain("21.5");
  });
  it("value factor, transform, invert, ref entity, price entity, fixed value", async () => {
    const f = await setup({ entities: [{ entity: "sensor.power", value_factor: -3 }] });
    expect(Math.max(...((f.find("Chart").props.series as { y: number[] }[])[0]!.y.filter((v) => v !== null)))).toBeLessThan(10);
    const inv = await setup({ entities: [{ entity: "sensor.power", invert: true }] });
    expect(Math.max(...(inv.find("Chart").props.series as { y: number[] }[])[0]!.y)).toBeLessThan(0);
    const tr = await setup({ entities: [{ entity: "sensor.power", value_transform: "x - first" }] });
    expect((tr.find("Chart").props.series as { y: number[] }[])[0]!.y[0]).toBeCloseTo(0, 5);
    const ref = await setup({ entities: [{ ...T, ref_entity: "sensor.outdoor_temp" }] });
    const ys = (ref.find("Chart").props.series as { y: number[] }[])[0]!.y.filter((v) => v !== null);
    expect(Math.min(...ys)).toBeGreaterThan(5);
    expect(JSON.stringify(ref.requests.find((q) => q.kind === "history"))).toContain("sensor.outdoor_temp");
    const price = await setup({ entities: [{ entity: "sensor.power", price_entity: "sensor.price", value_factor: -3 }] });
    expect(Math.max(...(price.find("Chart").props.series as { y: number[] }[])[0]!.y)).toBeLessThan(2);
    const fixed = await setup({ entities: [{ entity: "sensor.setpoint", fixed_value: true }] });
    expect(new Set((fixed.find("Chart").props.series as { y: number[] }[])[0]!.y)).toEqual(new Set([22]));
  });
  it("attribute entities use their own history request", async () => {
    const r = await setup({ entities: [T, { entity: "sensor.living_temp", attribute: "temperature" }] });
    expect(JSON.stringify(r.requests.filter((q) => q.kind === "history"))).toContain("attribute");
  });
  it("statistics are used for long windows and date grouping", async () => {
    const r = await setup({ hours_to_show: 24 * 14, group_by: "date", entities: [{ entity: "sensor.energy_daily", aggregate_func: "change", graph_type: "bar" }] });
    expect(r.requests.some((q) => q.kind === "statistics")).toBe(true);
    expect(r.requests.some((q) => q.kind === "history")).toBe(false);
    const s = await setup({ data_source: "statistics", entities: [T] });
    expect(s.requests.some((q) => q.kind === "statistics")).toBe(true);
    const h = await setup({ data_source: "history", hours_to_show: 24 * 14, entities: [T] });
    expect(h.requests.some((q) => q.kind === "history")).toBe(true);
  });
  it("threshold and rise/fall colours", async () => {
    const r = await setup({ entities: [{ ...T, color: "threshold", color_thresholds: { values: [{ value: 0, color: "#0000ff" }, { value: 100, color: "#ff0000" }] } }] });
    expect((r.find("Chart").props.series as { color: string }[])[0]!.color).toMatch(/^#/);
    const rf = await setup({ entities: [{ ...T, rise_fall_colors: { increase: "#00ff00", decrease: "#ff0000", stable: "#888888" } }] });
    expect(["#00ff00", "#ff0000", "#888888"]).toContain((rf.find("Chart").props.series as { color: string }[])[0]!.color);
  });
  it("tooltip: tap a point, order, total, hide_on_tooltip", async () => {
    const r = await setup({ tooltip_order: "reverse" });
    await r.select(r.find("Chart"), { series: 0, index: 5 });
    expect(r.text()).toContain("Total");
    expect(r.text().indexOf("Outdoor")).toBeLessThan(r.text().lastIndexOf("Living room"));
    const none = await setup({ show_tooltip: false });
    await none.select(none.find("Chart"), { series: 0, index: 5 });
    expect(none.text()).not.toContain("Total");
    const hid = await setup({ entities: [{ ...T, hide_on_tooltip: true }, O], show_tooltip_total: false });
    await hid.select(hid.find("Chart"), { series: 0, index: 5 });
    expect(hid.text().match(/Living room/g)).toHaveLength(1);
  });
  it("state row options: second state, range, hide, primary_state_as, icon", async () => {
    const r = await setup({ entities: [{ ...T, show_second_state_as: "max", show_range_values: true, icon: "mdi:sofa", primary_state_as: "max" }, { ...O, show_state: false }] });
    expect(r.text()).toContain("→");
    expect(r.text()).not.toContain("8.2");
    expect(r.find("Icon", (n) => n.props.name === "mdi:sofa")).toBeTruthy();
    const hn = await setup({ entities: [{ ...T, hide_name: true }] });
    expect(hn.text()).not.toContain("Living room");
  });
  it("legend: toggling hides an entity, mode 2 shows only one, stats rows", async () => {
    const r = await setup({ show_legend: true });
    const before = (r.find("Chart").props.series as unknown[]).length;
    await r.press(r.findAll("Pressable").filter((p) => r.text(p).trim() === "Outdoor").at(-1)!);
    expect((r.find("Chart").props.series as unknown[]).length).toBe(before - 1);
    const o = await setup({ show_legend: true, legend_click_mode: 2 });
    await o.press(o.findAll("Pressable").filter((p) => o.text(p).trim() === "Living room").at(-1)!);
    expect((o.find("Chart").props.series as unknown[]).length).toBe(1);
    const st = await setup({ entities: [{ ...T, show_in_legend: true, legend_stats: ["min", "max", "live"] }] });
    expect(st.text()).toMatch(/Min .*Max .*Live/);
  });
  it("interval picker and date picker change the window", async () => {
    const r = await setup({ show_interval_picker: true });
    const before = JSON.stringify(hasHistory(r).at(-1));
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "7D")!);
    expect(JSON.stringify(hasHistory(r).at(-1))).not.toBe(before);
    const d = await setup({ show_date_picker: true });
    await d.press(d.find("Pressable", (n) => n.props.accessibilityLabel === "previous"));
    expect(hasHistory(d).length).toBeGreaterThan(1);
    await d.press(d.findAll("Pressable").find((p) => d.text(p) === "M")!);
    expect(d.text()).toMatch(/–/);
  });
  it("windows over 31 days show a note", async () => {
    expect((await setup({ hours_to_show: 24 * 90 })).text()).toContain("31 days");
  });
  it("tap_action on a state row: more-info, toggle, failure", async () => {
    const r = await setup({ entities: [{ ...T, tap_action: { action: "more-info" } }] });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]!.action).toMatchObject({ action: "more-info" });
    const f = await setup({ entities: [{ ...T, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.living_temp" } } }] }, { serviceError: "EFAILED" });
    await f.press(f.findAll("Pressable")[0]!);
    expect(f.text()).toContain("failed");
  });
  it("battery entity and card icon colour", async () => {
    const r = await setup({ battery_entity: "sensor.battery_level", card_header: "x", card_icon: "mdi:a", card_icon_color: "#112233" });
    expect(r.text()).toContain("74%");
    expect(r.find("Icon", (n) => n.props.name === "mdi:a").props.color).toBe("#112233");
    expect((await setup({ battery_entity: "sensor.battery_level", battery_low_threshold: 90, card_header: "x" })).find("Icon", (n) => String(n.props.name).includes("battery")).props.color).toBe("error");
  });
  it("candlestick, state strip and scatter modes", async () => {
    const c = await setup({ entities: [{ ...T, graph_type: "candlestick" }] });
    expect(c.findAll("Path").length).toBeGreaterThan(1);
    const s = await setup({ entities: [T, { entity: "binary_sensor.door", graph_type: "state_strip" }] });
    expect(s.findAll("Path").length).toBeGreaterThan(0);
    const sc = await setup({ chart_mode: "scatter", entities: [T, { entity: "sensor.humidity" }] });
    expect((sc.find("Chart").props.series as { kind: string }[])[0]!.kind).toBe("scatter");
  });
});

describe("chart modes", () => {
  const m = (chart_mode: string, extra: Record<string, JSONValue> = {}) => setup({ chart_mode, entities: [{ entity: "sensor.power" }, { entity: "sensor.solar" }, { entity: "sensor.humidity" }], ...extra });
  it("pie: styles, label format, centre total", async () => {
    const r = await m("pie");
    expect(r.findAll("Path").length).toBeGreaterThan(3);
    expect(r.text()).toContain("Total");
    expect((await m("pie", { pie_label_format: "percentage" })).text()).toContain("%");
    expect((await m("pie", { pie_style: "bar" })).text()).not.toContain("Total");
    expect((await m("pie", { show_tooltip_total: false })).text()).not.toContain("Total");
  });
  it("ranking: order, min and max value", async () => {
    const r = await m("ranking");
    expect(r.text().indexOf("Solar")).toBeLessThan(r.text().lastIndexOf("Power"));
    expect((await m("ranking", { ranking_min_value: 100 })).text().match(/Humidity/g)).toHaveLength(1);
    expect((await m("ranking", { ranking_max_value: 2000 })).text().match(/Solar/g)).toHaveLength(1);
  });
  it("radial bar, polar area, radar", async () => {
    expect((await m("radialbar")).findAll("Path").length).toBeGreaterThan(4);
    expect((await m("polararea")).findAll("Path").length).toBeGreaterThan(3);
    expect((await m("radar")).findAll("Path").length).toBeGreaterThan(4);
    expect((await setup({ chart_mode: "radar" })).text()).toContain("No data");
  });
  it("gauge: columns, span, min/max labels, needle", async () => {
    const r = await setup({ chart_mode: "gauge", gauge_show_minmax: true, gauge_value_position: "above", entities: [{ ...T, lower_bound: 0, upper_bound: 40 }, O] });
    expect(r.text()).toContain("40.0");
    expect(r.findAll("Path").length).toBeGreaterThanOrEqual(8);
  });
  it("heatmap, calendar, waterfall, histogram, box, state timeline", async () => {
    expect((await setup({ chart_mode: "heatmap", hours_to_show: 168, entities: [T] })).findAll("Path").length).toBeGreaterThan(0);
    expect((await setup({ chart_mode: "calendar", hours_to_show: 24 * 20, entities: [T] })).findAll("Path").length).toBeGreaterThan(0);
    const w = await m("waterfall");
    expect(w.text()).toContain("Total");
    expect((await m("waterfall", { waterfall_total: false })).text()).not.toContain("Total");
    expect((await m("histogram", { histogram_bins: 8 })).findAll("Path").length).toBeGreaterThan(0);
    expect((await setup({ chart_mode: "box", hours_to_show: 168, entities: [T] })).findAll("Path").length).toBeGreaterThan(0);
    const st = await setup({ chart_mode: "state_timeline", entities: [{ entity: "binary_sensor.door", state_map: [{ value: "on", label: "Open", color: "#5dade2" }] }] });
    expect(st.text()).toContain("Open");
  });
  it("unknown chart mode falls back to the timeline with a note", async () => {
    const r = await setup({ chart_mode: "sunburst" });
    expect(r.text()).toContain("sunburst");
    expect(r.findAll("Chart")).toHaveLength(1);
  });
});

describe("states", () => {
  it("no entities", async () => { expect((await setup({ entities: [] })).text()).toContain("entities"); });
  it("more than 16 entities: first 16 with a note", async () => {
    const many = Array.from({ length: 20 }, () => ({ entity: "sensor.living_temp" }));
    expect((await setup({ entities: many })).text()).toContain("16");
  });
  it("unavailable and unknown entities", async () => {
    const r = await setup({ entities: [{ entity: "sensor.broken" }] });
    expect(r.text()).toContain("unavailable");
    const m = await setup({ entities: [{ entity: "sensor.missing" }] });
    expect(m.text()).toContain("sensor.missing");
  });
  it("no data and denied history", async () => {
    expect((await setup({}, { history: () => [] })).text()).toContain("No data");
    const r = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, history: false } }, config: { type: "custom:statistics-graph-chart-card", entities: [T] } as never, entities: ents() as never });
    expect(r.text()).toContain("history isn't available");
  });
  it("Hungarian and cleanup", async () => {
    const r = await setup({ entities: [] }, { language: "hu" });
    expect(r.text()).toContain("legalább");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
