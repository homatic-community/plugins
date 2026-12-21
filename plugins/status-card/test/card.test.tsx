import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { active, colour, itemsOf, rulesetMatch } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { areas, card, entities, floors } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
const setup = async (c: Cfg, o: { ents?: Record<string, unknown>; serviceError?: "EFAILED" } = {}) => {
  const r = await render(Card, { manifest, config: c, entities: (o.ents ?? entities()) as never, areas: areas as never, floors: floors as never, serviceError: o.serviceError, locale: { language: "en", uses24h: true } });
  await r.settle();
  return r;
};
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };
const t = async (c: Cfg, o = {}) => (await setup(c, o)).text();

describe("status-card", () => {
  it("shows a chip with the active count per domain and device class; chips with nothing active are hidden", async () => {
    const r = await setup(card);
    const x = r.text();
    expect(x).toContain("Light");
    expect(x).toContain("2");
    expect(x).toContain("Motion");
    expect(x).toContain("Door");
    expect(x).toContain("Climate");
    expect(r.findAll("Pressable").map((p) => p.props.accessibilityLabel)).toEqual(["Light", "Switch", "Motion", "Door", "Climate", "Media player"]);
    expect(await t({ ...card, content: ["binary_sensor - window"] })).toContain("Nothing is active");
    expect(active({ entity_id: "climate.x", state: "heat", attributes: { hvac_action: "idle" } } as never)).toBe(false);
  });

  it("show_total_entities, show_total_number, invert", async () => {
    const x = await t({ ...card, show_total_entities: true });
    expect(x).toContain("2/3");
    expect(await t({ ...card, content: ["light"], show_total_number: true })).toContain("2/3");
    const inv = await t({ ...card, content: ["light"], customization: [{ type: "light", invert: "true" }] });
    expect(inv).toContain("1");
    expect(inv).not.toContain("2");
  });

  it("customization: name, icon, colours, badge colours; card colours", async () => {
    const r = await setup({ ...card, content: ["light"], color: "#112233", badge_color: "#445566", badge_text_color: "#ffffff", customization: [{ type: "light", name: "Lamps", icon: "mdi:lamp", icon_color: "#ff0000", background_color: "#00ff00" }] });
    expect(r.text()).toContain("Lamps");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:lamp" && i.props.color === "#ff0000")).toBe(true);
    expect(r.findAll("VStack").some((n) => n.props.background === "#00ff00")).toBe(true);
    expect(r.findAll("Text").some((n) => n.props.background === "#445566" && n.props.color === "#ffffff")).toBe(true);
    expect(colour("var(--rgb-red)")).toBe("#f44336");
  });

  it("layout options: square, content_layout, hide_content_name, no_background, display_mode, no_scroll", async () => {
    expect((await setup({ ...card, square: true })).findAll("VStack").some((n) => n.props.cornerRadius === 6 && n.props.width === 84)).toBe(true);
    expect((await setup({ ...card, content_layout: "horizontal" })).findAll("HStack").some((n) => n.props.cornerRadius === 18)).toBe(true);
    expect(await t({ ...card, hide_content_name: true })).not.toContain("Light");
    expect((await setup({ ...card, no_background: true })).findAll("VStack").some((n) => n.props.background === "secondary")).toBe(false);
    expect(await t({ ...card, display_mode: "compact" })).not.toContain("Light");
    expect((await setup({ ...card, no_scroll: true })).findAll("ScrollView")).toHaveLength(0);
    const narrow = await render(Card, { manifest, config: card as never, entities: entities() as never, areas: areas as never, layout: { width: 200 } as never, locale: { language: "en", uses24h: true } });
    await narrow.settle();
    expect(narrow.findAll("HStack").filter((n) => n.props.spacing === 8).length).toBeGreaterThan(2);
  });

  it("popup lists the active entities: sort, list mode, areas, columns, tap opens more-info", async () => {
    const r = await setup({ ...card, content: ["light"] });
    await press(r, "Light");
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("Kitchen light");
    expect(r.text()).toContain("Hall light");
    expect(r.text()).not.toContain("Bed light");
    expect(r.text()).toContain("Kitchen");
    await press(r, "Hall light");
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "light.hall" });
    const list = await setup({ ...card, content: ["light"], list_mode: true, ungroup_areas: true, popup_sort: "state", columns: 2 });
    await press(list, "Light");
    expect(list.text()).toContain("on");
    await list.dismiss(list.find("Modal"));
    await list.settle();
    expect(list.find("Modal").props.presented).toBe(false);
  });

  it("filters: area, floor, hidden entities, hidden areas", async () => {
    expect(await t({ ...card, content: ["light"], area: "kitchen" })).toContain("1");
    expect(await t({ ...card, content: ["light"], floor: ["up"] })).toContain("Nothing is active");
    expect(await t({ ...card, content: ["light"], hidden_entities: ["light.kitchen"] })).toContain("1");
    expect(await t({ ...card, content: ["light"], hidden_areas: ["kitchen", "hall"] })).toContain("Nothing is active");
  });

  it("rulesets (groups) and extra entities", async () => {
    const r = await setup({ ...card, content: ["ground_lights", "switch.pump"], extra_entities: ["switch.pump"], rulesets: [{ group_id: "ground_lights", group_icon: "mdi:floor-plan", domain: "light", area: ["kitchen", "hall"] }], customization: [{ type: "switch.pump", name: "Pump chip" }] });
    expect(r.text()).toContain("Ground lights");
    expect(r.text()).toContain("Pump chip");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:floor-plan")).toBe(true);
    const hidden = await t({ ...card, content: ["switch.pump"], extra_entities: ["switch.pump"], customization: [{ type: "switch.pump", state: "off", invert_state: "false" }] });
    expect(hidden).toContain("Nothing is active");
    expect(itemsOf({ content: ["x - y", "light"] }).map((i) => i.kind)).toEqual(["deviceClass", "domain"]);
    expect(rulesetMatch({ state: "on*", name: "*light" }, { entity_id: "light.a", state: "on", attributes: { friendly_name: "A light" } } as never, [])).toBe(true);
  });

  it("actions: tap action on a chip, hold, double tap, failure", async () => {
    const r = await setup({ ...card, content: ["light"], customization: [{ type: "light", tap_action: { action: "navigate", navigation_path: "/lovelace/lights" }, hold_action: { action: "navigate", navigation_path: "/h" } }], double_tap_action: { action: "navigate", navigation_path: "/d" } });
    await press(r, "Light");
    expect(r.actions[0].action.navigation_path).toBe("/lovelace/lights");
    expect(r.find("Modal").props.presented).toBe(false);
    await r.longPress(r.find("Pressable", (p) => p.props.accessibilityLabel === "Light")); await r.settle();
    expect(r.actions[1].action.navigation_path).toBe("/h");
    await r.doubleTap(r.find("Pressable", (p) => p.props.accessibilityLabel === "Light")); await r.settle();
    expect(r.actions[2].action.navigation_path).toBe("/d");
    const f = await setup({ ...card, content: ["light"], tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.hall" } } }, { serviceError: "EFAILED" });
    await press(f, "Light");
    expect(f.text()).toContain("The action failed (EFAILED).");
  });

  it("errors: no content, hide_card_if_empty, unreadable entities, person is not listed", async () => {
    expect(await t({ type: "custom:status-card" })).toContain("Nothing to show");
    expect((await setup({ ...card, hide_card_if_empty: true }, { ents: {} })).findAll("Text")).toHaveLength(0);
    expect(await t(card, { ents: {} })).toContain("Nothing is active");
    expect(await t({ ...card, content: ["person"], hide_person: false, person_home_color: "green" })).toContain("Nothing is active");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, content: ["light"], tap_action: { action: "toggle", entity: "light.hall" } });
    await press(r, "Light");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.hall" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
