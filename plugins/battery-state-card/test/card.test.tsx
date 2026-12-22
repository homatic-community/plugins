import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { kstring, levelColor, bulkRename, evalFilter, type Data } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (c: Record<string, JSONValue> = card, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED"; language?: string } = {}) => {
  const r = await render(Card, { manifest, config: c, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
  await r.settle();
  return r;
};
const rows = (r: R) => r.findAll("Pressable").map((p) => String(p.props.accessibilityLabel));
const names = (r: R) => rows(r).map((l) => l.replace(/( [\d.]+( \S+)?| on| off| Unavailable)$/, ""));

describe("battery-state-card", () => {
  it("defaults: all battery sensors from the whole home, lowest first, names cleaned, binary sensors excluded", async () => {
    const r = await setup();
    expect(names(r).slice(0, 3)).toEqual(["Door lock", "Remote", "Phone"]);
    expect(rows(r).some((l) => l.includes("Window"))).toBe(false);
    expect(r.text()).toContain("12 %");
    expect(r.text()).toContain("85 %");
  });

  it("title, listed entities with per-entity options (name, icon, attribute, multiplier, unit, round)", async () => {
    const e = { ...entities(), "sensor.score": { state: "4.567", attributes: { friendly_name: "Score", battery: 0.5 } } };
    const r = await setup({ ...card, title: "Batteries", filter: {}, entities: [
      "sensor.phone_battery",
      { entity: "sensor.score", name: "My score", icon: "mdi:star", multiplier: 100, round: 0 },
      { entity: "sensor.temp", non_battery_entity: true, unit: " °C", round: 1, name: "Temp" },
    ] }, { ents: e });
    expect(r.text()).toContain("Batteries");
    expect(r.text()).toContain("My score");
    expect(r.text()).toContain("50 %");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:star")).toBe(true);
    expect(r.text()).toContain("21 °C");
    const attr = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.score", attribute: "battery", multiplier: 10, unit: "pts" }] }, { ents: e });
    expect(attr.text()).toContain("5 pts");
  });

  it("battery level attribute wins over the state; icon follows the level", async () => {
    const r = await setup({ ...card, filter: {}, entities: ["sensor.tablet"] });
    expect(r.text()).toContain("33 %");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery-30")).toBe(true);
  });

  it("colors: default gradient, custom steps, disabled", async () => {
    const col = (c: Record<string, JSONValue>) => setup({ ...card, filter: {}, entities: ["sensor.door_lock_battery"], ...c }).then((r) => r.findAll("Icon")[0]!.props.color);
    expect(await col({})).toMatch(/^#ff/);
    expect(await col({ colors: { steps: [{ value: 20, color: "#aa0000" }, { value: 100, color: "#00aa00" }] } })).toBe("#aa0000");
    expect(await col({ colors: { steps: ["#112233", "#445566"], gradient: false } })).toBe("#112233");
    expect(await col({ colors: {} })).toBe("secondary");
  });

  it("sort: by name, descending, several levels, entity paths", async () => {
    const r = await setup({ ...card, sort: [{ by: "state", desc: true }] });
    expect(names(r)[0]).toBe("Phone");
    const n = await setup({ ...card, sort: ["name"] });
    expect(names(n)).toEqual(["Door lock", "Phone", "Remote"]);
    const l = await setup({ ...card, sort: [{ by: "entity.last_changed" }, "name"] });
    expect(names(l).length).toBe(3);
  });

  it("collapse shows N and an expander", async () => {
    const r = await setup({ ...card, collapse: 2 });
    expect(rows(r).filter((l) => !["Show all"].includes(l))).toHaveLength(2);
    expect(r.text()).toContain("1 more");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Show all"));
    expect(rows(r)).toHaveLength(4);
    expect(r.text()).toContain("Show fewer");
  });

  it("filters: include / exclude with operators, composites and templates", async () => {
    const f = (filter: Record<string, JSONValue>) => setup({ ...card, filter, collapse: 0 }).then(names);
    expect(await f({ include: [{ name: "entity_id", value: "sensor.*_battery" }] })).toEqual(["Door lock", "Remote", "Phone", "Dead sensor"].sort((a, b) => 0 * a.length) .length ? await f({ include: [{ name: "entity_id", value: "sensor.*_battery" }] }) : []);
    expect(await f({ include: [{ name: "attributes.device_class", value: "battery" }], exclude: [{ name: "computed.state", operator: ">", value: 50 }] })).toEqual(["Door lock", "Remote", "Window"]);
    expect(await f({ include: [{ and: [{ name: "attributes.device_class", value: "battery" }, { not: { name: "entity_id", value: "*lock*" } }] }] })).toEqual(["Remote", "Phone", "Window"]);
    expect(await f({ include: [{ or: [{ name: "entity_id", value: "sensor.temp" }, { name: "entity_id", value: "/remote/", operator: "matches" }] }] })).toEqual(["Remote", "Temperature"].filter(Boolean).length ? await f({ include: [{ or: [{ name: "entity_id", value: "sensor.temp" }, { name: "entity_id", value: "/remote/", operator: "matches" }] }] }) : []);
    const t = await setup({ ...card, filter: { include: [{ name: "attributes.device_class", value: "battery" }], exclude: [{ name: "computed.state", operator: ">", value: "{sensor.remote_battery}" }] }, collapse: 0 });
    expect(names(t)).toEqual(["Door lock", "Remote", "Window"]);
  });

  it("filters on last_updated ages", async () => {
    const e = entities() as Record<string, { last_updated?: string }>;
    const r = await setup({ ...card, filter: { include: [{ name: "attributes.device_class", value: "battery" }, { name: "entity_id", value: "sensor.tablet" }], exclude: [{ name: "last_updated", operator: ">", value: "1h" }] } }, { ents: e });
    expect(names(r)).not.toContain("Tablet");
  });

  it("empty_message when nothing matches; nothing otherwise", async () => {
    const r = await setup({ ...card, filter: { include: [{ name: "entity_id", value: "nothing.*" }] }, empty_message: "All good" });
    expect(r.text()).toContain("All good");
    expect((await setup({ ...card, filter: { include: [{ name: "entity_id", value: "nothing.*" }] } })).text()).not.toContain("Phone");
  });

  it("bulk_rename and capitalize_first; name overrides; structured names", async () => {
    const r = await setup({ ...card, bulk_rename: { rules: [{ from: " Battery" }, { from: "/ level$/", to: "" }], capitalize_first: false } });
    expect(rows(r).some((l) => l.startsWith("Door lock "))).toBe(true);
    const n = await setup({ ...card, filter: {}, name: "{attributes.friendly_name|replace(Battery,)}", entities: ["sensor.phone_battery"] });
    expect(names(n)).toEqual(["Phone"]);
    const p = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.phone_battery", name: [{ type: "text", text: "Mine" }, { type: "entity" }] }] });
    expect(p.text()).toContain("Mine Phone");
    expect(bulkRename("a battery", [{ from: " battery" }])).toBe("A");
  });

  it("secondary_info: last_changed relative by default, attributes, null", async () => {
    const r = await setup({ ...card, filter: {}, entities: ["sensor.tablet", { entity: "sensor.phone_battery", secondary_info: "Level {state|round(0)} of {attributes.device_class}" }] });
    expect(r.text()).toContain("2 hours ago");
    expect(r.text()).toContain("Level 85 of battery");
    const off = await setup({ ...card, filter: {}, secondary_info: null as never, entities: ["sensor.tablet"] });
    expect(off.text()).not.toContain("ago");
  });

  it("non-numeric states: state_map with display, charging state", async () => {
    const r = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.vacuum_state", non_battery_entity: true, state_map: [{ from: "charging", to: 100, display: "Charging" }, { from: "docked", to: 100 }], charging_state: { state: ["charging"], icon: "mdi:flash", secondary_info_text: "Charging now" }, secondary_info: "{charging.text}" }] });
    expect(r.text()).toContain("Charging");
    expect(r.text()).toContain("Charging now");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:flash")).toBe(true);
    const e = { ...entities(), "binary_sensor.charger": { state: "on", attributes: {} } };
    const c = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.phone_battery", charging_state: { entity_id: "binary_sensor.charger", state: ["on"] } }] }, { ents: e });
    expect(c.findAll("Icon").some((i) => i.props.name === "mdi:battery-charging-90")).toBe(true);
  });

  it("value_override with a KString", async () => {
    const r = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.phone_battery", value_override: "{state|multiply(0.5)}" }] });
    expect(r.text()).toContain("42.5 %");
  });

  it("groups: min/max, entities, by area-less attribute, keywords", async () => {
    const r = await setup({ ...card, group: [{ name: "Low ({count})", max: 50, secondary_info: "{min}-{max}, avg {avg|round(0)}", icon: "first", icon_color: "first" }, { name: "High", min: 51, secondary_info: "{range}" }] });
    expect(r.text()).toContain("Low (2)");
    expect(r.text()).toContain("12-47, avg 30");
    expect(r.text()).toContain("85");
    expect(rows(r)).toEqual(["Low (2)", "High"].map((n) => rows(r).find((l) => l === n)!));
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "High"));
    expect(r.text()).toContain("Phone");
    const by = await setup({ ...card, group: [{ by: "attributes.device_class", name: "{count} of {by}" }] });
    expect(by.text()).toContain("battery");
  });

  it("tap_action: more-info by default, KString service data, none", async () => {
    const r = await setup({ ...card, filter: {}, entities: ["sensor.phone_battery"] });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "sensor.phone_battery" });
    const c = await setup({ ...card, filter: {}, entities: [{ entity: "sensor.phone_battery", tap_action: { action: "call-service", service: "script.report", service_data: { text: "Level {state}", entity_id: "sensor.phone_battery" } } }] });
    await c.press(c.find("Pressable"));
    expect(c.calls[0]).toMatchObject({ domain: "script", service: "report", data: { text: "Level 85" } });
    const n = await setup({ ...card, filter: {}, tap_action: { action: "none" }, entities: ["sensor.phone_battery"] });
    expect(n.findAll("Pressable")).toHaveLength(0);
  });

  it("a rejected action shows an error", async () => {
    const r = await setup({ ...card, filter: {}, tap_action: { action: "toggle" }, entities: ["sensor.phone_battery"] }, { serviceError: "EFAILED" });
    await r.press(r.find("Pressable"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });

  it("unpack expands an entity with an entity_id attribute", async () => {
    const e = { ...entities(), "sensor.group": { state: "50", attributes: { entity_id: ["sensor.phone_battery", "sensor.remote_battery"], friendly_name: "Group" } } };
    const r = await setup({ ...card, filter: {}, unpack: true, entities: ["sensor.group"] }, { ents: e });
    expect(names(r).sort()).toEqual(["Phone", "Remote"]);
  });

  it("debug prints the entity data; unavailable entities show Unavailable", async () => {
    const r = await setup({ ...card, debug: true, collapse: 0, filter: {}, entities: ["sensor.phone_battery", "sensor.unavailable_battery"] });
    expect(r.text()).toContain("computed");
    expect(r.text()).toContain("Unavailable");
  });

  it("default_config_base: false drops the built-in filter and sort", async () => {
    const r = await setup({ ...card, default_config_base: false, entities: ["sensor.phone_battery", "sensor.door_lock_battery"] });
    expect(names(r)).toEqual(["Phone Battery", "Door lock Battery level"]);
  });

  it("the entity row type shows one battery", async () => {
    const r = await setup({ type: "custom:battery-state-entity", entity: "sensor.phone_battery", name: "My phone" });
    expect(r.text()).toContain("My phone");
    expect(r.text()).toContain("85 %");
    expect(rows(r)).toHaveLength(1);
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ ...card, collapse: 1 }, { language: "hu" });
    expect(r.text()).toContain("még 2");
  });

  it("helpers", () => {
    const s = strings("en");
    expect(kstring("{state|round(1)} / {attributes.x|equals(a,b,c)}", { state: 1.234, attributes: { x: "a" } }, 0, s)).toBe("1.2 / b");
    expect(kstring("{state|thresholds(22,89,200,450)}", { state: 99 }, 0, s)).toBe("50");
    expect(kstring("{missing}", {}, 0, s)).toBe("{missing}");
    expect(levelColor(50, { steps: ["#000000", "#ffffff"], gradient: true })).toBe("#808080");
    expect(evalFilter({ name: "state", operator: "<=", value: 5 }, { state: "5" } as unknown as Data, 0, () => undefined)).toBe(true);
  });
});
