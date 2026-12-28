import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { fillPercent, scaleOf, severityFor } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const entities = () => mock.entities(
  mock.sensor("sensor.humidity", 63.456, { unit: "%", name: "Humidity" }),
  mock.sensor("sensor.offline", "unknown", { unit: "%" }),
  mock.climate("climate.hvac", { current_temperature: 21.5 }),
);
const minimal = { type: "custom:bignumber-card", entity: "sensor.humidity" };
const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? entities()) as never, locale: { language: o.language ?? "en", uses24h: true } });
const sev = [{ value: 70, bnStyle: "var(--label-badge-green)" }, { value: 90, bnStyle: "var(--label-badge-yellow)" }, { value: 100, bnStyle: "#ff0000", color: "#FFFFFF" }];

describe("bignumber-card model", () => {
  it("scale, severity and fill", () => {
    expect(scaleOf("30px")).toBe(30);
    expect(scaleOf("2rem")).toBe(32);
    expect(scaleOf(undefined)).toBe(50);
    expect(severityFor(sev, 63)?.value).toBe(70);
    expect(severityFor(sev, 95)?.value).toBe(100);
    expect(severityFor(sev, 150)).toBeUndefined();
    expect(severityFor(sev, undefined)).toBeUndefined();
    expect(fillPercent(25, 0, 100)).toBe(25);
    expect(fillPercent(250, 0, 100)).toBe(100);
  });
});

describe("bignumber-card", () => {
  it("shows the value, unit and title", async () => {
    const r = await setup({ title: "Humidity" });
    expect(r.text()).toContain("63.456");
    expect(r.text()).toContain("%");
    expect(r.text()).toContain("Humidity");
  });
  it("round, hideunit and attribute", async () => {
    const r = await setup({ round: 1, hideunit: true });
    expect(r.text()).toContain("63.5");
    expect(r.text()).not.toContain("%");
    const a = await setup({ entity: "climate.hvac", attribute: "current_temperature", round: 0 });
    expect(a.text()).toContain("22");
  });
  it("min and max draw a fill that follows the value and its direction", async () => {
    const r = await setup({ min: 0, max: 100 });
    const fill = r.findAll("HStack").find((n) => n.props.backgroundOpacity === 0.6)!;
    expect(fill.props.width).toBeCloseTo(358 * 0.63456, 1);
    const b = await setup({ min: 0, max: 100, from: "bottom" });
    const fb = b.findAll("HStack").find((n) => n.props.backgroundOpacity === 0.6)!;
    expect(fb.props.width).toBe(358);
    expect(fb.props.height).toBeLessThan(150);
    expect(b.find("ZStack").props.align).toBe("bottom");
    expect((await setup()).findAll("HStack").some((n) => n.props.backgroundOpacity === 0.6)).toBe(false);
  });
  it("severity picks the fill and font colours", async () => {
    const r = await setup({ min: 0, max: 100, severity: sev, color: "#000000" });
    expect(r.findAll("HStack").find((n) => n.props.backgroundOpacity === 0.6)!.props.background).toBe("success");
    expect(r.find("Text", (t) => r.text(t) === "63.456").props.color).toBe("#000000");
    await r.setEntity("sensor.humidity", "95");
    expect(r.find("Text", (t) => r.text(t) === "95").props.color).toBe("#ffffff");
    expect(r.findAll("HStack").find((n) => n.props.backgroundOpacity === 0.6)!.props.background).toBe("#ff0000");
  });
  it("noneString replaces non-numeric values", async () => {
    const r = await setup({ entity: "sensor.offline", noneString: "Offline" });
    expect(r.text()).toContain("Offline");
    expect(r.text()).not.toContain("%");
    expect((await setup({ entity: "sensor.offline" })).text()).toContain("unknown");
  });
  it("tap opens more-info", async () => {
    const r = await setup();
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "sensor.humidity" }]);
  });
  it("missing, unknown and hungarian", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Please define");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("sensor.nope");
    expect((await setup({ entity: "sensor.nope" }, { ents: {}, language: "hu" })).text()).toContain("nem elérhető");
  });
});
