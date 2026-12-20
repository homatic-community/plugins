import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { calc, fillServiceData, ledMode, localPath, roundValue, splitCall, themeFor } from "../src/model.ts";
import { tr, strings } from "../src/strings.ts";
import { config, details, entities, full } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED" } = {}) =>
  render(Card, { manifest, config: o.config ?? full, entities: o.ents ?? entities(), serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const open = async (r: R, label: string) => { await r.press(btn(r, label)); };

describe("charger-card", () => {
  it("header: name - location, translated status and substatus", async () => {
    const r = await setup();
    expect(r.text()).toContain("Garage - Home");
    expect(r.text()).toContain("Charging");
    expect(r.text()).toContain("Pending schedule");
  });
  it("without details the state and the name option show", async () => {
    const r = await setup({ config: { ...config, name: "Garage charger" }, ents: entities({ state: "charging" }) });
    expect(r.text()).toContain("Garage charger");
    expect(r.text()).toContain("Charging");
  });
  it("statetext overrides the state; a leading underscore keeps it untranslated", async () => {
    const r = await setup({ config: { ...full, details: { ...details, statetext: { charging: "_Juice flowing" } } } });
    expect(r.text()).toContain("Juice flowing");
    const q = await setup({ config: { ...full, details: { ...details, statetext: { charging: "stop" } } } });
    expect(q.text()).toContain("Stop");
  });
  it("show_name, show_status, show_stats, show_toolbar, show_collapsibles", async () => {
    const r = await setup({ config: { ...full, show_name: false, show_status: false, show_stats: false, show_toolbar: false, show_collapsibles: false } });
    const t = r.text();
    expect(t).not.toContain("Garage - Home");
    expect(t).not.toContain("Charging");
    expect(t).not.toContain("Session energy");
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Pause")).toBe(false);
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Limits")).toBe(false);
  });
  it("info_left and info_right show value, unit and open more-info", async () => {
    const r = await setup();
    expect(r.text()).toContain("231.4 V");
    expect(r.text()).toContain("7.2 kW");
    await r.press(btn(r, "Voltage"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "sensor.garage_voltage" }]);
  });
  it("stats depend on the state; default is the fallback; calculated min; round and unit_show", async () => {
    const charging = await setup();
    const t = charging.text();
    expect(t).toContain("12.3 kWh");
    expect(t).toContain("7 kW");
    expect(t).toContain("16.0 A");
    expect(t).toContain("Used limit");
    const idle = await setup({ ents: entities({ state: "disconnected" }) });
    expect(idle.text()).toContain("12.3 kWh");
    expect(idle.text()).not.toContain("Used limit");
  });
  it("collapsible buttons open their group; each toggles on its own", async () => {
    const r = await setup();
    expect(r.text()).not.toContain("Cable locked");
    await open(r, "Config");
    expect(r.text()).toContain("Smart charging");
    await open(r, "Info");
    expect(r.text()).toContain("Session energy");
    expect(r.text()).toContain("12.35 kWh");
    await open(r, "Config");
    expect(r.text()).not.toContain("Update available");
  });
  it("group items: info opens more-info, service type calls its service", async () => {
    const r = await setup();
    await open(r, "Config");
    await r.press(btn(r, "Smart charging"));
    expect(r.calls).toEqual([{ domain: "switch", service: "toggle", data: {}, target: { entity_id: "switch.garage_smart_charging" } }]);
    await r.press(btn(r, "Update available"));
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "binary_sensor.garage_update_available" });
  });
  it("dropdown: the pick is sent with #SERVICEVAL# filled in; limits come from currentlimits or dropdownitems", async () => {
    const r = await setup();
    await open(r, "Limits");
    const pickers = r.findAll("Picker");
    expect(pickers).toHaveLength(2);
    expect(pickers[0]!.props.options.map((o: { value: string }) => o.value)).toEqual(["0", "6", "10", "16", "20", "25", "32"]);
    expect(pickers[1]!.props.options.map((o: { value: string }) => o.value)).toEqual(["6", "16", "32"]);
    expect(pickers[0]!.props.value).toBe("16");
    await r.pick(pickers[0]!, "20");
    expect(r.calls[0]).toEqual({ domain: "number", service: "set_value", data: { value: "20" }, target: { entity_id: "number.garage_charger_limit" } });
    await r.pick(r.findAll("Picker")[1]!, "6");
    expect(r.calls[1]).toMatchObject({ data: { value: "6" }, target: { entity_id: "sensor.garage_max_charger_limit" } });
  });
  it("default current limits when none are configured", async () => {
    const d = { ...details, currentlimits: undefined };
    const r = await setup({ config: { ...full, details: d } });
    await open(r, "Limits");
    expect(r.findAll("Picker")[0]!.props.options).toHaveLength(6);
  });
  it("toolbar: buttons by state, icon hass: prefix, conditional entity, calls with the entity target", async () => {
    const r = await setup();
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:pause")).toBe(true);
    await r.press(btn(r, "Pause"));
    expect(r.calls[0]).toEqual({ domain: "button", service: "press", data: {}, target: { entity_id: "button.garage_pause" } });
    await r.press(btn(r, "Update firmware"));
    expect(r.calls[1]).toMatchObject({ domain: "button", service: "press", target: { entity_id: "button.garage_update" } });
    const hiddenUpdate = await setup({ ents: entities({ update: false }) });
    expect(btn(hiddenUpdate, "Update firmware")).toBeUndefined();
    const waiting = await setup({ ents: entities({ state: "awaiting_start" }) });
    expect(btn(waiting, "Resume")).toBeDefined();
    expect(btn(waiting, "Pause")).toBeUndefined();
  });
  it("conditional_attribute and conditional_invert", async () => {
    const d = { ...details, info_right: [
      { entity_id: "sensor.garage_voltage", text: "voltage", conditional_entity: "binary_sensor.garage_update_available", conditional_invert: true },
      { entity_id: "sensor.garage_power", text: "power", conditional_entity: "binary_sensor.garage_online", conditional_attribute: "device_class" },
    ] };
    const r = await setup({ config: { ...full, details: d } });
    expect(r.text()).not.toContain("231.4");
    expect(r.text()).toContain("7.2");
  });
  it("calc functions", () => {
    expect(calc("max", ["1", "5"])).toBe(5);
    expect(calc("sum", ["1", "5"])).toBe(6);
    expect(calc("mean", ["2", "4"])).toBe(3);
    expect(calc("min", ["2", "4"])).toBe(2);
    expect(calc("nope", ["2"])).toBeUndefined();
  });
  it("helpers: rounding, service data, local path, led modes, themes", () => {
    expect(roundValue("3.14159", 2)).toBe("3.14");
    expect(roundValue("3.14159", true)).toBe("3.1");
    expect(roundValue("on", undefined)).toBe("on");
    expect(fillServiceData({ a: "#SERVICEVAL#", b: { c: "x#SERVICEVAL#" }, d: 1 }, 6)).toEqual({ a: "6", b: { c: "x6" }, d: 1 });
    expect(splitCall({ entity_id: "light.a", x: 1 }, ["z"])).toEqual({ data: { x: 1 }, ids: ["light.a"] });
    expect(splitCall({ target: { entity_id: ["a.b", "c.d"] } }, ["z"]).ids).toEqual(["a.b", "c.d"]);
    expect(splitCall(undefined, ["z"]).ids).toEqual(["z"]);
    expect(localPath("\\local\\img.png")).toBe("/local/img.png");
    expect(localPath("https://x/y.png")).toBeUndefined();
    expect([ledMode("disconnected"), ledMode("charging"), ledMode("error"), ledMode("completed"), ledMode("x")]).toEqual(["two", "flashing", "error", "all", "off"]);
    expect(themeFor("theme_transp_white").text).toBe("#ffffff");
    expect(tr(strings("en"), "some_unknown_key")).toBe("Some unknown key");
    expect(tr(strings("en"), "on", "states", false)).toBe("on");
  });
  it("calculated items with a missing entity show a dash", async () => {
    const d = { ...details, stats: { default: [{ entity_id: "calculated", text: "x", calc_function: "min", calc_entities: [{ entity_id: "sensor.nope" }] }] } };
    const r = await setup({ config: { ...full, details: d } });
    expect(r.text()).toContain("–");
  });
  it("LEDs follow the state and the smart charging switch; show_leds hides them", async () => {
    const ledPaths = (r: R) => r.findAll("Path").filter((p) => typeof p.props.fill === "string" && ["#ffffff", "#2196f3", "#f44336"].includes(p.props.fill as string));
    const charging = await setup();
    expect(ledPaths(charging)[0]!.props.fill).toBe("#ffffff");
    expect(charging.findAll("Path").some((p) => p.props.flowSpeed !== undefined)).toBe(true);
    const smart = await setup({ ents: entities({ smart: true, state: "completed" }) });
    expect(ledPaths(smart)[0]!.props.fill).toBe("#2196f3");
    const err = await setup({ ents: entities({ state: "error" }) });
    expect(ledPaths(err)[0]!.props.fill).toBe("#f44336");
    const off = await setup({ config: { ...full, show_leds: false } });
    expect(ledPaths(off)).toHaveLength(0);
  });
  it("chargerImage colours the body; customImage uses a /local file", async () => {
    const red = await setup({ config: { ...full, chargerImage: "Red" } });
    expect(red.findAll("Path").some((p) => p.props.fill === "#c62828")).toBe(true);
    const img = await setup({ config: { ...full, customImage: "\\local\\wallbox.png" } });
    expect(img.find("Image").props.path).toBe("/local/wallbox.png");
    const bad = await setup({ config: { ...full, customImage: "https://x.test/a.png" } });
    expect(bad.findAll("Image")).toHaveLength(0);
  });
  it("customCardTheme sets background and colours", async () => {
    expect((await setup()).find("VStack", (v) => v.props.background === "#03a9f4")).toBeDefined();
    const t = await setup({ config: { ...full, customCardTheme: "theme_transp_black" } });
    expect(t.findAll("VStack").some((v) => v.props.background === "#03a9f4")).toBe(false);
    expect(t.findAll("Text").some((x) => x.props.color === "#000000")).toBe(true);
    const l = await setup({ config: { ...full, customCardTheme: "theme_lightgrey_blue" } });
    expect(l.findAll("VStack").some((v) => v.props.background === "#d3d3d3")).toBe(true);
  });
  it("compact_view: small, no groups and no info_left", async () => {
    const r = await setup({ config: { ...full, compact_view: true } });
    expect(btn(r, "Limits")).toBeUndefined();
    expect(r.text()).not.toContain("Online");
    expect(r.text()).toContain("231.4 V");
    expect(r.text()).toContain("Charging");
  });
  it("localize: false keeps the raw texts", async () => {
    const r = await setup({ config: { ...full, localize: false } });
    expect(r.text()).toContain("charging");
    expect(r.text()).not.toContain("Charging");
  });
  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Töltés");
    expect(btn(r, "Korlátok")).toBeDefined();
  });
  it("a failed service call shows an inline error", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.press(btn(r, "Pause"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("a toolbar button without a valid service fails softly", async () => {
    const d = { ...details, toolbar_left: { default: [{ text: "stop", icon: "mdi:stop" }] } };
    const r = await setup({ config: { ...full, details: d } });
    await r.press(btn(r, "Stop"));
    expect(r.calls).toEqual([]);
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: missing entity, unknown entity, unavailable", async () => {
    expect((await setup({ config: { type: "custom:charger-card" } })).text()).toContain("entity is required");
    expect((await setup({ config: { ...config, entity: "sensor.none" } })).text()).toContain("not found");
    const u = await setup({ ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("unavailable");
  });
  it("group without items shows a hint", async () => {
    const r = await setup({ config: { ...full, details: { ...details, group3: [] } } });
    await open(r, "Config");
    expect(r.text()).toContain("No entities defined in group!");
  });
});
