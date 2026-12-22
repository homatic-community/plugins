import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { arcD, colourOf, formatDuration, gradientAt, segmentAt, segmentsOf, templatePaths, transformPath, withRendered } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, segments, simple } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...simple, ...config }, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, history: mock.history.auto, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const paths = (r: R) => r.findAll("Path");
const find = (r: R, key: (p: R["calls"][number] | any) => boolean) => paths(r).filter(key);
const fill = (r: R) => paths(r).find((p) => p.props.trimEnd !== undefined && p.props.lineCap === "round");

describe("model", () => {
  it("colours: rgb arrays, hex, CSS names, HA variables", () => {
    expect(colourOf([11, 182, 239])).toBe("#0bb6ef");
    expect(colourOf("#FA0")).toBe("#ffaa00");
    expect(colourOf("var(--warning-color)")).toBe("warning");
    expect(colourOf("var(--card-background-color)")).toBeUndefined();
    expect(colourOf("orange")).toBe("#ffa500");
  });
  it("segments: sorted, invalid ones dropped, the last one at or below the value wins", () => {
    const segs = segmentsOf([{ from: 20, color: "red" }, { from: 0, color: "blue", label: "Low" }, { from: "x", color: "green" }, { color: "pink" }]);
    expect(segs.map((s) => s.from)).toEqual([0, 20]);
    expect(segmentAt(segs, 10)!.label).toBe("Low");
    expect(segmentAt(segs, 25)!.color).toBe("#ff0000");
    expect(segmentAt(segs, -5)).toBeUndefined();
    expect(gradientAt(segmentsOf([{ from: 0, color: "#000000" }, { from: 10, color: "#ffffff" }]), 5)).toBe("#808080");
  });
  it("durations in the three formats", () => {
    expect(formatDuration(4521, "digital", true)).toBe("1:15:21");
    expect(formatDuration(4521, "digital", false)).toBe("1:15");
    expect(formatDuration(75, "digital", true)).toBe("01:15");
    expect(formatDuration(4500, "compact", true)).toBe("1h 15m");
    expect(formatDuration(45, "compact", true)).toBe("45s");
    expect(formatDuration(4521, "minutes", true)).toBe("75m");
    expect(formatDuration(-60, "digital", true)).toBe("-01:00");
  });
  it("arcs: any sweep, full circles as two half arcs", () => {
    expect(arcD(50, 50, 40, 0, 360).match(/A/g)).toHaveLength(2);
    expect(arcD(50, 50, 40, 20, 360).match(/A/g)).toHaveLength(2);
    expect(arcD(50, 50, 40, -135, 270).match(/A/g)).toHaveLength(1);
    expect(arcD(50, 50, 40, -90, 0)).toBe("");
  });
  it("templates: found shallow first, replaced in a copy", () => {
    const cfg = { max: "{{ 1 + 1 }}", secondary: { label: "{% if x %}a{% endif %}", unit: "W" }, name: "x" };
    expect(templatePaths(cfg)).toEqual(["max", "secondary.label"]);
    expect(withRendered(cfg, { max: "2", "secondary.label": undefined })).toEqual({ max: "2", secondary: { label: "", unit: "W" }, name: "x" });
  });
  it("path transform: relative commands, rotation, scale, bad data", () => {
    expect(transformPath("M 0 0 L 10 0", 0, 1, 5, 5)).toBe("M5 5L15 5");
    expect(transformPath("M 0 0 l 10 0 h 2 v 3 z", 0, 2, 0, 0)).toBe("M0 0L20 0L24 0L24 6Z");
    expect(transformPath("M 0 0 L 10 0", 90, 1, 0, 0)).toBe("M0 0L0 10");
    expect(transformPath("M 0 0 L 10", 0, 1, 0, 0)).toBe("");
    expect(transformPath("M 0 0 X 3", 0, 1, 0, 0)).toBe("");
  });
});

describe("modern-circular-gauge card", () => {
  it("simple gauge: state, unit, name, an arc track and a fill to the value", async () => {
    const r = await setup({});
    expect(r.text()).toContain("523");
    expect(r.text()).toContain("W");
    expect(r.text()).toContain("523");
    const f = fill(r)!;
    expect(f.props).toMatchObject({ trimStart: 0, trimEnd: 0.52, stroke: "accent", strokeWidth: 6 });
    expect(paths(r)[0]!.props.opacity).toBe(0.25);
  });

  it("min and max, decimals, custom unit, show_state / show_unit, attribute", async () => {
    expect(fill(await setup({ min: 500, max: 600 }))!.props.trimEnd).toBe(0.23);
    expect((await setup({ decimals: 1 })).text()).toContain("523.0");
    const u = await setup({ unit: "mW", unit_superscript: false });
    expect(u.text()).toContain("mW");
    expect((await setup({ show_unit: false })).text()).not.toContain("W");
    expect((await setup({ show_state: false })).text()).not.toContain("523");
    const a = await setup({ entity: "sensor.attr", attribute: "level", max: 100, decimals: 0 });
    expect(a.text()).toContain("66");
    expect(a.text()).not.toContain("kW");
    expect(fill(a)!.props.trimEnd).toBeCloseTo(0.66, 2);
  });

  it("gauge_type: standard 270, half 180 (shorter card), full 360 and rotate_gauge", async () => {
    const std = await setup({});
    const half = await setup({ gauge_type: "half" });
    const full = await setup({ gauge_type: "full" });
    const rot = await setup({ gauge_type: "full", rotate_gauge: true });
    expect(paths(std)[0]!.props.d).toMatch(/^M16\.77 83\.23/);
    expect(Number(half.find("ZStack").props.height)).toBeLessThan(Number(std.find("ZStack").props.height));
    expect(paths(full)[0]!.props.d).toMatch(/^M50 97/);
    expect(paths(rot)[0]!.props.d).toMatch(/^M50 3/);
  });

  it("gauge_radius, widths, colours and opacity of track and fill", async () => {
    const r = await setup({ gauge_radius: 30, gauge_background_style: { width: 2, color: "red", opacity: 0.5 }, gauge_foreground_style: { width: 9, color: "#00ff00", opacity: 0.8 } });
    const [bg, fg] = paths(r);
    expect(bg!.props).toMatchObject({ strokeWidth: 2, stroke: "#ff0000", opacity: 0.5 });
    expect(fg!.props).toMatchObject({ strokeWidth: 9, stroke: "#00ff00", opacity: 0.8 });
    expect(String(bg!.props.d)).toContain("A30 30");
  });

  it("start_from_zero and inverted_mode", async () => {
    const z = await setup({ entity: "sensor.attr", attribute: "level", min: -100, max: 100, start_from_zero: true });
    expect(fill(z)!.props).toMatchObject({ trimStart: 0.5, trimEnd: 0.83 });
    const inv = await setup({ inverted_mode: true });
    expect(fill(inv)!.props).toMatchObject({ trimStart: 0, trimEnd: 0.48 });
    const both = await setup({ inverted_mode: true, start_from_zero: true });
    expect(fill(both)!.props.trimEnd).toBe(0.48);
  });

  it("segments colour the fill; labels replace the state; adaptive icon, state and label colours", async () => {
    const r = await setup({ segments, adaptive_icon_color: true, adaptive_state_color: true });
    expect(fill(r)!.props.stroke).toBe("#2bff00"); // 523 is in the segment from 300
    expect(r.find("Icon").props.color).toBe("#2bff00");
    const high = await setup({ segments }, { ents: { ...entities(), "sensor.power": "900" } });
    expect(fill(high)!.props.stroke).toBe("error");
  });

  it("segment colour follows the value, with labels", async () => {
    const segs = [{ from: 0, color: "green", label: "Low" }, { from: 500, color: "red", label: "High" }];
    const r = await setup({ segments: segs, adaptive_state_color: true, adaptive_icon_color: true });
    expect(fill(r)!.props.stroke).toBe("#ff0000");
    expect(r.text()).toContain("High");
    expect(r.text()).not.toContain("523");
    const state = r.findAll("Text").find((t) => r.text(t) === "High")!;
    expect(state.props.color).toBe("#ff0000");
    expect(r.find("Icon").props.color).toBe("#ff0000");
    const low = await setup({ segments: segs, max: 1000 }, { ents: { ...entities(), "sensor.power": "100" } });
    expect(low.text()).toContain("Low");
  });

  it("needle: the track shows the segments, a needle marks the value; types and config", async () => {
    const r = await setup({ needle: true, segments });
    const arcs = paths(r);
    expect(arcs.length).toBe(4 + 1); // four segment slices and the needle
    expect(fill(r)).toBeUndefined();
    expect(arcs[0]!.props.stroke).toBe("#0bb6ef");
    const dot = arcs[arcs.length - 1]!;
    expect(dot.props.fill).toBeDefined();
    for (const type of ["arrow", "line"]) {
      const n = paths(await setup({ needle: true, needle_config: { type, scale: 2, rotate: 10, border_width: 3 } })).pop()!;
      expect(String(n.props.d)).toMatch(/^M/);
      expect(String(n.props.d)).not.toContain("A");
    }
    const custom = paths(await setup({ needle: true, needle_config: { type: "custom", custom_path: "M 0 0 L 5 5 L -5 5 Z" } })).pop()!;
    expect(String(custom.props.d)).toMatch(/Z$/);
    const noSeg = await setup({ needle: true });
    expect(paths(noSeg)).toHaveLength(2);
  });

  it("smooth_segments with an adaptive foreground and background draw a stepped gradient", async () => {
    const r = await setup({ smooth_segments: true, segments, gauge_foreground_style: { color: "adaptive" }, gauge_background_style: { color: "adaptive", width: 2 } });
    expect(paths(r).length).toBeGreaterThan(20);
    const colours = new Set(paths(r).map((p) => p.props.stroke));
    expect(colours.size).toBeGreaterThan(5);
  });

  it("secondary entity: small under the state, big with labels, templated text string", async () => {
    const small = await setup({ secondary: { entity: "sensor.voltage", decimals: 0 } });
    expect(small.text()).toContain("231");
    expect(small.text()).toContain("V");
    const big = await setup({ label: "Power", secondary: { entity: "sensor.voltage", state_size: "big", label: "Voltage" } });
    expect(big.text()).toContain("Power");
    expect(big.text()).toContain("Voltage");
    expect((await setup({ secondary: { entity: "sensor.voltage", show_state: false } })).text()).not.toContain("231");
    expect((await setup({ secondary: { entity: "sensor.voltage", show_unit: false } })).text()).not.toContain("231.4V");
    const text = await setup({ secondary: "Rising" });
    expect(text.text()).toContain("Rising");
  });

  it("tertiary entity sits above the state with its label", async () => {
    const r = await setup({ tertiary: { entity: "sensor.humidity", label: "Humidity", unit: "pct" } });
    expect(r.text()).toContain("Humidity");
    expect(r.text()).toContain("48");
    expect(r.text()).toContain("pct");
    const order = r.findAll("Text").map((t) => r.text(t));
    expect(order.indexOf("48")).toBeLessThan(order.indexOf("523"));
  });

  it("show_gauge inner draws an inner ring; outer a dot on the main gauge", async () => {
    const inner = await setup({ entity: "sensor.room_temp", min: 10, max: 30, secondary: { entity: "sensor.target_temp", show_gauge: "inner", min: 10, max: 30, unit: "°C" }, tertiary: { entity: "sensor.humidity", show_gauge: "inner" } });
    const radii = paths(inner).map((p) => /A([\d.]+) /.exec(String(p.props.d))?.[1]);
    expect(radii).toContain("42");
    expect(radii).toContain("37");
    const outer = await setup({ entity: "sensor.room_temp", min: 10, max: 30, secondary: { entity: "sensor.target_temp", show_gauge: "outer", min: 10, max: 30 } });
    expect(paths(outer).some((p) => p.props.fill !== undefined && p.props.stroke === "primary")).toBe(true);
  });

  it("combine_gauges splits a full gauge between two values", async () => {
    const r = await setup({ gauge_type: "full", combine_gauges: true, secondary: { entity: "sensor.voltage" } });
    const parts = paths(r).filter((p) => p.props.trimEnd !== undefined);
    expect(parts).toHaveLength(2);
    expect(parts[0]!.props.trimEnd).toBeCloseTo(523 / (523 + 231.4) - 0.004, 2);
    expect(parts[1]!.props.trimStart).toBeCloseTo(523 / (523 + 231.4) + 0.004, 2);
    const std = await setup({ combine_gauges: true, secondary: { entity: "sensor.voltage" } });
    expect(paths(std).filter((p) => p.props.trimEnd !== undefined)).toHaveLength(1);
  });

  it("state_format: direction, percentage; time formats for timers, timestamps and durations", async () => {
    expect((await setup({ entity: "sensor.wind_dir", state_format: "direction" })).text()).toContain("SW");
    const pct = await setup({ state_format: "percentage" });
    expect(pct.text()).toContain("52");
    expect(pct.text()).toContain("%");
    const timer = await setup({ entity: "timer.kettle", max: "" });
    expect(timer.text()).toContain("01:30");
    expect(fill(timer)!.props.trimEnd).toBe(0.5);
    await timer.advance(30_000);
    expect(timer.text()).toContain("01:00");
    expect((await setup({ entity: "timer.kettle", time_format: "compact" })).text()).toContain("1m 30s");
    expect((await setup({ entity: "timer.kettle", time_format: "minutes" })).text()).toContain("2m");
    expect((await setup({ entity: "timer.kettle", show_seconds: false })).text()).toContain("0:01");
    expect((await setup({ entity: "sensor.next_alarm" })).text()).toContain("1:02:05");
    expect((await setup({ entity: "sensor.cook_time", time_format: "compact", show_seconds: false })).text()).toContain("1h 30m");
  });

  it("state_text overrides the state", async () => {
    expect((await setup({ state_text: "Heavy" })).text()).toContain("Heavy");
  });

  it("icon: entity icon, custom, size, vertical position, entity picture, icon_entity; show_icon", async () => {
    const dflt = await setup({});
    expect(dflt.find("Icon").props.name).toContain("mdi:");
    const custom = await setup({ icon: "mdi:flash", icon_size: 20, icon_vertical_position: 50 });
    expect(custom.find("Icon").props).toMatchObject({ name: "mdi:flash" });
    expect(Number(custom.find("Icon").props.size)).toBeGreaterThan(Number(dflt.find("Icon").props.size));
    expect((await setup({ show_icon: false })).findAll("Icon")).toHaveLength(0);
    const pic = await setup({ entity: "sensor.pic", show_entity_picture: true }, { ents: { "sensor.pic": { state: "5", attributes: { entity_picture: "/local/x.png" } } } });
    expect(pic.find("Image").props.entity).toBe("sensor.pic");
    const ie = await setup({ icon_entity: "secondary", secondary: { entity: "sensor.humidity" } });
    expect(ie.find("Icon").props.name).toContain("water");
  });

  it("header: name, position, hidden, font size and offset", async () => {
    const r = await setup({ name: "Plug", header_font_size: 20, header_offset: 3 });
    const n = r.findAll("Text").find((t) => r.text(t) === "Plug")!;
    expect(n.props.offsetY).toBe(3);
    expect(Number(n.props.size)).toBeGreaterThan(14);
    const order = (c: Record<string, JSONValue>) => async () => { const x = await setup({ name: "Plug", ...c }); return x.text().indexOf("Plug") < x.text().indexOf("523"); };
    expect(await order({ header_position: "top" })()).toBe(true);
    expect(await order({})()).toBe(false);
    expect((await setup({ show_header: false })).text()).not.toContain("Power");
    expect((await setup({})).text()).toContain("Power");
    expect((await setup({ name: { type: "entity" } })).text()).toContain("Power");
  });

  it("state_font_size and label_font_size scale with the card width", async () => {
    const small = await setup({ state_font_size: 12 });
    const big = await setup({ state_font_size: 40 });
    const size = (r: R) => Number(r.findAll("Text").find((t) => r.text(t) === "523")!.props.size);
    expect(size(big)).toBeGreaterThan(size(small));
    const narrow = await setup({}, { width: 160 });
    const wide = await setup({}, { width: 358 });
    expect(size(narrow)).toBeLessThan(size(wide));
    expect(Number(narrow.find("ZStack").props.width)).toBeLessThanOrEqual(144);
    expect(Number(wide.find("ZStack").props.width)).toBe(320);
  });

  it("show_graph draws a history chart above the state; adaptive range, extra series", async () => {
    const r = await setup({ show_graph: true, graph_hours_to_show: 12, graph_points_per_hour: 4, secondary: { entity: "sensor.voltage", show_in_graph: true } });
    const chart = r.find("Chart");
    expect(chart.props.axes).toBe("none");
    expect((chart.props.series as unknown[]).length).toBe(2);
    expect(chart.props.yMin).toBe(0);
    expect(chart.props.yMax).toBe(1000);
    expect(r.requests.some((q) => q.kind === "history")).toBe(true);
    const adaptive = await setup({ show_graph: true, adaptive_graph_range: true });
    expect(adaptive.find("Chart").props.yMin).toBeUndefined();
    const hidden = await setup({ show_graph: true, show_in_graph: false });
    expect(hidden.findAll("Chart")).toHaveLength(0);
    expect((await setup({})).findAll("Chart")).toHaveLength(0);
  });

  it("Jinja templates in min, max, name, icon, label, secondary and segments", async () => {
    const r = await setup({ max: "{{ states('sensor.max_number') | float }}", name: "{{ 'Hello ' ~ 'world' }}", icon: "{{ 'mdi:flash' }}" }, { ents: entities() });
    expect(r.requests.filter((q) => q.kind === "template").length).toBe(3);
    expect(r.text()).toContain("Hello world");
    expect(r.find("Icon").props.name).toBe("mdi:flash");
    expect(fill(r)!.props.trimEnd).toBe(1); // 523 of 40
    const seg = await setup({ segments: [{ from: "{{ 10 }}", color: "{{ 'red' }}" }] });
    expect(fill(seg)!.props.stroke).toBe("#ff0000");
  });

  it("a templated entity and JavaScript templates are reported", async () => {
    expect((await setup({ entity: "{{ 'sensor.power' }}" })).text()).toContain("can't be read");
    expect((await setup({ max: "[[[ return 5 ]]]" })).text()).toContain("JavaScript templates");
  });

  it("tap, hold and double tap actions; none; a failing action", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/lovelace/power" }, double_tap_action: { action: "toggle", entity: "sensor.power" } });
    await r.press(r.find("Pressable"));
    await r.longPress(r.find("Pressable"));
    await r.doubleTap(r.find("Pressable"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate", "toggle"]);
    const none = await setup({ tap_action: { action: "none" } });
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
    const bad = await setup({ tap_action: { action: "url", url: "https://example.com" } });
    await bad.press(bad.find("Pressable"));
    expect(bad.text()).toContain("failed");
  });

  it("missing entity, wrong id, unavailable and non-numeric states", async () => {
    expect((await render(Card, { manifest, config: { type: "custom:modern-circular-gauge" }, entities: {} })).text()).toContain("Set `entity`");
    expect((await setup({ entity: "power" })).text()).toContain("entity id");
    const gone = await setup({}, { ents: { ...entities(), "sensor.power": "unavailable" } });
    expect(gone.text()).toContain("unavailable");
    expect(fill(gone)).toBeUndefined();
    const odd = await setup({}, { ents: { ...entities(), "sensor.power": "high" } });
    expect(odd.text()).toContain("high");
    const missing = await setup({ entity: "sensor.nope" }, { ents: {} });
    expect(missing.text()).toContain("unavailable");
    expect((await setup({}, { language: "hu", ents: {} })).text()).toContain("nem elérhető");
  });

  it("ignores wrongly typed options", async () => {
    const r = await setup({ min: "abc", max: {} as never, decimals: "x" as never, gauge_type: "weird", segments: "no" as never, secondary: 5 as never, gauge_radius: "big" as never });
    expect(r.text()).toContain("523");
  });
});

describe("modern-circular-gauge badge", () => {
  const badge = (c: Record<string, JSONValue> = {}) => render(Card, { manifest, config: { type: "custom:modern-circular-gauge-badge", entity: "sensor.power", max: 1000, ...c }, entities: entities() as never });
  it("a ring with the icon, the state and unit; name optional", async () => {
    const r = await badge();
    expect(r.text()).toContain("523 W");
    expect(r.findAll("Icon")).toHaveLength(1);
    expect(r.findAll("Path")).toHaveLength(2);
    expect((await badge({ show_name: true })).text()).toContain("Power");
    expect((await badge({ show_icon: false, show_state: false })).text()).toBe("");
    expect((await badge({ show_unit: false })).text()).toContain("523");
    expect((await badge({ show_unit: false })).text()).not.toContain("W");
    expect((await badge({ gauge_foreground_style: { color: "red" } })).findAll("Path")[1]!.props.stroke).toBe("#ff0000");
  });
  it("tap actions", async () => {
    const r = await badge({ tap_action: { action: "navigate", navigation_path: "/a" } });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]!.action.action).toBe("navigate");
  });
});
