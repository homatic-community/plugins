import { describe, expect, it } from "vitest";
import { Interpreter, JsError } from "../src/js.ts";

const states = Object.freeze({
  "light.bed_light": Object.freeze({ entity_id: "light.bed_light", state: "on", attributes: Object.freeze({ brightness: 180 }) }),
  "sensor.battery_a": Object.freeze({ entity_id: "sensor.battery_a", state: "12", attributes: Object.freeze({ device_class: "battery" }) }),
  "sensor.battery_b": Object.freeze({ entity_id: "sensor.battery_b", state: "80", attributes: Object.freeze({ device_class: "battery" }) }),
});
const run = (src: string, extra: Record<string, unknown> = {}) => new Interpreter({ states, vars: {} }, { steps: 100_000 }, () => Date.UTC(2026, 5, 15, 12)).run(src, extra);

describe("template interpreter", () => {
  it("expressions", () => {
    expect(run("states['light.bed_light'].state === 'on' ? 'glance' : 'entities'")).toBe("glance");
    expect(run("1 + 2 * 3 ** 2")).toBe(19);
    expect(run("2 ** 3 ** 2")).toBe(512);
    expect(run("'a' + 1 + 2")).toBe("a12");
    expect(run("null ?? 'x'")).toBe("x");
    expect(run("0 || 5")).toBe(5);
    expect(run("states['nope']?.state")).toBeUndefined();
    expect(run("Number(states['light.bed_light'].attributes.brightness / 2.55).toFixed(1)")).toBe("70.6");
    expect(run("`Light ${states['light.bed_light'].state.toUpperCase()} ${`nested ${1 + 1}`}`")).toBe("Light ON nested 2");
    expect(run("({ a: 1, ['b' + 1]: 2, ...{ c: 3 } })")).toEqual({ a: 1, b1: 2, c: 3 });
    expect(run("[1, ...[2, 3]].map((x) => x * 2)")).toEqual([2, 4, 6]);
    expect(run("typeof missing")).toBe("undefined");
    expect(run("Math.round(4.6) + Math.max(1, 9)")).toBe(14);
    expect(run("new Date().getUTCHours()")).toBe(12);
    expect(run("'a,b'.split(',').includes('b')")).toBe(true);
    expect(run("0x10 + .5")).toBe(16.5);
  });
  it("filters over states, reduce, sort", () => {
    expect(run("Object.keys(states).filter((id) => states[id].attributes.device_class === 'battery').filter((id) => Number(states[id].state) < 20)")).toEqual(["sensor.battery_a"]);
    expect(run("Object.values(states).reduce((s, e) => s + (Number(e.state) || 0), 0)")).toBe(92);
    expect(run("[3, 1, 2].toSorted((a, b) => b - a)")).toEqual([3, 2, 1]);
  });
  it("statements: const, let, if, for…of, return, last value", () => {
    expect(run("const list = [];\nlist.push('sensor.' + 'x' + '_forecast');\nlist;")).toEqual(["sensor.x_forecast"]);
    expect(run("let n = 0\nfor (const x of [1, 2, 3]) { n += x }\nn")).toBe(6);
    expect(run("if (1 > 2) { 'a' } else { 'b' }")).toBe("b");
    expect(run("const f = (t) => { if (t < 20) { return 'cold'; } return 'warm'; }; f(25)")).toBe("warm");
    expect(run("let i = 0; i++; ++i; i")).toBe(2);
  });
  it("functions from variables, async/await is a no-op", () => {
    const f = run("temp => {\n  if (temp < 20) {\n    return 'Quick, get a blanket!';\n  }\n  return 'Cozy!';\n}") as (t: number) => string;
    expect(f(10)).toBe("Quick, get a blanket!");
    expect(run("setTempMessage(25)", { setTempMessage: f })).toBe("Cozy!");
    expect(run("await (async () => 5)()")).toBe(5);
  });
  it("is sandboxed", () => {
    expect(() => run("states.constructor")).toThrow(JsError);
    expect(() => run("[].constructor.constructor('return 1')()")).toThrow(JsError);
    expect(() => run("''.__proto__")).toThrow(JsError);
    expect(() => run("Math.x = 1")).toThrow(JsError);
    expect(() => run("Object.assign(Math, { PI: 3 })")).toThrow(JsError);
    expect(() => run("states['light.bed_light'].state = 'off'")).toThrow();
    expect(() => run("window.location")).toThrow(JsError);
    expect(() => run("fetch('x')")).toThrow(JsError);
    expect(() => run("new Function('x')")).toThrow(JsError);
    expect(() => run("let a = []; for (const x of Array.from({ length: 5000 })) { for (const y of Array.from({ length: 5000 })) { a.push(1) } }")).toThrow(/too slow/);
    expect(() => run("'x'.repeat(1e6)")).toThrow(/too long/);
    expect(() => run("function f() {}")).toThrow(/arrow/);
  });
});
