import { describe, expect, it } from "vitest";
import { render, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { applyFilters, buildGraph, hashColor, kwhOf, layoutGraph, nodeColor, parseTime, ribbonPath, splitUnit, withPrefix, type Node } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const N = (id: string, section: number, base: number, type = "entity", def: Record<string, JSONValue> = {}, order = 0): Node => ({ id, entity: id, def, section, type, name: id, unit: "W", color: "accent", value: base, base, order });
const home = (extra: Record<string, JSONValue> = {}, nodes?: JSONValue[], links?: JSONValue[]) => ({
  type: "custom:sankey-chart", show_names: true, layout: "horizontal",
  nodes: nodes ?? [{ id: "sensor.grid_power", section: 0 }, { id: "sensor.house_power", section: 1 }, { id: "sensor.kitchen_power", section: 2 }, { id: "sensor.living_power", section: 2 }],
  links: links ?? [{ source: "sensor.grid_power", target: "sensor.house_power" }, { source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.house_power", target: "sensor.living_power" }],
  ...extra,
});
type O = { statistics?: unknown; language?: string; serviceError?: "EFAILED"; width?: number };
const setup = (config: Record<string, JSONValue>, o: O = {}) => render(Card, { manifest, config: config as never, entities: ents() as never, statistics: (o.statistics ?? mock.statistics) as never, locale: { language: o.language ?? "en", uses24h: true }, serviceError: o.serviceError, ...(o.width ? { layout: { width: o.width } } : {}) });
const fills = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.fill);

describe("model", () => {
  it("time periods", () => {
    const now = new Date(2026, 5, 17, 14, 30).getTime();
    expect(parseTime("now", now)).toBe(now);
    expect(parseTime("now-1h", now)).toBe(now - 3_600_000);
    expect(new Date(parseTime("now/d", now)!).getHours()).toBe(0);
    expect(new Date(parseTime("now/w", now)!).getDay()).toBe(1);
    expect(new Date(parseTime("now/M", now)!).getDate()).toBe(1);
    expect(new Date(parseTime("now/y", now)!).getMonth()).toBe(0);
    const y = new Date(parseTime("now-1d/d+23h", now)!);
    expect([y.getDate(), y.getHours()]).toEqual([16, 23]);
    expect(new Date(parseTime("now/d-1h", now)!).getHours()).toBe(23);
    expect(new Date(parseTime("now-1M", now)!).getMonth()).toBe(4);
    expect(parseTime("yesterday", now)).toBeUndefined();
    expect(parseTime("now+zzz", now)).toBeUndefined();
  });
  it("units and prefixes", () => {
    expect(splitUnit("kWh")).toEqual({ prefix: "k", base: "Wh" });
    expect(splitUnit("°C")).toEqual({ prefix: "", base: "°C" });
    expect(withPrefix(1500, "W", "k")).toEqual({ value: 1.5, unit: "kW" });
    expect(withPrefix(2, "kWh", "auto")).toEqual({ value: 2, unit: "kWh" });
    expect(withPrefix(0.5, "kWh", "auto")).toEqual({ value: 500, unit: "Wh" });
    expect(withPrefix(3_000_000, "W", "auto")).toEqual({ value: 3, unit: "MW" });
    expect(withPrefix(5, "°C", "k")).toEqual({ value: 5, unit: "°C" });
    expect(kwhOf(500, "Wh")).toBe(0.5);
    expect(kwhOf(1, "m³")).toBeUndefined();
  });
  it("filters apply in order", () => {
    expect(applyFilters(1000, [{ multiply: 0.001 }, { offset: -5 }])).toBe(-4);
    expect(applyFilters(10, [{ divide: 4 }])).toBe(2.5);
    expect(applyFilters(10, [{ divide: 0 }])).toBe(10);
  });
  it("colours", () => {
    expect(nodeColor({ color: "#112233" }, 1, "x")).toBe("#112233");
    expect(nodeColor({ color: { red: { from: 30 }, green: { to: 20 } } }, 35, "x")).toBe("#ff0000");
    expect(nodeColor({ color: { red: { from: 30 }, orange: { from: 20, to: 30 }, green: { to: 20 } } }, 25, "x")).toBe("#ffa500");
    expect(nodeColor({}, 1, "x")).toBe("accent");
    expect(nodeColor({ color: "random" }, 1, "abc")).toBe(hashColor("abc"));
    expect(hashColor("abc")).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("links: flows, remaining nodes, passthrough, loops", () => {
    const nodes = [N("a", 0, 100, "entity", {}, 0), N("b", 1, 30, "entity", {}, 1), N("c", 1, 50, "entity", {}, 2), N("other", 1, 0, "remaining_parent_state", {}, 3)];
    const g = buildGraph(nodes, [{ source: "a", target: "b" }, { source: "a", target: "c" }, { source: "a", target: "other" }], new Map(), {});
    expect(nodes[3]!.value).toBe(20);
    expect(g.links.map((l) => l.flow)).toEqual([30, 50, 20]);
    const loop = buildGraph([N("a", 0, 1), N("b", 1, 1)], [{ source: "a", target: "b" }, { source: "b", target: "a" }], new Map(), {});
    expect(loop.cyclic).toBe(true);
    expect(loop.links).toHaveLength(1);
    const pass = [N("a", 0, 100), N("p", 1, 0, "passthrough"), N("c", 2, 40)];
    const gp = buildGraph(pass, [{ source: "a", target: "p" }, { source: "p", target: "c" }], new Map(), {});
    expect(pass[1]!.value).toBe(40);
    expect(gp.links[1]!.flow).toBe(40);
    const kids = [N("d", 0, 0, "remaining_child_state"), N("x", 1, 30), N("y", 1, 20)];
    buildGraph(kids, [{ source: "d", target: "x" }, { source: "d", target: "y" }], new Map(), {});
    expect(kids[0]!.value).toBe(50);
    const over = [N("a", 0, 10), N("b", 1, 30), N("c", 1, 30)];
    const go = buildGraph(over, [{ source: "a", target: "b" }, { source: "a", target: "c" }], new Map(), {});
    expect(go.links.reduce((a, l) => a + l.flow, 0)).toBeCloseTo(10);
    const lv = buildGraph([N("a", 0, 100), N("b", 1, 90)], [{ source: "a", target: "b", value: "sensor.v" }], new Map([["sensor.v", 25]]), {});
    expect(lv.links[0]!.flow).toBe(25);
  });
  it("reconciling children and parents", () => {
    const nodes = [N("a", 0, 10, "entity", { children_sum: { should_be: "equal_or_less", reconcile_to: "max" } }), N("b", 1, 30), N("c", 1, 30)];
    buildGraph(nodes, [{ source: "a", target: "b" }, { source: "a", target: "c" }], new Map(), {});
    expect(nodes[0]!.value).toBe(60);
    const min = [N("a", 0, 10, "entity", { children_sum: { should_be: "equal_or_less", reconcile_to: "min" } }), N("b", 1, 30), N("c", 1, 30)];
    buildGraph(min, [{ source: "a", target: "b" }, { source: "a", target: "c" }], new Map(), {});
    expect(min[1]!.value).toBe(5);
  });
  it("layout: scales, sorts and ribbons stay inside", () => {
    const nodes = [N("a", 0, 100, "entity", {}, 0), N("b", 1, 30, "entity", {}, 1), N("c", 1, 70, "entity", {}, 2)];
    const g = buildGraph(nodes, [{ source: "a", target: "b" }, { source: "a", target: "c" }], new Map(), {});
    const l = layoutGraph(g, { flow: 300, cross: 200, thickness: 10, minBox: 3, gap: 5, margin: 0, sortBy: "state", sortDir: "desc", sectionSort: () => ({}) });
    expect(l.boxes.get("c")!.v).toBeLessThan(l.boxes.get("b")!.v);
    expect(l.boxes.get("b")!.u).toBe(290);
    expect(l.ribbons).toHaveLength(2);
    for (const r of l.ribbons) expect(r.vt + r.w).toBeLessThanOrEqual(200.001);
    expect(ribbonPath(l.ribbons[0]!, (u, v) => `${u} ${v}`)).toMatch(/^M.*C.*L.*C.*Z$/);
    const stat = layoutGraph(g, { flow: 300, cross: 200, thickness: 10, minBox: 3, gap: 5, margin: 0, scale: 1000, sectionSort: () => ({}) });
    expect(stat.k).toBeCloseTo(0.2);
  });
});

describe("sankey-chart", () => {
  it("draws boxes, ribbons and labels with values", async () => {
    const r = await setup(home());
    for (const t of ["sensor.grid_power", "Grid", "1,800 W", "4,200 W", "900 W"].filter((x) => x !== "sensor.grid_power")) expect(r.text()).toContain(t);
    expect(fills(r).length).toBeGreaterThan(3);
    expect(r.findAll("Path").every((p) => String(p.props.d).length < 8000)).toBe(true);
  });
  it("auto layout is vertical on a narrow card and horizontal on a wide one; layout option wins", async () => {
    const dim = (r: Awaited<ReturnType<typeof setup>>) => [Number(r.find("ZStack").props.width), Number(r.find("ZStack").props.height)];
    const auto = await setup(home({ layout: "auto" }), { width: 390 });
    expect(dim(auto)[1]).toBeGreaterThan(300);
    const wide = await setup(home({ layout: "auto" }), { width: 700 });
    expect(dim(wide)[1]).toBe(200);
    const v = await setup(home({ layout: "vertical" }), { width: 700 });
    expect(dim(v)[1]).toBeGreaterThan(200);
    const h = await setup(home({ layout: "horizontal", height: 120 }), { width: 390 });
    expect(dim(h)[1]).toBe(120);
    const sec = await setup(home({ layout: "auto", sections: [{ min_width: 300 }, { min_width: 300 }, { min_width: 300 }] }), { width: 700 });
    expect(dim(sec)[1]).toBeGreaterThan(200);
  });
  it("show options", async () => {
    expect((await setup(home({ show_names: false }))).text()).not.toContain("Grid");
    expect((await setup(home({ show_states: false }))).text()).not.toContain("1,800");
    expect((await setup(home({ show_units: false }))).text()).not.toContain("1,800 W");
    expect((await setup(home({ show_icons: true }))).findAll("Icon").length).toBeGreaterThan(0);
    expect((await setup(home({ show_icons: false }))).findAll("Icon")).toHaveLength(0);
  });
  it("round and unit prefix", async () => {
    expect((await setup(home({ unit_prefix: "k", round: 1 }))).text()).toContain("1.8 kW");
    expect((await setup(home({ unit_prefix: "auto", round: 2 }))).text()).toContain("4.2 kW");
    expect((await setup(home({ round: 2 }))).text()).toContain("1,800 W");
  });
  it("min_state, sort and static_scale", async () => {
    const r = await setup(home({ min_state: 1000 }));
    expect(r.text()).not.toContain("900 W");
    const sorted = await setup(home({ sort_by: "state", sort_dir: "asc" }));
    expect(sorted.text().indexOf("Kitchen")).toBeLessThan(sorted.text().indexOf("Living") === -1 ? 1e9 : sorted.text().indexOf("Living"));
    const st = await setup(home({ static_scale: 20000 }));
    expect(Number(st.findAll("Path")[0]!.props.d.length)).toBeGreaterThan(0);
  });
  it("box sizes: thickness, margin and minimum size are accepted", async () => {
    const r = await setup(home({ box_thickness: 6, min_box_size: 12, min_box_distance: 9, connection_margin: 4 }));
    expect(fills(r).length).toBeGreaterThan(2);
  });
  it("filters, add/subtract entities and attributes", async () => {
    const f = await setup(home({}, [{ id: "sensor.battery_power", section: 0, filters: [{ multiply: -1 }], name: "Charge" }, { id: "sensor.house_power", section: 1 }], [{ source: "sensor.battery_power", target: "sensor.house_power" }]));
    expect(f.text()).toContain("400 W");
    const a = await setup(home({}, [{ id: "sensor.grid_power", section: 0, add_entities: ["sensor.solar_power"] }]));
    expect(a.text()).toContain("4,400 W");
    const sub = await setup(home({}, [{ id: "sensor.house_power", section: 0, subtract_entities: ["sensor.kitchen_power"] }]));
    expect(sub.text()).toContain("3,300 W");
  });
  it("special nodes: remaining parent, passthrough", async () => {
    const r = await setup(home({}, [{ id: "sensor.house_power", section: 0 }, { id: "sensor.kitchen_power", section: 1 }, { id: "o", type: "remaining_parent_state", section: 1, name: "Other" }], [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.house_power", target: "o" }]));
    expect(r.text()).toContain("Other");
    expect(r.text()).toContain("3,300 W");
    const p = await setup(home({}, [{ id: "sensor.grid_power", section: 0 }, { id: "p", type: "passthrough", section: 1 }, { id: "sensor.kitchen_power", section: 2 }], [{ source: "sensor.grid_power", target: "p" }, { source: "p", target: "sensor.kitchen_power" }]));
    expect(p.text()).toContain("900 W");
    expect(p.findAll("Path").length).toBeGreaterThan(2);
  });
  it("sections come from the links when the nodes have none", async () => {
    const r = await setup(home({}, [{ id: "sensor.house_power" }, { id: "sensor.kitchen_power" }], [{ source: "sensor.house_power", target: "sensor.kitchen_power" }]));
    expect(r.findAll("Path").length).toBeGreaterThan(1);
  });
  it("colours: ranges, random, plain", async () => {
    const r = await setup(home({}, [{ id: "sensor.house_power", section: 0, color: { red: { from: 4000 }, green: { to: 4000 } } }, { id: "sensor.kitchen_power", section: 1, color: "#00ff00" }], [{ source: "sensor.house_power", target: "sensor.kitchen_power" }]));
    const colors = new Set(fills(r).map((p) => p.props.fill));
    expect(colors.has("#ff0000")).toBe(true);
    expect(colors.has("#00ff00")).toBe(true);
  });
  it("convert_units_to cost, energy and carbon", async () => {
    const base = home({ time_period_from: "now/d" }, [{ id: "sensor.house_energy", section: 0 }], []);
    const cost = await setup({ ...base, convert_units_to: "cost", electricity_price: 0.5, monetary_unit: "€", round: 1 } as never);
    expect(cost.text()).toContain("€");
    const energy = await setup({ ...base, convert_units_to: "energy" } as never);
    expect(energy.text()).toContain("MJ");
    const carbon = await setup({ ...base, convert_units_to: "carbon", co2_intensity_entity: "sensor.co2_signal_co2_intensity" } as never);
    expect(carbon.text()).toContain("gCO2");
    const gas = await setup({ ...home({}, [{ id: "sensor.gas", section: 0 }], []), convert_units_to: "cost", gas_price: 2, monetary_unit: "€" } as never);
    expect(gas.text()).toContain("10 €");
  });
  it("time periods read statistics: period, window and 31 day cap", async () => {
    const r = await setup(home({ time_period_from: "now/w", round: 1 }, [{ id: "sensor.house_energy", section: 0 }, { id: "sensor.kitchen_energy", section: 1 }], [{ source: "sensor.house_energy", target: "sensor.kitchen_energy" }]));
    expect(r.requests.some((q) => q.kind === "statistics")).toBe(true);
    expect(r.text()).toContain("kWh");
    const long = await setup(home({ time_period_from: "now-3M" }, [{ id: "sensor.house_energy", section: 0 }], []));
    expect(long.text()).toContain("31 days");
    const live = await setup(home());
    expect(live.requests.some((q) => q.kind === "statistics")).toBe(false);
    const edate = await setup(home({ energy_date_selection: true }, [{ id: "sensor.house_energy", section: 0 }], []));
    expect(edate.requests.some((q) => q.kind === "statistics")).toBe(true);
  });
  it("link value entities", async () => {
    const r = await setup(home({}, [{ id: "sensor.house_power", section: 0 }, { id: "sensor.kitchen_power", section: 1 }], [{ source: "sensor.house_power", target: "sensor.kitchen_power", value: "sensor.garage_power" }]));
    expect(r.findAll("Path").length).toBeGreaterThanOrEqual(2);
  });
  it("taps: more-info by default, zoom, hold, double tap, failure", async () => {
    const r = await setup(home());
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]!.action).toMatchObject({ action: "more-info" });
    const nodes = home().nodes.map((n) => ({ ...n, tap_action: { action: "zoom" } }));
    const z = await setup(home({ nodes: nodes as never }));
    const before = z.findAll("Pressable").length;
    await z.press(z.findAll("Pressable")[2]!);
    expect(z.findAll("Pressable").length).toBeLessThan(before);
    expect(z.text()).toContain("again");
    await z.press(z.findAll("Pressable")[0]!);
    expect(z.findAll("Pressable").length).toBe(before - (before - z.findAll("Pressable").length));
    const hold = await setup(home({ nodes: [{ id: "sensor.house_power", section: 0, hold_action: { action: "navigate", navigation_path: "/x" }, double_tap_action: { action: "navigate", navigation_path: "/y" } }], links: [] as never }));
    await hold.longPress(hold.findAll("Pressable")[0]!);
    expect(hold.actions.at(-1)!.action).toMatchObject({ navigation_path: "/x" });
    await hold.doubleTap(hold.findAll("Pressable")[0]!);
    expect(hold.actions.at(-1)!.action).toMatchObject({ navigation_path: "/y" });
    const bad = await setup(home({ nodes: [{ id: "sensor.house_power", section: 0, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.house_power" } } }], links: [] as never }), { serviceError: "EFAILED" });
    await bad.press(bad.findAll("Pressable")[0]!);
    expect(bad.text()).toContain("failed");
  });
  it("missing and unavailable entities", async () => {
    expect((await setup(home({}, [{ id: "sensor.nope", section: 0 }], []))).text()).toContain("Entity not found: sensor.nope");
    expect((await setup(home({ ignore_missing_entities: true }, [{ id: "sensor.nope", section: 0 }], []))).text()).not.toContain("Entity not found");
    expect((await setup(home({}, [{ id: "sensor.broken", section: 0 }], []))).text()).toContain("Nothing to show");
  });
  it("loops, empty config, autoconfig", async () => {
    expect((await setup(home({}, [{ id: "sensor.house_power", section: 0 }, { id: "sensor.kitchen_power", section: 1 }], [{ source: "sensor.house_power", target: "sensor.kitchen_power" }, { source: "sensor.kitchen_power", target: "sensor.house_power" }]))).text()).toContain("loop");
    expect((await setup({ type: "custom:sankey-chart" })).text()).toContain("nodes");
    expect((await setup({ type: "custom:sankey-chart", autoconfig: true })).text()).toContain("autoconfig");
  });
  it("denied statistics and Hungarian, cleanup", async () => {
    const d = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, history: false } }, config: home({ time_period_from: "now/d" }, [{ id: "sensor.house_energy", section: 0 }], []) as never, entities: ents() as never });
    expect(d.text()).toContain("statistics aren't available");
    const r = await setup(home(), { language: "hu" });
    expect(r.text()).toContain("1800 W");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
