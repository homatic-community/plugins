import { describe, expect, it } from "vitest";
import { mock, render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { colour, durationCfg, entriesOf, fecha, hiddenOf, humanize, relative, stateMapOf, wildcard, prettyState, neededAttributes, attributesOf, dateText } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, card, entities, history, multi } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
type Opts = { hist?: unknown; ents?: Record<string, unknown>; language?: string; m?: unknown; serviceError?: "EFAILED" };
const setup = async (c: Cfg, o: Opts = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, history: (o.hist ?? history) as never, now: NOW, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
  await r.settle();
  await r.settle();
  return r;
};
const t = async (c: Cfg, o: Opts = {}) => (await setup(c, o)).text();

describe("logbook-card", () => {
  it("lists the state entries newest first with state, duration and dates, under the default title", async () => {
    const x = await t(card);
    expect(x).toContain("Hall light History");
    expect(x.indexOf("On")).toBeLessThan(x.indexOf("Off"));
    expect(x).toContain("2 hours");
    expect(x).toContain("Jun 15, 2026");
    expect(x).toMatch(/Jun 14, 2026, 6:00 AM - Jun 15, 2026, 6:00 AM|Jun 1[45], 2026/);
  });

  it("squashes repeated states, joins `unknown` to the previous state, drops short entries", async () => {
    const r = await setup(card);
    const labels = r.findAll("Text").map((n) => r.text(n)).filter((x) => x === "On" || x === "Off" || x === "Unknown");
    expect(labels).toEqual(["On", "Off", "On", "Off", "On", "Off"]);
    const min = await setup({ ...card, minimal_duration: 3600 });
    const left = min.findAll("Text").map((n) => min.text(n)).filter((x) => x === "On" || x === "Off");
    expect(left.length).toBeLessThan(labels.length);
  });

  it("window: hours_to_show and history (days)", async () => {
    expect(await t({ ...card, hours_to_show: 1 })).not.toContain("Off");
    const r = await setup({ ...card, history: 1 });
    expect(r.requests.find((q) => q.kind === "history")!.payload).toMatchObject({ hours: 24 });
    const h = await setup({ ...card, hours_to_show: 5000 });
    expect(h.requests.find((q) => q.kind === "history")!.payload).toMatchObject({ hours: 744 });
  });

  it("order and size: desc, max_items, collapse, scroll, no_event", async () => {
    const asc = await t({ ...card, desc: false });
    expect(asc.indexOf("Off")).toBeLessThan(asc.indexOf("On"));
    const few = await setup({ ...card, max_items: 2 });
    expect(few.findAll("Icon").length).toBe(2);
    const c = await setup({ ...card, collapse: 2 });
    expect(c.findAll("Icon").length).toBe(2);
    await c.press(c.find("Pressable", (p) => p.props.accessibilityLabel === "Show more"));
    await c.settle();
    expect(c.findAll("Icon").length).toBeGreaterThan(2);
    await c.press(c.find("Pressable", (p) => p.props.accessibilityLabel === "Show less"));
    expect(c.findAll("Icon").length).toBe(2);
    expect((await setup(card)).find("ScrollView").props.maxHeight).toBe(345);
    expect((await setup({ ...card, scroll: false })).findAll("ScrollView")).toHaveLength(0);
    expect(await t({ ...card, no_event: "Nothing" }, { hist: () => [] })).toContain("Nothing");
    expect(await t(card, { hist: () => [] })).toContain("No event on the period");
  });

  it("title, show options, separator, group_by_day", async () => {
    expect(await t({ ...card, title: "Hall" })).toContain("Hall");
    expect(await t({ ...card, title: "Hall" })).not.toContain("History");
    const x = await setup({ ...card, show: { state: false, duration: false, start_date: false, end_date: false, icon: false } });
    expect(x.findAll("Icon")).toHaveLength(0);
    expect(x.text()).not.toContain("hour");
    expect(x.text()).not.toContain("Jun");
    expect(await t({ ...card, show: { start_date: false } })).not.toMatch(/ - /);
    expect((await setup({ ...card, show: { end_date: false } })).text()).toContain("Jun");
    const sep = await setup({ ...card, show: { separator: true }, separator_style: { width: 2, color: "#ff0000" } });
    expect(sep.findAll("VStack").some((n) => n.props.height === 2 && n.props.background === "#ff0000")).toBe(true);
    const g = await setup({ ...card, group_by_day: true, hours_to_show: 100 });
    expect(g.findAll("Text").filter((n) => n.props.weight === "bold").length).toBeGreaterThan(2);
  });

  it("state_map: label, icon, icon_color, wildcard, attribute match", async () => {
    const r = await setup({ ...card, state_map: [{ value: "on", label: "Lit", icon: "mdi:lightbulb-on", icon_color: "#ffcc00", attributes: [{ name: "color", value: "cool" }] }, { value: "o*", label: "Other" }] });
    expect(r.text()).toContain("Lit");
    expect(r.text()).toContain("Other");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:lightbulb-on" && i.props.color === "#ffcc00")).toBe(true);
    expect(wildcard("a*b").test("axxb")).toBe(true);
    expect(wildcard("a.b").test("axb")).toBe(false);
    expect(prettyState("not_home")).toBe("Not home");
    expect(prettyState("21.5", "°C")).toBe("21.5 °C");
    expect(await t({ ...card, entity: "sensor.temp" })).toContain("21.5 °C");
  });

  it("hidden_state: strings, wildcards, hidden config with attribute", async () => {
    expect(await t({ ...card, hidden_state: ["off"] })).not.toContain("Off");
    expect(await t({ ...card, hidden_state: ["o*"] })).not.toContain("Off");
    expect(await t({ ...card, hidden_state: [{ state: "on", attribute: { name: "color", value: "cool" } }] })).toContain("On");
    const none = await setup({ ...card, hidden_state: [{ attribute: { name: "brightness", value: "999", hideIfMissing: true } }] });
    expect(none.text()).toContain("On");
    expect(none.text()).not.toContain("Off");
    const pts = [{ t: 0, s: "on", a: 1 }, { t: 10, s: "off" }];
    expect(entriesOf(pts as never, {}, { entity: "x", name: "x", now: 20, map: [], hidden: hiddenOf(["on"]), labelOf: (s) => s })).toHaveLength(1);
  });

  it("attributes: label, date type, url type, list and object values", async () => {
    const r = await setup({ ...card, attributes: [{ value: "brightness", label: "Level" }, "color", { value: "since", type: "date" }] });
    expect(r.text()).toContain("Level");
    expect(r.text()).toContain("255");
    expect(r.text()).toContain("cool");
    expect(r.text()).toContain("Jun 15, 2026");
    const url = await setup({ ...card, attributes: [{ value: "color", type: "url", link_label: "Open" }] });
    expect(url.text()).toContain("Open");
    expect(neededAttributes(attributesOf(["a", "b", "c", "d"]), [], [])).toEqual(["a", "b", "c"]);
    expect(stateMapOf([{ value: "x", attributes: [{ name: "q", value: "1" }] }])[0].attrs).toHaveLength(1);
  });

  it("date_format: fecha tokens and relative; duration options and labels", async () => {
    expect(await t({ ...card, date_format: "YYYY-MM-DD HH:mm" })).toContain("2026-06-15 10:00");
    expect(await t({ ...card, date_format: "relative" })).toMatch(/hours? ago|yesterday/);
    expect(fecha(NOW, "dddd Do MMMM YY [at] h:mm a", "en")).toBe("Monday 15th June 26 at 12:00 pm");
    expect(dateText(NOW, undefined, NOW, "en")).toContain("2026");
    expect(relative(NOW - 3 * 86_400_000, NOW, "en")).toBe("3 days ago");
    const s = strings("en");
    expect(humanize(90 * 60_000, durationCfg({}), s)).toBe("2 hours");
    expect(humanize(90 * 60_000, durationCfg({ duration: { largest: "full" } }), s)).toBe("1 hour, 30 minutes");
    expect(humanize(90 * 60_000, durationCfg({ duration: { largest: 2, delimiter: " + " } }), s)).toBe("1 hour + 30 minutes");
    expect(humanize(90_000, durationCfg({ duration: { largest: 2, units: ["m", "s"], labels: { minute: "min", second: "sec" } } }), s)).toBe("1min 30sec");
    expect(humanize(2 * 86_400_000 + 3_600_000, durationCfg({ duration_labels: { days: "${value}d" } }), s)).toBe("2d");
    expect(await t({ ...card, duration: { largest: "full", labels: { hour: "h", minute: "m" } } })).toMatch(/\dh/);
  });

  it("multiple logbook: entity names, labels, per-entity options, title, combined order", async () => {
    const r = await setup({ ...multi, title: "Home" });
    expect(r.text()).toContain("Home");
    expect(r.text()).toContain("Hall light");
    expect(r.text()).toContain("Front door");
    expect(r.text()).toContain("Closed");
    const noName = await t({ ...multi, show: { entity_name: false } });
    expect(noName).not.toContain("Front door");
    const own = await t({ ...multi, entities: [{ entity: "light.hall", hidden_state: ["off"], state_map: [{ value: "on", label: "Bright" }] }, { entity: "sensor.door", show_history: false }] });
    expect(own).toContain("Bright");
    expect(own).not.toContain("Open");
    const untitled = await t({ type: "custom:multiple-logbook-card", entities: ["light.hall"] });
    expect(untitled).not.toContain("History");
    const bad = await t({ type: "custom:multiple-logbook-card", entities: [] });
    expect(bad).toContain("Missing entity");
    expect(colour("tomato")).toBeUndefined();
  });

  it("actions on the title and entity names: more-info default, hold, double tap", async () => {
    const r = await setup({ ...card, hold_action: { action: "navigate", navigation_path: "/h" }, double_tap_action: { action: "more-info" } });
    const title = () => r.find("Pressable", (p) => p.props.accessibilityLabel === "light.hall");
    await r.press(title()); await r.settle();
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "light.hall" });
    await r.longPress(title()); await r.settle();
    expect(r.actions[1].action.action).toBe("navigate");
    await r.doubleTap(title()); await r.settle();
    expect(r.actions).toHaveLength(3);
    const m = await setup(multi);
    await m.press(m.find("Pressable", (p) => p.props.accessibilityLabel === "sensor.door"));
    await m.settle();
    expect(m.actions[0].entity).toBe("sensor.door");
    const none = await setup({ ...card, tap_action: { action: "none" } });
    await none.press(none.find("Pressable", (p) => p.props.accessibilityLabel === "light.hall"));
    expect(none.actions).toHaveLength(0);
    const fail = await setup({ ...card, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED" });
    await fail.press(fail.find("Pressable", (p) => p.props.accessibilityLabel === "light.hall"));
    await fail.settle();
    expect(fail.text()).toContain("!");
  });

  it("custom_logs and custom_log_map are accepted and ignored", async () => {
    expect(await t({ ...card, custom_logs: true, custom_log_map: [{ name: "x", message: "y" }] })).toContain("On");
  });

  it("errors: no entity, history not permitted, unreadable entity, unavailable entity, empty history, update live", async () => {
    expect(await t({ type: "custom:logbook-card" })).toContain("Missing entity");
    const m = { ...manifest, permissions: { ...manifest.permissions, history: false } };
    expect(await t(card, { m })).toContain("isn't readable");
    expect(await t({ ...card, entity: "light.nope" }, { ents: {} })).toBeTruthy();
    expect(await t(card, { ents: { "light.hall": "unavailable" } })).toContain("History");
    const r = await setup(card);
    const before = r.findAll("Icon").length;
    await r.setEntity("light.hall", "off");
    await r.settle();
    expect(r.findAll("Icon").length).toBeGreaterThanOrEqual(before);
  });

  it("works with the mock history generator", async () => {
    const r = await render(Card, { manifest, config: { ...card, entity: "light.hall" }, entities: entities() as never, history: mock.history.auto, now: mock.NOW, locale: { language: "en", uses24h: true } });
    await r.settle(); await r.settle();
    expect(r.text()).toContain("History");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, tap_action: { action: "toggle", entity: "light.desk" } });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "light.hall"));
    await r.settle();
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
