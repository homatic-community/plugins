import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { fmt } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED"; language?: string } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, now: Date.parse("2026-06-15T12:00:00Z") });
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
type R = Awaited<ReturnType<typeof setup>>;
const btn = (r: R, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);

describe("simple-thermostat", () => {
  it("formats numbers like the original", () => {
    expect(fmt(21, 1, "N/A")).toBe("21.0");
    expect(fmt(null, 1, "N/A")).toBe("N/A");
    expect(fmt("20.45", 0, "?")).toBe("20");
  });
  it("shows header, current temperature, state, setpoint and modes", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Hvac");
    expect(t).toContain("Currently");
    expect(t).toContain("20.4°C");
    expect(t).toContain("22.0°C");
    expect(t).toContain("Operation");
    expect(t).toContain("Heating (Heat)");
    expect(t).toContain("Eco");
    expect(t).not.toContain("Low");
  });
  it("debounces setpoint taps into one set_temperature call", async () => {
    const r = await setup({ step_size: 1 });
    await r.press(btn(r, "Increase"));
    await r.press(btn(r, "Increase"));
    expect(r.calls).toHaveLength(0);
    await wait(600);
    expect(r.calls).toEqual([{ domain: "climate", service: "set_temperature", data: { temperature: 24 }, target: { entity_id: "climate.hvac" } }]);
    expect(r.text()).toContain("24.0°C");
  });
  it("decrease respects min_temp", async () => {
    const r = await setup({ step_size: 1 }, { ents: { ...ents(), "climate.hvac": { ...(ents()["climate.hvac"] as object), attributes: { ...(ents()["climate.hvac"] as { attributes: object }).attributes, temperature: 7 } } } });
    expect(btn(r, "Decrease").props.disabled).toBe(true);
  });
  it("dual setpoints", async () => {
    const r = await setup({}, { ents: ents({ dual: true }) });
    expect(r.text()).toContain("19.0°C");
    expect(r.text()).toContain("24.0°C");
    await r.press(btn(r, "Increase"));
    await wait(600);
    expect(r.calls[0]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 24 });
  });
  it("setpoints: false hides them, unit, decimals, fallback", async () => {
    expect((await setup({ setpoints: false })).findAll("Pressable").filter((p) => p.props.accessibilityLabel === "Increase")).toHaveLength(0);
    const r = await setup({ unit: "K", decimals: 0 });
    expect(r.text()).toContain("22K");
    const f = await setup({ unit: false, setpoints: { target_temp_low: {} }, fallback: "--" });
    expect(f.text()).toContain("--");
  });
  it("mode buttons call the matching service", async () => {
    const r = await setup();
    await r.press(btn(r, "Cool"));
    await r.press(btn(r, "Away"));
    expect(r.calls.map((c) => [c.service, c.data])).toEqual([["set_hvac_mode", { hvac_mode: "cool" }], ["set_preset_mode", { preset_mode: "away" }]]);
  });
  it("control: list, object with custom names, false", async () => {
    const fan = await setup({ control: ["fan"] });
    expect(fan.text()).toContain("Fan mode");
    expect(fan.text()).toContain("Low");
    expect(fan.text()).not.toContain("Cool");
    const o = await setup({ control: { hvac: { _name: "Mode", cool: false, off: { name: "Stop", icon: false } } } });
    expect(o.text()).toContain("Mode");
    expect(o.text()).toContain("Stop");
    expect(o.text()).not.toContain("Cool");
    expect((await setup({ control: false })).text()).not.toContain("Eco");
    const w = await setup({ control: { hvac: { _hide_when_off: true } } }, { ents: { ...ents(), "climate.hvac": { state: "off", attributes: (ents()["climate.hvac"] as { attributes: object }).attributes } } });
    expect(w.text()).not.toContain("Cool");
  });
  it("sensors, hide, labels and relative time", async () => {
    const r = await setup({ hide: { state: true }, sensors: [{ entity: "sensor.hvac_energy", name: "Energy", decimals: 1 }, { entity: "sensor.last_run", name: "Ran", type: "relativetime" }, { attribute: "min_temp", name: "Min" }] });
    const t = r.text();
    expect(t).toContain("Energy");
    expect(t).toContain("12.3 kWh");
    expect(t).toContain("30 min ago");
    expect(t).toContain("7");
    expect(t).not.toContain("Heating");
    const l = await setup({ layout: { sensors: { type: "list", labels: false } } });
    expect(l.text()).not.toContain("Currently");
  });
  it("header: name, toggle, faults", async () => {
    const r = await setup({ header: { name: "Living room", toggle: { entity: "switch.pump", name: "Pump" }, faults: [{ entity: "binary_sensor.fault" }, { entity: "binary_sensor.fault_ok", hide_inactive: true }] } });
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("Pump");
    await r.toggle(r.find("Toggle"), false);
    expect(r.calls[0]).toMatchObject({ domain: "switch", service: "turn_off" });
    expect((await setup({ header: false })).text()).not.toContain("Hvac");
  });
  it("layout.step row and layout.mode", async () => {
    const r = await setup({ layout: { step: "row", mode: { names: false, headings: false } } });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:plus")).toBe(true);
    expect(r.text()).not.toContain("Preset");
  });
  it("service override and a failing call", async () => {
    const r = await setup({ service: { domain: "climate", service: "set_temperature", data: { hvac_mode: "heat" } } });
    await r.press(btn(r, "Increase"));
    await wait(600);
    expect(r.calls[0]!.data).toMatchObject({ hvac_mode: "heat", temperature: 22.5 });
    const f = await setup({}, { serviceError: "EFAILED" });
    await f.press(btn(f, "Cool"));
    expect(f.text()).toContain("The action failed");
  });
  it("missing, unknown and unavailable entity", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("Set `entity`");
    expect((await setup({ entity: "climate.nope" }, { ents: {} })).text()).toContain("climate.nope");
    expect((await setup({}, { ents: ents({ state: "unavailable" }) })).text()).toContain("is unavailable");
  });
  it("hungarian", async () => {
    const r = await setup({}, { language: "hu" });
    expect(r.text()).toContain("Jelenleg");
    expect(r.text()).toContain("Fűt");
  });
});
