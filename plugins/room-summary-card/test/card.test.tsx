import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { colour, compare, firingAlarm, resolveRule } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { areas, card, entities } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
const setup = async (c: Cfg, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED"; m?: unknown } = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, areas: areas as never, serviceError: o.serviceError, locale: { language: "en", uses24h: true } });
  await r.settle();
  return r;
};
const t = async (c: Cfg, o = {}) => (await setup(c, o)).text();
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };

describe("room-summary-card", () => {
  it("discovers the room: area name, main light, fan, averaged temperature and humidity, stats", async () => {
    const r = await setup(card);
    const x = r.text();
    expect(x).toContain("Living room");
    expect(x).toContain("23°C");
    expect(x).toContain("45%");
    expect(x).toContain("10 entities");
    expect(r.findAll("Pressable").map((p) => p.props.accessibilityLabel)).toContain("Fan");
  });

  it("area_name, entity (string and object), exclude_default_entities, ignore_entity", async () => {
    expect(await t({ ...card, area_name: "Lounge" })).toContain("Lounge");
    const r = await setup({ ...card, entity: { entity_id: "light.living_room_lamp", icon: "mdi:floor-lamp", on_color: "red", off_color: "blue" } });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:floor-lamp" && i.props.color === "#2196f3")).toBe(true);
    expect((await setup({ ...card, features: ["exclude_default_entities"] })).findAll("Pressable").map((p) => p.props.accessibilityLabel)).not.toContain("Fan");
    const ig = await setup({ ...card, entity: "light.kitchen", features: ["ignore_entity"] });
    expect(ig.findAll("Icon").some((i) => i.props.color === "on")).toBe(true);
  });

  it("entities: icon, label, attribute, show_state, colours, picture, use_entity_icon, thresholds, states, badges", async () => {
    const r = await setup({ ...card, features: ["show_entity_labels"], entities: [
      { entity_id: "light.living_room_light", icon: "mdi:lamp", on_color: "yellow", label: "Main", features: ["show_state"], attribute: "brightness" },
      "media_player.tv",
      { entity_id: "media_player.tv", features: ["use_entity_icon"] },
      { entity_id: "sensor.living_temp", thresholds: [{ threshold: 20, operator: "gte", icon_color: "red", icon: "mdi:fire", label: "Hot" }] },
      { entity_id: "binary_sensor.living_door", states: [{ state: "on", icon_color: "orange", icon: "mdi:door-open", label: "Open" }], badges: [{ position: "top_right", states: [{ state: "on", icon: "mdi:alert", icon_color: "red" }] }] },
    ] });
    expect(r.text()).toContain("Main");
    expect(r.text()).toContain("128");
    expect(r.findAll("Image").some((i) => i.props.entity === "media_player.tv")).toBe(true);
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:lamp", "mdi:fire", "mdi:door-open", "mdi:alert"]));
    expect(r.text()).toContain("Hot");
    expect(r.text()).toContain("Open");
    expect(resolveRule({ entity_id: "x.y", state: "5", attributes: {} } as never, { thresholds: [{ threshold: 1, icon_color: "red" }, { threshold: 4, icon_color: "blue" }] })?.color).toBe("#2196f3");
    expect((await setup({ ...card, entities: [{ entity_id: "light.living_room_lamp", features: ["show_state", "hide_zero_attribute_domains"], attribute: "brightness" }] })).text()).not.toContain("off");
  });

  it("sensors: explicit list with states, thresholds, icon, label; sensor_classes totals; layouts and hide flags", async () => {
    const r = await setup({ ...card, sensors: [{ entity_id: "sensor.living_temp", label: "T", thresholds: [{ threshold: 20, operator: "gt", icon_color: "red", icon: "mdi:thermometer-alert", label: "Hot" }] }, "sensor.living_hum", { entity_id: "binary_sensor.living_door", states: [{ state: "on", icon: "mdi:door-open", label: "Open", icon_color: "orange" }] }] });
    expect(r.text()).toContain("Hot");
    expect(r.text()).toContain("45%");
    expect(r.text()).toContain("Open");
    expect(await t({ ...card, sensor_classes: ["temperature", "power"] })).toContain("120 W");
    expect(await t({ ...card, sensor_layout: "stacked" })).toContain("45%");
    expect(await t({ ...card, sensor_layout: "bottom" })).toContain("45%");
    expect(await t({ ...card, features: ["hide_climate_label"] })).not.toContain("45%");
    expect((await setup({ ...card, features: ["hide_sensor_icons"] })).findAll("Icon").map((i) => i.props.name)).not.toContain("mdi:water-percent");
    expect(await t({ ...card, features: ["hide_sensor_labels"] })).not.toContain("45%");
    expect(await t({ ...card, features: ["hide_area_stats"] })).not.toContain("entities");
  });

  it("climate thresholds colour the card; skip_climate_styles disables it", async () => {
    const hot = { ...card, thresholds: { temperature: { value: 20, operator: "gt", color: "red" } } };
    expect((await setup(hot)).findAll("VStack").some((n) => n.props.borderColor === "#f44336")).toBe(true);
    expect((await setup({ ...hot, features: ["skip_climate_styles"] })).findAll("VStack").some((n) => n.props.borderColor === "#f44336")).toBe(false);
    const ent = { ...card, thresholds: { temperature: { value: "input_number.limit", operator: "gt" } } };
    expect((await setup(ent)).findAll("VStack").some((n) => n.props.borderColor === "error")).toBe(true);
    expect((await setup({ ...card, thresholds: { humidity: [{ value: 40, operator: "gt" }] } })).findAll("VStack").some((n) => n.props.borderColor === "accent")).toBe(true);
    expect(compare(5, "lte", 5)).toBe(true);
  });

  it("alarms: presets, state, threshold, conditions, icon, full_card; problem indicator", async () => {
    const a = (extra: Record<string, unknown>) => ({ ...card, alarms: [{ entities: ["binary_sensor.living_door"], ...extra }] }) as Cfg;
    expect((await setup(a({ type: "opening" }))).findAll("VStack").some((n) => n.props.borderColor === "#ffc107" && n.props.borderWidth === 2)).toBe(true);
    expect((await setup(a({ entities: ["binary_sensor.living_smoke"], type: "smoke" }))).findAll("VStack").some((n) => n.props.borderWidth === 2)).toBe(false);
    expect((await setup(a({ state: "off" }))).findAll("VStack").some((n) => n.props.borderWidth === 2)).toBe(false);
    expect((await setup(a({ entities: ["sensor.living_temp"], threshold: 20, operator: "gte", color: "#112233", icon: "mdi:fire" }))).findAll("Icon").some((i) => i.props.name === "mdi:fire")).toBe(true);
    expect((await setup(a({ conditions: [{ entity: "binary_sensor.living_smoke", state: "on" }] }))).findAll("VStack").some((n) => n.props.borderWidth === 2)).toBe(false);
    const full = await setup(a({ full_card: true, icon: "mdi:door-open" }));
    expect(full.text()).not.toContain("entities");
    const r = await setup({ ...card, alarms: [{ entities: ["binary_sensor.living_door"], tap_action: { action: "more-info", entity: "binary_sensor.living_door" } }] });
    await press(r, "Living room");
    expect(r.actions[0].entity).toBe("binary_sensor.living_door");
    expect((await setup(card)).findAll("Icon").map((i) => i.props.name)).toContain("mdi:alert-circle");
    expect(await t(card)).toContain("1 problem");
    expect(firingAlarm([{ entities: ["a.b"], type: "gas" }], () => undefined)).toBeUndefined();
  });

  it("backgrounds: multi_light_background, image, image_entity, opacity, disable", async () => {
    expect((await setup({ ...card, features: ["multi_light_background"] })).findAll("VStack").some((n) => n.props.background === "on")).toBe(true);
    expect((await setup({ ...card, features: ["multi_light_background", "skip_entity_styles"], lights: ["light.living_room_lamp"] })).findAll("VStack").some((n) => n.props.background === "on")).toBe(false);
    expect((await setup({ ...card, background: { image: "/local/room.jpg", opacity: 50 } })).find("Image").props.path).toBe("/local/room.jpg");
    const e = await setup({ ...card, background: { image_entity: "image.room", opacity: "input_number.limit" } });
    expect(e.find("Image").props.entity).toBe("image.room");
    expect(e.find("Image").props.opacity).toBeCloseTo(0.2);
    expect((await setup({ ...card, background: { image: "/local/room.jpg", options: ["disable"] } })).findAll("Image")).toHaveLength(0);
    expect((await setup({ ...card, icon_opacity_preset: "high_visibility" })).findAll("Icon").some((i) => i.props.opacity === 1)).toBe(true);
  });

  it("actions: entity defaults (toggle, more-info), custom, info area, full card, slider, failures", async () => {
    const r = await setup({ ...card, entities: ["switch.living_room_fan"] });
    await press(r, "Fan");
    expect(r.calls[0]).toMatchObject({ domain: "switch", service: "toggle" });
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Fan")); await r.settle();
    expect(r.actions.at(-1)?.action.action).toBe("more-info");
    const info = await setup({ ...card, actions: { tap_action: { action: "navigate", navigation_path: "/lovelace/room" } } });
    await press(info, "Living room info");
    expect(info.actions[0].action.navigation_path).toBe("/lovelace/room");
    const full = await setup({ ...card, features: ["full_card_actions"], actions: { tap_action: { action: "navigate", navigation_path: "/f" } } });
    await press(full, "Living room");
    expect(full.actions[0].action.navigation_path).toBe("/f");
    const sl = await setup({ ...card, features: ["slider"], entities: ["light.living_room_light"] });
    expect(sl.find("Slider").props.value).toBe(50);
    await sl.slide(sl.find("Slider"), 80);
    await sl.settle();
    expect(sl.calls.at(-1)).toMatchObject({ domain: "light", service: "turn_on", data: { brightness_pct: 80 } });
    await sl.slide(sl.find("Slider"), 0); await sl.settle();
    expect(sl.calls.at(-1)?.service).toBe("turn_off");
    const fail = await setup({ ...card, entities: ["switch.living_room_fan"] }, { serviceError: "EFAILED" });
    await press(fail, "Fan");
    expect(fail.text()).toContain("The action failed (EFAILED).");
    expect(await t({ ...card, features: ["hide_room_icon"] })).toContain("Living room");
  });

  it("errors: no area, unknown area, unreadable entities, sticky entities", async () => {
    expect(await t({ type: "custom:room-summary-card" })).toContain("No area configured");
    expect(await t({ ...card, area: "garage" })).toContain("garage");
    expect(await t(card, { ents: {} })).toContain("living_room");
    expect((await setup({ ...card, features: ["sticky_entities"], entities: ["switch.gone"] })).findAll("Pressable").length).toBeGreaterThan(0);
    expect(colour("var(--red-color)")).toBe("#f44336");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, entities: ["switch.living_room_fan"] });
    await press(r, "Fan");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "switch.living_room_fan" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
