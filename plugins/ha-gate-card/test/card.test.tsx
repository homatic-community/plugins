import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { gateState, openFraction } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, gates } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });
const e = (entity_id: string, state: string) => ({ entity_id, state, attributes: {}, last_changed: "", last_updated: "" });
const btn = (r: Awaited<ReturnType<typeof setup>>, label: string) => r.findAll("Pressable").find((p) => p.props.accessibilityLabel === label);

describe("model", () => {
  it("reads covers, locks, contacts and words", () => {
    expect(gateState(e("cover.x", "opening"))).toBe("opening");
    expect(gateState(e("lock.x", "locked"))).toBe("closed");
    expect(gateState(e("binary_sensor.x", "on"))).toBe("open");
    expect(gateState(e("input_select.x", "Fermé"))).toBe("closed");
    expect(gateState(e("input_select.x", "En cours d'ouverture"))).toBe("opening");
    expect(gateState(e("sensor.x", "Piéton"))).toBe("pedestrian");
    expect(gateState(e("sensor.x", "half"), { half: "partial" })).toBe("partial");
    expect(openFraction("opening", 30, true)).toBe(0.3);
    expect(openFraction("open", 30, false)).toBe(1);
  });
});

describe("ha-gate-card", () => {
  it("closed sliding gate: state, since, open with two-tap confirmation", async () => {
    const r = await setup({ entity: "cover.portail" }, gates());
    expect(r.text()).toContain("Gate");
    expect(r.text()).toContain("Closed");
    expect(r.text()).toContain("since");
    expect(btn(r, "Close")).toBeUndefined();
    await r.press(btn(r, "Open")!);
    expect(r.calls).toHaveLength(0);
    expect(r.text()).toContain("Tap again");
    await r.press(btn(r, "Open")!);
    expect(r.calls).toEqual([{ domain: "cover", service: "open_cover", data: {}, target: { entity_id: "cover.portail" } }]);
  });
  it("confirm false / open; stop while moving; position", async () => {
    const r = await setup({ entity: "cover.portail", confirm: false, show_stop: true, show_position: "moving", draw_position: true }, gates("opening", 40));
    expect(r.text()).toContain("Opening · 40%");
    await r.press(btn(r, "Stop")!);
    expect(r.calls[0]).toMatchObject({ domain: "cover", service: "stop_cover" });
    const o = await setup({ entity: "cover.portail", confirm: "open" }, gates("open", 100));
    await o.press(btn(o, "Close")!);
    expect(o.calls[0]).toMatchObject({ service: "close_cover" });
  });
  it("state entity words, impulse relay, pedestrian and light", async () => {
    const r = await setup({ entity: "switch.gate_relay", state_entity: "input_select.portail_etat", gate_type: "swing", name: "Portail", pedestrian_entity: "button.gate_pedestrian", light_entity: "light.gate_spot", confirm: false }, gates(), "hu");
    expect(r.text()).toContain("Portail");
    expect(r.text()).toContain("Zárva");
    await r.press(btn(r, "Nyitás")!);
    await r.press(btn(r, "Gyalogos")!);
    await r.press(btn(r, "Fény")!);
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["switch.turn_on", "button.press", "light.toggle"]);
  });
  it("garage open, door lock, contact-only display", async () => {
    const g = await setup({ entity: "cover.garage", gate_type: "garage" }, gates("open", 100));
    expect(g.text()).toContain("Open");
    expect(btn(g, "Open")).toBeUndefined();
    const l = await setup({ entity: "lock.front_door", gate_type: "door", contact_entity: "binary_sensor.front_door_contact", confirm: false }, gates());
    await l.press(btn(l, "Open")!);
    expect(l.calls[0]).toMatchObject({ domain: "lock", service: "unlock" });
    const c = await setup({ state_entity: "binary_sensor.gate_contact" }, gates("open"));
    expect(c.text()).toContain("Open");
    expect(c.findAll("Pressable").filter((p) => p.props.accessibilityLabel)).toHaveLength(0);
  });
  it("lock with an open door withdraws commands and shows bolt out", async () => {
    const env = { ...gates(), "binary_sensor.front_door_contact": { state: "on", attributes: {} } };
    const r = await setup({ entity: "lock.front_door", gate_type: "door", contact_entity: "binary_sensor.front_door_contact" }, env);
    expect(r.text()).toContain("bolt out");
    expect(btn(r, "Open")).toBeUndefined();
  });
  it("card_tap, compact, battery, missing entity", async () => {
    const r = await setup({ entity: "cover.portail", card_tap: true, confirm: false, battery_entity: "sensor.gate_battery" }, gates());
    expect(r.text()).toContain("76%");
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.calls[0]).toMatchObject({ service: "open_cover" });
    const c = await setup({ entity: "cover.portail", compact: true }, gates());
    expect(c.findAll("ZStack")).toHaveLength(0);
    expect((await setup({}, {})).text()).toContain("entity");
  });
});
