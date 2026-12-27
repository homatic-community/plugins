import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { canonOf, cleanProgram, remainingSeconds } from "../src/model.ts";
import { detectType } from "../src/types.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, fridge, others, plug, washer, washerCfg } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, o: { language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } });
const e = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: "", last_updated: "" });

describe("model", () => {
  it("detects the type by the longest keyword, then the domain", () => {
    expect(detectType("auto", "sensor.bosch_dishwasher_state", "")).toBe("dishwasher");
    expect(detectType(undefined, "switch.hair_dryer_plug", "")).toBe("hair_dryer");
    expect(detectType(undefined, "sensor.x", "Mosógép állapot")).toBe("washer");
    expect(detectType(undefined, "switch.space_heater", "")).toBe("space_heater");
    expect(detectType(undefined, "climate.living", "")).toBe("thermostat");
    expect(detectType("oven", "sensor.washer", "")).toBe("oven");
  });
  it("normalises states of several integrations", () => {
    const c = (state: string, id = "sensor.x", attrs = {}) => canonOf(e(id, state, attrs), undefined);
    expect(c("BSH.Common.EnumType.OperationState.Run").canon).toBe("running");
    expect(c("BSH.Common.EnumType.OperationState.Finished").canon).toBe("done");
    expect(c("BSH.Common.EnumType.OperationState.Ready").canon).toBe("idle");
    expect(c("cycle_spinning")).toEqual({ canon: "running", step: "spinning" });
    expect(c("rinsing")).toEqual({ canon: "running", step: "rinsing" });
    expect(c("delayed_start").canon).toBe("delayed");
    expect(c("heat", "climate.x", { hvac_action: "heating" }).canon).toBe("heating");
    expect(c("docked", "vacuum.x").canon).toBe("docked");
    expect(canonOf(e("sensor.x", "7"), { 7: "spinning" })).toEqual({ canon: "running", step: "spinning" });
    expect(canonOf(e("sensor.x", "weird"), { "*": "idle" }).canon).toBe("idle");
  });
  it("reads remaining time and programs", () => {
    expect(remainingSeconds(e("sensor.r", "72", { unit_of_measurement: "min" }), "auto", 0)).toBe(4320);
    expect(remainingSeconds(e("sensor.r", "1:02:03"), undefined, 0)).toBe(3723);
    expect(remainingSeconds(e("sensor.r", "90"), "seconds", 0)).toBe(90);
    expect(remainingSeconds(e("sensor.r", "1970-01-01T00:10:00Z", { device_class: "timestamp" }), undefined, 0)).toBe(600);
    expect(cleanProgram("LaundryCare.Washer.Program.Auto40")).toBe("Auto 40");
    expect(cleanProgram("Rapid20Min")).toBe("Rapid 20 Min");
    expect(cleanProgram("cotton_eco")).toBe("Cotton eco");
  });
});

describe("ha-appliance-card", () => {
  it("shows a running washer: state, program, time left, door, generic line, progress", async () => {
    const r = await setup(washerCfg, washer());
    const t = r.text();
    expect(t).toContain("Washer");
    expect(t).toContain("Running");
    expect(t).toContain("Cotton 40");
    expect(t).toContain("1h 12m");
    expect(t).toContain("Closed");
    expect(t).toContain("1,200 rpm");
    const p = r.find("Progress").props.value as number;
    expect(p).toBeGreaterThan(0.3);
    expect(p).toBeLessThan(0.4);
    expect(r.findAll("Path").some((x) => x.props.flowSpeed)).toBe(true);
  });
  it("shows only the controls that can act and presses buttons", async () => {
    const r = await setup(washerCfg, washer());
    expect(r.text()).toContain("Pause");
    expect(r.text()).toContain("Stop");
    expect(r.text()).not.toContain("Start");
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Pause")!);
    expect(r.calls).toEqual([{ domain: "button", service: "press", data: {}, target: { entity_id: "button.washer_pause" } }]);
    const idle = await setup(washerCfg, washer("BSH.Common.EnumType.OperationState.Ready"));
    expect(idle.text()).toContain("Start");
    expect(idle.text()).toContain("1h 12m");
    expect(idle.text()).not.toContain("ends");
    expect(idle.text()).not.toContain("Pause");
    const all = await setup({ ...washerCfg, controls_always: true }, washer("BSH.Common.EnumType.OperationState.Ready"));
    expect(all.findAll("Pressable").filter((p) => ["Start", "Pause", "Resume", "Stop"].includes(String(p.props.accessibilityLabel)))).toHaveLength(4);
  });
  it("controls_activation confirm asks for a second tap; hold acts on a long press", async () => {
    const r = await setup({ ...washerCfg, controls_activation: "confirm" }, washer());
    const stop = () => r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Stop")!;
    await r.press(stop());
    expect(r.calls).toHaveLength(0);
    expect(r.text()).toContain("Tap again");
    await r.press(stop());
    expect(r.calls.map((c) => c.target)).toEqual([{ entity_id: "button.washer_stop" }]);
    const h = await setup({ ...washerCfg, controls_activation: "hold" }, washer());
    const stopH = h.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Stop")!;
    await h.press(stopH);
    expect(h.calls).toHaveLength(0);
    await h.longPress(stopH);
    expect(h.calls).toHaveLength(1);
  });
  it("raises alerts, paused / finished states and Hungarian", async () => {
    const r = await setup(washerCfg, washer("BSH.Common.EnumType.OperationState.Pause", { "binary_sensor.washer_i_dos_1_fill_level_poor": { state: "on", attributes: {} } }), { language: "hu" });
    expect(r.text()).toContain("Szünetel");
    expect(r.text()).toContain("i-Dos 1 low");
    expect(r.text()).toContain("Folytatás");
    const done = await setup({ ...washerCfg, done_alert: true }, washer("BSH.Common.EnumType.OperationState.Finished"));
    expect(done.text()).toContain("Finished");
    expect(done.find("Progress").props.value).toBe(1);
    expect(done.findAll("Icon").some((i) => i.props.name === "mdi:check-circle")).toBe(true);
  });
  it("reads a washer from its smart plug: off, washing, spinning, heating, finished", async () => {
    const cfg = { appliance_type: "washer", state_entity: "switch.washer_plug", power_entity: "sensor.washer_plug_power", toggle_entity: "switch.washer_plug" };
    expect((await setup(cfg, plug(0, "off"))).text()).toContain("Off");
    expect((await setup(cfg, plug(1.2))).text()).toContain("Standby");
    expect((await setup(cfg, plug(80))).text()).toContain("Washing");
    expect((await setup(cfg, plug(450))).text()).toContain("Spinning");
    const r = await setup(cfg, plug(2100));
    expect(r.text()).toContain("Heating");
    await r.setEntity("sensor.washer_plug_power", { state: "1", attributes: { unit_of_measurement: "W" } });
    expect(r.text()).toContain("Finished");
  });
  it("energy and cost lines, lines_order and hidden_lines", async () => {
    const cfg = { appliance_type: "washer", state_entity: "switch.washer_plug", power_entity: "sensor.washer_plug_power", energy_entity: "sensor.washer_plug_energy", energy_price: "input_number.electricity_price", lines_order: ["cost"], hidden_lines: ["power"] };
    const r = await setup(cfg, plug(80));
    const t = r.text();
    expect(t).toContain("3.10 EUR");
    expect(t).not.toContain("80 W");
    expect(t.indexOf("Cost")).toBeLessThan(t.indexOf("Energy"));
  });
  it("delayed start, preheating oven with temperatures, climate, robot, printer alert", async () => {
    const d = await setup({ state_entity: "sensor.dishwasher_status", delay_entity: "sensor.dishwasher_start_in" }, others());
    expect(d.text()).toContain("Delayed start");
    expect(d.text()).toContain("1h 35m");
    const o = await setup({ state_entity: "sensor.oven_state", current_temperature_entity: "sensor.oven_current_temperature", target_temperature_entity: "number.oven_setpoint" }, others());
    expect(o.text()).toContain("Preheating");
    expect(o.text()).toContain("142 / 200 °C");
    expect((await setup({ state_entity: "climate.living_room" }, others())).text()).toContain("Heating");
    const v = await setup({ state_entity: "vacuum.roborock", battery_entity: "sensor.roborock_battery" }, others());
    expect(v.text()).toContain("Cleaning");
    expect(v.text()).toContain("64%");
    const p = await setup({ appliance_type: "printer_3d", state_entity: "sensor.printer_state", alerts_entities: ["sensor.printer_print_error"] }, others());
    expect(p.text()).toContain("Error");
    expect(p.text()).toContain("Filament runout");
  });
  it("info and corner entities, compact modes, tap actions", async () => {
    const cfg = { appliance_type: "fridge", name: "Fridge", state_entity: "sensor.fridge_temperature", fridge_temperature_entity: "sensor.fridge_temperature", freezer_temperature_entity: "sensor.freezer_temperature", door_entity: "binary_sensor.fridge_door", corner_entities: ["switch.fridge_super_cool"], info_entities: [{ entity: "switch.fridge_super_cool", label: "Super cool" }] };
    const r = await setup(cfg, fridge());
    expect(r.text()).toContain("-18.5 °C");
    expect(r.text()).not.toContain("Idle");
    expect(r.text()).toContain("Open");
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Super cool")!);
    expect(r.calls).toEqual([{ domain: "switch", service: "toggle", data: {}, target: { entity_id: "switch.fridge_super_cool" } }]);
    const hide = await setup({ ...washerCfg, compact: true }, washer());
    expect(hide.findAll("ZStack")).toHaveLength(0);
    const side = await setup({ ...washerCfg, compact: "side" }, washer());
    expect(side.find("ZStack").props.width).toBe(72);
    const tap = await setup({ ...washerCfg, tap_action: { action: "navigate", navigation_path: "/lovelace/laundry" } }, washer());
    await tap.press(tap.findAll("Pressable")[0]!);
    expect(tap.actions[0]!.action).toEqual({ action: "navigate", navigation_path: "/lovelace/laundry" });
  });
  it("explains a missing state entity and survives unavailable entities", async () => {
    expect((await setup({}, {})).text()).toContain("state_entity");
    const r = await setup(washerCfg, {});
    expect(r.text()).toContain("Unavailable");
  });
});
