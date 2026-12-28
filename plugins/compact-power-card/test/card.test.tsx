import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { belowThreshold, combinedSoc, elbow, flowsOf, formatPower, toWatts } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;
const node = (r: R, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);
const active = (r: R) => r.findAll("Path").filter((p) => Number(p.props.flowSpeed) !== 0);

describe("compact-power-card model", () => {
  it("units, thresholds, formatting, flows", () => {
    expect(toWatts(1.5, "kW")).toBe(1500);
    expect(toWatts(2, "MW")).toBe(2e6);
    expect(toWatts(5, "W")).toBe(5);
    expect(belowThreshold(10, 25)).toBe(true);
    expect(belowThreshold(30, 25)).toBe(false);
    expect(belowThreshold(-5, 0)).toBe(true);
    expect(belowThreshold(5, 0)).toBe(false);
    expect(belowThreshold(5, undefined)).toBe(false);
    expect(formatPower(850, undefined, 1, "en")).toEqual({ text: "850", unit: "W" });
    expect(formatPower(1250, undefined, 1, "en")).toEqual({ text: "1.3", unit: "kW" });
    expect(formatPower(1250, "W", 2, "en")).toEqual({ text: "1,250", unit: "W" });
    expect(formatPower(500, "kW", 2, "en")).toEqual({ text: "0.50", unit: "kW" });
    expect(flowsOf(3000, 400, -600, undefined, 0)).toMatchObject({ home: 2000, gridExport: 400, batteryCharge: 600 });
    expect(flowsOf(0, -1000, 500, undefined, 0)).toMatchObject({ home: 1500, gridImport: 1000, batteryDischarge: 500 });
    expect(flowsOf(0, 0, 0, 3000, 500).home).toBe(2500);
    expect(combinedSoc([{ watts: 0, soc: 50, capacity: 10 }, { watts: 0, soc: 100, capacity: 30 }])).toBe(87.5);
    expect(combinedSoc([{ watts: 0, soc: 50, capacity: undefined }, { watts: 0, soc: 100, capacity: 30 }])).toBe(75);
    expect(combinedSoc([{ watts: 0, soc: undefined, capacity: 1 }])).toBeUndefined();
    expect(elbow(0, 0, 100, 100, 0)).toBe("M0 0L100 100");
    expect(elbow(10, 0, 110, 100, 1)).toContain("Q");
  });
});

describe("compact-power-card", () => {
  it("shows PV, grid, battery and the calculated home", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("3.2 kW");
    expect(t).toContain("400 W");
    expect(t).toContain("600 W");
    expect(t).toContain("2.2 kW");
    expect(active(r).length).toBe(3);
  });
  it("a home sensor is shown as it is; grid import flows to the home", async () => {
    const r = await setup({ entities: { ...minimal.entities, home: { entity: "sensor.home" } } }, { ents: ents({ grid: -1500, pv: 0, battery: 0 }) });
    expect(r.text()).toContain("2.4 kW");
    expect(r.text()).toContain("1.5 kW");
    const grid = r.findAll("Path").find((p) => String(p.props.stroke) === "#4f9bd9")!;
    expect(Number(grid.props.flowSpeed)).toBeGreaterThan(0);
    const exp = await setup();
    expect(Number(exp.findAll("Path").find((p) => String(p.props.stroke) === "#4f9bd9")!.props.flowSpeed)).toBeLessThan(0);
  });
  it("invert_state_values flips the grid and the battery", async () => {
    const r = await setup({ entities: { pv: { entity: "sensor.pv" }, grid: { entity: "sensor.grid", invert_state_values: true }, battery: [{ entity: "sensor.battery", invert_state_values: true }] } });
    expect(r.text()).toContain("4.2 kW");
  });
  it("directional grid and battery entities", async () => {
    const r = await setup({ entities: { pv: { entity: "sensor.pv" }, grid: { import_entity: "sensor.import", export_entity: "sensor.export" }, battery: [{ charge_entity: "sensor.charge", discharge_entity: "sensor.discharge" }] } });
    expect(r.text()).toContain("700 W");
    expect(r.text()).toContain("900 W");
    expect(r.text()).toContain("4.8 kW");
  });
  it("thresholds zero values in calculations mode and only dim in display_only", async () => {
    const cfg = (mode: string) => ({ threshold_mode: mode, entities: { pv: { entity: "sensor.pv" }, grid: { entity: "sensor.grid", threshold: 500 }, battery: [{ entity: "sensor.battery" }] } });
    expect((await setup(cfg("calculations"))).text()).toContain("2.6 kW");
    expect((await setup(cfg("display_only"))).text()).toContain("2.2 kW");
    const dim = await setup(cfg("calculations"));
    expect(node(dim, "grid").children[0]!.props.opacity).toBe(0.55);
  });
  it("units, decimals, colours, icons and units override", async () => {
    const r = await setup({ power_unit: "W", decimal_places: 2, entities: { pv: { entity: "sensor.pv_kw", color: "#ff0000", icon: "mdi:white-balance-sunny" }, grid: { entity: "sensor.grid", unit: "kW", decimal_places: 3 } } });
    expect(r.text()).toContain("3,200 W");
    expect(r.text()).toContain("0.400 kW");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:white-balance-sunny" && i.props.color === "#ff0000")).toBe(true);
  });
  it("labels and battery state of charge across several batteries", async () => {
    const r = await setup({ entities: {
      pv: { entity: "sensor.pv", labels: [{ entity: "sensor.energy_today", unit: "kWh", icon: "mdi:solar-power" }] },
      grid: { entity: "sensor.grid", labels: [{ entity: "sensor.voltage", unit: "V", decimal_places: 0 }] },
      battery: [{ entity: "sensor.battery", battery_soc: "sensor.soc", battery_capacity: 10, show_soc: true }, { entity: "sensor.battery", battery_soc: "sensor.soc2", battery_capacity: 10 }],
      battery_labels: [{ entity: "sensor.voltage", unit: "V" }],
    } });
    expect(r.text()).toContain("14.26 kWh");
    expect(r.text()).toContain("242 V");
    expect(r.text()).toContain("52%");
  });
  it("devices: power, attribute reading, subtracting from home, hiding under the threshold", async () => {
    const devices = [{ entity: "sensor.ev", icon: "mdi:car-electric", name: "Polestar", threshold: 50 }, { entity: "sensor.pool", icon: "mdi:pool", threshold: 50, force_hide_under_threshold: true }, { entity: "climate.garage", attribute: "temperature", unit: "C", decimal_places: 0 }];
    const r = await setup({ devices, subtract_devices_from_home: true });
    expect(r.text()).toContain("7.2 kW");
    expect(r.text()).toContain("Polestar");
    expect(r.text()).not.toContain("30 W");
    expect(r.text()).toContain("16 C");
    expect(r.text()).toContain("0 W");
    const plain = await setup({ devices });
    expect(plain.text()).toContain("2.2 kW");
    expect(r.text()).not.toBe(plain.text());
    const perDevice = await setup({ devices: [{ entity: "sensor.ev", subtract_from_home: true }] });
    expect(perDevice.text()).toContain("0 W");
  });
  it("device switch toggles, otherwise more-info", async () => {
    const r = await setup({ devices: [{ entity: "sensor.ev", switch_entity: "switch.car", name: "Car" }] });
    await r.press(node(r, "Car"));
    expect(r.calls[0]).toMatchObject({ domain: "switch", service: "toggle" });
    const f = await setup({ devices: [{ entity: "sensor.ev", switch_entity: "switch.car", name: "Car" }] }, { serviceError: "EFAILED" });
    await f.press(node(f, "Car"));
    expect(f.text()).toContain("The action failed");
  });
  it("tap actions: more-info and navigate", async () => {
    const r = await setup();
    await r.press(node(r, "pv"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sensor.pv" });
    const n = await setup({ entities: { ...minimal.entities, pv: { entity: "sensor.pv", tap_action: "navigate", navigation_path: "/energy" } } });
    await n.press(node(n, "pv"));
    expect(n.actions[0]!.action).toMatchObject({ action: "navigate", navigation_path: "/energy" });
  });
  it("curve_factor 0 draws straight lines", async () => {
    const r = await setup({ curve_factor: 0 });
    expect(r.findAll("Path").every((p) => !String(p.props.d).includes("Q"))).toBe(true);
    expect((await setup()).findAll("Path").some((p) => String(p.props.d).includes("Q"))).toBe(true);
  });
  it("grid and home only, unavailable PV, empty and hungarian", async () => {
    const g = await setup({ entities: { grid: { entity: "sensor.grid" } } });
    expect(g.findAll("Pressable").some((p) => p.props.accessibilityLabel === "pv")).toBe(false);
    expect((await setup({}, { ents: ents({ unavailable: true }) })).text()).toContain("–");
    expect((await setup({ entities: {} })).text()).toContain("Add at least one");
    expect((await setup({ entities: {} }, { language: "hu" })).text()).toContain("Adj meg");
  });
});
