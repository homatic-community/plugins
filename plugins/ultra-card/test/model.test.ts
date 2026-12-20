import { describe, expect, it } from "vitest";
import { mock } from "@homatic/testing";
import { applyFormat, chunk, deviceOf, duration, hms, parseTracks, parseUnified, plainText, px, rowTracks, trackWidths, transform, truthy, weightOf } from "../src/model.ts";
import { cssColor, contrastOn, entityColor, stopColor } from "../src/color.ts";
import { combine, compare, evalCondition, inWindow, templatePaths } from "../src/conditions.tsx";
import { smartDefault, toHa, legacyClick } from "../src/actions.tsx";
import { effectiveDesign, localPath } from "../src/design.tsx";
import { matchesState, iconActive } from "../src/modules/icon.tsx";
import { barValue } from "../src/modules/bar.tsx";
import { arcOf } from "../src/modules/gauge.tsx";
import { periodHours } from "../src/modules/graphs.tsx";
import { activePoint } from "../src/modules/toggle.tsx";
import { barRange, setCall } from "../src/modules/slider_control.tsx";
import { presetCall } from "../src/modules/light.tsx";
import { livePosition } from "../src/modules/media_player.tsx";
import { datetimeOf } from "../src/modules/inputs.tsx";
import { rowColor } from "../src/modules/status_summary.tsx";
import { pagesOf } from "../src/modules/carousel.tsx";
import { parseMarkdown, inline } from "../src/modules/markdown.tsx";
import { clockText } from "../src/modules/clock.tsx";
import type { HassEntity } from "@homatic/sdk";

const ent = (id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id: id, state, attributes, last_changed: "", last_updated: "" }) as unknown as HassEntity;

describe("model", () => {
  it("lengths: px, rem, %, vw", () => {
    expect(px("12px")).toBe(12);
    expect(px(8)).toBe(8);
    expect(px("1.5rem")).toBe(24);
    expect(px("50%", 300)).toBe(150);
    expect(px("10vw", 0, { w: 400, h: 800 })).toBe(40);
    expect(px("auto")).toBeUndefined();
    expect(px("calc(1px)")).toBeUndefined();
  });
  it("column layouts and custom tracks", () => {
    expect(rowTracks("1-3-2-3", undefined, 2, 300)).toEqual([{ fr: 1 }, { fr: 2 }]);
    expect(rowTracks(undefined, undefined, 3, 300)).toEqual([{ fr: 1 }]); // default 1-col, like the original
    expect(rowTracks("weird", undefined, 3, 300)).toHaveLength(3);
    expect(rowTracks("custom", "1fr 100px", 2, 300)).toEqual([{ fr: 1 }, { pt: 100 }]);
    expect(parseTracks("repeat(3, 1fr)", 300)).toHaveLength(3);
    expect(parseTracks("30% 70%", 200)).toEqual([{ pt: 60 }, { pt: 140 }]);
    expect(trackWidths([{ fr: 1 }, { fr: 2 }], 316, 16)).toEqual([100, 200]);
    expect(trackWidths([{ fr: 1 }, { pt: 100 }], 216, 16)).toEqual([100, 100]);
    expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });
  it("devices", () => {
    expect(deviceOf(390)).toBe("mobile");
    expect(deviceOf(800)).toBe("tablet");
    expect(deviceOf(1200)).toBe("laptop");
    expect(deviceOf(1600)).toBe("desktop");
  });
  it("unified template results: JSON, Python dicts, text", () => {
    expect(parseUnified('{"icon": "mdi:x", "state": "Hot"}')).toMatchObject({ icon: "mdi:x", state_text: "Hot" });
    expect(parseUnified("{'visible': False}")).toMatchObject({ visible: false });
    expect(parseUnified("hello")).toEqual({ content: "hello", _string: true });
    expect(parseUnified("  ")).toBeUndefined();
    expect(truthy("on")).toBe(true);
    expect(truthy("unavailable")).toBe(false);
    expect(truthy("something")).toBe(true);
  });
  it("text helpers", () => {
    expect(applyFormat("%.1f°C", 21.66)).toBe("21.7°C");
    expect(applyFormat("%d%%", 42.4)).toBe("42%");
    expect(applyFormat("{value} W", 5)).toBe("5 W");
    expect(plainText("<p>Hi <b>there</b></p><ul><li>one</li></ul>&amp;")).toBe("Hi there\n• one\n&");
    expect(transform("hello world", "capitalize")).toBe("Hello World");
    expect(weightOf("600")).toBe("semibold");
    expect(weightOf(undefined, true)).toBe("bold");
    expect(duration(3725)).toBe("1:02:05");
    expect(hms("0:45:00")).toBe(2700);
  });
});

describe("colours", () => {
  it("CSS colours → tokens and hex", () => {
    expect(cssColor("#fff")).toBe("#ffffff");
    expect(cssColor("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(cssColor("rgba(0,0,255,0.5)")).toBe("#0000ff80");
    expect(cssColor("hsl(120, 100%, 50%)")).toBe("#00ff00");
    expect(cssColor("var(--primary-color)")).toBe("accent");
    expect(cssColor("var(--my-color, #123456)")).toBe("#123456");
    expect(cssColor("var(--unknown)")).toBeUndefined();
    expect(cssColor("transparent")).toBe("none");
    expect(cssColor("tomato")).toBe("#ff6347");
    expect(cssColor("linear-gradient(90deg, #ff0000, #0000ff)")).toBe("#ff0000");
    expect(cssColor("bogus")).toBeUndefined();
  });
  it("stops, contrast, entity colours", () => {
    const stops = [{ position: 0, color: "#000000" as const }, { position: 100, color: "#ffffff" as const }];
    expect(stopColor(stops, 50)).toBe("#808080");
    expect(contrastOn("#ffffff")).toBe("#000000");
    expect(contrastOn("accent")).toBeUndefined();
    expect(entityColor(ent("light.x", "on", { rgb_color: [255, 0, 0] }))).toBe("#ff0000");
  });
});

describe("conditions", () => {
  it("compares like the original", () => {
    expect(compare("21.5", ">", "20")).toBe(true);
    expect(compare("on", "=", "on")).toBe(true);
    expect(compare("10", "=", 10)).toBe(true);
    expect(compare("Living", "contains", "liv")).toBe(true);
    expect(compare("", "no_value", undefined)).toBe(true);
    expect(compare("x", "has_value", undefined)).toBe(true);
    expect(compare("abc", ">", "1")).toBe(false);
  });
  it("time windows, also across midnight", () => {
    expect(inWindow("08:00", "17:00", 9 * 60)).toBe(true);
    expect(inWindow("22:00", "06:00", 23 * 60)).toBe(true);
    expect(inWindow("22:00", "06:00", 12 * 60)).toBe(false);
  });
  it("evaluates conditions and combines them", () => {
    const e = ent("light.a", "on", { brightness: 120 });
    expect(evalCondition({ type: "entity_state", entity: "light.a", operator: "=", value: "on" }, e, 0, undefined)).toBe(true);
    expect(evalCondition({ type: "entity_attribute", entity: "light.a", attribute: "brightness", operator: "<", value: 100 }, e, 0, undefined)).toBe(false);
    expect(evalCondition({ type: "entity_attribute", entity: "light.a", attribute: "missing", operator: "=", value: 1 }, e, 0, undefined)).toBe(true);
    expect(evalCondition({ type: "entity_state", entity: "light.a", value: "off", enabled: false }, e, 0, undefined)).toBe(true);
    expect(evalCondition({ type: "template", template: "x" }, e, 0, { result: "False", pending: false })).toBe(false);
    expect(combine("every", [true, false])).toBe(false);
    expect(combine("any", [true, false])).toBe(true);
    expect(combine("always", [false])).toBe(true);
    expect(combine("never", [])).toBe(false);
  });
  it("collects template paths in render order", () => {
    const paths = templatePaths({
      display_mode: "every", display_conditions: [{ type: "template", template: "{{ true }}" }],
      layout: { rows: [{ columns: [{ modules: [
        { type: "text", unified_template_mode: true, unified_template: "{{ 1 }}" },
        { type: "icon", icons: [{ unified_template_mode: true, unified_template: "{{ 2 }}" }] },
        { type: "horizontal", modules: [{ type: "markdown", markdown_content: "{{ 3 }}" }] },
        { type: "tabs", sections: [{ modules: [{ type: "text", unified_template_mode: true, unified_template: "{{ 4 }}" }] }] },
      ] }] }] },
    }, "layout.rows");
    expect(paths).toEqual([
      "display_conditions[0].template",
      "layout.rows[0].columns[0].modules[0].unified_template",
      "layout.rows[0].columns[0].modules[1].icons[0].unified_template",
      "layout.rows[0].columns[0].modules[2].modules[0].markdown_content",
      "layout.rows[0].columns[0].modules[3].sections[0].modules[0].unified_template",
    ]);
  });
});

describe("actions", () => {
  it("smart default by domain", () => {
    expect(smartDefault("light.a")).toEqual({ action: "toggle", entity: "light.a" });
    expect(smartDefault("sensor.a")).toEqual({ action: "more-info", entity: "sensor.a" });
    expect(smartDefault("script.go")).toMatchObject({ perform_action: "script.turn_on" });
    expect(smartDefault(undefined)).toBeNull();
  });
  it("Ultra Card actions → HA actions", () => {
    expect(toHa({ action: "nothing" }, "light.a")).toBeNull();
    expect(toHa(undefined, "light.a", { tapDefault: true })).toEqual({ action: "toggle", entity: "light.a" });
    expect(toHa(undefined, "light.a")).toBeNull();
    expect(toHa({ action: "perform-action", service: "light.turn_on", service_data: { brightness: 3 } }, "light.a")).toEqual({ action: "perform-action", perform_action: "light.turn_on", data: { brightness: 3 } });
    expect(toHa({ action: "perform-action", perform_action: "switch.turn_on" }, "switch.b")).toEqual({ action: "perform-action", perform_action: "switch.turn_on", target: { entity_id: "switch.b" } });
    expect(toHa({ action: "navigate", navigation_path: "/x" }, undefined, { confirm: true })).toEqual({ action: "navigate", navigation_path: "/x", confirmation: true });
    expect(toHa({ action: "assist" }, undefined)).toBeNull();
    expect(legacyClick("service", { service: "light.turn_off" }, "light.a")).toMatchObject({ perform_action: "light.turn_off" });
  });
});

describe("design", () => {
  it("responsive design merges base and device", () => {
    expect(effectiveDesign({ color: "red", base: { font_size: "12px" }, mobile: { color: "blue" } }, "mobile")).toEqual({ color: "blue", font_size: "12px" });
    expect(effectiveDesign({ color: "red", mobile: { color: "blue" } }, "desktop")).toEqual({ color: "red" });
  });
  it("only /local/ images", () => {
    expect(localPath("/local/a.png")).toBe("/local/a.png");
    expect(localPath("http://homeassistant.local:8123/local/b.jpg")).toBe("/local/b.jpg");
    expect(localPath("/api/image/serve/abc/original")).toBeUndefined();
    expect(localPath("/local/../secrets.yaml")).toBeUndefined();
  });
});

describe("module logic", () => {
  it("icon active states", () => {
    expect(matchesState("25", ">= 20")).toBe(true);
    expect(matchesState("ON", "on")).toBe(true);
    expect(matchesState("off", "!= off")).toBe(false);
    expect(iconActive({}, ent("light.a", "on"), true)).toBe(true);
    expect(iconActive({}, ent("sensor.a", "3"), true)).toBe(true);
    expect(iconActive({ active_state: "home" }, ent("person.a", "work"), true)).toBe(false);
    expect(iconActive({ inactive_state: "closed" }, ent("cover.a", "open"), true)).toBe(true);
    expect(iconActive({ active_attribute: "temperature" }, ent("weather.a", "sunny", { temperature: 80 }), true)).toBe(true);
    expect(iconActive({ icon_mode: "static" }, ent("light.a", "on"), true)).toBe(false);
  });
  it("bar values by percentage type", () => {
    const e = (s: string, a: Record<string, unknown> = {}) => ent("sensor.x", s, a);
    const base = { main: e("50"), pe: e("unavailable"), attr: e("x", { level: 30 }), cur: e("20"), tot: e("80"), start: e("2026-12-20T00:00:00Z"), end: e("2026-12-21T00:00:00Z"), rs: e("10"), re: e("60") };
    expect(barValue({}, base, undefined, 0).pct).toBe(50);
    expect(barValue({ percentage_max: 200 }, base, undefined, 0).pct).toBe(25);
    expect(barValue({ percentage_type: "attribute", percentage_attribute_name: "level" }, base, undefined, 0).pct).toBe(30);
    expect(barValue({ percentage_type: "difference" }, base, undefined, 0).pct).toBe(25);
    expect(barValue({ percentage_type: "time_progress" }, base, undefined, Date.parse("2026-12-20T06:00:00Z")).pct).toBe(25);
    expect(barValue({ percentage_type: "range" }, base, undefined, 0)).toMatchObject({ pct: 60, from: 10 });
    expect(barValue({ percentage_type: "template" }, base, { value: 70 }, 0).pct).toBe(70);
  });
  it("gauge arcs, graph periods, toggle points, carousel pages", () => {
    expect(arcOf("speedometer")).toEqual([-135, 135]);
    expect(arcOf("radial")).toEqual([0, 360]);
    expect(periodHours("7d", 0)).toBe(168);
    expect(periodHours("365d", 0)).toBe(744);
    const pts = [{ label: "Home" }, { label: "Away", match_entity: "input_select.m", match_state: ["Away", "Vacation"] }];
    expect(activePoint(pts, ent("input_select.m", "home"), [undefined, undefined])).toBe(0);
    expect(activePoint(pts, undefined, [undefined, ent("input_select.m", "Vacation")])).toBe(1);
    expect(pagesOf([{ type: "text" }, { type: "pagebreak" }, { type: "text" }, { type: "text" }]).map((p) => p.length)).toEqual([1, 2]);
    expect(pagesOf([{ type: "text" }, { type: "text" }])).toHaveLength(2);
  });
  it("sliders: ranges and service calls", () => {
    const light = ent("light.a", "on", { brightness: 255, min_color_temp_kelvin: 2200, max_color_temp_kelvin: 6000, rgb_color: [10, 20, 30] });
    expect(barRange({ type: "brightness" }, light)).toMatchObject({ min: 0, max: 100, value: 100 });
    expect(barRange({ type: "color_temp" }, light)).toMatchObject({ min: 2200, max: 6000 });
    expect(setCall({ type: "red" }, light, 200)).toEqual({ domain: "light", service: "turn_on", data: { rgb_color: [200, 20, 30] } });
    expect(setCall({}, ent("cover.a", "open"), 40)).toEqual({ domain: "cover", service: "set_cover_position", data: { position: 40 } });
    expect(setCall({}, ent("media_player.a", "on"), 30)).toEqual({ domain: "media_player", service: "volume_set", data: { volume_level: 0.3 } });
    expect(setCall({}, ent("number.a", "1"), 3)).toEqual({ domain: "number", service: "set_value", data: { value: 3 } });
    expect(setCall({ type: "attribute" }, light, 3)).toBeUndefined();
  });
  it("light presets", () => {
    expect(presetCall({ brightness: 128, color_temp: 250, effect: "rainbow" }, 2)).toEqual({ service: "turn_on", data: { brightness: 128, color_temp_kelvin: 4000, effect: "rainbow", transition: 2 } });
    expect(presetCall({ action: "toggle" })).toEqual({ service: "toggle", data: {} });
    expect(presetCall({ action: "turn_off" })).toEqual({ service: "turn_off", data: {} });
  });
  it("media position, datetime helpers, status colours", () => {
    expect(livePosition({ media_position: 10, media_duration: 100, media_position_updated_at: new Date(0).toISOString() }, true, 5000)).toBe(15);
    expect(livePosition({ media_position: 10, media_duration: 12, media_position_updated_at: new Date(0).toISOString() }, true, 5000)).toBe(12);
    expect(datetimeOf(ent("input_datetime.a", "2026-12-20 07:30:00", { has_date: true, has_time: true }), undefined)).toEqual({ mode: "datetime", value: "2026-12-20T07:30" });
    expect(datetimeOf(ent("input_datetime.a", "07:30:00", { has_date: false }), undefined)).toEqual({ mode: "time", value: "07:30" });
    expect(rowColor("time", ent("x.a", "on"), 90, {}, { global_time_colors: [{ threshold: 0, color: "green" }, { threshold: 60, color: "red" }] })).toBe("#ff0000");
    expect(rowColor("state", ent("x.a", "on"), 0, { state_colors: { on: "#00ff00" } }, {})).toBe("#00ff00");
  });
  it("markdown blocks", () => {
    const b = parseMarkdown("# Title\nSome **bold** [link](x)\n\n- one\n  - two\n1. first\n> quote\n---\n| a | b |\n|---|---|\n| 1 | 2 |\n```\ncode\n```");
    expect(b.map((x) => x.k)).toEqual(["h", "p", "li", "li", "li", "quote", "hr", "table", "code"]);
    expect(b[1]).toEqual({ k: "p", text: "Some bold link" });
    expect(b[7]).toEqual({ k: "table", rows: [["a", "b"], ["1", "2"]] });
    expect(inline("`x` ~~y~~ ![img](u)")).toBe("x y img");
  });
  it("clock text in a time zone", () => {
    const t = clockText(mock.NOW, { time_format: "24", timezone: "UTC", date_style: "numeric" }, "en", true);
    expect(t.time).toMatch(/^\d{1,2}:\d{2}$/);
    expect(t.ampm).toBe("");
    expect(clockText(mock.NOW, { time_format: "12", timezone: "UTC" }, "en", true).ampm).toMatch(/AM|PM/);
  });
});
