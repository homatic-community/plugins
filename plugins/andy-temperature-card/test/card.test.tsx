import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { columnsOf, fraction, intervalFor, intervalsOf, statsOf, thermometer, windowOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, history: mock.history.auto, now: Date.parse("2026-06-15T12:00:00Z"), locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const liquid = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.fill && p.props.fill !== "off");

describe("andy-temperature-card model", () => {
  it("intervals, fractions, columns, stats, windows", () => {
    const iv = intervalsOf([{ to: 30, color: "#f59e0b" }, { to: 10, color: "#2b6cff" }, { to: "x" }]);
    expect(iv.map((i) => i.to)).toEqual([10, 30]);
    expect(intervalFor(iv, 5).color).toBe("#2b6cff");
    expect(intervalFor(iv, 20).color).toBe("#f59e0b");
    expect(intervalFor(iv, 99).color).toBe("#f59e0b");
    expect(intervalsOf(undefined)).toHaveLength(5);
    expect(intervalsOf([{ to: 10, color: "red", gradient: { enabled: true, from: "#000000", to: "#ffffff" } }])[0]!.gradient).toEqual({ from: "#000000", to: "#ffffff" });
    expect(fraction(10, -20, 40)).toBe(0.5);
    expect(fraction(99, -20, 40)).toBe(1);
    expect(columnsOf({ entity: "sensor.a" })).toHaveLength(1);
    expect(columnsOf({ columns: [{ entity: "a" }, { entity: "b" }] })).toHaveLength(2);
    expect(columnsOf({})).toHaveLength(0);
    expect(statsOf([1, 2, 6])).toEqual({ min: 1, max: 6, avg: 3, samples: 3 });
    expect(statsOf([])).toBeUndefined();
    const now = Date.parse("2026-06-15T12:00:00Z");
    expect(windowOf("hours", 6, now)).toEqual({ hours: 6 });
    expect(windowOf("7d", 1, now)).toEqual({ hours: 168 });
    expect(windowOf("yesterday", 1, now).end).toBe(windowOf("today", 1, now).start);
  });
  it("thermometer paths stay in the box", () => {
    for (const vertical of [true, false]) {
      const t = thermometer(vertical, 0.5, 110);
      expect(t.outline.startsWith("M")).toBe(true);
      expect(t.w).toBeGreaterThan(0);
      expect(t.h).toBeGreaterThan(0);
      expect(t.ticks).toHaveLength(5);
      expect(t.outline).not.toContain("NaN");
      expect(t.liquid[0]).not.toContain("NaN");
    }
    expect(thermometer(true, 0, 100).liquid[0]).not.toBe(thermometer(true, 1, 100).liquid[0]);
  });
});

describe("andy-temperature-card", () => {
  it("shows the name, value with unit and a coloured liquid", async () => {
    const r = await setup();
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("22.4 °C");
    expect(liquid(r).some((p) => p.props.fill === "#f59e0b")).toBe(true);
  });
  it("interval colour follows the value", async () => {
    const r = await setup({}, { ents: ents({ temp: -5 }) });
    expect(liquid(r).some((p) => p.props.fill === "#2b6cff")).toBe(true);
    await r.setEntity("sensor.temp", "35");
    expect(liquid(r).some((p) => p.props.fill === "#ef4444")).toBe(true);
  });
  it("min, max, decimals, unit and value position", async () => {
    const r = await setup({ min: 0, max: 100, decimals: 0, unit: "°F", value_position: "bottom_center" });
    expect(r.text()).toContain("22 °F");
    const i = await setup({ value_position: "inside" });
    expect(r.findAll("ZStack").length).toBeGreaterThan(0);
    const has = (n: { type: string; children: unknown[] }): boolean => n.type === "Text" || n.children.some((c) => typeof c === "object" && c !== null && has(c as never));
    expect(has(i.find("ZStack") as never)).toBe(true);
  });
  it("scale ticks and labels", async () => {
    const r = await setup({ show_scale: true, min: 0, max: 50 });
    expect(r.text()).toContain("50");
    expect(r.text()).toContain("25");
    expect((await setup()).text()).not.toContain("25");
  });
  it("gradient intervals draw the liquid in a mixed colour", async () => {
    const r = await setup({ intervals: [{ to: 100, color: "#ff0000", gradient: { enabled: true, from: "#000000", to: "#ffffff" } }] });
    expect(liquid(r).some((p) => p.props.fill === "#ffffff")).toBe(true);
  });
  it("statistics and graph from the history", async () => {
    const r = await setup({ show_stats: true, show_graph: true, stats_hours: 12, graph_height: 80 });
    expect(r.text()).toMatch(/Min .*Avg .*Max /);
    expect(r.find("Chart").props.height).toBe(80);
    expect(r.requests.some((q) => q.kind === "history")).toBe(true);
    const off = await setup();
    expect(off.requests.some((q) => q.kind === "history")).toBe(false);
  });
  it("extra entities on the right and below", async () => {
    const r = await setup({ extra_entity_1: "sensor.humidity", extra_label_1: "Hum", extra_entity_2: "sensor.battery", extra_position_2: "below", extra_icon_2: "mdi:battery" });
    expect(r.text()).toContain("Hum");
    expect(r.text()).toContain("48 %");
    expect(r.text()).toContain("87 %");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery")).toBe(true);
  });
  it("horizontal orientation", async () => {
    const r = await setup({ orientation: "horizontal" });
    const p = r.findAll("Path")[0]!;
    expect(Number(String(p.props.viewBox).split(" ")[2])).toBeGreaterThan(Number(String(p.props.viewBox).split(" ")[3]));
  });
  it("several columns with a shared graph and stats", async () => {
    const r = await setup({ entity: undefined as never, columns: [{ entity: "sensor.temp", name: "Indoor" }, { entity: "sensor.outdoor", name: "Outdoor", min: -30 }], graph_mode: "shared", show_shared_graph: true, show_shared_stats: true, title: "Temps" }, { width: 358 });
    expect(r.text()).toContain("Temps");
    expect(r.text()).toContain("Indoor");
    expect(r.text()).toContain("Outdoor");
    expect(r.findAll("Chart")).toHaveLength(1);
    expect((r.find("Chart").props.series as unknown[]).length).toBe(2);
    expect(r.text()).toMatch(/Min .*Max /);
  });
  it("individual column graphs and the narrow layout wraps columns", async () => {
    const r = await setup({ entity: undefined as never, columns: [{ entity: "sensor.temp", show_graph: true }, { entity: "sensor.outdoor", show_graph: true }] }, { width: 200 });
    expect(r.findAll("Chart")).toHaveLength(2);
    expect(r.findAll("HStack").filter((h) => h.props.align === "top")).toHaveLength(2);
  });
  it("tap opens more-info or the configured action", async () => {
    const r = await setup();
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sensor.temp" });
    const n = await setup({ tap_action: { action: "navigate", navigation_path: "/lovelace/temps" } });
    await n.press(n.find("Pressable"));
    expect(n.actions[0]!.action).toMatchObject({ action: "navigate" });
  });
  it("errors: missing config, unknown and unavailable entity, hungarian", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("define an entity");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("sensor.nope");
    expect((await setup({}, { ents: ents({ unavailable: true }) })).text()).toContain("Unavailable");
    expect((await setup({ entity: "sensor.nope" }, { ents: {}, language: "hu" })).text()).toContain("nem elérhető");
  });
});
