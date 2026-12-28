import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { flowColour, flowsOf, idsOf, modeOf, readPower, readTemp, speedOf, sumOf, tankColour } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, entities, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const pipes = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path");
const animated = (r: Awaited<ReturnType<typeof setup>>) => pipes(r).filter((p) => Number(p.props.flowSpeed) !== 0);

describe("heatpump-hydraulic-card model", () => {
  it("readings, modes, colours", () => {
    const e = ents();
    expect(readPower(e["sensor.hp_heat"] as never)).toBe(4800);
    expect(readPower(e["sensor.hp_power"] as never)).toBe(1200);
    expect(readTemp(e["sensor.room2"] as never)).toBeCloseTo(21.11, 1);
    expect(readPower({ ...(e["sensor.hp_power"] as object), attributes: { unit_of_measurement: "kWh" } } as never)).toBeUndefined();
    expect(sumOf([1, undefined, 2])).toBe(3);
    expect(sumOf([undefined])).toBeUndefined();
    expect(idsOf(["a", 1, "b"])).toEqual(["a", "b"]);
    expect(modeOf("Hot water", { "Hot water": "dhw" })).toBe("dhw");
    expect(modeOf("heating", undefined)).toBe("heating");
    expect(modeOf("unavailable", undefined)).toBeUndefined();
    expect(modeOf("???", undefined)).toBeUndefined();
    expect(flowColour(25)).toBe("#fb923c");
    expect(flowColour(55)).toBe("#dc2626");
    expect(tankColour(20)).toBe("#3b82f6");
    expect(tankColour(undefined)).toBe("#94a3b8");
    expect(flowsOf(1, undefined, 3).map((f) => f.key)).toEqual(["pv", "grid"]);
    expect(speedOf(5)).toBe(0);
    expect(speedOf(-600)).toBeLessThan(0);
  });
});

describe("heatpump-hydraulic-card", () => {
  it("shows the mode, power, heat, COP, temperatures and the circuit", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Heat pump");
    expect(t).toContain("Heating");
    expect(t).toContain("1.2 kW");
    expect(t).toContain("4.8 kW");
    expect(t).toContain("COP 4.0");
    expect(t).toContain("Flow 35.2°");
    expect(t).toContain("Return 29.8°");
    expect(t).toContain("6.1°");
    expect(t).toContain("Heating circuit 1");
    expect(t).toContain("21.3° → 22.0°");
    expect(t).toContain("52.0°");
    expect(t).toContain("Hot water");
  });
  it("source flows: PV, grid and battery with animated pipes", async () => {
    const r = await setup({ entities: { ...entities, battery: "sensor.battery" } });
    expect(r.text()).toContain("800 W");
    expect(r.text()).toContain("400 W");
    expect(r.text()).toContain("Battery");
    // PV and grid animate, the idle battery does not.
    const speeds = pipes(r).map((p) => Number(p.props.flowSpeed));
    expect(speeds.filter((s) => s !== 0).length).toBeGreaterThanOrEqual(4);
    expect(speeds.filter((s) => s === 0).length).toBeGreaterThanOrEqual(1);
  });
  it("the active branch follows the diverter valve and mode", async () => {
    const heating = await setup();
    const hot = await setup({}, { ents: ents({ mode: "Hot water", valve: true }) });
    const toTank = (r: Awaited<ReturnType<typeof setup>>) => animated(r).filter((p) => String(p.props.d).endsWith("L56 252"));
    const toCircuits = (r: Awaited<ReturnType<typeof setup>>) => animated(r).filter((p) => String(p.props.d).endsWith(" 252") && !String(p.props.d).endsWith("L56 252"));
    expect(toTank(heating)).toHaveLength(0);
    expect(toCircuits(heating)).toHaveLength(1);
    expect(toTank(hot)).toHaveLength(1);
    expect(toCircuits(hot)).toHaveLength(0);
    expect(hot.text()).toContain("Hot water");
    const idle = await setup({}, { ents: ents({ mode: "Standby", power: 20 }) });
    expect(idle.text()).toContain("Standby");
    expect(idle.text()).not.toContain("COP");
    expect(toTank(idle)).toHaveLength(0);
    expect(toCircuits(idle)).toHaveLength(0);
  });
  it("mode falls back to the power and the valve; defrost wins", async () => {
    const r = await setup({ entities: { ...entities, mode: undefined as never, valve: "binary_sensor.valve" } });
    expect(r.text()).toContain("Heating");
    const d = await setup({ entities: { ...entities, defrost: "binary_sensor.defrost" } }, { ents: { ...ents(), "binary_sensor.defrost": "on" } });
    expect(d.text()).toContain("Defrost");
  });
  it("several circuits, types, names and per-circuit entities", async () => {
    const r = await setup({ hc_count: 2, hc2_type: "radiator", hc2_name: "Attic", entities: { ...entities, hc2_flow: "sensor.hc2_flow", hc2_room: "sensor.room2" } });
    expect(r.text()).toContain("Heating circuit 1");
    expect(r.text()).toContain("Attic");
    expect(r.text()).toContain("31.4°");
    expect(r.text()).toContain("21.1°");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:radiator")).toBe(true);
    const c = await setup({ circuits: [{ name: "Ground floor", type: "column" }, { name: "Upper" }] });
    expect(c.text()).toContain("Ground floor");
    expect(c.text()).toContain("Upper");
  });
  it("source type, tank scale and compact input", async () => {
    const r = await setup({ source_type: "brine", dhw_scale: [30, 60] });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:shovel")).toBe(true);
    expect(r.find("ZStack").props.height).toBeGreaterThan(300);
    expect((await setup({}, { width: 300 })).find("ZStack").props.width).toBe(300);
  });
  it("missing config, unavailable sensors and hungarian", async () => {
    expect((await setup({ entities: {} })).text()).toContain("Map your sensors");
    expect((await setup({ entities: { power: "sensor.nope", flow: "sensor.nope2" } }, { ents: {} })).text()).toContain("–");
    const hu = await setup({}, { language: "hu" });
    expect(hu.text()).toContain("Fűtés");
    expect(hu.text()).toContain("1. fűtési kör");
  });
});
