import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { barConfigs, lengthOf, percentOf, range, sectionFor, sectionsOf } from "../src/model.ts";
import { colourOf } from "../src/colors.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const fills = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("HStack").filter((n) => n.props.backgroundOpacity === 0.85);

describe("bar-card model", () => {
  it("percent, range, lengths, colours", () => {
    expect(percentOf("42", 0, 100)).toBe(42);
    expect(percentOf("150", 0, 100)).toBe(100);
    expect(percentOf("unavailable", 0, 100)).toBe(0);
    expect(percentOf("eco", 0, 100)).toBe(100);
    expect(range(0, 0)).toEqual([0, 100]);
    expect(range(5, 5)).toEqual([5, 6]);
    expect(lengthOf("50%", 300, 1)).toBe(150);
    expect(lengthOf("120px", 300, 1)).toBe(120);
    expect(colourOf("Red")).toBe("#f44336");
    expect(colourOf("var(--warning-color)")).toBe("warning");
    expect(colourOf("var(--custom-bar-card-color, var(--primary-color))")).toBe("accent");
  });
  it("merges entities with the card options and concatenates severity", () => {
    const c = barConfigs({ min: 5, severity: [{ from: 0, to: 1, color: "red" }], entities: ["sensor.a", { entity: "sensor.b", max: 10, severity: [{ from: 2, to: 3, color: "blue" }] }] });
    expect(c).toHaveLength(2);
    expect(c[0]).toMatchObject({ entity: "sensor.a", min: 5, max: 100 });
    expect(c[1]!.severity).toHaveLength(2);
    expect(c[1]).toMatchObject({ max: 10 });
  });
  it("severity picks the last matching section, text and hide", () => {
    const s = sectionsOf([{ from: 0, to: 50, color: "red" }, { from: 40, to: 100, color: "green" }, { text: "eco", color: "blue", hide: true }]);
    expect(sectionFor(s, "45")?.color).toBe("green");
    expect(sectionFor(s, "eco")?.hide).toBe(true);
    expect(sectionFor(s, "x")).toBeUndefined();
  });
});

describe("bar-card", () => {
  it("shows name, icon, value with unit and a bar filled to the value", async () => {
    const r = await setup({ width: undefined as never });
    expect(r.text()).toContain("Phone battery");
    expect(r.text()).toContain("42 %");
    expect(fills(r)).toHaveLength(1);
    expect(fills(r)[0]!.props.width).toBeGreaterThan(0);
    expect(r.findAll("Icon").length).toBeGreaterThan(0);
  });
  it("title, name, icon, unit and decimals", async () => {
    const r = await setup({ entity: "sensor.power", title: "Energy", name: "Now", icon: "mdi:flash", unit_of_measurement: "kW", decimal: 1 });
    expect(r.text()).toContain("Energy");
    expect(r.text()).toContain("Now");
    expect(r.text()).toContain("1830.5 kW");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:flash")).toBe(true);
  });
  it("min and max from an entity, limit_value and complementary", async () => {
    const r = await setup({ entity: "sensor.power", max: "sensor.limit", positions: { minmax: "inside" } });
    expect(r.text()).toContain("2500");
    const f = fills(r)[0]!.props.width as number;
    const full = await setup({ entity: "sensor.power", max: 1000, limit_value: true });
    expect(full.text()).toContain("1000 W");
    expect(fills(full)[0]!.props.width as number).toBeGreaterThan(f);
    const c = await setup({ complementary: true });
    expect(c.text()).toContain("58 %");
  });
  it("severity colour, icon and hide", async () => {
    const sev = [{ from: 0, to: 25, color: "red" }, { from: 26, to: 50, color: "#ff9800", icon: "mdi:battery-30" }, { from: 51, to: 100, color: "green" }];
    const r = await setup({ severity: sev });
    expect(fills(r)[0]!.props.background).toBe("#ff9800");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery-30")).toBe(true);
    const h = await setup({ severity: [{ from: 0, to: 100, color: "red", hide: true }] });
    expect(fills(h)).toHaveLength(0);
    expect(h.text()).not.toContain("Phone battery");
  });
  it("target draws a marker", async () => {
    const r = await setup({ target: 80 });
    expect(r.findAll("HStack").some((n) => n.props.width === 2 && n.props.height === 40)).toBe(true);
  });
  it("positions move and hide elements", async () => {
    const r = await setup({ positions: { icon: "off", name: "outside", value: "outside", minmax: "outside" } });
    expect(r.findAll("Icon")).toHaveLength(0);
    expect(r.text()).toContain("0 %");
    expect(r.text()).toContain("100 %");
    const off = await setup({ positions: { name: "off", value: "off" } });
    expect(off.text()).not.toContain("Phone battery");
    expect(off.text()).not.toContain("42");
  });
  it("several entities in columns, vertical bars", async () => {
    const r = await setup({ entity: undefined as never, entities: ["sensor.battery", { entity: "sensor.power", max: 3000 }, "sensor.mode"], columns: 2 });
    expect(r.findAll("HStack").filter((n) => n.props.align === "top")).toHaveLength(2);
    expect(r.text()).toContain("Mode");
    expect(r.text()).toContain("eco");
    const v = await setup({ direction: "up", height: "160px" });
    expect(fills(v)[0]!.props.height).toBeCloseTo(67.2);
    expect(v.findAll("ZStack")[0]!.props.height).toBe(160);
  });
  it("indicator arrow after the value changes", async () => {
    const r = await setup();
    await r.setEntity("sensor.battery", "50");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:menu-up")).toBe(true);
    await r.setEntity("sensor.battery", "30");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:menu-down")).toBe(true);
  });
  it("tap_action runs, default does nothing", async () => {
    const r = await setup({ tap_action: { action: "more-info" } });
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "sensor.battery" }]);
    expect((await setup()).findAll("Pressable")).toHaveLength(0);
  });
  it("missing, unknown and unavailable entities", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Set `entity`");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("sensor.nope");
    const u = await setup({ entity: "sensor.gone" });
    expect(fills(u)[0]!.props.width).toBe(0);
  });
  it("hungarian message", async () => {
    expect((await setup({ entity: "sensor.nope" }, { ents: {}, language: "hu" })).text()).toContain("nem elérhető");
  });
});
