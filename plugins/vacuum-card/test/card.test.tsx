import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { config, entities, templates } from "./fixtures.ts";

const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; serviceError?: "EFAILED" | "EDENIED"; language?: string } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities({ activity: "docked" }), templates, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const button = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);

describe("vacuum-card", () => {
  it("shows name, status and the battery from battery_entity", async () => {
    const r = await setup();
    expect(r.text()).toContain("Robot");
    expect(r.text()).toContain("Docked");
    expect(r.text()).toContain("64%");
  });

  it("uses the vacuum's battery_level without battery_entity", async () => {
    const r = await setup({ config: { type: "custom:vacuum-card", entity: "vacuum.robot" }, ents: entities({ activity: "docked", battery: 88 }) });
    expect(r.text()).toContain("88%");
  });

  it("show_name, show_status, show_toolbar and compact_view", async () => {
    const r = await setup({ config: { ...config, show_name: false, show_status: false, show_toolbar: false, compact_view: true } });
    expect(r.text()).not.toContain("Robot");
    expect(r.text()).not.toContain("Docked");
    expect(r.findAll("Pressable")).toHaveLength(0);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:robot-vacuum")).toBe(false);
    const full = await setup();
    expect(full.findAll("Icon").some((i) => i.props.name === "mdi:robot-vacuum")).toBe(true);
  });

  it("image: a /local file replaces the icon; other paths are ignored", async () => {
    const a = await setup({ config: { ...config, image: "/local/vac.png" } });
    expect(a.find("Image").props.path).toBe("/local/vac.png");
    const b = await setup({ config: { ...config, image: "https://x.test/v.png" } });
    expect(b.findAll("Image")).toHaveLength(0);
  });

  it("docked: start and locate call the vacuum services on the vacuum", async () => {
    const r = await setup();
    await r.press(button(r, "Start"));
    await r.press(button(r, "Locate"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["vacuum.start", "vacuum.locate"]);
    expect(r.calls[0]).toMatchObject({ data: {}, target: { entity_id: "vacuum.robot" } });
  });

  it("cleaning: pause, stop, dock and the default cleaned area / time stats", async () => {
    const r = await setup({ ents: entities({ activity: "cleaning" }) });
    expect(r.text()).toContain("23");
    expect(r.text()).toContain("m²");
    expect(r.text()).toContain("Cleaned area");
    expect(r.text()).toContain("Cleaning time");
    await r.press(button(r, "Pause"));
    await r.press(button(r, "Stop"));
    await r.press(button(r, "Dock"));
    expect(r.calls.map((c) => c.service)).toEqual(["pause", "stop", "return_to_base"]);
  });

  it("paused offers resume (vacuum.start); returning offers resume and pause", async () => {
    const p = await setup({ ents: entities({ activity: "paused" }) });
    await p.press(button(p, "Resume"));
    expect(p.calls[0]!.service).toBe("start");
    const q = await setup({ ents: entities({ activity: "returning" }) });
    expect(q.findAll("Pressable").map((b) => b.props.accessibilityLabel)).toEqual(["Resume", "Pause"]);
  });

  it("stats: per state, default fallback, entity_id, attribute, unit and subtitle", async () => {
    const stats = {
      default: [{ attribute: "filter_left", unit: "hours", subtitle: "Filter" }],
      cleaning: [{ entity_id: "sensor.robot_battery", unit: "%", subtitle: "Cell" }, { attribute: "cleaning_time", unit: "minutes", subtitle: "Time" }],
    };
    const docked = await setup({ config: { ...config, stats } });
    expect(docked.text()).toContain("120");
    expect(docked.text()).toContain("Filter");
    const cl = await setup({ config: { ...config, stats }, ents: entities({ activity: "cleaning" }) });
    expect(cl.text()).toContain("64");
    expect(cl.text()).toContain("Cell");
    expect(cl.text()).toContain("14");
    expect(cl.text()).toContain("minutes");
    expect(cl.text()).not.toContain("Filter");
  });

  it("stats: value_template is rendered by HA with `value`", async () => {
    const stats = { docked: [{ entity_id: "sensor.main_brush", value_template: "{{ (value | float(0) / 3600) | round(1) }}", subtitle: "Main brush", unit: "hours" }] };
    const r = await setup({ config: { ...config, stats } });
    expect(r.text()).toContain("2");
    expect(r.text()).toContain("Main brush");
    expect(r.subscriptions()).toBeGreaterThan(0);
  });

  it("stats without a template make no subscription", async () => {
    const r = await setup({ config: { ...config, stats: { docked: [{ attribute: "filter_left", unit: "h" }] } } });
    expect(r.subscriptions()).toBe(0);
  });

  it("actions override the default services", async () => {
    const r = await setup({ config: { ...config, actions: { start: { service: "xiaomi_miio.vacuum_clean_segment", service_data: { entity_id: "vacuum.robot", segments: [16, 20] } } } } });
    await r.press(button(r, "Start"));
    expect(r.calls).toEqual([{ domain: "xiaomi_miio", service: "vacuum_clean_segment", data: { segments: [16, 20] }, target: { entity_id: "vacuum.robot" } }]);
  });

  it("shortcuts run their service, with target or on the vacuum", async () => {
    const r = await setup({ config: { ...config, shortcuts: [
      { name: "Clean kitchen", service: "script.clean_kitchen", icon: "mdi:silverware-fork-knife" },
      { name: "Zone", service: "script.zone", target: { entity_id: "switch.other" }, service_data: { rooms: 2 } },
    ] } });
    await r.press(button(r, "Clean kitchen"));
    await r.press(button(r, "Zone"));
    expect(r.calls[0]).toMatchObject({ domain: "script", service: "clean_kitchen", target: { entity_id: "vacuum.robot" } });
    expect(r.calls[1]).toMatchObject({ domain: "script", service: "zone", data: { rooms: 2 }, target: { entity_id: "switch.other" } });
  });

  it("fan speed picker sets the speed", async () => {
    const r = await setup();
    const p = r.find("Picker");
    expect(p.props.value).toBe("standard");
    await r.pick(p, "max");
    expect(r.calls[0]).toMatchObject({ domain: "vacuum", service: "set_fan_speed", data: { fan_speed: "max" } });
  });

  it("the status attribute wins over the translated state", async () => {
    const r = await setup({ ents: entities({ activity: "cleaning", attributes: { status: "Segment cleaning" } }) });
    expect(r.text()).toContain("Segment cleaning");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Dokkolva");
    expect(button(r, "Indítás")).toBeDefined();
  });

  it("errors: missing entity option, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: "custom:vacuum-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { type: "custom:vacuum-card", entity: "switch.other" } })).text()).toContain("not a vacuum");
    expect((await setup({ config: { type: "custom:vacuum-card", entity: "vacuum.none" } })).text()).toContain("not found");
  });

  it("unavailable: shows the state and disables the toolbar", async () => {
    const r = await setup({ ents: entities({ unavailable: true }) });
    expect(r.text()).toContain("Unavailable");
    expect(r.findAll("Pressable").every((b) => b.props.disabled === true)).toBe(true);
  });

  it("a failed service call shows an inline error", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.press(button(r, "Start"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
});
