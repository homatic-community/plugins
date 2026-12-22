import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { blocks, colour, legacyRows, slideAt, stateContent, templatePaths, thresholdColour, truthy } from "../src/model.ts";
import { config, entities, templates } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; language?: string; layout?: { width: number } } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), templates, locale: { language: o.language ?? "en", uses24h: true }, ...(o.layout ? { layout: o.layout } : {}) } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;

describe("vehicle-status-card", () => {
  it("shows the name, indicators with names and states", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("My EV");
    expect(t).toContain("Lock");
    expect(t).toContain("Locked");
    expect(t).toContain("64 %");
  });
  it("indicator tap opens more-info; hold and double tap use their actions", async () => {
    const cfg = { ...config, indicator_rows: [{ row_items: [{ type: "entity", entity: "lock.car_lock", hold_action: { action: "toggle" }, double_tap_action: { action: "more-info" } }] }] };
    const r = await setup({ config: cfg });
    await r.press(btn(r, "Car lock"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "lock.car_lock" });
    await r.doubleTap(btn(r, "Car lock"));
    expect(r.actions).toHaveLength(2);
  });
  it("indicator options: icon, color, hide parts, reverse, size", async () => {
    const cfg = { ...config, indicator_rows: [{ global_icon_size: 30, row_items: [
      { type: "entity", entity: "sensor.car_soc", icon: "mdi:flash", color: "#ff0000", show_name: true, name: "Charge", column_reverse: true },
      { type: "entity", entity: "sensor.car_range", show_icon: false, show_state: false, show_name: true },
      { type: "entity", entity: "sensor.car_range", ignore_global: true, icon_size: 16, row_reverse: true },
    ] }] };
    const r = await setup({ config: cfg });
    const icons = r.findAll("Icon").filter((i) => i.props.name === "mdi:flash");
    expect(icons[0]!.props).toMatchObject({ color: "#ff0000", size: 30 });
    expect(r.text()).toContain("Charge");
    expect(r.findAll("Icon").some((i) => i.props.size === 16)).toBe(true);
  });
  it("state_content and attributes", () => {
    const e = { entity_id: "sensor.x", state: "5", attributes: { unit_of_measurement: "A", mode: "eco" }, last_changed: "2026-12-20T10:00:00", last_updated: "" };
    expect(stateContent(e, ["state", "mode"])).toBe("5 A · eco");
    expect(stateContent(e, undefined, "mode")).toBe("eco");
  });
  it("templates: state_template and visibility, within the budget", async () => {
    const cfg = { ...config, indicator_rows: [{ row_items: [
      { type: "entity", entity: "lock.car_lock", name: "Hidden", show_name: true, visibility: "{{ is_state('lock.car_lock', 'unlocked') }}" },
      { type: "entity", entity: "lock.car_lock", state_template: "{{ 'unlocked' }} now" },
    ] }] };
    const r = await setup({ config: cfg });
    expect(r.text()).not.toContain("Hidden");
    expect(r.subscriptions()).toBeLessThanOrEqual(8);
    expect(templatePaths({ indicator_rows: [{ row_items: Array.from({ length: 12 }, () => ({ type: "entity", entity: "x.y", state_template: "{{ 1 }}" })) }] }).size).toBe(8);
    expect(truthy("False")).toBe(false);
    expect(truthy("yes")).toBe(true);
  });
  it("group: opens a sheet with its items", async () => {
    const r = await setup();
    expect(r.findAll("Modal").some((m) => m.props.presented)).toBe(false);
    await r.press(btn(r, "Tires"));
    expect(r.text()).toContain("Front left");
    expect(r.text()).toContain("2.4 bar");
  });
  it("row alignment and no_wrap", async () => {
    const wrap = await setup({ config: { ...config, indicator_rows: [{ alignment: "justify", no_wrap: true, row_items: config.indicator_rows[0]!.row_items }] } });
    expect(wrap.findAll("ScrollView").length).toBeGreaterThan(0);
    const narrow = await setup({ layout: { width: 200 } });
    expect(narrow.findAll("HStack").length).toBeGreaterThan(2);
  });
  it("legacy indicators map to rows", () => {
    const rows = legacyRows({ single: [{ entity: "lock.a", action_config: { tap_action: { action: "more-info" } } }], group: [{ name: "G", items: [{ entity: "lock.b" }] }] });
    expect(rows[0]!.row_items).toHaveLength(2);
  });
  it("range bar: value, threshold colour, charging, target line", async () => {
    const r = await setup();
    expect(r.text()).toContain("64 %");
    expect(r.text()).toContain("312 km");
    const bar = r.find("Progress");
    expect(bar.props.value).toBeCloseTo(0.64);
    expect(bar.props.color).toBe("#008000");
    expect(bar.props.thickness).toBe(14);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:lightning-bolt")).toBe(true);
    expect(thresholdColour(10, [{ value: 0, color: "red" }, { value: 20, color: "orange" }])).toBe("#ff0000");
    expect(blocks([{ value: 0, color: "red" }, { value: 50, color: "green" }], 100)).toEqual([{ from: 0, to: 0.5, color: "#ff0000" }, { from: 0.5, to: 1, color: "#008000" }]);
  });
  it("range bar options: color_blocks, max_value, bar_background, inside value, hide_icon, layout row", async () => {
    const cfg = { ...config, range_info: [{ energy_level: { entity: "sensor.car_range", max_value: 600, value_position: "inside", hide_icon: true }, color_blocks: true, color_thresholds: [{ value: 0, color: "red" }, { value: 50, color: "green" }], bar_background: "#222222" },
      { energy_level: { entity: "sensor.car_soc" } }], layout_config: { range_info_config: { layout: "row" } } };
    const r = await setup({ config: cfg });
    const bars = r.findAll("Progress");
    expect(bars[0]!.props.value).toBeCloseTo(0.52);
    expect(bars[0]!.props.segments).toHaveLength(2);
    expect(bars[0]!.props.trackColor).toBe("#222222");
    expect(bars).toHaveLength(2);
  });
  it("range bar visibility_template hides it", async () => {
    const r = await setup({ config: { ...config, range_info: [{ energy_level: { entity: "sensor.car_soc" }, visibility_template: "{{ is_state('lock.car_lock', 'unlocked') }}" }] } });
    expect(r.findAll("Progress")).toHaveLength(0);
  });
  it("images: only /local files, swipe changes the slide, pagination, autoplay", async () => {
    const r = await setup();
    expect(r.find("Image").props.path).toBe("/local/car/side.png");
    expect(r.findAll("VStack").filter((v) => v.props.width === 6)).toHaveLength(2);
    await r.swipe(r.find("Swipe", (n) => n.props.onSwipe !== undefined && r.findAll("Image").length > 0), "left");
    expect(r.find("Image").props.path).toBe("/local/car/front.png");
    const auto = await setup({ config: { ...config, layout_config: { images_swipe: { autoplay: true, delay: 2000, hide_pagination: true, height: 100 } } } });
    expect(auto.find("Image").props.height).toBe(100);
    auto.advance(2100);
    await auto.settle();
    expect(auto.find("Image").props.path).toBe("/local/car/front.png");
    expect(auto.findAll("VStack").filter((v) => v.props.width === 6)).toHaveLength(0);
    expect(slideAt(3, 7000, 2000, true)).toBe(0);
    expect(slideAt(3, 7000, 2000, false)).toBe(2);
  });
  it("images from an entity", async () => {
    const r = await setup({ config: { type: "custom:vehicle-status-card", images: [{ image_entity: "sensor.car_soc" }] } });
    expect(r.find("Image").props.entity).toBe("sensor.car_soc");
  });
  it("buttons: grid of two, primary and secondary, notify badge from a template", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Doors");
    expect(t).toContain("Locked");
    expect(r.findAll("Pressable").filter((p) => p.props.width !== undefined && p.props.cornerRadius === 12)).toHaveLength(4);
  });
  it("button opens its default card in a sheet; items open more-info", async () => {
    const r = await setup();
    await r.press(btn(r, "Doors"));
    expect(r.text()).toContain("Driver door");
    await r.press(btn(r, "Driver door"));
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "binary_sensor.car_door" });
  });
  it("button_type action runs tap_action; card_type custom uses ChildCard; tire card shows pressures", async () => {
    const r = await setup();
    await r.press(btn(r, "Climate"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "toggle" }, entity: "switch.car_climate" });
    await r.press(btn(r, "Tires"));
    expect(r.text()).toContain("Tire pressure");
    expect(r.text()).toContain("2.4 bar");
    expect(r.text()).toContain("FL");
    await r.press(btn(r, "Extra"));
    expect(r.find("ChildCard").props.configPath).toBe("button_cards[3].sub_card.custom_card[0]");
  });
  it("tire card rotates", async () => {
    const r = await setup();
    await r.press(btn(r, "Tires"));
    await r.press(btn(r, "Rotate"));
    expect(r.find("Path", (p) => String(p.props.d).includes("H110"))).toBeDefined();
  });
  it("button options: vertical layout, transparent, show_* and hide_button", async () => {
    const cfg = { ...config, button_cards: [
      { name: "A", icon: "mdi:car", entity: "lock.car_lock", layout: "vertical", transparent: true, show_secondary: false },
      { name: "B", icon: "mdi:car", show_primary: false, show_icon: false, hide_button: true },
      { name: "C", icon: "mdi:car", primary_info: "state", entity: "lock.car_lock", state_content: ["state", "friendly_name"] },
    ] };
    const r = await setup({ config: cfg });
    expect(btn(r, "A").props.background).toBe("none");
    expect(btn(r, "B")).toBeUndefined();
    expect(r.text()).toContain("Locked");
  });
  it("button_grid: rows with swipe pages; columns", async () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ name: `B${i}`, icon: "mdi:car", button_type: "action" }));
    const r = await setup({ config: { ...config, images: undefined as never, button_cards: many, layout_config: { button_grid: { rows: 1, columns: 2, swipe: true } } } });
    expect(btn(r, "B0")).toBeDefined();
    expect(btn(r, "B2")).toBeUndefined();
    await r.swipe(r.find("Swipe"), "left");
    expect(btn(r, "B2")).toBeDefined();
  });
  it("section_order, hide_card_name and hide", async () => {
    const r = await setup({ config: { ...config, layout_config: { section_order: ["buttons", "indicators"], hide_card_name: true } } });
    expect(r.text()).not.toContain("My EV");
    expect(r.findAll("Progress")).toHaveLength(0);
    const t = r.toString();
    expect(t.indexOf("Doors")).toBeLessThan(t.indexOf("Lock"));
    const h = await setup({ config: { ...config, layout_config: { hide: { buttons: true, card_name: true } } } });
    expect(h.text()).not.toContain("Doors");
    expect(h.text()).not.toContain("My EV");
  });
  it("custom_background uses a /local image", async () => {
    const r = await setup({ config: { ...config, layout_config: { custom_background: { url: "/local/bg.png" } } } });
    expect(r.findAll("Image").some((i) => i.props.path === "/local/bg.png")).toBe(true);
  });
  it("colour helper", () => {
    expect(colour("var(--primary-color)")).toBe("accent");
    expect(colour("rgb(1, 2, 3)")).toBe("#010203");
    expect(colour("nope")).toBeUndefined();
  });
  it("unavailable entities and a failed action", async () => {
    const r = await setup({ ents: entities({ unavailable: true }) });
    expect(r.text()).toContain("Unavailable");
    const f = await render(Card, { manifest, config: { ...config, button_cards: [{ name: "Go", button_type: "action", entity: "switch.car_climate", tap_action: { action: "toggle" } }] }, entities: entities(), locale: { language: "en", uses24h: true }, serviceError: "EFAILED" });
    await f.press(btn(f, "Go"));
    await f.settle();
    expect(f.text()).toContain("The action failed.");
  });
  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Zárva");
  });
  it("empty config shows a hint; mini_map is not drawn", async () => {
    expect((await setup({ config: { type: "custom:vehicle-status-card" } })).text()).toContain("Configure at least one section");
    const r = await setup({ config: { ...config, mini_map: { entities: ["device_tracker.car"] } } });
    expect(r.text()).not.toContain("device_tracker");
  });
});
