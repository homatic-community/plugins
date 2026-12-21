import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import Row from "../src/index.tsx";
import { cssColor, parseAction } from "../src/model.ts";
import { entities, manifest, readme, type } from "./fixtures.ts";

const opts = (config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ manifest, entities, config: { type, ...config }, ...extra }) as Parameters<typeof render>[1];

describe("template-entity-row", () => {
  it("renders the README example: templated name, state, secondary and active", async () => {
    const r = await render(Row, opts(readme));
    expect(r.text()).toContain("The light is on but nobody's");
    expect(r.text()).toContain("home");
    expect(r.text()).toContain("It's 07:42");
    // active: "{{ is_state('light.bed_light', 'off') }}" → False → icon not active
    expect(r.find("Icon").props).toMatchObject({ name: "mdi:lamp" });
    expect(r.find("Icon").props.color).toBeUndefined();
    await r.setEntity("light.bed_light", "off");
    expect(r.text()).toContain("The light is off but nobody's");
    expect(r.find("Icon").props.color).toBe("on");
    await r.setEntity("input_boolean.car_home", "off");
    expect(r.text()).toContain("away");
  });

  it("only subscribes to options that hold a template", async () => {
    const r = await render(Row, opts({ entity: "sensor.temp", name: "Static", secondary: "{{ states('sensor.time') }}" }));
    expect(r.subscriptions()).toBe(1);
    expect(r.requests.filter((q) => q.kind === "template").map((q) => (q.payload as { configPath: string }).configPath)).toEqual(["secondary"]);
  });

  it("entity: defaults name, icon and state from the entity, with unit", async () => {
    const r = await render(Row, opts({ entity: "sensor.temp" }));
    expect(r.text()).toContain("Living room");
    expect(r.text()).toContain("21.5 °C");
    expect(r.find("Icon").props.name).toBe("mdi:thermometer");
  });

  it("entity: templated entity id resolves", async () => {
    const r = await render(Row, opts({ entity: "{{ 'sensor.' ~ 'temp' }}" }));
    // The id came from a template, so the card can't read it (only literal ids in the config are granted).
    expect(r.text()).toContain("sensor.temp");
  });

  it("entity_picture is shown when no icon is set; image takes /local/ paths", async () => {
    let r = await render(Row, opts({ entity: "sensor.camera_snapshot" }));
    expect(r.find("Image").props.entity).toBe("sensor.camera_snapshot");
    r = await render(Row, opts({ entity: "sensor.camera_snapshot", icon: "mdi:doorbell" }));
    expect(r.findAll("Image")).toHaveLength(0);
    r = await render(Row, opts({ name: "Pic", image: "/local/{{ 'cat' }}.png" }));
    expect(r.find("Image").props.path).toBe("/local/cat.png");
    r = await render(Row, opts({ name: "Pic", image: "https://example.com/x.png" }));
    expect(r.findAll("Image")).toHaveLength(0);
  });

  it("condition hides the row until it renders true", async () => {
    const config = { icon: "mdi:car", name: "Hi there", condition: "{{ is_state('input_boolean.car_home', 'on') }}" };
    const r = await render(Row, opts(config));
    expect(r.text()).toContain("Hi there");
    await r.setEntity("input_boolean.car_home", "off");
    expect(r.text()).toBe("");
    expect((await render(Row, opts({ ...config, condition: false }))).text()).toBe("");
  });

  it("active true/false overrides the entity state", async () => {
    expect((await render(Row, opts({ entity: "light.bed_light", active: false }))).find("Icon").props.color).toBeUndefined();
    expect((await render(Row, opts({ entity: "sensor.temp", active: "{{ true }}" }))).find("Icon").props.color).toBe("on");
    expect((await render(Row, opts({ entity: "light.bed_light" }))).find("Icon").props.color).toBe("on");
  });

  it("color: CSS names, hex and rgb(), templated", async () => {
    expect((await render(Row, opts({ name: "x", color: "red" }))).find("Icon").props.color).toBe("#ff0000");
    expect((await render(Row, opts({ name: "x", color: "{{ '#0f0' }}" }))).find("Icon").props.color).toBe("#00ff00");
    expect((await render(Row, opts({ name: "x", color: "var(--accent-color)" }))).find("Icon").props.color).toBeUndefined();
    expect(cssColor("rgba(255, 0, 0, 0.5)")).toBe("#ff000080");
  });

  it("toggle: a switch bound to the entity that calls homeassistant.toggle", async () => {
    const r = await render(Row, opts({ entity: "light.bed_light", toggle: "{{ true }}" }));
    const t = r.find("Toggle");
    expect(t.props.value).toBe(true);
    await r.toggle(t, false);
    expect(r.calls).toEqual([{ domain: "light", service: "toggle", data: {}, target: { entity_id: "light.bed_light" } }]);
  });

  it("toggle failure shows the error", async () => {
    const r = await render(Row, opts({ entity: "light.bed_light", toggle: true }, { serviceError: "EFAILED" }));
    await r.toggle(r.find("Toggle"), false);
    expect(r.text()).toContain("Failed (EFAILED)");
  });

  it("tap defaults to more-info with an entity; hold/double tap run their actions", async () => {
    const r = await render(Row, opts({ entity: "light.bed_light", hold_action: { action: "toggle" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } }));
    const p = r.find("Pressable");
    await r.press(p);
    await r.longPress(p);
    await r.doubleTap(p);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "toggle", "navigate"]);
  });

  it("no entity and no actions: plain row", async () => {
    expect((await render(Row, opts({ name: "Plain" }))).findAll("Pressable")).toHaveLength(0);
  });

  it("templated tap_action in JSON (trailing commas) and Python format", async () => {
    const json = `{ "action": "toggle", "confirmation": { "text": "Turn {{ state_attr(config.entity, 'friendly_name') }} off?", }, }`;
    const r = await render(Row, opts({ entity: "light.bed_light", tap_action: json }));
    await r.press(r.find("Pressable"));
    expect(r.actions[0].action).toEqual({ action: "toggle", confirmation: { text: "Turn Bed light off?" } });
    expect(parseAction("{'action': 'perform-action', 'perform_action': 'light.turn_on', 'data': {'x': True, 'y': None}}"))
      .toEqual({ action: "perform-action", perform_action: "light.turn_on", data: { x: true, y: null } });
    expect(parseAction("nonsense")).toBeUndefined();
  });

  it("perform-action named in the config is allowed through servicesFromConfig", async () => {
    const r = await render(Row, opts({ name: "Scene", tap_action: { action: "perform-action", perform_action: "scene.turn_on", target: { entity_id: "light.bed_light" } }, entity: "light.bed_light" }));
    await r.press(r.find("Pressable"));
    expect(r.calls).toEqual([{ domain: "scene", service: "turn_on", data: {}, target: { entity_id: "light.bed_light" } }]);
  });

  it("template errors and unavailable entities", async () => {
    const r = await render(Row, opts({ name: "{{ now() }}", entity: "light.nope" }));
    expect(r.text()).toContain("Template error");
    expect(r.text()).toContain("Unavailable");
  });

  it("Hungarian strings", async () => {
    const r = await render(Row, opts({ entity: "light.bed_light", secondary: "{{ nope( }}" }, { locale: { language: "hu", uses24h: true } }));
    expect(r.text()).toContain("Be");
    expect(r.text()).toContain("Sablonhiba");
  });
});
