import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { valueAt, palette, formatTemp, hex } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { config, dual, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; serviceError?: "EFAILED"; language?: string; theme?: "light" | "dark" } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), serviceError: o.serviceError, theme: { colorScheme: o.theme ?? "dark" }, locale: { language: o.language ?? "en", uses24h: true } });
const btn = (r: R, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);
const dial = (r: R) => btn(r, "Thermostat dial");
const paths = (r: R) => r.findAll("Path");

describe("dark-thermostat", () => {
  it("shows the current temperature in the middle, the setpoint on the rim, name and action", async () => {
    const r = await setup();
    expect(r.text()).toContain("19.5");
    expect(r.text()).toContain("21.0");
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("Heating");
  });

  it("show_current_as_primary: false gives the setpoint the middle", async () => {
    const r = await setup({ config: { ...config, show_current_as_primary: false } });
    const big = r.findAll("Text").find((t) => t.props.weight === "semibold")!;
    expect(r.text(big)).toBe("21.0");
  });

  it("tap enters edit mode with chevrons; chevrons step on the step grid and send at once with pending 0", async () => {
    const r = await setup();
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Raise the temperature")).toBe(false);
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    expect(r.calls).toEqual([{ domain: "climate", service: "set_temperature", data: { temperature: 21.5 }, target: { entity_id: "climate.living_room" } }]);
    await r.press(btn(r, "Lower the temperature"));
    await r.press(btn(r, "Lower the temperature"));
    expect(r.calls.map((c) => c.data.temperature)).toEqual([21.5, 21, 20.5]);
    expect(r.text()).toContain("20.5");
  });

  it("in edit mode, dragging over the ring moves the setpoint; outside edit mode a drag does nothing", async () => {
    const r = await setup();
    await r.drag(dial(r), [[0.97, 0.5]]);
    expect(r.calls).toHaveLength(0);
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.drag(dial(r), [[0.5, 0.03], [0.97, 0.5]]);
    await r.advance(10_000);
    expect(r.calls.length).toBeGreaterThan(0);
  });

  it("step snaps off-grid setpoints, and range_min / range_max clamp", async () => {
    const r = await setup({ config: { ...config, step: 1, range_min: 20, range_max: 22 }, ents: entities({ temperature: 21.4 }) });
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    await r.press(btn(r, "Raise the temperature"));
    expect(r.calls.map((c) => c.data.temperature)).toEqual([22]);
    expect(r.text()).toContain("22"); // whole degrees for step 1
  });

  it("a tap on the ring sets the temperature while editing, a tap in the gap does not", async () => {
    const r = await setup();
    await r.tapAt(dial(r), 0.9, 0.5); // not editing: only enters edit mode
    expect(r.calls).toHaveLength(0);
    await r.tapAt(dial(r), 0.97, 0.5); // 3 o'clock = 90 deg of 300 => 80 % of the scale
    expect(r.calls[0]!.data.temperature).toBe(29.5);
    await r.tapAt(dial(r), 0.5, 0.97); // bottom gap
    expect(r.calls).toHaveLength(1);
    await r.tapAt(dial(r), 0.5, 0.5); // centre
    expect(r.calls).toHaveLength(1);
  });

  it("pending: changes are sent once, after the delay", async () => {
    const r = await setup({ config: { ...config, pending: 0.05 } });
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    await r.press(btn(r, "Raise the temperature"));
    expect(r.calls).toHaveLength(0);
    await new Promise((res) => setTimeout(res, 150));
    await r.settle();
    expect(r.calls.map((c) => c.data.temperature)).toEqual([22]);
  });

  it("dual setpoints: low / high chevrons, ring taps pick the nearest handle, idle_zone", async () => {
    const r = await setup({ ents: dual(), config: { ...config, idle_zone: 1 } });
    expect(r.text()).toContain("19.0 – 24.0");
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    expect(r.calls[0]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 24 });
    await r.press(btn(r, "High"));
    await r.press(btn(r, "Lower the temperature"));
    expect(r.calls[1]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 23.5 });
    for (let i = 0; i < 12; i++) await r.press(btn(r, "Raise the temperature")); // low cannot reach high - idle_zone
    const last = r.calls[r.calls.length - 1]!.data;
    expect(Number(last.target_temp_high)).toBeGreaterThan(Number(last.target_temp_low));
  });

  it("readonly disables the dial, chevrons and power button", async () => {
    const r = await setup({ config: { ...config, readonly: true } });
    expect(dial(r).props.disabled).toBe(true);
    expect(btn(r, "Power").props.disabled).toBe(true);
  });

  it("power button: turn_off while on, turn_on while off; hidden by show_power_toggle: false", async () => {
    const r = await setup();
    await r.press(btn(r, "Power"));
    const off = await setup({ ents: entities({ hvac_mode: "off", hvac_action: "off" }) });
    await off.press(btn(off, "Power"));
    expect([r.calls[0]!.service, off.calls[0]!.service]).toEqual(["turn_off", "turn_on"]);
    const hidden = await setup({ config: { ...config, show_power_toggle: false } });
    expect(hidden.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Power")).toBe(false);
  });

  it("an off thermostat can still be set", async () => {
    const r = await setup({ ents: entities({ hvac_mode: "off", hvac_action: "off", attributes: { temperature: 18 } }) });
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    expect(r.calls[0]!.data.temperature).toBe(18.5);
  });

  it("a device with no setpoint gets no chevrons", async () => {
    const r = await setup({ ents: entities({ attributes: { temperature: null } }) });
    await r.tapAt(dial(r), 0.5, 0.5);
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Raise the temperature")).toBe(false);
  });

  it("long press opens more-info", async () => {
    const r = await setup();
    await r.longPress(dial(r));
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" } });
  });

  it("ambient_temperature wins when numeric, else the climate's own reading", async () => {
    const r = await setup({ config: { ...config, ambient_temperature: "sensor.ext_temp" } });
    expect(r.text()).toContain("18.4");
    const x = await setup({ config: { ...config, ambient_temperature: "sensor.status" } });
    expect(x.text()).toContain("19.5");
  });

  it("status_entity replaces the action text", async () => {
    const r = await setup({ config: { ...config, status_entity: "sensor.status" } });
    expect(r.text()).toContain("Away in 2 h");
    expect(r.text()).not.toContain("Heating");
  });

  it("name, hide_name and name: false", async () => {
    expect((await setup({ config: { ...config, name: "Lounge" } })).text()).toContain("Lounge");
    expect((await setup({ config: { ...config, hide_name: true } })).text()).not.toContain("Living room");
    expect((await setup({ config: { ...config, name: false } })).text()).not.toContain("Living room");
  });

  it("preset indicator: built-in and mapped icons, and show_preset_indicator", async () => {
    const r = await setup();
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:leaf")).toBe(true);
    const m = await setup({ config: { ...config, preset_icons: { eco: "boost" } } });
    expect(m.findAll("Icon").some((i) => i.props.name === "mdi:fire")).toBe(true);
    const h = await setup({ config: { ...config, show_preset_indicator: false } });
    expect(h.findAll("Icon").some((i) => i.props.name === "mdi:leaf")).toBe(false);
    const u = await setup({ ents: entities({ preset_mode: "vacation" }) });
    expect(u.findAll("Icon").some((i) => String(i.props.name).startsWith("mdi:") && ["mdi:leaf", "mdi:fire", "mdi:home"].includes(i.props.name))).toBe(false);
  });

  it("no current temperature shows a warning sign, the setpoint takes the middle while editing", async () => {
    const r = await setup({ ents: entities({ attributes: { current_temperature: null } }) });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:alert-outline")).toBe(true);
    await r.tapAt(dial(r), 0.5, 0.5);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:alert-outline")).toBe(false);
  });

  it("expert options: show_ticks, num_ticks, tick_degrees and diameter", async () => {
    const base = await setup();
    const n = await setup({ config: { ...config, show_ticks: false } });
    expect(paths(n).length).toBeLessThan(paths(base).length);
    const a = await setup({ config: { ...config, num_ticks: 60, tick_degrees: 240 } });
    expect(paths(a).find((p) => p.props.dash)!.props.dash).not.toEqual(paths(base).find((p) => p.props.dash)!.props.dash);
    const d = await setup({ config: { ...config, diameter: 200 } });
    expect(paths(d)[0]!.props.viewBox).toBe("0 0 200 200");
  });

  it("skins and colors", async () => {
    const fill = (r: R) => paths(r)[0]!.props.fill;
    expect(fill(await setup({ theme: "dark" }))).toBe("#ff8100"); // auto, dark dashboard: state-coloured disc
    expect(fill(await setup({ theme: "light" }))).toBe("#ececf0"); // auto, light dashboard: neutral disc
    expect(fill(await setup({ config: { ...config, skin: "light" }, theme: "dark" }))).toBe("#ececf0");
    expect(fill(await setup({ config: { ...config, skin: "dark" }, theme: "light" }))).toBe("#ff8100");
    expect(paths(await setup({ config: { ...config, skin: "transparent" } })).every((p) => p.props.fill !== "#ff8100")).toBe(true);
    expect(paths(await setup({ config: { ...config, skin: "glassy" } })).some((p) => p.props.stroke === "#00e5ff")).toBe(true);
    expect(fill(await setup({ config: { ...config, colors: { heating: "#ff5500" } } }))).toBe("#ff5500");
    expect(fill(await setup({ config: { ...config, colors: { heating: "red" } } }))).toBe("#ff8100"); // names are ignored
    expect(fill(await setup({ config: { ...config, skin: "nope" } }))).toBe("#ff8100"); // unknown skin: auto
  });

  it("model helpers", () => {
    expect(formatTemp(68.9, 1)).toBe("69");
    expect(formatTemp(21.25, 0.5)).toBe("21.3");
    expect(hex("#f50")).toBe("#ff5500");
    expect(valueAt(0.5, 0.0, { min: 0, max: 100, tickDeg: 300 }).value).toBeCloseTo(50);
    expect(palette("auto", "cooling", "cool", "dark", {}).disc).toBe("#2b9af9");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Fűt");
  });

  it("errors: missing entity, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: "custom:thermostat-dark-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { type: "custom:thermostat-dark-card", entity: "sensor.status" } })).text()).toContain("not a climate");
    expect((await setup({ config: { type: "custom:thermostat-dark-card", entity: "climate.none" } })).text()).toContain("not found");
  });

  it("unavailable: shows it and disables everything", async () => {
    const r = await setup({ ents: entities({ unavailable: true }) });
    expect(r.text()).toContain("Unavailable");
    expect(dial(r).props.disabled).toBe(true);
  });

  it("a rejected change shows an error and the dial returns to the real setpoint", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.tapAt(dial(r), 0.5, 0.5);
    await r.press(btn(r, "Raise the temperature"));
    await r.settle();
    expect(r.text()).toContain("The change was not accepted.");
    expect(r.text()).toContain("21.0");
  });
});
