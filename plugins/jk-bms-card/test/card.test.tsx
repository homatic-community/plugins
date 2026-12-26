import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { candidates, cellOrder, convert, isBalancingCell, maskOf, resolve } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { jk, minimal, seplos } from "./fixtures.ts";

const txt = (n: { children?: { props: { value?: unknown } }[] }) => (n.children ?? []).map((c) => String(c.props.value ?? "")).join("");
const setup = (config: Record<string, unknown>, ents: Record<string, unknown> = jk(), o: { language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config } as Record<string, JSONValue>, entities: ents as never, history: mock.history.auto, locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } });

describe("jk-bms-card model", () => {
  it("resolves prefix, aliases, presets, overrides, cell lists and prefixes", () => {
    expect(candidates({ prefix: "jk_bms" }, "power_tube_temperature")).toEqual(["sensor.jk_bms_mosfet_temperature", "sensor.jk_bms_power_tube_temperature"]);
    expect(candidates({ prefix: "sensor.dev" }, "current")).toEqual(["sensor.dev_current"]);
    expect(candidates({ prefix: "jk_bms", entities: { current: "sensor.other_amps" } }, "current")[0]).toBe("sensor.other_amps");
    expect(candidates({ prefix: "jk_bms", entities: { current: "amps" } }, "current")[0]).toBe("sensor.jk_bms_amps");
    expect(candidates({ prefix: "jk_bms", cells: ["sensor.a", "sensor.b"] }, "cell_voltage_2")).toEqual(["sensor.b"]);
    expect(candidates({ prefix: "x", entities: { cell_prefix: "sensor.dev_cell_voltage_" } }, "cell_voltage_3")).toEqual(["sensor.dev_cell_voltage_3"]);
    expect(candidates({ bmsModel: "seplos_v3_ble", packIndex: 2 }, "state_of_charge")[0]).toBe("sensor.seplos_bms_v3_ble_pack_1_battery_level");
    expect(candidates({ bmsModel: "seplos_v3_ble" }, "power")).toEqual([]);
    expect(candidates({ bmsModel: "seplos_v3_ble" }, "charging", "switch")[0]).toBe("binary_sensor.seplos_bms_v3_ble_charging");
    const states = jk("jk_bms", { mosfetAlias: true }) as never;
    expect(resolve(states, { prefix: "jk_bms" }, "power_tube_temperature").id).toBe("sensor.jk_bms_mosfet_temperature");
  });
  it("cell order, bitmask and unit conversion", () => {
    expect(cellOrder(16, 2, true).slice(0, 4)).toEqual([1, 9, 2, 10]);
    expect(cellOrder(5, 2, true)).toEqual([1, 4, 2, 5, 3]);
    expect(cellOrder(4, 2, false)).toEqual([1, 2, 3, 4]);
    expect(isBalancingCell(maskOf("0b100", 16), 3)).toBe(true);
    expect(isBalancingCell(maskOf("0x2", 16), 2)).toBe(true);
    expect(isBalancingCell(maskOf("0000000000000001", 16), 1)).toBe(true);
    expect(isBalancingCell(maskOf("unavailable", 16), 1)).toBe(false);
    expect(convert(0.028, "V", "mV")).toEqual({ v: 28, unit: "mV", digits: 0 });
    expect(convert(180, "mΩ", "Ω").v).toBeCloseTo(0.18);
  });
});

describe("jk-bms-card", () => {
  it("default layout: title, switches, stats and cells with min and max", async () => {
    const r = await setup({});
    const t = r.text();
    expect(t).toContain("Capacity: 280 Ah");
    expect(t).toContain("HW: 11.XW | SW: 11.26 | Time: 38D 4H");
    expect(t).toContain("ChargeON");
    expect(t).toContain("53.01 V");
    expect(t).toContain("12.40 A");
    expect(t).toContain("76 %");
    expect(t).toContain("0.028 V");
    expect(t).toContain("31.5 °C");
    const minCell = r.findAll("Text").find((n) => n.props.color === "#e53935" && txt(n).startsWith("3.298"));
    expect(minCell).toBeTruthy();
    expect(r.findAll("Text").some((n) => n.props.color === "#3090c7" && txt(n).startsWith("3.326"))).toBe(true);
    expect(t).toContain("0.19mΩ");
  });
  it("tapping opens more-info of the resolved entity", async () => {
    const r = await setup({});
    const p = r.findAll("Pressable").find((n) => JSON.stringify(n).includes("Cycles"));
    await r.press(p!);
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "sensor.jk_bms_charging_cycles" });
  });
  it("prefix grants only matching entities; others are unreadable", async () => {
    const r = await setup({ prefix: "other_bms" }, { ...jk(), ...jk("other_bms") });
    expect(r.text()).toContain("53.01 V");
    const n = await setup({ prefix: "nope" });
    expect(n.text()).toContain("No BMS data");
  });
  it("mV delta, show toggles, temperatures, heater and balancing flow", async () => {
    const r = await setup({ deltaVoltageUnit: "mV", tempSensorsCount: 2, hasHeater: 1, showCells: true }, jk("jk_bms", { balancing: 0.4, mask: "0b10000000" }));
    const t = r.text();
    expect(t).toContain("28 mV");
    expect(t).toContain("Temp 1");
    expect(t).toContain("Temp 2");
    expect(t).toContain("HeaterOFF");
    expect(r.findAll("Path").some((p) => p.props.flowSpeed === 24)).toBe(true);
    expect(r.findAll("Text").some((n) => n.props.weight === "bold" && n.props.color === "#41cd52" && txt(n).startsWith("3.326"))).toBe(true);
    const h = await setup({ showTitle: false, showButtons: false, showMain: false, showCells: false });
    expect(h.text()).not.toContain("Capacity");
    expect(h.text()).not.toContain("ChargeON");
  });
  it("errors line and Hungarian", async () => {
    const r = await setup({}, jk("jk_bms", { errors: "Cell undervoltage" }), { language: "hu" });
    expect(r.text()).toContain("Cell undervoltage");
    expect(r.text()).toContain("Kapacitás");
  });
  it("core-reactor: SoC ring, flows, controls", async () => {
    const r = await setup({ layout: "core-reactor", hasHeater: true }, jk("jk_bms", { current: -20 }));
    expect(r.find("Progress").props.value).toBeCloseTo(0.76);
    expect(r.text()).toContain("Load");
    expect(r.text()).toContain("Balance: OFF");
    expect(r.text()).toContain("Heater: OFF");
    expect(r.findAll("Path").filter((p) => p.props.flowSpeed).length).toBe(1);
    expect(r.findAll("Chart").length).toBeGreaterThan(0);
  });
  it("bank-overview: totals over packs, expand cells", async () => {
    const config = { layout: "bank-overview", title: "Bank", deltaVoltageUnit: "mV", cellColumns: 4,
      packs: [{ name: "Pack 1 · JK", prefix: "jk_bms_1" }, { name: "Pack 2 · JK", prefix: "jk_bms_2" }, { name: "Seplos", bmsModel: "seplos_v3_ble", prefix: "seplos_bms_v3_ble", packIndex: 1 }] };
    const r = await setup(config, { ...jk("jk_bms_1"), ...jk("jk_bms_2", { current: -5 }), ...seplos() });
    const t = r.text();
    expect(t).toContain("Bank");
    expect(t).toContain("Pack 2 · JK");
    expect(t).toContain("Seplos");
    expect(t).toContain("-0.8 A");
    expect(r.findAll("Progress").length).toBe(3);
    expect(t).not.toContain("3.298");
    await r.press(r.findAll("Pressable").find((n) => JSON.stringify(n).includes("Pack 1 · JK") && n.props.fillWidth)!);
    expect(r.text()).toContain("3.298");
  });
  it("no data and narrow card", async () => {
    expect((await setup({}, {})).text()).toContain("No BMS data");
    expect((await setup({ cellColumns: 4 }, jk(), { width: 200 })).text()).toContain("3.298");
  });
});
