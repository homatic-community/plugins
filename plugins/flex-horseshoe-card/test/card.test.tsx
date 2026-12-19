import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { fontSizeOf, indexOf, stopColor, stopsOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, first } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: config as never, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const one = (layout: Record<string, JSONValue>, extra: Record<string, JSONValue> = {}, ents: JSONValue[] = ["sensor.living_room_temperature"]) => setup({ type: "custom:flex-horseshoe-card", entities: ents, layout, ...extra });
const paths = (r: R) => r.findAll("Path");
const hs = (extra: Record<string, JSONValue> = {}) => ({ horseshoes: [{ horseshoe_scale: { min: 0, max: 40 }, ...extra }] });

describe("model", () => {
  it("entity references: numbers and slots", () => {
    const defs = [{ entity: "a", slot: "room" }, { entity: "b" }, { entity: "c", slot: "out" }];
    expect(indexOf(undefined, defs)).toBe(0);
    expect(indexOf(2, defs)).toBe(2);
    expect(indexOf("room[1]", defs)).toBe(1);
    expect(indexOf("out[0]", defs)).toBe(2);
    expect(indexOf("out[3]", defs)).toBeUndefined();
  });
  it("color stops: map, list, states, interpolation", () => {
    const stops = stopsOf({ 0: "#000000", 10: "#ffffff" });
    expect(stopColor(stops, 5, "")).toBe("#000000");
    expect(stopColor(stops, 5, "", true)).toBe("#808080");
    expect(stopColor(stops, 99, "")).toBe("#ffffff");
    expect(stopColor(stopsOf({ colors: [{ state: "high", color: "red" }, { value: 1, color: "blue" }] }), 0, "high")).toBe("#ff0000");
    expect(stopsOf("nope")).toEqual([]);
  });
  it("font sizes in em, px and percent", () => {
    expect(fontSizeOf("2em", 340, 10)).toBeCloseTo(30.6, 1);
    expect(fontSizeOf("bad", 340, 10)).toBe(10);
    expect(fontSizeOf(undefined, 340, 10)).toBe(10);
  });
});

describe("flex-horseshoe-card", () => {
  it("the first card of the docs: gauge with colour gradient, icon and state", async () => {
    const r = await setup(first);
    expect(r.text()).toContain("23.4");
    expect(r.text()).toContain("°C");
    expect(r.find("Icon").props.name).toContain("thermometer");
    expect(paths(r).length).toBeGreaterThan(10);
    expect(new Set(paths(r).map((p) => p.props.stroke)).size).toBeGreaterThan(2);
    expect(Number(r.find("ZStack").props.width)).toBe(350);
    expect(Number(r.find("ZStack").props.height)).toBe(350);
  });

  it("horseshoe: radius, arc, scale and state widths, fixed colour", async () => {
    const r = await one(hs({ radius: 30, arc_degrees: 180, horseshoe_scale: { min: 0, max: 40, width: 4 }, horseshoe_state: { width: 9, color: "#00ff00" }, show: { style: "fixedcolor" } }));
    const [track, fill] = paths(r);
    expect(String(track!.props.d)).toContain("A30 30");
    expect(track!.props).toMatchObject({ strokeWidth: 4, opacity: 0.25 });
    expect(fill!.props).toMatchObject({ strokeWidth: 9, stroke: "#00ff00", trimStart: 0, trimEnd: 0.59 });
    const circleArc = await one(hs({ arc_degrees: 360 }));
    expect(String(paths(circleArc)[0]!.props.d).match(/A/g)).toHaveLength(2);
  });

  it("colour stops: colorstop, interpolated, state names; show.scale/horseshoe off", async () => {
    const stops = { 0: "#0000ff", 20: "#00ff00", 30: "#ff0000" };
    expect(paths(await one(hs({ color_stops: stops, show: { style: "colorstop" } })))[1]!.props.stroke).toBe("#00ff00");
    const interp = paths(await one(hs({ color_stops: stops, show: { style: "colorstopinterpolated" } })))[1]!.props.stroke;
    expect(String(interp)).toMatch(/^#[0-9a-f]{6}$/);
    expect(interp).not.toBe("#00ff00");
    const named = await setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.mode"], layout: hs({ color_stops: { colors: [{ state: "heating", color: "#ff0000" }] }, show: { style: "colorstop" } }) }, { ents: { "sensor.mode": "heating" } });
    expect(paths(named).length).toBe(1);
    expect(paths(await one(hs({ show: { scale: false } }))).length).toBe(1);
    expect(paths(await one(hs({ show: { horseshoe: false } }))).length).toBe(1);
  });

  it("bar modes: normal, bidirectional (from zero), absolute", async () => {
    const power = (mode: string, extra: Record<string, JSONValue> = {}) => setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.grid_power"], layout: { horseshoes: [{ bar_mode: mode, horseshoe_scale: { min: -5000, max: 5000 }, ...extra }] } });
    const fillOf = async (mode: string, extra?: Record<string, JSONValue>) => paths(await power(mode, extra))[1]!.props;
    expect(await fillOf("normal")).toMatchObject({ trimStart: 0, trimEnd: 0.38 });
    expect(await fillOf("bidirectional")).toMatchObject({ trimStart: 0.38, trimEnd: 0.5 });
    expect(await fillOf("bidirectional_symmetrical")).toMatchObject({ trimStart: 0.38, trimEnd: 0.5 });
    expect(await fillOf("bidirectional", { zero_ratio: 0.25 })).toMatchObject({ trimStart: 0.25, trimEnd: 0.38 });
    expect((await fillOf("absolute")).trimEnd).toBeCloseTo(0.24, 2);
  });

  it("tick marks (major, minor) and labels (minmax, minmax0, ticks_major)", async () => {
    const r = await one(hs({ show: { tickmarks: { major: true, minor: true }, labels_at: "ticks_major" }, horseshoe_tickmarks: { ticks_major: { ticksize: 10, width: 5, thickness: 2 }, ticks_minor: { ticksize: 2 } }, horseshoe_labels: { offset: 12 } }));
    const ps = paths(r);
    expect(ps.filter((p) => p.props.strokeWidth === 2)).toHaveLength(1);
    expect((String(ps.find((p) => p.props.strokeWidth === 2)!.props.d).match(/M/g) ?? []).length).toBe(5);
    expect((String(ps.find((p) => p.props.strokeWidth === 0.5)!.props.d).match(/M/g) ?? []).length).toBe(21);
    expect(r.findAll("Text").map((t) => r.text(t))).toEqual(["0", "10", "20", "30", "40"]);
    expect((await one(hs({ show: { labels_at: "minmax" } }))).findAll("Text")).toHaveLength(2);
    const zero = await setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.grid_power"], layout: { horseshoes: [{ horseshoe_scale: { min: -10, max: 10 }, show: { labels_at: "minmax0" } }] } });
    expect(zero.findAll("Text")).toHaveLength(3);
    expect((await one(hs({ show: { tickmarks: true } }))).findAll("Path").length).toBe(4);
  });

  it("states: formatting, unit position, long text, colour stops", async () => {
    const r = await one({ states: [{ entity_index: 0, xpos: 50, ypos: 50, format: { decimals: 0 }, color_stops: { 0: "#0000ff", 20: "#ff0000" }, styles: { "font-size": "3em" } }] });
    expect(r.text()).toContain("23");
    expect(r.text()).not.toContain("23.4");
    expect(r.findAll("Text")[0]!.props.color).toBe("#ff0000");
    expect(Number(r.findAll("Text")[0]!.props.size)).toBeGreaterThan(40);
    expect((await one({ states: [{ entity_index: 0, show: { uom: "none" } }] })).text()).not.toContain("°C");
    expect((await one({ states: [{ entity_index: 0, ellipsis: 3 }] })).text()).toContain("23…");
    const slot = await setup({ type: "custom:flex-horseshoe-card", entities: [{ entity: "sensor.living_room_temperature", slot: "room" }, "sensor.living_room_humidity"], layout: { states: [{ entity_index: "room[1]" }] } });
    expect(slot.text()).toContain("48");
    const dec = await setup({ type: "custom:flex-horseshoe-card", entities: [{ entity: "sensor.living_room_temperature", decimals: 2, unit: "deg" }], layout: { states: [{ entity_index: 0 }] } });
    expect(dec.text()).toContain("23.40");
    expect(dec.text()).toContain("deg");
  });

  it("names, texts with entity parts, areas, icons", async () => {
    const r = await one({ names: [{ entity_index: 0 }], texts: [{ text: "Hello" }, { text: [{ value: "Temperature: " }, { type: "state", entity_index: 0, show: { uom: "end" } }] }, { text: [{ type: "name", entity_index: 0 }] }], icons: [{ entity_index: 0, icon: "mdi:sofa", icon_size: 3, styles: { color: "#ff00ff" } }] }, {}, [{ entity: "sensor.living_room_temperature", name: "Living room" }]);
    expect(r.text()).toContain("Hello");
    expect(r.text()).toContain("Temperature: 23.4 °C");
    expect(r.text()).toContain("Living room");
    expect(r.find("Icon").props).toMatchObject({ name: "mdi:sofa", color: "#ff00ff" });
  });

  it("shapes: rectangle (rounded, fill, stroke), circle, lines in the three forms", async () => {
    const r = await one({
      rectangles: [{ xpos: 50, ypos: 50, width: 40, height: 20, radius: 4, styles: { fill: "#112233", stroke: "#ffffff", "stroke-width": 2 } }, { xpos: 10, ypos: 10, width: 5, height: 5 }],
      circles: [{ xpos: 50, ypos: 50, radius_percent: 20, styles: { fill: "none", stroke: "red", "stroke-width": 2 } }, { xpos: 20, ypos: 20, radius: 10, styles: { fill: "blue" } }],
      lines: [{ orientation: "horizontal", xpos: 50, ypos: 50, length: 60, styles: { stroke: "#00ff00", "stroke-width": 2 } }, { orientation: "vertical", xpos: 50, ypos: 50, length: 40 }, { orientation: "fromto", x1: 20, y1: 30, x2: 80, y2: 70 }, { orientation: "fromto", start: { x: 1, y: 2 }, end: { x: 3, y: 4 } }],
    });
    const ps = paths(r);
    expect(ps).toHaveLength(8);
    expect(ps[0]!.props).toMatchObject({ fill: "#112233", stroke: "#ffffff", strokeWidth: 2 });
    expect(String(ps[0]!.props.d)).toContain("A4 4");
    expect(ps[2]!.props.fill).toBeUndefined();
    expect(String(ps[7]!.props.d)).toBe("M1 2L3 4");
    const colored = await one({ rectangles: [{ xpos: 50, ypos: 50, width: 10, height: 10, entity_index: 0, color_stops: { 0: "#0000ff", 20: "#ff0000" } }] });
    expect(paths(colored)[0]!.props.fill).toBe("#ff0000");
  });

  it("aspectratio changes the card shape; the card scales to the width", async () => {
    const wide = await one({ aspectratio: "2/1" });
    expect(Number(wide.find("ZStack").props.height)).toBe(175);
    expect(Number((await one({ aspectratio: 0.5 })).find("ZStack").props.height)).toBe(700);
    expect(Number((await one({}, {}, ["sensor.living_room_temperature"])).find("ZStack").props.width)).toBe(350);
    const narrow = await setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.living_room_temperature"], layout: {} }, { width: 200 });
    expect(Number(narrow.find("ZStack").props.width)).toBe(192);
  });

  it("actions on tools, entities and the card; a failing action", async () => {
    const r = await setup({ type: "custom:flex-horseshoe-card", entities: [{ entity: "sensor.living_room_temperature", tap_action: { action: "more-info" } }], layout: { states: [{ entity_index: 0 }, { entity_index: 0, hold_action: { action: "navigate", navigation_path: "/lovelace/room" } }] }, double_tap_action: { action: "toggle", entity: "sensor.living_room_temperature" } });
    const ps = r.findAll("Pressable");
    expect(ps).toHaveLength(3);
    await r.press(ps[1]!);
    await r.longPress(ps[2]!);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate"]);
    const bad = await setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.living_room_temperature"], layout: {}, tap_action: { action: "url", url: "https://x.example" } });
    await bad.press(bad.find("Pressable"));
    expect(bad.text()).toContain("failed");
  });

  it("missing, empty and invalid config; unavailable and non-numeric states", async () => {
    expect((await setup({ type: "custom:flex-horseshoe-card" })).text()).toContain("Add at least one");
    expect((await setup({ type: "custom:flex-horseshoe-card", entities: [] })).text()).toContain("Add at least one");
    expect((await setup({ type: "custom:flex-horseshoe-card", entities: ["sensor.living_room_temperature"], layout: "x" })).text()).toContain("must be a map");
    expect((await setup({ type: "custom:flex-horseshoe-card" }, { language: "hu" })).text()).toContain("Adj meg");
    const gone = await setup(first, { ents: { "sensor.living_room_temperature": "unavailable" } });
    expect(gone.text()).toContain("unavailable");
    expect(paths(gone).length).toBe(1);
    const odd = await setup(first, { ents: { "sensor.living_room_temperature": "warm" } });
    expect(odd.text()).toContain("warm");
    const missingIndex = await one({ states: [{ entity_index: 7 }], horseshoes: [{ entity_index: 9 }] });
    expect(missingIndex.findAll("Text")).toHaveLength(0);
    const weird = await one({ horseshoes: [{ radius: "x", arc_degrees: "y", horseshoe_scale: 5 }], states: "no", icons: [5] } as never);
    expect(paths(weird).length).toBeGreaterThan(0);
  });
});
