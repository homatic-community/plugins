import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { TEMPLATE_BUDGET } from "../src/index.tsx";
import { card, entities, manifest, mod, overview, type } from "./fixtures.ts";

type O = Record<string, JSONValue>;
type Opts = Parameters<typeof render>[1];
const setup = (config: O, extra: Partial<NonNullable<Opts>> = {}) =>
  render(Card, { manifest, entities: entities() as never, locale: { language: "en", uses24h: true }, history: mock.history.auto, config: config as never, ...extra });
const widths = (r: Awaited<ReturnType<typeof render>>, type: string) => r.findAll(type).map((n) => n.props.width).filter((w) => w !== undefined);

describe("card", () => {
  it("renders the overview: header, info, icons, bar, graph", async () => {
    const r = await setup(overview);
    for (const t of ["Living room", "Temperature", "21.6 °C", "48 %", "Ceiling", "Kitchen", "Coffee", "Door", "Closed", "76%"]) expect(r.text()).toContain(t);
    expect(r.find("Chart")).toBeTruthy();
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  it("says what's missing without rows", async () => {
    expect((await setup({ type })).text()).toContain("This Ultra Card has no rows.");
    expect((await setup({ type, layout: { rows: [] } })).text()).toContain("layout.rows");
    expect((await setup({ type, layout: "x" })).text()).toContain("no rows");
  });

  it("accepts top-level rows (docs format) and grants their entities", async () => {
    const r = await setup({ type, rows: [{ columns: [{ modules: [mod("info", { info_entities: [{ id: "a", entity: "sensor.temperature" }] })] }] }] });
    expect(r.text()).toContain("21.6 °C");
  });

  it("speaks Hungarian", async () => {
    const r = await setup(card([mod("info", { info_entities: [{ id: "a", entity: "light.kitchen" }] }), mod("bogus")]), { locale: { language: "hu", uses24h: true } });
    expect(r.text()).toContain("Ki");
    expect(r.text()).toContain("Ismeretlen modul: bogus");
  });

  it("unknown and unsupported modules show a note, the rest renders", async () => {
    const r = await setup(card([mod("text", { text: "ok" }), mod("navigation"), mod("fancy")]));
    expect(r.text()).toContain("ok");
    expect(r.text()).toContain("navigation: not available in the app (a navigation bar outside the card)");
    expect(r.text()).toContain("Unknown module: fancy");
  });
});

describe("layout", () => {
  it("default 1-col stacks columns; 1-3-2-3 splits the width with the gap", async () => {
    const cols = [{ id: "a", modules: [mod("text", { text: "A" })] }, { id: "b", modules: [mod("text", { text: "B" })] }];
    const stacked = await setup({ type, _config_version: 3, layout: { rows: [{ columns: cols }] } });
    expect(stacked.findAll("HStack").some((h) => h.props.spacing === 16)).toBe(false);
    const split = await setup({ type, _config_version: 3, layout: { rows: [{ column_layout: "1-3-2-3", gap: 12, columns: cols }] } });
    // 358 card − 16 frame = 342; minus a 12 gap = 330 → 110 + 220
    expect(widths(split, "VStack")).toEqual(expect.arrayContaining([110, 220]));
  });

  it("responsive column layout on mobile; desktop keeps the base", async () => {
    const row = { column_layout: "1-3-1-3-1-3", responsive_column_layouts: { mobile: { layout: "1-col" } }, columns: ["A", "B", "C"].map((t) => ({ id: t, modules: [mod("text", { text: t })] })) };
    const phone = await setup({ type, _config_version: 3, layout: { rows: [row] } });
    expect(phone.findAll("HStack").filter((h) => h.props.spacing === 16)).toHaveLength(0);
    const desk = await setup({ type, _config_version: 3, layout: { rows: [row] } }, { layout: { width: 600, viewportWidth: 1600, viewportHeight: 1000 } });
    expect(desk.findAll("HStack").filter((h) => h.props.spacing === 16)).toHaveLength(1);
  });

  it("configs before version 2 get 8 pt module margins", async () => {
    const old = await setup({ type, layout: { rows: [{ columns: [{ modules: [mod("text", { text: "x" })] }] }] } });
    expect(old.findAll("VStack").filter((v) => v.props.height === 8).length).toBeGreaterThanOrEqual(4);
    const v3 = await setup(card([mod("text", { text: "x" })]));
    expect(v3.findAll("VStack").filter((v) => v.props.height === 8)).toHaveLength(2); // the row's own 8 px padding
  });
});

describe("design options", () => {
  it("background, radius, uniform padding, border", async () => {
    const r = await setup(card([mod("text", { text: "x", design: { background_color: "#112233", border_radius: "40px", padding_top: "10px", padding_bottom: "10px", padding_left: "10px", padding_right: "10px", border_style: "solid", border_width: "2px", border_color: "red" } })]));
    expect(r.find("VStack", (n) => n.props.background === "#112233").props).toMatchObject({ backgroundOpacity: 1, cornerRadius: 24, padding: 10, borderWidth: 2, borderColor: "#ff0000" });
  });
  it("uneven padding and margins become spacer frames; text style is inherited", async () => {
    const r = await setup(card([mod("text", { text: "styled", design: { margin_left: "20px", padding_top: "4px", color: "var(--error-color)", font_size: "18px", font_weight: "bold", text_transform: "uppercase", text_align: "left" } })]));
    expect(r.findAll("VStack").some((v) => v.props.width === 20)).toBe(true);
    expect(r.findAll("VStack").some((v) => v.props.height === 4)).toBe(true);
    expect(r.find("Text").props).toMatchObject({ color: "error", size: 18, weight: "bold", alignment: "leading" });
    expect(r.text()).toContain("STYLED");
  });
  it("legacy fields and a /local/ background image", async () => {
    const r = await setup(card([mod("text", { text: "x", background_color: "green", border_radius: 6, design: { background_image_type: "url", background_image: "/local/bg.png" } })]));
    expect(r.find("Image").props.path).toBe("/local/bg.png");
    expect(r.find("VStack", (n) => n.props.background === "#008000").props.cornerRadius).toBe(6);
  });
  it("card-level background and border", async () => {
    const r = await setup(card([mod("text", { text: "x" })], { card_background: "#202020", card_border_radius: 16, card_border_width: 1, card_border_color: "#ffffff" }));
    expect(r.find("VStack", (n) => n.props.background === "#202020").props).toMatchObject({ cornerRadius: 16, borderWidth: 1, borderColor: "#ffffff" });
  });
});

describe("logic", () => {
  it("entity state conditions follow the state", async () => {
    const r = await setup(card([mod("text", { text: "Coffee on", display_mode: "every", display_conditions: [{ id: "1", type: "entity_state", entity: "switch.coffee", operator: "=", value: "on" }] })]));
    expect(r.text()).not.toContain("Coffee on");
    await r.setEntity("switch.coffee", "on");
    expect(r.text()).toContain("Coffee on");
  });
  it("any / every / never, attributes and design logic", async () => {
    const c = (o: O) => ({ id: "c", ...o });
    const r = await setup(card([
      mod("text", { text: "any", display_mode: "any", display_conditions: [c({ type: "entity_state", entity: "switch.coffee", value: "on" }), c({ type: "entity_attribute", entity: "light.living_room", attribute: "brightness", operator: ">=", value: 180 })] }, "1"),
      mod("text", { text: "every", display_mode: "every", display_conditions: [c({ type: "entity_state", entity: "switch.coffee", value: "on" }), c({ type: "entity_state", entity: "light.living_room", value: "on" })] }, "2"),
      mod("text", { text: "never", display_mode: "never" }, "3"),
      mod("text", { text: "logic", design: { logic_entity: "sensor.temperature", logic_operator: "<", logic_value: "10" } }, "4"),
    ]));
    expect(r.text()).toContain("any");
    expect(r.text()).not.toContain("every");
    expect(r.text()).not.toContain("never");
    expect(r.text()).not.toContain("logic");
  });
  it("time conditions use the app's clock", async () => {
    const at = new Date(2026, 11, 20, 9, 0).getTime();
    const cfg = card([mod("text", { text: "morning", display_mode: "every", display_conditions: [{ id: "t", type: "time", time_from: "06:00", time_to: "10:00" }] })]);
    expect((await setup(cfg, { now: at })).text()).toContain("morning");
    const r = await setup(cfg, { now: at });
    await r.advance(2 * 3_600_000);
    expect(r.text()).not.toContain("morning");
  });
  it("template conditions are rendered by HA from the config path", async () => {
    const r = await setup(card([mod("text", { text: "warm", display_mode: "every", display_conditions: [{ id: "t", type: "template", template: "{{ states('sensor.temperature') | float > 25 }}" }] })]));
    expect(r.text()).not.toContain("warm");
    expect(r.requests.some((q) => q.kind === "template" && (q.payload as { configPath: string }).configPath === "layout.rows[0].columns[0].modules[0].display_conditions[0].template")).toBe(true);
    await r.setEntity("sensor.temperature", "26");
    expect(r.text()).toContain("warm");
  });
  it("user visibility and devices", async () => {
    const cfg = card([mod("text", { text: "for Anna", user_visibility: { mode: "show", users: ["Anna"] } }, "a"), mod("text", { text: "not Anna", user_visibility: { mode: "hide", users: ["Anna"] } }, "b"), mod("text", { text: "desktop only", hidden_on_devices: ["mobile", "tablet"] }, "c")]);
    const anna = await setup(cfg);
    expect(anna.text()).toContain("for Anna");
    expect(anna.text()).not.toContain("not Anna");
    expect(anna.text()).not.toContain("desktop only");
    const bob = await setup(cfg, { user: { id: "u2", name: "Bob" }, layout: { width: 600, viewportWidth: 1600, viewportHeight: 900 } });
    expect(bob.text()).not.toContain("for Anna");
    expect(bob.text()).toContain("not Anna");
    expect(bob.text()).toContain("desktop only");
  });
  it("row and column conditions and card-level conditions", async () => {
    const r = await setup({ type, _config_version: 3, display_mode: "every", display_conditions: [{ id: "x", type: "entity_state", entity: "light.living_room", value: "on" }], layout: { rows: [
      { display_mode: "every", display_conditions: [{ id: "r", type: "entity_state", entity: "switch.coffee", value: "on" }], columns: [{ modules: [mod("text", { text: "row hidden" })] }] },
      { columns: [{ display_mode: "every", display_conditions: [{ id: "c", type: "entity_state", entity: "switch.coffee", value: "off" }], modules: [mod("text", { text: "column shown" })] }] },
    ] } });
    expect(r.text()).toBe("column shown");
    await r.setEntity("light.living_room", "off");
    expect(r.text()).toBe("");
  });
  it("only 8 templates subscribe; the rest show as visible", async () => {
    const mods = Array.from({ length: TEMPLATE_BUDGET + 2 }, (_, i) => mod("text", { text: `t${i}`, display_mode: "every", display_conditions: [{ id: "t", type: "template", template: "{{ true }}" }] }, `m${i}`));
    const r = await setup(card(mods));
    expect(r.subscriptions()).toBe(TEMPLATE_BUDGET);
    expect(r.text()).toContain(`t${TEMPLATE_BUDGET + 1}`);
  });
  it("unified templates: text, colour, icon, visibility, errors", async () => {
    const r = await setup(card([
      mod("text", { unified_template_mode: true, unified_template: "{\"content\": \"{{ states('sensor.humidity') }} %\", \"color\": \"#ff0000\"}" }, "a"),
      mod("text", { text: "hidden", unified_template_mode: true, unified_template: "{\"visible\": false}" }, "b"),
    ]));
    expect(r.text()).toContain("48 %");
    expect(r.getByText("48 %").props.color).toBe("#ff0000");
    expect(r.text()).not.toContain("hidden");
    const bad = await setup(card([mod("text", { unified_template_mode: true, unified_template: "{{ x" })]), { templates: () => undefined });
    expect(bad.text()).toContain("Template error");
  });
});

describe("actions", () => {
  it("module tap, hold and double tap", async () => {
    const r = await setup(card([mod("info", { info_entities: [{ id: "a", entity: "light.living_room" }], tap_action: { action: "toggle", entity: "light.living_room" }, hold_action: { action: "more-info", entity: "light.living_room" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } })]));
    const p = r.find("Pressable");
    await r.press(p);
    expect(r.calls).toEqual([{ domain: "light", service: "toggle", data: {}, target: { entity_id: "light.living_room" } }]);
    await r.longPress(p);
    await r.doubleTap(p);
    expect(r.actions.map((a) => a.action.action)).toEqual(["toggle", "more-info", "navigate"]);
  });
  it("a missing tap action on an entity module is the smart default (more-info for sensors)", async () => {
    const r = await setup(card([mod("bar", { entity: "sensor.phone_battery" })]));
    await r.press(r.find("Pressable"));
    expect(r.actions).toEqual([{ action: { action: "more-info", entity: "sensor.phone_battery" }, entity: "sensor.phone_battery" }]);
  });
  it("services from the config, with confirmation", async () => {
    const r = await setup(card([mod("button", { label: "Off", confirm_action: true, tap_action: { action: "perform-action", perform_action: "switch.turn_off", entity: "switch.coffee" } })]));
    await r.press(r.find("Pressable"));
    expect(r.calls).toEqual([{ domain: "switch", service: "turn_off", data: {}, target: { entity_id: "switch.coffee" } }]);
    expect(r.actions[0]!.action.confirmation).toBe(true);
  });
  it("action targets (target.entity_id) are readable, also on icons and dropdown options", async () => {
    const r = await setup(card([mod("button", { label: "Off", tap_action: { action: "perform-action", perform_action: "switch.turn_off", target: { entity_id: "switch.coffee" } } })]));
    await r.press(r.find("Pressable"));
    expect(r.calls).toEqual([{ domain: "switch", service: "turn_off", data: {}, target: { entity_id: "switch.coffee" } }]);
    const d = await setup(card([mod("dropdown", { options: [{ id: "o", label: "Kitchen on", action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.kitchen" } } }] })]));
    await d.pick(d.find("Picker"), "o");
    expect(d.calls).toEqual([{ domain: "light", service: "turn_on", data: {}, target: { entity_id: "light.kitchen" } }]);
  });
  it("entities inside tabs and nested layout modules are readable", async () => {
    const r = await setup(card([
      mod("tabs", { sections: [{ id: "t", title: "Tab", modules: [mod("info", { info_entities: [{ id: "a", entity: "sensor.temperature" }] }, "ti"), mod("bar", { entity: "sensor.phone_battery" }, "tb")] }] }, "tabs"),
      mod("horizontal", { modules: [mod("icon", { icons: [{ id: "i", entity: "light.living_room", name: "Ceiling", // An item action's `target.entity_id` would be 9 levels deep here; its `entity` (8) is granted.
        tap_action: { action: "perform-action", perform_action: "light.turn_off", entity: "light.kitchen" } }] }, "hi"),
        mod("text", { text: "coffee on", display_mode: "every", display_conditions: [{ id: "c", type: "entity_state", entity: "switch.coffee", value: "on" }] }, "ht")] }, "h"),
    ]));
    expect(r.text()).toContain("21.6 °C");
    expect(r.text()).toContain("76%");
    expect(r.text()).toContain("On");
    expect(r.text()).not.toContain("coffee on");
    await r.setEntity("switch.coffee", "on");
    expect(r.text()).toContain("coffee on");
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Ceiling"));
    expect(r.calls).toEqual([{ domain: "light", service: "turn_off", data: {}, target: { entity_id: "light.kitchen" } }]);
  });
  it("row actions override module actions", async () => {
    const r = await setup({ type, _config_version: 3, layout: { rows: [{ tap_action: { action: "navigate", navigation_path: "/lovelace/room" }, columns: [{ modules: [mod("bar", { entity: "sensor.phone_battery" })] }] }] } });
    expect(r.findAll("Pressable")).toHaveLength(1);
    await r.press(r.find("Pressable"));
    expect(r.actions[0]!.action).toEqual({ action: "navigate", navigation_path: "/lovelace/room" });
  });
  it("failed and refused actions show the error under the module", async () => {
    const r = await setup(card([mod("button", { label: "Go", tap_action: { action: "toggle", entity: "switch.coffee" } })]), { serviceError: "EFAILED" });
    await r.press(r.find("Pressable"));
    expect(r.text()).toContain("Failed (EFAILED)");
    const u = await setup(card([mod("button", { label: "Web", tap_action: { action: "url", url_path: "https://example.com" } })]));
    await u.press(u.find("Pressable"));
    expect(u.text()).toContain("Failed (EDENIED)");
  });
});
