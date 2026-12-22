import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { applyGroups, calc, deepMerge, resolveConfig, resolveRefs, resolveSameAs } from "../src/resolve.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities } from "./fixtures.ts";

type Obj = Record<string, JSONValue>;
const paths = (r: Awaited<ReturnType<typeof render>>) => r.findAll("Path");

describe("calc, constants and ref", () => {
  it("calc: operators, precedence, functions, constants, nesting, errors", () => {
    const k = { a: 10, theme: { gap: 4 }, bad: "x" };
    expect(calc("a + 2 * 3", k)).toBe(16);
    expect(calc("(a + 2) * 3", k)).toBe(36);
    expect(calc("2 ** 3 ** 2", k)).toBe(512);
    expect(calc("-a + theme.gap", k)).toBe(-6);
    expect(calc("max(1, a, 3) + min(2, 5) + abs(-1) + sqrt(16) + floor(1.5) + ceil(1.2) + round(2.5)", k)).toBe(23);
    expect(calc("PI * 2", k)).toBeCloseTo(6.283, 3);
    expect(calc("cos(0) + sin(0) + tan(0)", k)).toBe(1);
    expect(calc("a / 0", k)).toBeUndefined();
    expect(calc("unknown + 1", k)).toBeUndefined();
    expect(calc("bad + 1", k)).toBeUndefined();
    expect(calc("1 +", k)).toBeUndefined();
    expect(calc("1 $ 2", k)).toBeUndefined();
  });
  it("ref() inserts values and blocks; calc() strings become numbers; constants use earlier constants", () => {
    const out = resolveRefs({ constants: { centerX: 50, gap: 4, left: "calc(centerX - gap)", line: { stroke: "red", "stroke-width": 2 } }, layout: { lines: [{ xpos: "calc(centerX + gap)", styles: "ref(line)" }, { xpos: "ref(left)", ypos: "ref(line.stroke-width)" }, { xpos: "ref(missing)" }] } });
    expect(out.constants).toBeUndefined();
    expect(out.layout).toEqual({ lines: [{ xpos: 54, styles: { stroke: "red", "stroke-width": 2 } }, { xpos: 46, ypos: 2 }, { xpos: "ref(missing)" }] });
  });
});

describe("same_as", () => {
  it("copies, merges maps, replaces lists, applies deltas and replacements, by id or position", () => {
    const out = resolveSameAs({ rectangles: [
      { id: "panel", xpos: 30, width: 24, styles: { fill: "red", stroke: "blue" }, color_stops: { colors: { 0: "green" }, mode: "x" } },
      { same_as: "panel", same_as_dxpos: 40, same_as_dwidth: 6, styles: { fill: "orange" } },
      { same_as: "1", same_as_replace: ["color_stops.colors"], color_stops: { colors: { 0: "pink" } } },
      { same_as: "nothing", xpos: 1 },
    ] }) as { rectangles: Obj[] };
    const [, b, c, d] = out.rectangles;
    expect(b).toMatchObject({ xpos: 70, width: 30, styles: { fill: "orange", stroke: "blue" } });
    expect(c).toMatchObject({ xpos: 70, color_stops: { colors: { 0: "pink" }, mode: "x" } });
    expect(d).toEqual({ same_as: "nothing", xpos: 1 });
  });
  it("deepMerge: maps merge, lists and scalars replace", () => {
    expect(deepMerge({ a: { b: 1, c: [1] }, d: 1 }, { a: { c: [2], e: 3 } })).toEqual({ a: { b: 1, c: [2], e: 3 }, d: 1 });
  });
});

describe("groups", () => {
  it("items move with their group; child groups and scale compose", () => {
    const out = applyGroups({
      groups: [{ id: "room", xpos: 50, ypos: 30 }, { id: "inner", parent: "room", xpos: 60, ypos: 50, scale: 0.5 }],
      names: [{ group: "room", xpos: 45, ypos: 44 }, { group: "inner", xpos: 70, ypos: 50 }, { xpos: 1, ypos: 2 }, { group: "gone", xpos: 3, ypos: 4 }],
    }) as { names: Obj[] };
    expect(out.names[0]).toMatchObject({ xpos: 45, ypos: 24, _s: 1 });
    expect(out.names[1]).toMatchObject({ xpos: 60 + 20 * 0.5 + 0, _s: 0.5 });
    expect(out.names[1]!.ypos).toBe(30);
    expect(out.names[2]).toEqual({ xpos: 1, ypos: 2 });
    expect(out.names[3]).toEqual({ group: "gone", xpos: 3, ypos: 4 });
    const scaled = applyGroups({ groups: [{ id: "g", xpos: 50, ypos: 50, scale: { x: 2, y: 0.5 } }], states: [{ group: "g", xpos: 60, ypos: 60 }] }) as { states: Obj[] };
    expect(scaled.states[0]).toMatchObject({ xpos: 70, ypos: 55 });
  });
  it("a cycle between parents does not hang", () => {
    const out = applyGroups({ groups: [{ id: "a", parent: "b", xpos: 50, ypos: 50 }, { id: "b", parent: "a", xpos: 50, ypos: 50 }], states: [{ group: "a", xpos: 50, ypos: 50 }] }) as { states: Obj[] };
    expect(out.states).toHaveLength(1);
  });
});

describe("card templates", () => {
  const templates = { room_temperature: { template: { type: "card", defaults: [{ name: "Temperature" }, { min: 0 }, { max: 40 }] }, card: { entities: [{ entity: "[[entity]]", name: "[[name]]" }], layout: { horseshoes: [{ horseshoe_scale: { min: "[[min]]", max: "[[max]]" } }], states: [{ entity_index: 0, xpos: 50, ypos: 50 }] } } } };
  it("fills placeholders from defaults and variables, instance values win", () => {
    const c = resolveConfig({ type: "custom:flex-horseshoe-card", fhs_user_templates: { templates }, template: { name: "room_temperature", variables: [{ entity: "sensor.a" }, { name: "Living" }, { max: 50 }] }, layout: { states: [{ entity_index: 0, xpos: 20, ypos: 20 }] } });
    expect(c.entities).toEqual([{ entity: "sensor.a", name: "Living" }]);
    expect((c.layout as { horseshoes: Obj[] }).horseshoes[0]).toEqual({ horseshoe_scale: { min: 0, max: 50 } });
    expect((c.layout as { states: Obj[] }).states).toEqual([{ entity_index: 0, xpos: 20, ypos: 20 }]);
    expect(c.template).toBeUndefined();
  });
  it("the short form, an unknown template and a missing variable", () => {
    const base = { fhs_user_templates: { templates } };
    expect((resolveConfig({ ...base, template: "room_temperature" }).entities as Obj[])[0]).toEqual({ entity: "[[entity]]", name: "Temperature" });
    expect(resolveConfig({ ...base, template: "nope", entities: ["x"] }).entities).toEqual(["x"]);
  });
  it("renders a card made from a template, constants, same_as and groups", async () => {
    const r = await render(Card, { manifest, entities: entities() as never, config: {
      type: "custom:flex-horseshoe-card", fhs_user_templates: { templates }, constants: { cx: 50 },
      template: { name: "room_temperature", variables: [{ entity: "sensor.living_room_temperature" }, { name: "Living room" }] },
      layout: { groups: [{ id: "g", xpos: "calc(cx + 10)", ypos: 50 }], names: [{ id: "n", group: "g", entity_index: 0, xpos: 50, ypos: 30 }, { same_as: "n", same_as_dypos: 40 }] },
    } as never });
    expect(r.text()).toContain("23.4");
    expect(r.findAll("Text").filter((t) => r.text(t) === "Living room")).toHaveLength(2);
    expect(paths(r).length).toBeGreaterThan(1);
  });
});
