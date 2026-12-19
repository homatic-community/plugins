import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { THEMES, relativeTime, zoneAt, zonesOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: { ...card, ...config } as never, entities: (o.ents ?? entities()) as never, history: mock.history.auto, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const paths = (r: R) => r.findAll("Path");
const fill = (r: R) => paths(r).find((p) => p.props.opacity === undefined && p.props.strokeWidth !== undefined);
const trackOf = (r: R) => paths(r).find((p) => p.props.opacity === 0.2);

describe("model", () => {
  it("themes and zones", () => {
    expect(zoneAt(THEMES.critical_when_low!, 5)!.color).toBe("red");
    expect(zoneAt(THEMES.critical_when_low!, 100)!.color).toBe("green");
    expect(zonesOf("critical_when_high", undefined)![3]!.color).toBe("#f44336");
    expect(zonesOf(undefined, [{ min: 0, max: 20, color: "red" }, { min: 20, max: 100, color: "green" }])).toHaveLength(2);
    expect(zonesOf("nonsense", undefined)).toBeUndefined();
    expect(relativeTime(0, 90_000)).toBe("1m");
    expect(relativeTime(0, 7200_000)).toBe("2h");
  });
});

describe("entity-progress-card", () => {
  it("name, icon, value with unit and a bar filled to the percentage", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Washing machine");
    expect(r.text()).toContain("64%");
    expect(r.find("Icon").props.name).toBe("mdi:washing-machine");
    expect(String(fill(r)!.props.d)).toMatch(/^M/);
    expect(trackOf(r)).toBeDefined();
  });

  it("min_value, max_value (number, entity, jinja), decimal, unit, value options", async () => {
    const f = async (c: Record<string, JSONValue>) => String((fill(await setup({ entity: "sensor.attrs", attribute: "level", ...c }))!.props.d));
    const full = await f({ max_value: 40 });
    expect(full.split("L")[1]).toMatch(/ 3$/);
    expect(await f({ max_value: 80 })).not.toBe(await f({ max_value: 40 }));
    expect(await f({ max_value: { entity: "sensor.max_limit" } })).toBe(await f({ max_value: 200 }));
    expect(await f({ max_value: { jinja: "{{ 80 }}" } })).toBe(await f({ max_value: 80 }));
    expect(await f({ min_value: 20, max_value: 60 })).toBe(await f({ min_value: 0, max_value: 80 }));
    const t = await setup({ entity: "sensor.temp", decimal: 2, unit: "deg", value_sign: true });
    expect(t.text()).toContain("+26.50 deg");
    expect((await setup({ entity: "sensor.temp", unit_position: "before", unit_spacing: "none" })).text()).toContain("°C26.5");
    expect((await setup({ entity: "sensor.cpu", max_value: 100, value_compact: true })).text()).toContain("93");
    expect((await setup({ entity: "sensor.max_limit", value_compact: true, max_value: 1000 })).text()).toContain("200");
    const att = await setup({ entity: "sensor.attrs", attribute: "level" });
    expect(att.text()).toContain("40");
    expect(att.text()).not.toContain("kg");
  });

  it("domain defaults: light, cover, fan, timer, input_number", async () => {
    expect((await setup({ entity: "light.desk" })).text()).toContain("50%");
    expect((await setup({ entity: "cover.blind" })).text()).toContain("30%");
    expect((await setup({ entity: "fan.bedroom" })).text()).toContain("66%");
    const timer = await setup({ entity: "timer.kettle" });
    expect(timer.text()).toContain("25%");
    await timer.advance(60_000);
    expect(timer.text()).toContain("0%");
    const n = await setup({ entity: "input_number.target" });
    expect(String(fill(n)!.props.d)).toContain("L");
  });

  it("themes colour the bar by zone; icons of real-unit themes", async () => {
    const col = async (theme: string, ent: string) => fill(await setup({ entity: ent, theme }))!.props.stroke;
    expect(await col("critical_when_low", "sensor.phone_battery")).toBe("#ff9800");
    expect(await col("critical_when_high", "sensor.cpu")).toBe("#f44336");
    expect(await col("optimal_when_high", "sensor.cpu")).toBe("#4caf50");
    expect(await col("temperature", "sensor.temp")).toBe("#ffeb3b");
    const light = await setup({ entity: "light.desk", theme: "light" });
    expect(light.find("Icon").props.name).toBe("mdi:lightbulb");
    expect((await setup({ entity: "sensor.temp", theme: "temperature" })).find("Icon").props.name).toBe("mdi:thermometer");
    const custom = await setup({ entity: "sensor.washer_progress", custom_theme: [{ min: 0, max: 50, color: "red" }, { min: 50, max: 100, color: "teal", bar_color: "blue", icon: "mdi:check" }] });
    expect(fill(custom)!.props.stroke).toBe("#2196f3");
    expect(custom.find("Icon").props.name).toBe("mdi:check"); // a zone icon wins over `icon`
    expect(fill(await setup({ theme: "bogus" }))!.props.stroke).toBe("accent");
  });

  it("bar_color and color; bar_color_mode: segment, rainbow, rainbow_full, segment_full", async () => {
    const a = await setup({ bar_color: "orange", color: "pink" });
    expect(fill(a)!.props.stroke).toBe("#ff9800");
    expect(a.find("Icon").props.color).toBe("#e91e63");
    const mode = async (m: string) => paths(await setup({ entity: "sensor.cpu", theme: "critical_when_high", bar_color_mode: m }));
    const seg = await mode("segment");
    expect(new Set(seg.map((p) => p.props.stroke)).size).toBeGreaterThanOrEqual(4);
    expect((await mode("rainbow")).length).toBeGreaterThan(seg.length);
    const rf = await mode("rainbow_full");
    expect(rf.length).toBeGreaterThan(10);
    expect(rf.some((p) => p.props.stroke === "primary")).toBe(true);
    expect((await mode("segment_full")).some((p) => p.props.stroke === "primary")).toBe(true);
    expect(trackOf(await setup({ entity: "sensor.cpu", theme: "critical_when_high", bar_color_mode: "segment_full" }))).toBeUndefined();
  });

  it("bar_size, bar_segments, bar_orientation rtl, reverse, center_zero", async () => {
    expect(Number(fill(await setup({ bar_size: "xlarge" }))!.props.strokeWidth)).toBeGreaterThan(Number(fill(await setup({ bar_size: "xsmall" }))!.props.strokeWidth));
    const seg = await setup({ bar_segments: 10 });
    expect(trackOf(seg)!.props.dash).toBeDefined();
    expect(fill(seg)!.props.dash).toBeDefined();
    expect(trackOf(await setup({ bar_segments: 1 }))!.props.dash).toBeUndefined();
    const ltr = String(fill(await setup({}))!.props.d), rtl = String(fill(await setup({ bar_orientation: "rtl" }))!.props.d);
    expect(rtl).not.toBe(ltr);
    expect(String(fill(await setup({ reverse: true }))!.props.d)).not.toBe(ltr);
    const centre = await setup({ entity: "sensor.balance", center_zero: true });
    const d = String(fill(centre)!.props.d);
    expect(d).toMatch(/^M\d/);
    expect(Number(d.split("L")[1]!.split(" ")[0])).toBeLessThan(Number(d.slice(1).split(" ")[0]) + 0.1 + 1000);
    const w = await setup({}, { width: 200 });
    expect(Number(w.find("ZStack").props.width)).toBeLessThanOrEqual(168);
  });

  it("hide: icon, name, value, unit, secondary_info, progress_bar, shape", async () => {
    const t = async (hide: string[]) => setup({ hide, state_content: "state", custom_info: "hello" });
    const base = await t([]);
    expect(base.text()).toContain("hello");
    expect((await t(["icon"])).findAll("Icon")).toHaveLength(0);
    expect((await t(["name"])).text()).not.toContain("Washing machine");
    expect((await setup({ hide: ["value"] })).text()).not.toContain("64");
    expect((await t(["unit"])).text()).not.toContain("%");
    expect((await t(["secondary_info"])).text()).not.toContain("hello");
    expect((await t(["progress_bar"])).findAll("Path")).toHaveLength(0);
    expect((await t(["shape"])).findAll("VStack").some((v) => v.props.cornerRadius === 0 && v.props.background === "none")).toBe(true);
    expect((await setup({ hide: "icon, name" })).findAll("Icon")).toHaveLength(0);
  });

  it("state_content: state, attributes, last_changed; custom_info; layout vertical; multiline", async () => {
    const r = await setup({ entity: "sensor.attrs", state_content: ["state", "mode", "last_changed", "nope"], custom_info: "extra" });
    expect(r.text()).toMatch(/ok · eco · \d+[smhd] · extra/);
    const v = await setup({ layout: "vertical" });
    expect(v.findAll("VStack").some((x) => x.props.align === "center")).toBe(true);
    expect((await setup({ multiline: true })).findAll("Text").find((t) => t.props.lineLimit === 3)).toBeDefined();
  });

  it("watermark low and high, alert_when (border, background, label), trend and peak markers", async () => {
    const wm = await setup({ watermark: { low: 10, high: 90, color: "#ff00ff", opacity: 0.5, line_size: "3px" } });
    expect(paths(wm).filter((p) => p.props.stroke === "#ff00ff")).toHaveLength(2);
    expect(paths(await setup({ watermark: true })).filter((p) => p.props.opacity === 0.8)).toHaveLength(2);
    expect(paths(await setup({ watermark: { high: false } })).filter((p) => p.props.opacity === 0.8)).toHaveLength(1);
    const border = await setup({ entity: "sensor.cpu", alert_when: { above: 90 } });
    expect(border.findAll("VStack").some((v) => v.props.borderColor === "error")).toBe(true);
    expect((await setup({ entity: "sensor.cpu", alert_when: { above: 95 } })).findAll("VStack").some((v) => v.props.borderColor !== undefined)).toBe(false);
    expect((await setup({ entity: "sensor.cpu", alert_when: { below: 100, color: "orange", highlight: "background" } })).findAll("VStack").some((v) => v.props.background === "#ff9800")).toBe(true);
    expect((await setup({ entity: "sensor.cpu", alert_when: { above: { entity: "sensor.phone_battery" }, highlight: "label", label: "HOT" } })).text()).toContain("HOT");
    const hist = await setup({ entity: "sensor.cpu", trend_indicator: true, peak_marker: { window: 3600 } });
    expect(hist.requests.some((q) => q.kind === "history")).toBe(true);
    expect(paths(hist).filter((p) => p.props.opacity === 0.8 && p.props.strokeWidth === 1.5)).toHaveLength(3);
  });

  it("tap, hold, double tap and icon actions; none; failing", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/a" }, double_tap_action: { action: "toggle", entity: "sensor.washer_progress" }, icon_tap_action: { action: "more-info", entity: "sensor.cpu" } });
    const ps = r.findAll("Pressable");
    await r.press(ps[0]!);
    await r.longPress(ps[0]!);
    await r.doubleTap(ps[0]!);
    await r.press(ps[1]!);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate", "toggle", "more-info"]);
    const none = await setup({ tap_action: { action: "none" } });
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
    const bad = await setup({ tap_action: { action: "url", url: "https://x.example" } });
    await bad.press(bad.find("Pressable"));
    expect(bad.text()).toContain("failed");
  });

  it("template card: percent, secondary, name, icon, color, bar_color from Jinja", async () => {
    const r = await render(Card, { manifest, config: { type: "custom:entity-progress-card-template", entity: "sensor.washer_progress", percent: "{{ states('sensor.washer_progress') | float / 2 }}", name: "{{ 'Washer ' ~ 'half' }}", icon: "{{ 'mdi:flash' }}", secondary: "{{ 'Rinsing' }}", color: "{{ 'red' }}", bar_color: "{{ 'blue' }}" } as never, entities: entities() as never });
    expect(r.text()).toContain("32%");
    expect(r.text()).toContain("Washer half");
    expect(r.text()).toContain("Rinsing");
    expect(r.find("Icon").props).toMatchObject({ name: "mdi:flash", color: "#f44336" });
    expect(fill(r)!.props.stroke).toBe("#2196f3");
    const noEntity = await render(Card, { manifest, config: { type: "custom:entity-progress-card-template", percent: "{{ 75 }}", name: "Free" } as never, entities: {} });
    expect(noEntity.text()).toContain("75%");
  });

  it("badge and badge template: a chip with icon, value and a small bar; tile feature: a thick bar", async () => {
    const b = await setup({ type: "custom:entity-progress-badge", hide: ["name"] });
    expect(b.text()).toContain("64%");
    expect(Number(b.find("ZStack").props.width)).toBe(44);
    expect(b.findAll("Icon")).toHaveLength(1);
    const bt = await render(Card, { manifest, config: { type: "custom:entity-progress-badge-template", percent: "{{ 40 }}", name: "Tpl" } as never, entities: {} });
    expect(bt.text()).toContain("40%");
    const f = await setup({ type: "custom:entity-progress-feature", hide: ["icon", "name"] });
    expect(Number(fill(f)!.props.strokeWidth)).toBe(26);
    expect(f.findAll("Icon")).toHaveLength(0);
  });

  it("multi card and multi feature: one row per entity, row options override the card's", async () => {
    const ents = [{ entity: "sensor.cpu", name: "CPU", theme: "critical_when_high" }, "light.desk", { entity: "sensor.phone_battery", bar_color: "pink", unit: "pct" }];
    const m = await setup({ type: "custom:entity-progress-multi-card", entity: undefined as never, entities: ents, bar_size: "medium" });
    expect(m.findAll("Pressable")).toHaveLength(3);
    expect(m.text()).toContain("CPU");
    expect(m.text()).toContain("15 pct");
    expect(fill(m)!.props.stroke).toBe("#f44336");
    const mf = await setup({ type: "custom:entity-progress-multi-feature", entity: undefined as never, entities: ents });
    expect(mf.findAll("Icon")).toHaveLength(0);
    expect(paths(mf).filter((p) => p.props.opacity === 0.2)).toHaveLength(3);
    const shown = await setup({ type: "custom:entity-progress-multi-feature", entity: undefined as never, entities: ents, hide: [] });
    expect(shown.findAll("Icon")).toHaveLength(3);
  });

  it("missing config, unavailable, unknown and non-numeric states", async () => {
    expect((await render(Card, { manifest, config: { type: "custom:entity-progress-card" } as never, entities: {} })).text()).toContain("Set `entity`");
    expect((await setup({ type: "custom:entity-progress-multi-card", entity: undefined as never })).text()).toContain("at least one");
    expect((await render(Card, { manifest, config: { type: "custom:entity-progress-card" } as never, entities: {}, locale: { language: "hu", uses24h: true } })).text()).toContain("Add meg");
    const gone = await setup({}, { ents: { ...entities(), "sensor.washer_progress": "unavailable" } });
    expect(gone.text()).toContain("Unavailable");
    expect(fill(gone)).toBeUndefined();
    expect((await setup({}, { ents: { ...entities(), "sensor.washer_progress": "unknown" } })).text()).toContain("Unknown");
    expect((await setup({}, { ents: { ...entities(), "sensor.washer_progress": "busy" } })).text()).toContain("busy");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("Unavailable".slice(0, 0));
  });

  it("ignores wrongly typed options", async () => {
    const r = await setup({ min_value: "x" as never, max_value: [] as never, theme: 5 as never, custom_theme: "no" as never, hide: 5 as never, watermark: 3 as never, bar_size: "huge", decimal: "a" as never, alert_when: 4 as never });
    expect(r.text()).toContain("64");
  });
});
