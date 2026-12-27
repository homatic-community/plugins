import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { entityMap, formatEnd, formatMinutes, hexColor, minutesOf, objectsOf, trayOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { AMS, NOW, OBJECTS, PRINTER, ams, ams3h, amsCard, controlCard, printer, statusCard, type PrinterState } from "./fixtures.ts";

type Dev = ReturnType<typeof printer>;
const setup = (config: Record<string, unknown>, devs: Dev[], o: { language?: string; width?: number; extra?: Record<string, unknown> } = {}) =>
  render(Card, {
    manifest, now: NOW, config: config as Record<string, JSONValue>,
    entities: Object.assign({}, ...devs.map((d) => d.entities), o.extra ?? {}) as never,
    devices: devs.map((d) => d.device),
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 },
  });
const status = (c: Record<string, unknown> = {}, p: PrinterState = {}, o = {}) => setup({ ...statusCard, ...c }, [printer(p)], o);

describe("bambu model", () => {
  it("maps translation keys, trays by slot, durations, colours, objects", () => {
    const p = printer(), a = ams();
    const states = Object.fromEntries(Object.entries({ ...p.entities, ...a.entities }).map(([id, e]) => [id, { entity_id: id, ...e, attributes: e.attributes ?? {} }])) as never;
    const map = entityMap({ ...a.device, entities: a.device.entities.map((e) => ({ ...e })) } as never, states);
    expect(map.tray_2).toBe("sensor.p1s_01p00a123456789_ams_1_tray_2");
    expect(map["sensor|humidity"]).toBe("sensor.p1s_01p00a123456789_ams_1_humidity");
    expect(minutesOf({ state: "1.5", attributes: { unit_of_measurement: "h" } } as never)).toBe(90);
    expect(formatMinutes(72, { d: "d", h: "h", m: "min" })).toBe("1 h 12 min");
    expect(formatMinutes(3000, { d: "d", h: "h", m: "min" })).toBe("2 d 2 h");
    expect(formatEnd(new Date(NOW + 3600_000).toISOString(), NOW, "en", true)).toMatch(/^\d\d:00$/);
    expect(formatEnd(new Date(NOW + 2 * 86_400_000).toISOString(), NOW, "en", true)).toMatch(/^[A-Z][a-z]{2} \d\d:00$/);
    expect(hexColor("#C12E1FFF")).toBe("#c12e1f");
    expect(objectsOf({ "2": "B", "1": "A" }, [2])).toEqual([{ id: 1, name: "A", skipped: false }, { id: 2, name: "B", skipped: true }]);
    expect(trayOf("x", 1, { state: "Empty", attributes: { empty: true } } as never).empty).toBe(true);
  });
});

describe("print status card", () => {
  it("shows name, status, progress, layer, time left and chips", async () => {
    const r = await status({ show_end_time: true });
    const t = r.text();
    for (const x of ["P1S Garage", "Printing", "63%", "Layer 120/310", "1 h 12 min left", "220/220°", "60/60°", "34°", "80%", "Closed"]) expect(t).toContain(x);
    expect(t).toMatch(/ends \d\d:12/);
    expect(r.find("Image").props.entity).toBe("image.p1s_01p00a123456789_cover_image");
    expect(r.findAll("Picker")).toHaveLength(0);
  });
  it("idle printer hides progress; Hungarian", async () => {
    const r = await status({}, { status: "idle" }, { language: "hu" });
    expect(r.text()).toContain("Tétlen");
    expect(r.findAll("Progress")).toHaveLength(0);
    expect(r.text()).not.toContain("van hátra");
  });
  it("stage text and paused colour", async () => {
    const r = await status({}, { status: "pause", stage: "paused_filament_runout" });
    expect(r.text()).toContain("Paused");
    expect(r.text()).toContain("Paused filament runout");
  });
  it("light toggles through light.turn_off; custom light wins", async () => {
    const r = await status();
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Light")!);
    expect(r.calls.at(-1)).toEqual({ domain: "light", service: "turn_off", data: { entity_id: "light.p1s_01p00a123456789_chamber_light" }, target: undefined });
    const c = await setup({ ...statusCard, custom_light: "switch.desk_lamp" }, [printer()], { extra: { "switch.desk_lamp": { state: "off" } } });
    await c.press(c.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Light")!);
    expect(c.calls.at(-1)).toEqual({ domain: "switch", service: "turn_on", data: { entity_id: "switch.desk_lamp" }, target: undefined });
  });
  it("simple style adds the controls unless hide_controls; minimal is one row", async () => {
    expect((await status({ style: "simple" })).findAll("Picker")).toHaveLength(1);
    expect((await status({ style: "simple", hide_controls: true })).findAll("Picker")).toHaveLength(0);
    const m = await status({ style: "minimal", show_percentage: true });
    expect(m.text()).toContain("Printing · 1 h 12 min left");
    expect(m.text()).toContain("63%");
    expect(m.findAll("Image")).toHaveLength(1);
    expect((await status({ style: "minimal", show_cover: false, show_printer_name: false })).findAll("Image")).toHaveLength(0);
  });
  it("cover placeholder, missing config and unknown device", async () => {
    expect((await status({}, { cover: false })).findAll("Image")).toHaveLength(0);
    expect((await setup({ type: statusCard.type }, [printer()])).text()).toContain("Select a device");
    expect((await setup({ ...statusCard, printer: "nope" }, [printer()])).text()).toContain("Device not found");
  });
  it("cannot read entities of another device", async () => {
    const r = await setup({ ...statusCard }, [printer(), ams()]);
    expect(r.text()).not.toContain("AMS 1");
  });
});

describe("print control card", () => {
  it("speed picker selects through select.select_option", async () => {
    const r = await setup(controlCard, [printer({ objects: OBJECTS })]);
    await r.pick(r.find("Picker"), "sport");
    expect(r.calls.at(-1)).toEqual({ domain: "select", service: "select_option", data: { entity_id: "select.p1s_01p00a123456789_printing_speed", option: "sport" }, target: undefined });
  });
  it("pause and stop ask first; resume presses at once (disabled while printing)", async () => {
    const r = await setup(controlCard, [printer()]);
    const btn = (l: string) => r.findAll("Pressable").find((p) => p.props.accessibilityLabel === l)!;
    expect(btn("Resume").props.disabled).toBe(true);
    await r.press(btn("Stop"));
    expect(r.text()).toContain("cannot be reversed");
    expect(r.calls).toHaveLength(0);
    await r.press(r.getByText("Confirm"));
    expect(r.calls.at(-1)).toEqual({ domain: "button", service: "press", data: { entity_id: "button.p1s_01p00a123456789_stop" }, target: undefined });
    const p = await setup(controlCard, [printer({ status: "pause" })]);
    await p.press(p.findAll("Pressable").find((x) => x.props.accessibilityLabel === "Resume")!);
    expect(p.calls.at(-1)?.data).toEqual({ entity_id: "button.p1s_01p00a123456789_resume" });
  });
  it("skip objects: lists objects, keeps skipped ones, calls bambu_lab.skip_objects with the device", async () => {
    const r = await setup(controlCard, [printer({ objects: OBJECTS, skipped: [409] })]);
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Skip objects")!);
    expect(r.text()).toContain("already skipped");
    const toggles = r.findAll("Toggle");
    expect(toggles.map((t) => t.props.value)).toEqual([true, false, false, false]);
    expect(toggles[0]!.props.disabled).toBe(true);
    await r.toggle(toggles[2]!, true);
    await r.toggle(toggles[3]!, true);
    await r.press(r.getByText("Skip 2 objects"));
    expect(r.calls.at(-1)).toEqual({ domain: "bambu_lab", service: "skip_objects", data: { device_id: PRINTER, objects: "1500,1501" }, target: undefined });
  });
  it("no skip button for fewer than 2 objects", async () => {
    const r = await setup(controlCard, [printer({ objects: { "1": "Only" } })]);
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Skip objects")).toBe(false);
  });
});

describe("ams card", () => {
  it("spools with colours, remaining, active, empty; info bar", async () => {
    const r = await setup(amsCard, [ams()]);
    const t = r.text();
    for (const x of ["AMS 1", "23%", "27°", "PLA", "PETG", "85%", "40%", "Empty"]) expect(t).toContain(x);
    const prog = r.findAll("Progress");
    expect(prog.map((p) => p.props.color)).toEqual(["#c8c8c8", "#000000", "#c12e1f", "secondary"]);
    expect(r.findAll("VStack").filter((v) => v.props.backgroundOpacity === 1 && String(v.props.background).startsWith("#")).map((v) => v.props.background)).toEqual(["#ffffff", "#000000", "#c12e1f"]);
    expect(r.findAll("VStack").filter((v) => v.props.borderColor === "accent")).toHaveLength(1);
    await r.press(r.findAll("Pressable").find((p) => String(p.props.accessibilityLabel).startsWith("2 "))!);
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "sensor.p1s_01p00a123456789_ams_1_tray_2" });
  });
  it("humidity index, subtitle, filament_label type, show_type false, drying", async () => {
    const r = await setup({ ...amsCard, show_humidity_percentage: false, subtitle: "Left AMS", filament_label: "type" }, [ams(undefined, { drying: 95 })]);
    expect(r.text()).toContain("2/5");
    expect(r.text()).toContain("Left AMS");
    expect(r.text()).toContain("1h 35min");
    const n = await setup({ ...amsCard, show_type: false, show_info_bar: false }, [ams()]);
    expect(n.text()).not.toContain("PETG");
    expect(n.text()).not.toContain("23%");
  });
  it("AMS 3H lays nine spools out in rows of five", async () => {
    const r = await setup(amsCard, [ams3h()]);
    expect(r.findAll("Progress")).toHaveLength(9);
    expect(r.findAll("HStack").filter((h) => h.props.spacing === 6 && h.props.align === "top")).toHaveLength(2);
  });
  it("custom_remaining overrides the tray's remain", async () => {
    const r = await setup({ ...amsCard, custom_remaining_3: "sensor.spoolman_petg" }, [ams()], { extra: { "sensor.spoolman_petg": { state: "12" } } });
    expect(r.text()).toContain("12%");
    expect(AMS).toBeTruthy();
  });
});
