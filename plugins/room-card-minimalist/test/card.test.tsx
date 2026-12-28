import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { color, truthy } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const ents = {
  "light.ceiling": { state: "on", attributes: { rgb_color: [255, 0, 0] } },
  "sensor.temperature": { state: "21.5", attributes: {} },
  "vacuum.robot": { state: "cleaning", attributes: {} },
  "climate.living": { state: "heat", attributes: {} },
};
const templates = {
  "{{ states('sensor.temperature') }}°C": "21.5°C",
  "{{ 'blue' }}": "red",
  "{{ glow }}": "true",
  "{{ icon }}": "mdi:sofa",
};
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = ents, extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:room-card-minimalist", name: "Living Room", icon: "mdi:sofa", ...config } as Record<string, JSONValue>, entities: entities as never, templates, locale: { language: "en", uses24h: true }, ...extra });
const icons = (r: Awaited<ReturnType<typeof render>>) => r.findAll("Icon").map((i) => i.props.name);

describe("room-card-minimalist", () => {
  it("name, icon, preset colour and the secondary / tertiary templates", async () => {
    const r = await setup({ card_template: "blue", secondary: "{{ states('sensor.temperature') }}°C", tertiary: "40%", use_template_color_for_title: true });
    await r.settle();
    expect(r.text()).toContain("Living Room");
    expect(r.text()).toContain("21.5°C");
    expect(r.text()).toContain("40%");
    expect(icons(r)).toContain("mdi:sofa");
    expect(r.findAll("Icon")[0]!.props.color).toBe("#3d5afe");
    expect(r.findAll("Text").find((t) => r.text(t) === "Living Room")!.props.color).toBe("#3d5afe");
  });
  it("templated preset, icon and glow", async () => {
    const r = await setup({ card_template: "{{ 'blue' }}", icon: "{{ icon }}", show_glow: true, glow_condition: "{{ glow }}", glow_intensity: 3 });
    await r.settle();
    expect(r.findAll("Icon")[0]!.props.color).toBe("#f54436");
    expect(icons(r)).toContain("mdi:sofa");
    expect(r.findAll("HStack").some((n) => n.props.borderColor === "#f54436" && n.props.borderWidth === 3)).toBe(true);
    const off = await setup({ show_glow: true, glow_condition: "{{ other }}" });
    await off.settle();
    expect(off.findAll("HStack").some((n) => n.props.borderWidth)).toBe(false);
  });
  it("entity indicators: on / off icons, light colour, value label, multi-state", async () => {
    const r = await setup({ entities: [
      { type: "entity", entity: "light.ceiling", icon: "mdi:ceiling-light", icon_off: "mdi:ceiling-light-outline", on_state: "on", use_light_color: true },
      { type: "entity", entity: "light.ceiling", icon: "mdi:lamp", icon_off: "mdi:lamp-off", on_state: "off" },
      { type: "entity", entity: "sensor.temperature", icon: "mdi:thermometer", on_state: "21.5", show_value: true, value_template: "{{ states('sensor.temperature') }}°C", template_on: "orange" },
      { type: "entity", entity: "vacuum.robot", icon: "mdi:robot-vacuum", use_multi_state: true, icon_cleaning: "mdi:robot-vacuum-variant", template_cleaning: "green" },
    ] });
    await r.settle();
    const ic = icons(r);
    expect(ic).toContain("mdi:ceiling-light");
    expect(ic).toContain("mdi:lamp-off");
    expect(ic).toContain("mdi:robot-vacuum-variant");
    expect(r.findAll("Icon").find((i) => i.props.name === "mdi:ceiling-light")!.props.color).toBe("#ff0000");
    expect(r.findAll("Icon").find((i) => i.props.name === "mdi:thermometer")!.props.color).toBe("#ff5722");
    expect(r.findAll("Icon").find((i) => i.props.name === "mdi:robot-vacuum-variant")!.props.color).toBe("#01c852");
    expect(r.text()).toContain("21.5°C");
  });
  it("actions: card tap, hold, indicator tap", async () => {
    const r = await setup({ tap_action: { action: "navigate", navigation_path: "/lovelace/living" }, hold_action: { action: "more-info", entity: "light.ceiling" },
      entities: [{ type: "entity", entity: "light.ceiling", icon: "mdi:lamp", on_state: "on", tap_action: { action: "toggle" } }] });
    const card = r.find("Pressable", (p) => p.props.accessibilityLabel === "Living Room");
    await r.press(card);
    await r.longPress(card);
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "mdi:lamp"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["navigate", "more-info", "toggle"]);
  });
  it("compact, background none and image, two columns", async () => {
    const c = await setup({ compact: true, background_type: "none" });
    expect(c.findAll("VStack").some((n) => n.props.width === 48 && n.props.background === "none")).toBe(true);
    const i = await setup({ background_type: "image", background_image: "/local/room.jpg" });
    expect(i.find("Image").props.path).toBe("/local/room.jpg");
    const bad = await setup({ background_type: "image", background_image: "https://x.test/a.jpg" });
    expect(bad.findAll("Image")).toHaveLength(0);
    const two = await setup({ entities_two_columns: true, entities: [{ type: "entity", entity: "light.ceiling", icon: "mdi:a", on_state: "on" }], entities_inner: [{ type: "entity", entity: "light.ceiling", icon: "mdi:b", on_state: "on" }] });
    expect(icons(two)).toEqual(expect.arrayContaining(["mdi:a", "mdi:b"]));
    const one = await setup({ entities: [{ type: "entity", entity: "light.ceiling", icon: "mdi:a", on_state: "on" }], entities_inner: [{ type: "entity", entity: "light.ceiling", icon: "mdi:b", on_state: "on" }] });
    expect(icons(one)).not.toContain("mdi:b");
  });
  it("helpers, unavailable entities and a missing name", async () => {
    expect(color("Blue")).toBe("#3d5afe");
    expect(color("var(--info-color)")).toBeUndefined();
    expect(truthy("False")).toBe(false);
    expect(truthy("3")).toBe(true);
    const r = await setup({ name: undefined, entities: [{ type: "entity", entity: "light.ghost", icon: "mdi:lamp", on_state: "on" }] });
    expect(icons(r)).toContain("mdi:lamp");
  });
});
