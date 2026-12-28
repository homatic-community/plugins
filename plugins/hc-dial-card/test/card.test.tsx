import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { angleOf, roomsOf, valueAt, norm } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;
const dial = (r: R) => r.find("Pressable", (p) => String(p.props.accessibilityLabel ?? "").includes("°"));
const btn = (r: R, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);

describe("hc-dial-card model", () => {
  it("angles and drag points", () => {
    expect(angleOf(7, 7, 35)).toBe(-135);
    expect(angleOf(35, 7, 35)).toBe(135);
    expect(valueAt(0.5, 0, 7, 35, 0.5)).toBe(21);
    expect(valueAt(0.5, 1, 7, 35, 0.5)).toBe(7);
    expect(valueAt(0.9, 0.9, 7, 35, 1)).toBe(35);
    expect(valueAt(0.1, 0.9, 7, 35, 1)).toBe(7);
    expect(norm("Living Room")).toBe(norm("living_room"));
  });
  it("rooms in every shape", () => {
    const r = roomsOf({ A: "climate.a", B: { entity: "climate.b", label: "Bee", window: "binary_sensor.w" }, C: ["climate.c1", { entity: "climate.c2", trv: true }] });
    expect(r.map((x) => x.items.length)).toEqual([1, 1, 2]);
    expect(r[1]!.items[0]).toMatchObject({ label: "Bee", window: ["binary_sensor.w"] });
    expect(r[2]!.items[1]!.trv).toBe(true);
  });
});

describe("hc-dial-card", () => {
  it("shows the temperature, target, mode and humidity", async () => {
    const r = await setup({ label: "Living", humidity: "sensor.humidity", outdoor: "sensor.outdoor", weather: "weather.home", power: "sensor.power" });
    const t = r.text();
    expect(t).toContain("20.5°C");
    expect(t).toContain("→ 22.0°C");
    expect(t).toContain("Living");
    expect(t).toContain("51%");
    expect(t).toContain("12.3°C");
    expect(t).toContain("840 W");
    const icons = r.findAll("Icon").map((i) => i.props.name);
    expect(icons).toEqual(expect.arrayContaining(["mdi:fire", "mdi:leaf", "mdi:weather-sunny"]));
  });
  it("falls back to current_humidity and shows an open window", async () => {
    const r = await setup({ window: ["binary_sensor.window"] });
    expect(r.text()).toContain("48%");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:window-open-variant")).toBe(true);
  });
  it("off and unavailable", async () => {
    expect((await setup({}, { ents: ents({ off: true }) })).text()).toContain("Off");
    expect((await setup({}, { ents: ents({ unavailable: true }) })).text()).toContain("Unavailable");
  });
  it("long press enters SET, dragging the ring changes the target, long press saves", async () => {
    const r = await setup();
    await r.longPress(dial(r));
    expect(r.text()).toContain("SET");
    await r.dragAt(dial(r), 0.5, 0, "changed");
    expect(r.text()).toContain("21.0°C");
    expect(r.calls).toHaveLength(0);
    await r.longPress(dial(r));
    expect(r.calls).toEqual([{ domain: "climate", service: "set_temperature", data: { temperature: 21 }, target: { entity_id: "climate.living" } }]);
    expect(r.text()).not.toContain("SET");
  });
  it("plus and minus follow the step and the step option", async () => {
    const r = await setup({ step: 1 });
    await r.longPress(dial(r));
    await r.press(btn(r, "Warmer"));
    await r.press(btn(r, "Warmer"));
    await r.press(btn(r, "Colder"));
    expect(r.text()).toContain("23°C");
  });
  it("power button turns the thermostat off on save", async () => {
    const r = await setup();
    await r.longPress(dial(r));
    await r.press(btn(r, "Turn off"));
    await r.longPress(dial(r));
    expect(r.calls).toEqual([{ domain: "climate", service: "turn_off", data: {}, target: { entity_id: "climate.living" } }]);
  });
  it("turning on an off thermostat", async () => {
    const r = await setup({}, { ents: ents({ off: true }) });
    await r.longPress(dial(r));
    await r.press(btn(r, "Turn on"));
    await r.longPress(dial(r));
    expect(r.calls[0]).toMatchObject({ service: "turn_on" });
  });
  it("range thermostats: a tap switches between heating and cooling target", async () => {
    const r = await setup({}, { ents: ents({ range: true }) });
    expect(r.text()).toContain("19.0 – 24.0°C");
    await r.longPress(dial(r));
    expect(r.text()).toContain("Heating");
    await r.press(btn(r, "Warmer"));
    await r.press(dial(r));
    expect(r.text()).toContain("Cooling");
    await r.press(btn(r, "Colder"));
    await r.longPress(dial(r));
    expect(r.calls[0]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 23.5 });
  });
  it("preset menu calls set_preset_mode", async () => {
    const r = await setup();
    await r.pick(r.find("Picker"), "away");
    expect(r.calls[0]).toMatchObject({ service: "set_preset_mode", data: { preset_mode: "away" } });
    expect((await setup({ preset_menu: false })).findAll("Picker")).toHaveLength(0);
  });
  it("tap opens more-info, tap_action none does nothing", async () => {
    const r = await setup();
    await r.press(dial(r));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "climate.living" }]);
    const n = await setup({ tap_action: "none" });
    await n.press(dial(n));
    expect(n.actions).toHaveLength(0);
  });
  it("follows the room of the user's sensor and cycles on request", async () => {
    const cfg = { follow: { Anna: "sensor.anna_area" }, rooms: { Terrace: "climate.terrace", Bedroom: ["climate.bed_ac", "climate.bed_trv"] } };
    const r = await setup(cfg);
    expect(r.text()).toContain("25.0°C");
    await r.setEntity("sensor.anna_area", "bedroom");
    expect(r.text()).toContain("19.0°C");
    await r.setEntity("sensor.anna_area", "not_home");
    expect(r.text()).toContain("20.5°C");
    const c = await setup({ ...cfg, tap_action: "cycle" });
    await c.press(dial(c));
    expect(c.text()).toContain("Off");
  });
  it("follow as a single sensor with room_map", async () => {
    const r = await setup({ follow: "sensor.anna_area", room_map: { Terrace: "Terrace room" }, rooms: { "terrace room": "climate.terrace" }, label: "auto" });
    expect(r.text()).toContain("25.0°C");
    expect(r.text()).toContain("Terrac");
  });
  it("a failing save shows a message", async () => {
    const r = await setup({}, { serviceError: "EFAILED" });
    await r.longPress(dial(r));
    await r.press(btn(r, "Warmer"));
    await r.longPress(dial(r));
    expect(r.text()).toContain("The action failed");
  });
  it("missing entity and hungarian", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Set `entity`");
    expect((await setup({}, { language: "hu" })).text()).toContain("→ 22.0°C");
  });
});
