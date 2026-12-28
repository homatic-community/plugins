import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { COLOURS, levelOf, stripeColour, stripePath, uvOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };

const entities = (uv: number | string = 6.4) => mock.entities(mock.sensor("sensor.uv", uv, { name: "UV" }), mock.sensor("sensor.dead", "unavailable"));
const minimal = { type: "custom:uv-index-card", entity: "sensor.uv" };
const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const stripes = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path");

describe("uv-index-card model", () => {
  it("levels, stripes and geometry", () => {
    expect([0, 2.9, 3, 5.9, 6, 7.9, 8, 10.9, 11, 14].map(levelOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(stripeColour(1, 1)).toBe(COLOURS.low);
    expect(stripeColour(3, 3)).toBe(COLOURS.moderate);
    expect(stripeColour(6, 6)).toBe(COLOURS.high);
    expect(stripeColour(8, 9)).toBe(COLOURS.veryHigh);
    expect(stripeColour(11, 11)).toBe(COLOURS.extreme);
    expect(stripeColour(7, 6)).toBe(COLOURS.idle);
    expect(stripePath(1)).not.toContain("NaN");
    expect(stripePath(12)).toMatch(/^M/);
    expect(uvOf("5.5")).toBe(5.5);
    expect(uvOf("unavailable")).toBe(0);
    expect(uvOf(undefined)).toBe(0);
  });
});

describe("uv-index-card", () => {
  it("shows the index, risk and the lit stripes", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("UV Index");
    expect(t).toContain("6.4");
    expect(t).toContain("UV Risk");
    expect(t).toContain("High");
    const fills = stripes(r).map((p) => p.props.fill);
    expect(fills.filter((f) => f === COLOURS.idle)).toHaveLength(6);
    expect(fills.filter((f) => f === COLOURS.moderate)).toHaveLength(3);
    expect(fills.filter((f) => f === COLOURS.high)).toHaveLength(1);
  });
  it("risk levels follow the sensor", async () => {
    const r = await setup();
    for (const [v, label] of [["1", "Low"], ["4", "Moderate"], ["9", "Very High"], ["12", "Extreme"]] as const) {
      await r.setEntity("sensor.uv", v);
      expect(r.text()).toContain(label);
    }
  });
  it("name, language, show_warning and show_error", async () => {
    const r = await setup({ name: "Ultraviolett", language: "de" });
    expect(r.text()).toContain("Ultraviolett");
    expect(r.text()).toContain("UV-Index");
    expect(r.text()).toContain("Hoch");
    expect((await setup({ language: "hu" })).text()).toContain("Magas");
    expect((await setup({ language: "xx" })).text()).toContain("UV Risk");
    expect((await setup({ show_warning: true })).text()).toContain("Show Warning");
    expect((await setup({ show_error: true })).text()).toContain("Show Error");
  });
  it("tap, hold and double tap actions", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/uv" }, double_tap_action: { action: "none" } });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sensor.uv" });
    await r.longPress(r.find("Pressable"));
    expect(r.actions[1]!.action).toMatchObject({ action: "navigate" });
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.x" } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    expect(f.text()).toContain("The action failed");
  });
  it("missing, unknown and unavailable entities", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Set `entity`");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("sensor.nope");
    const d = await setup({ entity: "sensor.dead" });
    expect(d.text()).toContain("Low");
    expect(stripes(d).filter((p) => p.props.fill === COLOURS.idle)).toHaveLength(12);
    expect((await setup({ entity: "sensor.nope" }, { ents: {}, language: "hu" })).text()).toContain("nem elérhető");
  });
});
