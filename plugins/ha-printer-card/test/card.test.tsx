import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { classify, inkColor, printerState } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, epson, epsonCfg, printer } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });
const e = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: "", last_updated: "" });

describe("model", () => {
  it("maps printer states", () => {
    expect(printerState(e("sensor.p", "idle"))).toBe("idle");
    expect(printerState(e("sensor.p", "Toner Low"))).toBe("warning");
    expect(printerState(e("sensor.p", "Paper jam"))).toBe("stopped");
    expect(printerState(e("sensor.p", "inPowerSave"))).toBe("sleep");
    expect(printerState(e("sensor.p", "unavailable"))).toBe("offline");
    expect(printerState(e("sensor.p", "x"), { x: "printing" })).toBe("printing");
  });
  it("classifies sensors and colours", () => {
    expect(classify(e("sensor.p_black_toner", "50", { unit_of_measurement: "%" }))).toBe("supply");
    expect(classify(e("sensor.p_drum_unit", "50", { unit_of_measurement: "%" }))).toBe("part");
    expect(classify(e("sensor.p_page_counter", "100"))).toBe("counter");
    expect(inkColor("Light Cyan")).toBe("#7fd8f7");
    expect(inkColor("x", "#123456")).toBe("#123456");
  });
});

describe("ha-printer-card", () => {
  it("discovers cartridges, parts and counters by prefix", async () => {
    const r = await setup({ entity: "sensor.hp_m277" }, printer());
    const t = r.text();
    expect(t).toContain("HP M277");
    expect(t).toContain("Ready");
    expect(t).toContain("64%");
    expect(t).toContain("Black cartridge");
    expect(t).toContain("Imaging drum");
    expect(t).toContain("18,342");
    expect(t).toContain("6,210 colour");
    expect(t).toContain("Scan");
    expect(r.findAll("VStack").some((v) => v.props.background === "#00aeef")).toBe(true);
  });
  it("printing from the socket's watts, message, socket and buttons", async () => {
    const cfg = { entity: "sensor.hp_m277", plug_entity: "switch.printer_socket", power_entity: "sensor.printer_socket_power", printing_watts: 60, print_entity: "script.print_test_page", refresh_entity: "button.printer_refresh" };
    const r = await setup(cfg, printer("idle", undefined, { "sensor.printer_socket_power": { state: "420", attributes: { unit_of_measurement: "W" } } }));
    expect(r.text()).toContain("Printing");
    expect(r.text()).toContain("420 W");
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Test print")!);
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Refresh")!);
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Power")!);
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["script.turn_on", "button.press", "switch.toggle"]);
    expect((await setup(cfg, printer("offline"))).text()).toContain("Offline");
  });
  it("paper tray, low alert with inside cartridges, Hungarian", async () => {
    const r = await setup({ entity: "sensor.hp_m277", paper_entity: "binary_sensor.printer_tray_1", cartridge_style: "inside" }, printer(), "hu");
    expect(r.text()).toContain("Kifogyott");
    expect(r.text()).toContain("Figyelmet igényel");
    expect(r.text()).toContain("Fogyóban: Cyan cartridge");
  });
  it("named cartridges, waste fill, order by level, bars, hide counters", async () => {
    const r = await setup({ ...epsonCfg, cartridge_order: "level", cartridge_style: "bars" }, epson());
    const t = r.text();
    expect(t.indexOf("Cyan")).toBeLessThan(t.indexOf("Black"));
    expect(r.findAll("Progress")).toHaveLength(5);
    const h = await setup({ entity: "sensor.hp_m277", hide_counters: ["scan"], extra_entities: [{ entity: "sensor.hp_m277_uptime", name: "Uptime" }] }, printer());
    expect(h.text()).not.toContain("Scan");
    expect(h.text()).toContain("1,240 h");
  });
  it("compact layouts and missing entity", async () => {
    const c = await setup({ entity: "sensor.hp_m277", compact: true }, printer());
    expect(c.findAll("ZStack").filter((z) => z.props.width === 190)).toHaveLength(0);
    expect(c.findAll("Progress").length).toBe(5);
    expect((await setup({ entity: "sensor.hp_m277", compact: "side" }, printer())).findAll("Path").length).toBeGreaterThan(3);
    expect((await setup({}, {})).text()).toContain("entity");
  });
});
