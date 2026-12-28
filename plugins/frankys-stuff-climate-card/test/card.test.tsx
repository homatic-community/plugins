import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { autoHvacMode, modeActionOf, modeOfOption, optionFor, valueAt } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, history: mock.history.auto, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
type R = Awaited<ReturnType<typeof setup>>;
const btn = (r: R, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);

describe("frankys-stuff-climate-card model", () => {
  it("modes, helper options and actions", () => {
    expect(optionFor(["OFF", "AUTO", "MANUAL"], "off")).toBe("OFF");
    expect(optionFor(["aus", "auto", "manuell"], "manual")).toBe("manuell");
    expect(optionFor(["x"], "auto")).toBeUndefined();
    expect(modeOfOption("MANUELL")).toBe("manual");
    expect(modeOfOption("zzz")).toBeUndefined();
    expect(autoHvacMode(["off", "heat"], false)).toBe("heat");
    expect(autoHvacMode(["off", "auto"], false)).toBe("auto");
    expect(autoHvacMode(["off"], false)).toBeUndefined();
    expect(autoHvacMode(undefined, true)).toBe("auto");
    expect(modeActionOf("script.off")).toEqual({ domain: "script", service: "off", data: {} });
    expect(modeActionOf({ action: "climate.set_hvac_mode", target: { entity_id: "climate.a" }, data: { hvac_mode: "auto" } })).toEqual({ domain: "climate", service: "set_hvac_mode", data: { hvac_mode: "auto" }, target: { entity_id: "climate.a" } });
    expect(modeActionOf({ action: "perform-action", perform_action: "light.turn_on" })).toMatchObject({ domain: "light", service: "turn_on" });
    expect(modeActionOf("light.turn_on")).toBe("invalid");
    expect(modeActionOf({ action: "navigate" })).toBe("invalid");
    expect(modeActionOf(undefined)).toBeUndefined();
    expect(valueAt(0.5, 0, 5, 35, 0.5)).toBe(20);
  });
});

describe("frankys-stuff-climate-card", () => {
  it("shows name, temperatures, activity, modes and the trend", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Bathroom");
    expect(t).toContain("20.5°");
    expect(t).toContain("22.0°");
    expect(t).toContain("READY");
    expect(t).toContain("OFF");
    expect(t).toContain("AUTO");
    expect(t).not.toContain("MANUAL");
    expect(r.find("Chart").props.accessibilityLabel).toBe("24 hours");
  });
  it("temperature and target helpers, heating status entity", async () => {
    const r = await setup({ temperature_entity: "sensor.bath_temp", target_entity: "input_number.bath_target", heating_status_entity: "binary_sensor.bath_heating" });
    expect(r.text()).toContain("19.8°");
    expect(r.text()).toContain("21.0°");
    await r.setEntity("binary_sensor.bath_heating", "on");
    expect(r.text()).toContain("ACTIVE");
    await r.setEntity("binary_sensor.bath_heating", "unavailable");
    expect(r.text()).toContain("UNAVAILABLE");
  });
  it("plus and minus send one set_temperature call, clamped to min and max", async () => {
    const r = await setup({ step: 1 });
    await r.press(btn(r, "Warmer"));
    await r.press(btn(r, "Warmer"));
    expect(r.calls).toHaveLength(0);
    await wait(800);
    expect(r.calls).toEqual([{ domain: "climate", service: "set_temperature", data: { temperature: 24 }, target: { entity_id: "climate.bath" } }]);
    const m = await setup({ max_temp: 22, step: 1 });
    await m.press(btn(m, "Warmer"));
    await wait(800);
    expect(m.calls[0]!.data).toEqual({ temperature: 22 });
  });
  it("a target helper gets set_value", async () => {
    const r = await setup({ target_entity: "input_number.bath_target" });
    await r.press(btn(r, "Colder"));
    await wait(800);
    expect(r.calls[0]).toMatchObject({ domain: "input_number", service: "set_value", data: { value: 20.5 } });
  });
  it("dragging the dial sets the target", async () => {
    const r = await setup({ min_temp: 5, max_temp: 35 });
    await r.dragAt(r.find("Pressable", (p) => p.props.accessibilityLabel === "Target temperature"), 0.5, 0, "changed");
    expect(r.text()).toContain("20.0°");
  });
  it("mode buttons: off, auto", async () => {
    const r = await setup();
    await r.press(btn(r, "OFF"));
    await r.press(btn(r, "AUTO"));
    expect(r.calls.map((c) => [c.domain, c.service, c.data])).toEqual([["climate", "turn_off", {}], ["climate", "set_hvac_mode", { hvac_mode: "heat" }]]);
    const a = await setup({ auto_hvac_mode: "auto" });
    await a.press(btn(a, "AUTO"));
    expect(a.calls[0]!.data).toEqual({ hvac_mode: "auto" });
  });
  it("manual with a heater switch: climate off, heat waves toggle the heater", async () => {
    const r = await setup({ heater_entity: "switch.bath_heater" });
    await r.press(btn(r, "MANUAL"));
    expect(r.calls[0]).toMatchObject({ service: "turn_off", domain: "climate" });
    await r.setEntity("climate.bath", { state: "off", attributes: { ...ents()["climate.bath"]!.attributes, hvac_action: "off" } } as never);
    await r.press(btn(r, "Heating"));
    expect(r.calls[1]).toMatchObject({ domain: "switch", service: "toggle" });
    expect(r.text()).toContain("MANUAL");
  });
  it("mode helper reads and writes the option", async () => {
    const r = await setup({ mode_entity: "input_select.bath_mode" });
    expect(r.text()).toContain("MANUAL");
    await r.press(btn(r, "OFF"));
    expect(r.calls[0]).toMatchObject({ domain: "input_select", service: "select_option", data: { option: "OFF" } });
    const missing = await setup({ mode_entity: "input_select.bath_mode" }, { ents: { ...ents(), "input_select.bath_mode": { state: "unavailable", attributes: {} } } });
    await missing.press(btn(missing, "AUTO"));
    expect(missing.text()).toContain("MODE HELPER UNAVAILABLE");
  });
  it("mode actions replace the default and invalid ones are refused", async () => {
    const r = await setup({ mode_auto_action: { action: "climate.set_hvac_mode", target: { entity_id: "climate.bath" }, data: { hvac_mode: "auto" } }, mode_off_action: "light.nope" });
    await r.press(btn(r, "AUTO"));
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "set_hvac_mode", data: { hvac_mode: "auto" } });
    await r.press(btn(r, "OFF"));
    expect(r.calls).toHaveLength(1);
    expect(r.text()).toContain("INVALID MODE ACTION");
  });
  it("failed commands show an error", async () => {
    const r = await setup({}, { serviceError: "EFAILED" });
    await r.press(btn(r, "OFF"));
    expect(r.text()).toContain("COMMAND FAILED");
  });
  it("profiles, unavailable and missing entities, languages", async () => {
    expect((await setup({ profile: "pool_heatpump" })).text()).toContain("AUTO");
    expect((await setup({}, { ents: ents({ unavailable: true }) })).text()).toContain("UNAVAILABLE");
    expect((await setup({ display_entity: undefined as never })).text()).toContain("Set `display_entity`");
    expect((await setup({ display_entity: "climate.nope" }, { ents: {} })).text()).toContain("climate.nope");
    const de = await setup({ language: "de" });
    expect(de.text()).toContain("AUS");
    expect(de.text()).toContain("BEREIT");
    const hu = await setup({}, { language: "hu" });
    expect(hu.text()).toContain("KÉSZENLÉT");
  });
});
