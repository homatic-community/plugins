import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { buttonModes, color, errorEntity, lowBattery } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, mini, normal, range } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; serviceError?: "EFAILED"; language?: string } = {}) =>
  render(Card, { manifest, config: o.config ?? normal, entities: o.ents ?? entities(), serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const btn = (r: R, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Pressable").some((b) => b.props.accessibilityLabel === label);
const ring = (r: R) => r.find("Pressable", (b) => b.props.accessibilityLabel === "Living room" && b.props.onTapLocation !== undefined);

describe("normal card", () => {
  it("shows name, action, the target as the primary number and the current temperature below, plus humidity", async () => {
    const r = await setup();
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("Heating");
    expect(r.text()).toContain("22.0");
    expect(r.text()).toContain("20.5 °C");
    expect(r.text()).toContain("48%");
  });

  it("show_current_as_primary swaps the big number and shows the setpoint small", async () => {
    const r = await setup({ config: { ...normal, show_current_as_primary: true } });
    expect(r.findAll("Text").find((t) => t.props.weight === "semibold")!.children[0]!.props.text ?? r.text(r.findAll("Text").find((t) => t.props.weight === "semibold")!)).toContain("20.5");
    expect(r.text()).toContain("22.0 °C");
  });

  it("show_secondary: false hides the second temperature; disable_humidity hides humidity", async () => {
    const r = await setup({ config: { ...normal, show_secondary: false, disable_humidity: true } });
    expect(r.text()).not.toContain("20.5");
    expect(r.text()).not.toContain("48%");
  });

  it("humidity_sensor is used for a plain climate entity only", async () => {
    const plain = await setup({ config: { ...normal, entity: "climate.plain", humidity_sensor: "sensor.humidity" } });
    expect(plain.text()).toContain("55%");
    const bt = await setup({ config: { ...normal, humidity_sensor: "sensor.humidity" } });
    expect(bt.text()).not.toContain("55%");
  });

  it("dragging over the ring moves the setpoint", async () => {
    const r = await setup();
    await r.drag(ring(r), [[0.5, 0.03], [0.97, 0.5]]);
    expect(r.calls.at(-1)!.data.temperature).toBeCloseTo(5 + 25 * ((90 + 135) / 270), 0);
  });

  it("tap on the ring sets the temperature, a tap in the gap or the middle does nothing; disable_slider", async () => {
    const r = await setup();
    await r.tapAt(ring(r), 0.97, 0.5); // 3 o'clock: 90 of 270 degrees => 83 %
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "set_temperature", target: { entity_id: "climate.bt_living" } });
    expect(r.calls[0]!.data.temperature).toBeCloseTo(5 + 25 * ((90 + 135) / 270), 0);
    await r.tapAt(ring(r), 0.5, 0.97);
    await r.tapAt(ring(r), 0.5, 0.5);
    expect(r.calls).toHaveLength(1);
    const d = await setup({ config: { ...normal, disable_slider: true } });
    expect(ring(d).props.disabled).toBe(true);
  });

  it("the +/- buttons are hidden by default and step on the grid with disable_buttons: false", async () => {
    const r = await setup();
    expect(has(r, "Raise the target temperature")).toBe(false);
    const b = await setup({ config: { ...normal, disable_buttons: false } });
    await b.press(btn(b, "Raise the target temperature"));
    await b.press(btn(b, "Lower the target temperature"));
    await b.press(btn(b, "Lower the target temperature"));
    expect(b.calls.map((c) => c.data.temperature)).toEqual([22.5, 22, 21.5]);
  });

  it("dual range: low and high buttons choose the handle, one call sends both", async () => {
    const r = await setup({ ents: range(), config: { ...normal, disable_buttons: false } });
    expect(r.text()).toContain("19.0");
    expect(r.text()).toContain("24.0");
    await r.press(btn(r, "Raise the target temperature"));
    expect(r.calls[0]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 24 });
    await r.press(btn(r, "High target"));
    await r.press(btn(r, "Lower the target temperature"));
    expect(r.calls[1]!.data).toEqual({ target_temp_low: 19.5, target_temp_high: 23.5 });
  });

  it("mode buttons: hvac modes with off last, the active one tinted; tapping sets the mode", async () => {
    const r = await setup();
    const labels = r.findAll("Pressable").map((b) => b.props.accessibilityLabel).filter((l) => ["Heat", "Cool", "Off", "Presets"].includes(l));
    expect(labels).toEqual(["Heat", "Cool", "Presets", "Off"]);
    await r.press(btn(r, "Cool"));
    expect(r.calls[0]).toMatchObject({ service: "set_hvac_mode", data: { hvac_mode: "cool" } });
  });

  it("presets: the button opens a row; choosing sets it, choosing the active one clears it; disable_presets", async () => {
    const r = await setup();
    expect(has(r, "Away")).toBe(false);
    await r.press(btn(r, "Presets"));
    await r.press(btn(r, "Away"));
    expect(r.calls[0]).toMatchObject({ service: "set_preset_mode", data: { preset_mode: "away" } });
    const a = await setup({ ents: entities({ preset_mode: "away" }) });
    await a.press(btn(a, "Presets"));
    await a.press(btn(a, "Away"));
    expect(a.calls[0]!.data).toEqual({ preset_mode: "none" });
    expect(has(await setup({ config: { ...normal, disable_presets: true } }), "Presets")).toBe(false);
  });

  it("disable_all_buttons hides the mode row but keeps presets", async () => {
    const r = await setup({ config: { ...normal, disable_all_buttons: true } });
    expect(has(r, "Heat")).toBe(false);
    expect(has(r, "Presets")).toBe(true);
    const n = await setup({ config: { ...normal, disable_all_buttons: true, disable_presets: true } });
    expect(has(n, "Presets")).toBe(false);
  });

  it("disable_menu hides the more-info button; the menu opens more-info", async () => {
    const r = await setup();
    await r.press(btn(r, "More info"));
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" } });
    expect(has(await setup({ config: { ...normal, disable_menu: true } }), "More info")).toBe(false);
  });

  it("window open (Better Thermostat attribute) and the window_sensor of a plain entity", async () => {
    const r = await setup({ ents: entities({ attributes: { window_open: true } }) });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:window-open-variant")).toBe(true);
    const p = await setup({ config: { ...normal, entity: "climate.plain", window_sensor: "binary_sensor.window" } });
    expect(p.findAll("Icon").some((i) => i.props.name === "mdi:window-open-variant")).toBe(true);
    const q = await setup({ config: { ...normal, entity: "climate.plain" } });
    expect(q.findAll("Icon").some((i) => i.props.name === "mdi:window-open-variant")).toBe(false);
    const door = await setup({ ents: entities({ attributes: { door_open: "on" } }) });
    expect(door.findAll("Icon").some((i) => i.props.name === "mdi:door-open")).toBe(true);
  });

  it("summer (call_for_heat false) shows the sun", async () => {
    const r = await setup({ ents: entities({ attributes: { call_for_heat: false } }) });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:white-balance-sunny")).toBe(true);
  });

  it("warnings: low battery (threshold), connection lost, degraded; disable_* and debug_*", async () => {
    const attributes = { batteries: JSON.stringify({ "sensor.trv_battery": { battery: "8" } }), errors: JSON.stringify(["sensor.trv"]), degraded_mode: true };
    const r = await setup({ ents: entities({ attributes }) });
    const names = r.findAll("Icon").map((i) => i.props.name);
    expect(names).toEqual(expect.arrayContaining(["mdi:alert", "mdi:wifi-strength-off-outline", "mdi:battery-alert"]));
    const off = await setup({ config: { ...normal, disable_battery_warning: true, disable_connection_lost_warning: true, disable_degraded_warning: true }, ents: entities({ attributes }) });
    expect(off.findAll("Icon").some((i) => ["mdi:alert", "mdi:battery-alert", "mdi:wifi-strength-off-outline"].includes(i.props.name))).toBe(false);
    const hi = await setup({ config: { ...normal, low_battery_threshold: 5 }, ents: entities({ attributes: { batteries: attributes.batteries } }) });
    expect(hi.findAll("Icon").some((i) => i.props.name === "mdi:battery-alert")).toBe(false);
    const dbg = await setup({ config: { ...normal, debug_battery: true, debug_connection: true, debug_degraded: true } });
    expect(dbg.findAll("Icon").filter((i) => ["mdi:alert", "mdi:battery-alert", "mdi:wifi-strength-off-outline"].includes(i.props.name))).toHaveLength(3);
  });

  it("colors: names and hex recolor the modes and presets", async () => {
    const r = await setup({ config: { ...normal, colors: { heat: "deep-orange", cool: "#ff00ff" } } });
    const heat = btn(r, "Heat").children[0]!;
    expect(heat.props.background).toBe("#ff5722");
    expect(color("#f0f")).toBe("#ff00ff");
    expect(color("rgb(1,2,3)")).toBeUndefined();
  });

  it("no setpoint shows the current temperature; unavailable shows the state", async () => {
    const r = await setup({ ents: entities({ attributes: { temperature: null } }) });
    expect(r.text()).toContain("20.5");
    const u = await setup({ ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("Unavailable");
    expect(ring(u).props.disabled).toBe(true);
  });

  it("a rejected change shows an error", async () => {
    const r = await setup({ serviceError: "EFAILED", config: { ...normal, disable_buttons: false } });
    await r.press(btn(r, "Raise the target temperature"));
    await r.settle();
    expect(r.text()).toContain("The change was not accepted.");
  });

  it("the legacy custom:better-thermostat-ui-card type is the normal card", async () => {
    const r = await setup({ config: { ...normal, type: "custom:better-thermostat-ui-card" } });
    expect(has(r, "More info")).toBe(true);
  });

  it("errors: missing entity, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: normal.type } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { ...normal, entity: "sensor.humidity" } })).text()).toContain("climate domain");
    expect((await setup({ config: { ...normal, entity: "climate.none" } })).text()).toContain("not found");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Fűt");
    expect(has(r, "Fűtés")).toBe(true);
  });
});

describe("mini card", () => {
  const m = (o: Record<string, JSONValue> = {}) => ({ ...mini, ...o });

  it("shows the name, the state with temperature and humidity and the mode buttons", async () => {
    const r = await setup({ config: m() });
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("Heating ⸱ 20.5 °C ⸱ 48%");
    expect(has(r, "Heat")).toBe(true);
    expect(has(r, "Off")).toBe(true);
    expect(has(r, "Cool")).toBe(false); // heat and off only, like the original
  });

  it("mode buttons set the hvac mode; the eco button toggles the preset (or Better Thermostat's eco mode)", async () => {
    const r = await setup({ config: m() });
    await r.press(btn(r, "Off"));
    expect(r.calls[0]).toMatchObject({ service: "set_hvac_mode", data: { hvac_mode: "off" } });
    await r.press(btn(r, "Eco"));
    expect(r.calls[1]).toMatchObject({ service: "set_preset_mode", data: { preset_mode: "eco" } });
    const noPreset = await setup({ config: m(), ents: entities({ preset_modes: undefined, attributes: { eco_mode: true } }) });
    await noPreset.press(btn(noPreset, "Eco"));
    expect(noPreset.calls[0]).toMatchObject({ domain: "better_thermostat", service: "set_eco_mode", data: { enable: false, entity_id: "climate.bt_living" } });
    expect(has(await setup({ config: m({ disable_eco: true }) }), "Eco")).toBe(false);
  });

  it("show_temperature_control adds a temperature control and a switch between the two", async () => {
    const r = await setup({ config: m({ show_temperature_control: true }) });
    expect(has(r, "Raise the target temperature")).toBe(true);
    await r.press(btn(r, "Raise the target temperature"));
    expect(r.calls[0]!.data.temperature).toBe(22.5);
    await r.press(btn(r, "HVAC modes"));
    expect(has(r, "Heat")).toBe(true);
  });

  it("collapsible_controls hides the controls while off; disable_all_buttons hides them", async () => {
    const off = entities({ hvac_mode: "off", hvac_action: "off" });
    expect(has(await setup({ config: m({ collapsible_controls: true }), ents: off }), "Heat")).toBe(false);
    expect(has(await setup({ config: m(), ents: off }), "Heat")).toBe(true);
    expect(has(await setup({ config: m({ disable_all_buttons: true }) }), "Heat")).toBe(false);
  });

  it("presets: shown with the buttons, disable_presets hides them", async () => {
    const r = await setup({ config: m() });
    await r.press(btn(r, "Presets"));
    await r.press(btn(r, "Boost"));
    expect(r.calls[0]).toMatchObject({ service: "set_preset_mode", data: { preset_mode: "boost" } });
    expect(has(await setup({ config: m({ disable_presets: true }) }), "Presets")).toBe(false);
  });

  it("name, icon, primary_info, secondary_info and icon_type", async () => {
    const r = await setup({ config: m({ name: "Lounge", icon: "mdi:radiator", primary_info: "state", secondary_info: "name" }) });
    expect(r.text().indexOf("Heating")).toBeLessThan(r.text().indexOf("Lounge"));
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:radiator")).toBe(true);
    const n = await setup({ config: m({ icon_type: "none" }) });
    expect(n.findAll("Icon").some((i) => i.props.size === 26)).toBe(false);
  });

  it("tap (toggle), hold (more-info) and double tap actions", async () => {
    const r = await setup({ config: m({ tap_action: { action: "toggle" }, double_tap_action: { action: "more-info" } }) });
    const surface = btn(r, "Living room");
    await r.press(surface);
    await r.longPress(surface);
    await r.doubleTap(surface);
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "toggle" });
    expect(r.actions.map((a) => a.action.action)).toEqual(["toggle", "more-info", "more-info"]);
    const none = await setup({ config: m({ tap_action: "none" }) });
    expect(btn(none, "Living room").props.onPress).toBeUndefined();
  });

  it("status badges and window / summer in the state text", async () => {
    const w = await setup({ config: m(), ents: entities({ attributes: { window_open: true } }) });
    expect(w.text()).toContain("(Window open)");
    const s = await setup({ config: m(), ents: entities({ attributes: { call_for_heat: false } }) });
    expect(s.text()).toContain("(Summer)");
    const bat = await setup({ config: m(), ents: entities({ attributes: { batteries: JSON.stringify({ trv: { battery: "on" } }) } }) });
    expect(bat.findAll("Icon").some((i) => i.props.name === "mdi:battery-alert")).toBe(true);
  });

  it("unavailable and a failed call", async () => {
    const u = await setup({ config: m(), ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("Unavailable");
    const r = await setup({ config: m(), serviceError: "EFAILED" });
    await r.press(btn(r, "Off"));
    await r.settle();
    expect(r.text()).toContain("The change was not accepted.");
  });
});

describe("helpers", () => {
  it("buttonModes puts off last and presets before it", () => {
    expect(buttonModes(["off", "heat", "cool"], true)).toEqual(["heat", "cool", "presets", "off"]);
    expect(buttonModes(["heat"], true)).toEqual(["presets", "heat"]);
    expect(buttonModes(["off", "heat"], false)).toEqual(["heat", "off"]);
  });
  it("parses the status attributes", () => {
    expect(lowBattery('{"a":{"battery":"4"},"b":{"battery":"80"}}', 10)).toBe("a");
    expect(lowBattery('{"a":{"battery":"off"}}', 10)).toBeUndefined();
    expect(lowBattery("nope", 10)).toBeUndefined();
    expect(errorEntity('[{"entity_id":"sensor.x"}]')).toBe("sensor.x");
    expect(errorEntity("[]")).toBeUndefined();
  });
});
