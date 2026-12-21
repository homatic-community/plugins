import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { colour, valueText } from "../src/index.tsx";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { areas, card, entities } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
const setup = async (c: Cfg, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED" } = {}) => {
  const r = await render(Card, { manifest, config: c, entities: (o.ents ?? entities()) as never, areas: areas as never, serviceError: o.serviceError, locale: { language: "en", uses24h: true } });
  await r.settle();
  return r;
};
const labels = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Pressable").map((p) => String(p.props.accessibilityLabel));
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };

describe("minimalistic-area-card", () => {
  it("shows the title, toggle icons, and sensor values (binary sensors as icons only)", async () => {
    const r = await setup(card);
    expect(r.text()).toContain("Living Room");
    expect(r.text()).toContain("21.46 °C");
    expect(r.text()).toContain("45 %");
    expect(r.text()).not.toContain("door");
    expect(labels(r)).toEqual(expect.arrayContaining(["Lamp: on", "Fireplace: off", "TV: playing", "Temp: 21.456", "Door: on"]));
  });

  it("lists the area's entities when none are configured; area name is the default title", async () => {
    const r = await setup({ type: "custom:minimalistic-area-card", area: "living_room" });
    expect(r.text()).toContain("Living Room");
    expect(labels(r)).toContain("Lamp: on");
    expect(labels(r)).toContain("Door: on");
    expect((await setup({ type: "custom:minimalistic-area-card", area: "nowhere" })).findAll("Pressable")).toHaveLength(0);
  });

  it("tap toggles switches and lights, opens more-info for others; hold opens more-info", async () => {
    const r = await setup(card);
    await press(r, "Lamp: on");
    expect(r.calls[0]).toMatchObject({ domain: "light", service: "toggle" });
    await press(r, "TV: playing");
    expect(r.actions.at(-1)?.action.action).toBe("more-info");
    await press(r, "Temp: 21.456");
    expect(r.actions.at(-1)?.action.action).toBe("more-info");
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Lamp: on")); await r.settle();
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: "light.lamp" });
    const d = await setup({ ...card, force_dialog: true });
    await press(d, "Lamp: on");
    expect(d.calls).toHaveLength(0);
  });

  it("per-entity options: icon, show_state, attribute prefix and suffix, actions, state_color", async () => {
    const r = await setup({ ...card, entities: [{ entity: "sensor.mode", attribute: "level", prefix: "L", suffix: "!" , icon: "mdi:cog" }, { entity: "sensor.temp", show_state: false }, { entity: "light.lamp", state_color: false, tap_action: { action: "navigate", navigation_path: "/lovelace/lamp" }, double_tap_action: { action: "more-info" } }] });
    expect(r.text()).toContain("L3!");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:cog")).toBe(true);
    expect(r.text()).not.toContain("21");
    await press(r, "Lamp: on");
    expect(r.actions[0].action.navigation_path).toBe("/lovelace/lamp");
    await r.doubleTap(r.find("Pressable", (p) => p.props.accessibilityLabel === "Lamp: on")); await r.settle();
    expect(r.actions).toHaveLength(2);
    expect((await setup({ ...card, state_color: false })).findAll("Icon").some((i) => i.props.color === "on")).toBe(true);
    expect(valueText({ entity_id: "sensor.m", state: "eco", attributes: {} } as never, {})).toBe("eco");
  });

  it("appearance: image, darken_image, background_color, shadow", async () => {
    expect((await setup({ ...card, image: "/local/room.jpg" })).find("Image").props.path).toBe("/local/room.jpg");
    expect((await setup({ ...card, image: "/local/room.jpg", darken_image: true })).findAll("VStack").some((n) => n.props.background === "#000000" && n.props.backgroundOpacity === 0.35)).toBe(true);
    expect((await setup({ ...card, background_color: "yellow" })).findAll("VStack").some((n) => n.props.background === "#ffeb3b")).toBe(true);
    expect((await setup({ ...card, background_color: "rgba(0,0,255,0.5)" })).findAll("VStack").some((n) => n.props.background === "#0000ff80")).toBe(true);
    expect((await setup({ ...card, shadow: true })).findAll("Icon").some((i) => i.props.background === "#000000")).toBe(true);
    expect(colour("#abc")).toBe("#aabbcc");
  });

  it("unavailable entities: shown with a warning icon, or hidden with hide_unavailable", async () => {
    const c = { ...card, entities: ["light.gone", "light.lamp"] };
    const r = await setup(c);
    expect(r.findAll("Icon").some((i) => i.props.color === "warning")).toBe(true);
    expect(labels(await setup({ ...c, hide_unavailable: true }))).toHaveLength(1);
    expect((await setup(card, { ents: {} })).findAll("Icon").every((i) => i.props.color === "warning")).toBe(true);
  });

  it("card actions: tap, hold, double tap and a failed call", async () => {
    const r = await setup({ ...card, tap_action: { action: "navigate", navigation_path: "/lovelace/living-room" }, hold_action: { action: "navigate", navigation_path: "/h" } });
    await press(r, "Living Room");
    expect(r.actions[0].action.navigation_path).toBe("/lovelace/living-room");
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Living Room")); await r.settle();
    expect(r.actions[1].action.navigation_path).toBe("/h");
    const f = await setup(card, { serviceError: "EFAILED" });
    await press(f, "Lamp: on");
    expect(f.text()).toContain("!");
  });

  it("not supported options are accepted: camera_image, camera_view", async () => {
    expect((await setup({ ...card, camera_image: "camera.front", camera_view: "live" })).text()).toContain("Living Room");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup(card);
    await press(r, "Fireplace: off");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "switch.fireplace" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
