import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { headClickable, hasFoldAction, merged, padding } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

const base = {
  type: "custom:fold-entity-row",
  head: "light.bed_light",
  entities: ["light.bed_light", "light.ceiling_lights", { entity: "sensor.temp", name: "Temperature" }],
};
type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, opts: { language?: string; ents?: Record<string, unknown>; serviceError?: "EFAILED" } = {}) =>
  render(Card, {
    manifest, config: config as never, entities: (opts.ents ?? entities) as never, locale: { language: opts.language ?? "en", uses24h: true },
    ...(opts.serviceError ? { serviceError: opts.serviceError } : {}),
  });
const byLabel = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const chevron = (r: R) => r.findAll("Pressable").find((n) => n.children.some((c) => c.type === "Icon" && String(c.props.name).startsWith("mdi:chevron")))!;
const rows = (r: R) => r.findAll("ChildCard").map((n) => `${n.props.as}:${n.props.configPath}`);

describe("fold-entity-row (rows drawn by the app)", () => {
  it("shows only the head until the chevron is tapped", async () => {
    const r = await setup(base);
    expect(rows(r)).toEqual(["row:head"]);
    await r.press(chevron(r));
    expect(rows(r)).toEqual(["row:head", "row:entities[0]", "row:entities[1]", "row:entities[2]"]);
    expect(r.childCard(r.findAll("ChildCard")[3]!).card).toEqual({ entity: "sensor.temp", name: "Temperature" });
    await r.press(chevron(r));
    expect(rows(r)).toEqual(["row:head"]);
  });

  it("every row type goes to the app: strings, objects, sections, dividers, custom rows", async () => {
    const r = await setup({ ...base, open: true, entities: ["sensor.temp", { type: "section", label: "Group" }, { type: "divider" }, { type: "custom:slider-entity-row", entity: "light.bed_light" }, { type: "call-service", name: "Go", service: "x.y" }] });
    expect(rows(r)).toEqual(["row:head", "row:entities[0]", "row:entities[1]", "row:entities[2]", "row:entities[3]", "row:entities[4]"]);
    expect(r.childCard(r.findAll("ChildCard")[4]!).card.type).toBe("custom:slider-entity-row");
  });

  it("open: true starts unfolded", async () => {
    expect(rows(await setup({ ...base, open: true }))).toHaveLength(4);
  });

  it("padding indents the rows (default 24)", async () => {
    const find = (r: R, w: number) => r.findAll("VStack").some((n) => n.props.width === w);
    expect(find(await setup({ ...base, open: true }), 24)).toBe(true);
    expect(find(await setup({ ...base, open: true, padding: 5 }), 5)).toBe(true);
    expect(padding({ padding: -3 })).toBe(24);
  });

  it("head: a section is clickable by default and folds the fold", async () => {
    const r = await setup({ ...base, head: { type: "section", label: "Lights" } });
    await r.press(r.findAll("Pressable").find((n) => n.children.some((c) => c.type === "ChildCard"))!);
    expect(rows(r)).toHaveLength(4);
  });

  it("head: an entity object is handed over as written; entity is an alias of head", async () => {
    const r = await setup({ ...base, head: { entity: "light.bed_light", name: "Lamp", icon: "mdi:lamp" } });
    expect(r.childCard(r.find("ChildCard")).card).toEqual({ entity: "light.bed_light", name: "Lamp", icon: "mdi:lamp" });
    const a = await setup({ type: base.type, entity: "light.bed_light", entities: base.entities });
    expect(rows(a)[0]).toBe("row:entity");
  });

  it("items is the legacy name of entities", async () => {
    const r = await setup({ type: base.type, head: "light.bed_light", items: ["sensor.temp"], open: true });
    expect(rows(r)).toEqual(["row:head", "row:items[0]"]);
  });

  it("clickable: an entity head with its own action isn't wrapped; clickable: true wraps it", async () => {
    const plain = await setup(base);
    expect(plain.findAll("Pressable").filter((n) => n.children.some((c) => c.type === "ChildCard"))).toHaveLength(0);
    const forced = await setup({ ...base, clickable: true, head: { entity: "light.bed_light" } });
    expect(headClickable({ clickable: true }, { entity: "light.x", tap_action: { action: "none" } })).toBe(true);
    expect(forced.findAll("ChildCard")).toHaveLength(1);
    expect(headClickable({}, { entity: "light.x" })).toBe(false);
    expect(headClickable({}, { type: "section" })).toBe(true);
    expect(headClickable({}, { entity: "light.x", tap_action: { action: "none" } })).toBe(false);
    const off = await setup({ ...base, head: { type: "section", label: "S" }, clickable: false });
    expect(off.findAll("Pressable").filter((n) => n.children.some((c) => c.type === "ChildCard"))).toHaveLength(0);
  });

  it("nested folds are handed to the app too (the plugin draws them as rows)", async () => {
    const inner = { type: "custom:fold-entity-row", head: "light.bed_light", entities: ["sensor.temp"] };
    const r = await setup({ ...base, open: true, entities: [inner] });
    expect(rows(r)).toEqual(["row:head", "row:entities[0]"]);
    expect(r.childCard(r.findAll("ChildCard")[1]!).card).toEqual(inner);
  });

  it("a group head without entities explains why it can't fill the fold", async () => {
    const r = await setup({ type: base.type, head: "group.all_lights", open: true }, { ents: { "group.all_lights": { state: "on", attributes: { entity_id: ["light.bed_light"] } } } });
    expect(r.text()).toContain("group's members aren't in the config");
  });

  it("errors: no head, no entities, bad row", async () => {
    expect(await setup({ type: base.type, entities: ["light.bed_light"] }).then((r) => r.text())).toContain("No fold head");
    expect(await setup({ type: base.type, head: "light.bed_light", open: true }, { ents: {} }).then((r) => r.text())).toContain("`entities` must be a list");
    expect(await setup({ ...base, open: true, entities: [42] }).then((r) => r.text())).toContain("Row 1 isn't");
    expect(await setup({ ...base, open: true, entities: "light.x" }).then((r) => r.text())).toContain("`entities` must be a list");
  });

  it("cuts very long lists", async () => {
    const r = await setup({ ...base, open: true, entities: Array.from({ length: 45 }, () => "sensor.temp") });
    expect(r.text()).toContain("+5 more rows not shown");
    expect(rows(r)).toHaveLength(41);
  });

  it("mute is accepted; Hungarian", async () => {
    expect(rows(await setup({ ...base, mute: true }))).toHaveLength(1);
    expect(await setup({ type: base.type }, { language: "hu" }).then((r) => r.text())).toContain("Nincs megadva");
    const r = await setup(base, { language: "hu" });
    expect(r.findAll("Pressable").some((n) => n.props.accessibilityLabel === "Kinyitás")).toBe(true);
  });

  it("leaves nothing behind", async () => {
    const r = await setup({ ...base, open: true });
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});

describe("fold-entity-row (rows drawn by the plugin: group_config, state_color, fold_row actions)", () => {
  const withGroup = { ...base, open: true, group_config: { icon: "mdi:desk-lamp" } };

  it("group_config applies to the rows, not the head", async () => {
    const r = await setup(withGroup);
    expect(r.findAll("ChildCard")).toHaveLength(1); // the head
    const icons = r.findAll("Icon").map((n) => n.props.name);
    expect(icons.filter((i) => i === "mdi:desk-lamp")).toHaveLength(3);
    expect(r.text()).toContain("Temperature");
    expect(r.text()).toContain("21.5 °C");
    expect(merged({ entity: "a.b" }, { icon: "x", name: "g" }, true)).toEqual({ state_color: true, icon: "x", name: "g", entity: "a.b" });
    expect(merged({ entity: "a.b", name: "own" }, { name: "g" }, undefined).name).toBe("own");
  });

  it("state_color colours the icon of an active row", async () => {
    const r = await setup({ ...base, open: true, state_color: true });
    expect(r.findAll("Icon").some((n) => n.props.color === "accent")).toBe(true);
    expect(r.findAll("ChildCard")).toHaveLength(0);
  });

  it("an entity row opens more-info and toggles lights and switches", async () => {
    const r = await setup(withGroup);
    await r.press(byLabel(r, "Bed light"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "light.bed_light" }]);
    const t = r.findAll("Toggle");
    expect(t).toHaveLength(2);
    await r.toggle(t[1]!, true);
    expect(r.calls).toEqual([{ domain: "light", service: "toggle", data: {}, target: { entity_id: "light.ceiling_lights" } }]);
  });

  it("a failed toggle doesn't break the card", async () => {
    const r = await setup(withGroup, { serviceError: "EFAILED" });
    await r.toggle(r.findAll("Toggle")[1]!, true);
    expect(r.text()).toContain("Temperature");
  });

  it("perform-action tap actions named in the config run", async () => {
    const r = await setup({ ...withGroup, entities: [{ entity: "sensor.temp", tap_action: { action: "perform-action", perform_action: "script.turn_off", target: { entity_id: "sensor.temp" } } }] });
    await r.press(byLabel(r, "Temp"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["script.turn_off"]);
  });

  it("secondary_info: entity-id and last-changed", async () => {
    const r = await setup({ ...withGroup, entities: [{ entity: "sensor.temp", secondary_info: "entity-id" }, { entity: "light.ceiling_lights", secondary_info: "last-changed" }] });
    expect(r.text()).toContain("sensor.temp");
    expect(r.text()).toMatch(/(ago|\d)/);
  });

  it("section, divider and other row types in plugin-drawn mode", async () => {
    const r = await setup({ ...withGroup, entities: [{ type: "section", label: "Group" }, { type: "divider" }, { type: "custom:slider-entity-row", entity: "light.bed_light" }] });
    expect(r.text()).toContain("Group");
    expect(r.findAll("ChildCard").map((n) => `${n.props.as}:${n.props.configPath}`)).toContain("row:entities[2]");
  });

  it("tap_action fire-dom-event with fold_row on the head folds (the app can't run it)", async () => {
    const r = await setup({ ...base, head: { entity: "light.bed_light", tap_action: { action: "fire-dom-event", fold_row: true } } });
    expect(r.findAll("ChildCard")).toHaveLength(0);
    await r.press(byLabel(r, "Bed light"));
    expect(rows(r)).toEqual(["row:entities[0]", "row:entities[1]", "row:entities[2]"]);
    expect(r.actions).toEqual([]);
    expect(hasFoldAction({ hold_action: { action: "fire-dom-event", fold_row: true } })).toBe(true);
  });

  it("a row's own fold_row action folds its fold; the other rows stay with the app", async () => {
    const r = await setup({ ...base, open: true, entities: ["light.bed_light", { entity: "sensor.temp", tap_action: { action: "fire-dom-event", fold_row: true } }] });
    expect(rows(r)).toEqual(["row:head", "row:entities[0]"]);
    await r.press(byLabel(r, "Temp"));
    expect(r.text()).not.toContain("21.5");
  });

  it("an unavailable entity shows as unavailable without a switch", async () => {
    const r = await setup(withGroup, { ents: { ...entities, "light.ceiling_lights": "unavailable" } });
    expect(r.text()).toContain("unavailable");
    expect(r.findAll("Toggle")).toHaveLength(1);
  });

  it("nested folds in plugin-drawn mode, up to three levels", async () => {
    const g = { icon: "mdi:desk-lamp" };
    const inner = { type: "custom:fold-entity-row", head: "light.bed_light", open: true, group_config: g, entities: [{ type: "custom:fold-entity-row", head: "light.bed_light", open: true, group_config: g, entities: [{ type: "custom:fold-entity-row", head: "light.bed_light", open: true, group_config: g, entities: ["sensor.temp"] }] }] };
    const r = await setup({ ...withGroup, entities: [inner] });
    expect(r.text()).toContain("Folds can be nested three levels deep.");
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
