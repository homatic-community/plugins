import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { config, entities, templates } from "./fixtures.ts";

const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; serviceError?: "EFAILED" | "EDENIED"; language?: string } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), templates, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const button = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);

describe("purifier-card", () => {
  it("shows name, state, preset mode, the fan's aqi attribute and the speed", async () => {
    const r = await setup();
    expect(r.text()).toContain("Purifier");
    expect(r.text()).toContain("On · Auto");
    expect(r.text()).toContain("12");
    expect(r.text()).toContain("50%");
    const s = r.find("Slider");
    expect(s.props).toMatchObject({ value: 50, min: 25, max: 100, step: 25 });
  });

  it("show_name, show_state, show_preset_mode, show_toolbar, compact_view", async () => {
    const r = await setup({ config: { ...config, show_name: false, show_state: false, show_preset_mode: false, show_toolbar: false, compact_view: true } });
    expect(r.text()).not.toContain("Purifier");
    expect(r.text()).not.toContain("Auto");
    expect(r.findAll("Pressable")).toHaveLength(0);
    expect(r.findAll("Icon")).toHaveLength(0);
    const p = await setup({ config: { ...config, show_state: false } });
    expect(p.text()).toContain("Auto");
    expect(p.text()).not.toContain("On");
  });

  it("aqi: entity, attribute and unit", async () => {
    const a = await setup({ config: { ...config, aqi: { entity_id: "sensor.purifier_aqi", unit: "µg" } } });
    expect(a.text()).toContain("35");
    expect(a.text()).toContain("µg");
    const b = await setup({ config: { ...config, aqi: { attribute: "motor_speed" } } });
    expect(b.text()).toContain("1200");
    const c = await setup({ config: { ...config, aqi: { entity_id: "sensor.purifier_aqi", attribute: "friendly_name" } } });
    expect(c.text()).toContain("Purifier AQI");
  });

  it("the speed slider sets the percentage on release", async () => {
    const r = await setup();
    await r.slide(r.find("Slider"), 75);
    expect(r.calls).toEqual([{ domain: "fan", service: "set_percentage", data: { percentage: 75 }, target: { entity_id: "fan.purifier" } }]);
  });

  it("the power button turns the fan off and on", async () => {
    const r = await setup();
    await r.press(button(r, "Turn off"));
    expect(r.calls[0]).toMatchObject({ service: "turn_off", target: { entity_id: "fan.purifier" } });
    const off = await setup({ ents: entities({ state: "off", attributes: { percentage: 0, preset_mode: null as never } }) });
    expect(off.find("Slider").props.disabled).toBe(true);
    await off.press(button(off, "Turn on"));
    expect(off.calls[0]).toMatchObject({ service: "turn_on" });
  });

  it("stats: attribute, entity_id, unit, subtitle and a value_template", async () => {
    const stats = [
      { attribute: "filter_life_remaining", unit: "%", subtitle: "Filter Remaining" },
      { attribute: "motor_speed", unit: "RPM", subtitle: "Motor Speed" },
      { entity_id: "sensor.filter_life", value_template: "{{ (value | float(0) / 3600) | round(1) }}", unit: "hours", subtitle: "Filter Life" },
    ];
    const r = await setup({ config: { ...config, stats } });
    for (const t of ["71", "Filter Remaining", "1200", "RPM", "Motor Speed", "2", "hours", "Filter Life"]) expect(r.text()).toContain(t);
    expect(r.subscriptions()).toBe(1);
  });

  it("shortcuts: percentage, preset_mode, service; the matching one is highlighted", async () => {
    const shortcuts = [
      { name: "Silent", icon: "mdi:weather-night", preset_mode: "Silent" },
      { name: "50%", icon: "mdi:circle-slice-4", percentage: 50 },
      { name: "Auto", icon: "mdi:brightness-auto", preset_mode: "Auto" },
      { name: "Clean", icon: "mdi:broom", service: "script.clean_air", service_data: { speed: 3 } },
      { name: "Other", service: "switch.turn_off", target: { entity_id: "switch.other" } },
    ];
    const r = await setup({ config: { ...config, shortcuts } });
    const color = (l: string) => button(r, l).children[0]!.props.color;
    expect(color("50%")).toBe("accent");
    expect(color("Auto")).toBe("accent");
    expect(color("Silent")).toBe("secondary");
    expect(color("Clean")).toBe("secondary");
    await r.press(button(r, "Silent"));
    await r.press(button(r, "50%"));
    await r.press(button(r, "Clean"));
    await r.press(button(r, "Other"));
    expect(r.calls.map((c) => [c.domain, c.service, c.data, c.target])).toEqual([
      ["fan", "set_preset_mode", { preset_mode: "Silent" }, { entity_id: "fan.purifier" }],
      ["fan", "set_percentage", { percentage: 50 }, { entity_id: "fan.purifier" }],
      ["script", "clean_air", { speed: 3 }, { entity_id: "fan.purifier" }],
      ["switch", "turn_off", {}, { entity_id: "switch.other" }],
    ]);
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Be · Auto");
    expect(button(r, "Kikapcsolás")).toBeDefined();
  });

  it("errors: missing entity option, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: "custom:purifier-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { type: "custom:purifier-card", entity: "switch.other" } })).text()).toContain("not a fan");
    expect((await setup({ config: { type: "custom:purifier-card", entity: "fan.none" } })).text()).toContain("not found");
  });

  it("unavailable: disables the controls", async () => {
    const r = await setup({ config: { ...config, shortcuts: [{ name: "A", percentage: 25 }] }, ents: { ...entities(), "fan.purifier": { state: "unavailable", attributes: { friendly_name: "Purifier" } } } as never });
    expect(r.text()).toContain("Unavailable");
    expect(r.findAll("Pressable").every((b) => b.props.disabled === true)).toBe(true);
  });

  it("a failed service call shows an inline error", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.press(button(r, "Turn off"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
});
