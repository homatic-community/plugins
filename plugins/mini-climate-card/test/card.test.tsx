import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { config, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; serviceError?: "EFAILED"; language?: string } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const btn = (r: R, label: string) => r.find("Pressable", (b) => b.props.accessibilityLabel === label);
const picker = (r: R, label: string) => r.find("Picker", (p) => p.props.accessibilityLabel === label);

describe("mini-climate-card", () => {
  it("shows name, current and target temperature, and the fan mode line", async () => {
    const r = await setup();
    expect(r.text()).toContain("Air conditioner");
    expect(r.text()).toContain("24.5°C");
    expect(r.text()).toContain("23°C");
    expect(r.text()).toContain("Low");
  });

  it("name, icon and hide_icon, hide_current_temperature, swap_temperatures", async () => {
    const r = await setup({ config: { ...config, name: "Bedroom", icon: "mdi:radiator" } });
    expect(r.text()).toContain("Bedroom");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:radiator")).toBe(true);
    const h = await setup({ config: { ...config, hide_icon: true, hide_current_temperature: true } });
    expect(h.findAll("Icon").some((i) => i.props.name === "mdi:radiator")).toBe(false);
    expect(h.text()).not.toContain("24.5");
    const sw = await setup({ config: { ...config, swap_temperatures: true } });
    // Swapped: the target comes first and large, the current temperature small.
    const temps = (x: R) => x.findAll("Text").filter((t) => /°C$/.test(x.text(t))).map((t) => [x.text(t), t.props.size]);
    const [first, second] = temps(sw);
    expect(first![1]).toBeGreaterThan(second![1] as number);
    expect(temps(await setup())[0]![0]).toContain("24.5");
    expect(first![0]).not.toContain("24.5");
  });

  it("temperature: unit, round, fixed and an external source", async () => {
    const r = await setup({ config: { ...config, temperature: { unit: "°F", source: { entity: "sensor.room_temp" }, round: 2 } } });
    expect(r.text()).toContain("21.26°F");
    const f = await setup({ config: { ...config, temperature: { fixed: 2 }, target_temperature: { unit: "K", source: { attribute: "min_temp" } } } });
    expect(f.text()).toContain("24.50°C");
    expect(f.text()).toContain("16K");
  });

  it("target_temperature: up and down use min, max and step", async () => {
    const r = await setup({ config: { ...config, target_temperature: { step: 1, min: 22, max: 24, icons: { up: "mdi:plus", down: "mdi:minus" } } } });
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:plus", "mdi:minus"]));
    await r.press(btn(r, "Raise the target temperature"));
    expect(r.calls).toEqual([{ domain: "climate", service: "set_temperature", data: { temperature: 24 }, target: { entity_id: "climate.ac" } }]);
    expect(r.text()).toContain("24°C");
    await r.press(btn(r, "Raise the target temperature")); // already at max
    expect(r.calls).toHaveLength(1);
  });

  it("target_temperature: a number entity as the source", async () => {
    const r = await setup({ config: { ...config, target_temperature: { source: { entity: "input_number.target" }, step: 1 } } });
    expect(r.text()).toContain("20°C");
    await r.press(btn(r, "Lower the target temperature"));
    expect(r.calls[0]).toMatchObject({ domain: "input_number", service: "set_value", data: { value: 19 }, target: { entity_id: "input_number.target" } });
  });

  it("temperature and target tap_action open more-info of the source entity", async () => {
    const r = await setup({ config: { ...config, temperature: { source: { entity: "sensor.room_temp" }, tap_action: "more-info" }, target_temperature: { tap_action: { action: "navigate", navigation_path: "/lovelace/climate" } } } });
    const pressables = r.findAll("Pressable").filter((p) => !p.props.accessibilityLabel);
    expect(pressables).toHaveLength(2);
    await r.press(pressables[0]!);
    await r.press(pressables[1]!);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate"]);
    expect(r.actions[0]!.entity).toBe("sensor.room_temp");
  });

  it("tap_action on the name: more-info by default, none, and call-service", async () => {
    const r = await setup();
    await r.press(btn(r, "Air conditioner"));
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "climate.ac" });
    const n = await setup({ config: { ...config, tap_action: "none" } });
    expect(n.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Air conditioner")).toBe(false);
    const c = await setup({ config: { ...config, tap_action: { action: "call-service", service: "climate.set_hvac_mode", service_data: { entity_id: "climate.ac", hvac_mode: "off" } } } });
    await c.press(btn(c, "Air conditioner"));
    expect(c.calls[0]).toMatchObject({ domain: "climate", service: "set_hvac_mode" });
  });

  it("hvac_mode dropdown sets the mode; source renames, reorders and hides modes", async () => {
    const r = await setup({ config: { ...config, hvac_mode: { source: { dry: { hide: true }, heat: { name: "Warm", order: -1 }, cool: "Cold" } } } });
    const p = picker(r, "HVAC mode");
    expect((p.props.options as { value: string; label: string }[]).map((o) => o.label)).toEqual(["Warm", "Off", "Cold", "Fan only"]);
    await r.pick(p, "heat");
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "set_hvac_mode", data: { hvac_mode: "heat" } });
    const hid = await setup({ config: { ...config, hvac_mode: { hide: true } } });
    expect(hid.findAll("Picker").some((x) => x.props.accessibilityLabel === "HVAC mode")).toBe(false);
  });

  it("fan_mode dropdown: value, set, hide, location main and the default bottom row behind the toggle", async () => {
    const r = await setup({ config: { ...config, secondary_info: { hide: true } } });
    expect(r.findAll("Picker").some((x) => x.props.accessibilityLabel === "Fan mode")).toBe(false); // behind the toggle
    await r.press(btn(r, "More controls"));
    const p = picker(r, "Fan mode");
    expect(p.props.value).toBe("low");
    await r.pick(p, "high");
    expect(r.calls[0]).toMatchObject({ service: "set_fan_mode", data: { fan_mode: "high" } });
    const m = await setup({ config: { ...config, fan_mode: { location: "main", source: { auto: "Automatic" } } } });
    expect(picker(m, "Fan mode").props.options[0].label).toBe("Automatic");
    const h = await setup({ config: { ...config, fan_mode: { hide: true, location: "main" } } });
    expect(h.findAll("Picker").some((x) => x.props.accessibilityLabel === "Fan mode")).toBe(false);
  });

  it("toggle: default open, custom icon and hide", async () => {
    const buttons = { turbo: { icon: "mdi:weather-hurricane", state: { entity: "switch.turbo" } } };
    const open = await setup({ config: { ...config, buttons, toggle: { default: true, icon: "mdi:fan" } } });
    expect(open.findAll("Pressable").some((p) => p.props.accessibilityLabel === "turbo")).toBe(true);
    expect(open.findAll("Icon").some((i) => i.props.name === "mdi:fan")).toBe(true);
    const closed = await setup({ config: { ...config, buttons } });
    expect(closed.findAll("Pressable").some((p) => p.props.accessibilityLabel === "turbo")).toBe(false);
    const hidden = await setup({ config: { ...config, buttons, toggle: { hide: true } } });
    expect(hidden.findAll("Pressable").some((p) => p.props.accessibilityLabel === "More controls")).toBe(false);
  });

  it("buttons: a switch button toggles its entity, order and location main", async () => {
    const buttons = {
      turbo: { icon: "mdi:weather-hurricane", location: "main", order: 2, state: { entity: "switch.turbo" } },
      power: { icon: "mdi:power-plug", location: "main", order: 1, state: { entity: "switch.ac_power" } },
    };
    const r = await setup({ config: { ...config, buttons } });
    const labels = r.findAll("Pressable").map((p) => p.props.accessibilityLabel).filter((l) => l === "turbo" || l === "power");
    expect(labels).toEqual(["power", "turbo"]);
    await r.press(btn(r, "turbo"));
    expect(r.calls[0]).toEqual({ domain: "switch", service: "toggle", data: {}, target: { entity_id: "switch.turbo" } });
    expect(btn(r, "power").children[0]!.props.color).toBe("on");
    expect(btn(r, "turbo").children[0]!.props.color).toBe("secondary");
  });

  it("buttons: a dropdown on a climate attribute uses the standard climate service; hide and disabled", async () => {
    const buttons = {
      swing_mode: { type: "dropdown", icon: "mdi:approximately-equal", state: { attribute: "swing_mode" }, source: { off: "Off", horizontal: "On" } },
      gone: { icon: "mdi:x", hide: true, state: { entity: "switch.turbo" } },
      locked: { icon: "mdi:lock", disabled: true, state: { entity: "switch.turbo" } },
    };
    const r = await setup({ config: { ...config, buttons, toggle: { default: true } } });
    const p = picker(r, "swing_mode");
    expect(p.props.value).toBe("off");
    await r.pick(p, "horizontal");
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "set_swing_mode", data: { swing_mode: "horizontal" } });
    expect(r.findAll("Pressable").some((x) => x.props.accessibilityLabel === "gone")).toBe(false);
    expect(btn(r, "locked").props.disabled).toBe(true);
  });

  it("indicators: icon, unit, round, fixed, hide, attribute and tap_action", async () => {
    const indicators = {
      humidity: { icon: "mdi:water", unit: "%", fixed: 1, source: { entity: "sensor.humidity" } },
      power: { icon: "mdi:flash", unit: "W", round: 0, source: { entity: "sensor.power" }, tap_action: { action: "more-info" } },
      fan: { icon: "mdi:fan", source: { attribute: "fan_mode" } },
      hidden: { hide: true, source: { entity: "sensor.power" } },
    };
    const r = await setup({ config: { ...config, indicators } });
    expect(r.text()).toContain("48.0%");
    expect(r.text()).toContain("120");
    expect(r.text()).toContain("W");
    expect(r.text()).toContain("low");
    expect(r.findAll("Icon").filter((i) => i.props.name === "mdi:flash")).toHaveLength(1);
    expect(r.findAll("Icon").filter((i) => i.props.name === "mdi:water")).toHaveLength(1);
    await r.press(r.findAll("Pressable").find((p) => !p.props.accessibilityLabel && r.text(p).includes("120"))!);
    expect(r.actions[0]).toMatchObject({ entity: "sensor.power" });
  });

  it("secondary_info: hvac-action, with source names and icons, hvac-mode, last-changed", async () => {
    const a = await setup({ config: { ...config, secondary_info: { type: "hvac-action", source: { cooling: { name: "Chilling", icon: "mdi:snowflake" } } } } });
    expect(a.text()).toContain("Chilling");
    expect(a.findAll("Icon").some((i) => i.props.name === "mdi:snowflake")).toBe(true);
    const b = await setup({ config: { ...config, secondary_info: { type: "hvac-action", icon: "mdi:cached" } } });
    expect(b.text()).toContain("Cooling");
    const c = await setup({ config: { ...config, secondary_info: "hvac-mode" } });
    expect(c.text()).toContain("Cool");
    const d = await setup({ config: { ...config, secondary_info: "last-changed" } });
    expect(d.text()).toContain("1 h ago");
    const e = await setup({ config: { ...config, secondary_info: "last-updated" } });
    expect(e.text()).toContain("ago");
  });

  it("secondary_info: fan-mode-dropdown and hvac-mode-dropdown", async () => {
    const f = await setup({ config: { ...config, secondary_info: "fan-mode-dropdown", fan_mode: { hide: true } } });
    await f.pick(picker(f, "Fan mode"), "medium");
    expect(f.calls[0]).toMatchObject({ service: "set_fan_mode", data: { fan_mode: "medium" } });
    const h = await setup({ config: { ...config, secondary_info: "hvac-mode-dropdown", hvac_mode: { hide: true } } });
    await h.pick(picker(h, "HVAC mode"), "heat");
    expect(h.calls[0]).toMatchObject({ service: "set_hvac_mode" });
    expect(h.findAll("Picker").filter((x) => x.props.accessibilityLabel === "HVAC mode")).toHaveLength(1);
  });

  it("scale makes text and icons bigger", async () => {
    const a = await setup();
    const b = await setup({ config: { ...config, scale: 1.5 } });
    const size = (r: R) => r.findAll("Text").find((t) => r.text(t) === "24.5°C")!.props.size;
    expect(size(b)).toBeGreaterThan(size(a));
  });

  it("a fan entity works with name, icon and indicators", async () => {
    const r = await setup({ config: { type: "custom:mini-climate", entity: "fan.bedroom", indicators: { power: { icon: "mdi:flash", source: { entity: "sensor.power" }, unit: "W" } } },
      ents: { ...entities(), "fan.bedroom": { state: "on", attributes: { friendly_name: "Bedroom fan" } } } as never });
    expect(r.text()).toContain("Bedroom fan");
    expect(r.text()).toContain("120");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu", config: { ...config, secondary_info: "hvac-action" } });
    expect(r.text()).toContain("Hűt");
    expect(picker(r, "Üzemmód").props.options.map((o: { label: string }) => o.label)).toContain("Fűtés");
  });

  it("errors: missing entity, wrong domain, unknown entity", async () => {
    expect((await setup({ config: { type: "custom:mini-climate" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { type: "custom:mini-climate", entity: "switch.turbo" } })).text()).toContain("not a climate or fan");
    expect((await setup({ config: { type: "custom:mini-climate", entity: "climate.none" } })).text()).toContain("not found");
  });

  it("unavailable: shows it and disables the controls", async () => {
    const r = await setup({ ents: entities({ unavailable: true }) });
    expect(r.text()).toContain("Unavailable");
    expect(r.findAll("Picker").every((p) => p.props.disabled === true)).toBe(true);
  });

  it("a failed service call shows an inline error", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await r.press(btn(r, "Raise the target temperature"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
});
