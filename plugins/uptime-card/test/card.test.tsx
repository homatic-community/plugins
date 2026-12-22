import { describe, expect, it } from "vitest";
import { render, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { evalExpression, fillJs } from "../src/js.ts";
import { barColor, isOk, parseConfig, pointsOf, repartition } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, history } from "./fixtures.ts";

const base = { type: "custom:uptime-card", entity: "binary_sensor.router" };
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; history?: unknown; language?: string; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { ...base, ...config } as never, entities: (o.ents ?? ents()) as never, history: (o.history ?? history) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const paths = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => String(p.props.d).startsWith("M") && p.props.fill);
const barCount = (r: Awaited<ReturnType<typeof setup>>) => paths(r).reduce((n, p) => n + (String(p.props.d).match(/Z/g)?.length ?? 0), 0);
const cfgOf = (c: Record<string, JSONValue>) => parseConfig({ ...base, ...c }) as Exclude<ReturnType<typeof parseConfig>, string>;

describe("js templates", () => {
  const scope = { entity: { state: "on", attributes: { friendly_name: "Sun", n: 3.14159 } }, variables: { uptime: 99.5, current: "ok" } };
  it("paths, literals, arithmetic and methods", () => {
    expect(fillJs("[[[ return entity.attributes.friendly_name; ]]]", scope)).toBe("Sun");
    expect(fillJs("[[[ return variables.uptime.toFixed(1) ]]]%", scope)).toBe("99.5%");
    expect(fillJs("[[[ return entity.attributes.n.toFixed(2) + ' ' + variables.current.toUpperCase() ]]]", scope)).toBe("3.14 OK");
    expect(fillJs("[[[return Math.round(variables.uptime * 2) / 2]]]", scope)).toBe("99.5");
    expect(fillJs("[[[ return entity.state == 'on' ? 'up' : 'down' ]]]", scope)).toBe("up");
    expect(fillJs("plain text", scope)).toBe("plain text");
  });
  it("things that need real code become `error`", () => {
    expect(fillJs("[[[ const a = 1; return a ]]]", scope)).toBe("error");
    expect(fillJs("[[[ return unknownThing.x ]]]", scope)).toBe("error");
    expect(fillJs("[[[ return entity.constructor ]]]", scope)).toBe("error");
    expect(() => evalExpression("x.__proto__", { x: {} })).toThrow();
  });
});

describe("model", () => {
  it("ok / ko / none rules", () => {
    expect(isOk(cfgOf({}), "on")).toBe(true);
    expect(isOk(cfgOf({}), "off")).toBe(false);
    expect(isOk(cfgOf({}), "unavailable")).toBeUndefined();
    expect(isOk(cfgOf({ entity: "sensor.x" }), "on")).toBeUndefined();
    expect(isOk(cfgOf({ entity: "sensor.x", ok: "a" }), "a")).toBe(true);
    expect(isOk(cfgOf({ entity: "sensor.x", ok: "a" }), "b")).toBe(false);
    expect(isOk(cfgOf({ entity: "sensor.x", ko: ["a"] }), "b")).toBe(true);
    expect(isOk(cfgOf({ entity: "sensor.x", ok: "a", ko: "b" }), "c")).toBeUndefined();
    expect(isOk(cfgOf({ entity: "sensor.x", ok: "a", none: "b" }), "b")).toBeUndefined();
    expect(isOk(cfgOf({ entity: "sensor.x", ok: 1 }), "1")).toBe(true);
  });
  it("repartition of a period", () => {
    const cfg = cfgOf({});
    const pts = pointsOf([{ t: 0, s: "on" }, { t: 50, s: "off" }, { t: 50, s: "off" }], undefined);
    expect(pts).toHaveLength(2);
    const r = repartition(cfg, pts, { from: 0, to: 100 });
    expect(r.ok).toBeCloseTo(50);
    expect(r.ko).toBeCloseTo(50);
    expect(repartition(cfg, [], { from: 0, to: 1 })).toEqual({ ok: 0, ko: 0, none: 100 });
    expect(repartition(cfg, pts, { from: 200, to: 300 }).ko).toBe(100);
  });
  it("bar colours: three colours with severity, or thresholds", () => {
    const cfg = cfgOf({ severity: 50 });
    expect(barColor(cfg, { ok: 100, ko: 0, none: 0 })).toBe("#45c669");
    expect(barColor(cfg, { ok: 40, ko: 60, none: 0 })).toBe("#c66445");
    expect(barColor(cfg, { ok: 70, ko: 30, none: 0 })).toBe("#c6b145");
    expect(barColor(cfg, { ok: 0, ko: 0, none: 100 })).toBe("#c9c9c9");
    const th = cfgOf({ color_thresholds: [{ value: 60, color: "orange" }, { value: 20, color: "red" }, { value: 100, color: "green" }] });
    expect(barColor(th, { ok: 10, ko: 90, none: 0 })).toBe("#ff0000");
    expect(barColor(th, { ok: 50, ko: 50, none: 0 })).toBe("#ffa500");
    expect(barColor(th, { ok: 100, ko: 0, none: 0 })).toBe("#008000");
  });
  it("config parsing: defaults and legacy hours_to_show", () => {
    expect(parseConfig({})).toBe("entity");
    const c = cfgOf({});
    expect(c.bar).toEqual({ height: 46, round: 1, spacing: 4, amount: 36 });
    expect(c.duration).toEqual({ quantity: 1, unit: "day" });
    expect(c.updateInterval).toBe(30);
    expect(cfgOf({ hours_to_show: 6 }).duration).toEqual({ quantity: 6, unit: "hour" });
    expect(cfgOf({ duration: { quantity: 2, unit: "fortnight" } }).duration.unit).toBe("day");
  });
});

describe("uptime-card", () => {
  it("title, status, 36 bars, average, footer", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Router");
    expect(r.text()).toContain("on");
    expect(r.text()).toContain("1 day ago");
    expect(r.text()).toContain("86.39%");
    expect(r.text()).toContain("Now");
    expect(barCount(r)).toBe(36);
  });
  it("asks the history of the one entity for the duration", async () => {
    const r = await setup({ duration: { quantity: 3, unit: "day" } });
    const q = r.requests.find((x) => x.kind === "history")!;
    expect(JSON.stringify(q)).toContain("72");
    expect(JSON.stringify(q)).toContain("binary_sensor.router");
  });
  it("bar amount, height, spacing, round", async () => {
    const r = await setup({ bar: { amount: 6, height: 20, spacing: 10, round: 0 } });
    expect(barCount(r)).toBe(6);
    expect(paths(r)[0]!.props.d).not.toContain("A");
    const rounded = await setup({ bar: { round: 5 } });
    expect(paths(rounded)[0]!.props.d).toContain("A");
  });
  it("show options", async () => {
    expect(barCount(await setup({ show: { timeline: false } }))).toBe(0);
    expect((await setup({ show: { header: false } })).text()).not.toContain("Router");
    expect((await setup({ show: { title: false } })).text()).not.toContain("Router");
    expect((await setup({ show: { icon: false } })).findAll("Icon")).toHaveLength(0);
    expect((await setup({ show: { status: false } })).text()).not.toMatch(/^Routeron/);
    const noFooter = await setup({ show: { footer: false } });
    expect(noFooter.text()).not.toContain("1 day ago");
    expect((await setup({ show: { average: false } })).text()).not.toContain("86.39");
  });
  it("icons: custom, entity icon, ko icon, none icon, local image", async () => {
    expect((await setup({ icon: "mdi:wifi" })).find("Icon").props.name).toBe("mdi:wifi");
    expect((await setup({ entity: "sun.sun" })).find("Icon").props.name).toBe("mdi:white-balance-sunny");
    expect((await setup({ entity: "binary_sensor.nas", icon: "mdi:a", ko_icon: "mdi:b" })).find("Icon").props.name).toBe("mdi:b");
    expect((await setup({ entity: "sensor.unavailable_thing", icon: "mdi:a", none_icon: "mdi:c" })).find("Icon").props.name).toBe("mdi:c");
    expect((await setup({ icon: "/local/x.png" })).find("Image").props.path).toBe("/local/x.png");
  });
  it("aliases and templates", async () => {
    expect((await setup({ alias: { ok: "Up!" } })).text()).toContain("Up!");
    expect((await setup({ entity: "binary_sensor.nas", alias: { ko: "Down!" } })).text()).toContain("Down!");
    expect((await setup({ status_template: "[[[ return 'S:' + variables.current ]]]" })).text()).toContain("S:on");
    expect((await setup({ title_template: "Custom" })).text()).toContain("Custom");
    expect((await setup({ average_template: "[[[ return Math.round(variables.uptime) ]]] up" })).text()).toContain("86 up");
    const clipped = await setup({ title_template: "A very long title indeed", clip: { title: 6 } });
    expect(clipped.text()).toContain("A very...");
  });
  it("adaptive and custom colours", async () => {
    const r = await setup({ title_adaptive_color: true, status_adaptive_color: true, icon_adaptive_color: true, color: { ok: "#112233" } });
    const tc = r.findAll("Text").filter((t) => t.props.color === "#112233");
    expect(tc.length).toBe(2);
    expect(r.find("Icon").props.color).toBe("#112233");
    const plain = await setup({ color: { title: "#010203", status: "#040506", icon: "#070809", footer: "#0a0b0c" } });
    expect(plain.findAll("Text").map((t) => t.props.color)).toEqual(expect.arrayContaining(["#010203", "#040506", "#0a0b0c"]));
    expect(plain.find("Icon").props.color).toBe("#070809");
  });
  it("colour thresholds replace the three colours", async () => {
    const r = await setup({ color_thresholds: [{ value: 100, color: "#123456" }] });
    expect(new Set(paths(r).map((p) => p.props.fill))).toEqual(new Set(["#123456"]));
  });
  it("tapping a bar shows the tooltip and raises the bar; tapping again hides it", async () => {
    const r = await setup({ tooltip: { hour24: true } });
    const timeline = r.find("Pressable", (n) => n.props.onTapLocation !== undefined);
    await r.tapAt(timeline, 0.5, 0.5);
    expect(r.text()).toMatch(/\d+\.\d\d%/);
    expect(r.text()).toContain("|");
    await r.tapAt(r.find("Pressable", (n) => n.props.onTapLocation !== undefined), 0.5, 0.5);
    expect(r.text()).not.toContain("|");
    const noAnim = await setup({ tooltip: { animation: false } });
    expect(String(paths(noAnim)[0]!.props.viewBox)).toBe("0 0 500 46");
  });
  it("tooltip template", async () => {
    const r = await setup({ tooltip: { template: "[[[ return variables.average ]]] pct" } });
    await r.tapAt(r.find("Pressable", (n) => n.props.onTapLocation !== undefined), 0.02, 0.5);
    expect(r.text()).toContain("100.00 pct");
  });
  it("tap action runs through useAction; toggle needs homeassistant.toggle", async () => {
    const r = await setup({ tap_action: { action: "toggle" } });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.calls).toEqual([expect.objectContaining({ service: "toggle" })]);
    const info = await setup({});
    await info.press(info.findAll("Pressable")[0]!);
    expect(info.actions[0]!.action).toMatchObject({ action: "more-info" });
    const none = await setup({ tap_action: { action: "none" } });
    expect(none.findAll("Pressable").filter((p) => p.props.onPress !== undefined)).toHaveLength(0);
  });
  it("failed and denied actions show an error line", async () => {
    const r = await setup({ tap_action: { action: "call-service", service: "switch.turn_on", target: { entity_id: "binary_sensor.router" } } }, { serviceError: "EFAILED" });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.text()).toContain("failed");
    const url = await setup({ tap_action: { action: "url", url_path: "https://example.com" } });
    await url.press(url.findAll("Pressable")[0]!);
    expect(url.text()).toContain("EDENIED");
  });
  it("blink dims the target while ko", async () => {
    const r = await setup({ entity: "binary_sensor.nas", blink: { effect: "fade", target: "title", speed: 1 } });
    const opacities = [r.findAll("Text")[0]!.props.opacity];
    await r.advance(1000);
    opacities.push(r.findAll("Text")[0]!.props.opacity);
    expect(new Set(opacities).size).toBe(2);
    const ok = await setup({ blink: { effect: "fade", target: "title" } });
    expect(ok.findAll("Text")[0]!.props.opacity).toBeUndefined();
  });
  it("attribute, ok/ko lists and the none state", async () => {
    const r = await setup({ entity: "sensor.mode", attribute: "level", ok: ["high"], ko: "low", none: ["mid"] });
    expect(r.text()).toContain("high");
    expect(new Set(paths(r).map((p) => p.props.fill)).size).toBeGreaterThan(2);
  });
  it("durations: legacy hours, minutes, and windows over 31 days", async () => {
    const long = await setup({ duration: { quantity: 3, unit: "month" } });
    expect(long.text()).toContain("3 months ago");
    expect(long.text()).toContain("31 days");
    const q = long.requests.find((x) => x.kind === "history")!;
    expect(JSON.stringify(q)).toContain("744");
    expect((await setup({ duration: { quantity: 30, unit: "minute" } })).text()).toContain("30 mins ago");
    expect((await setup({ hours_to_show: 6 })).text()).toContain("6 hours ago");
  });
  it("Hungarian strings", async () => {
    const r = await setup({ entity: "sensor.unavailable_thing" }, { language: "hu" });
    expect(r.text()).toContain("Ismeretlen");
    expect(r.text()).toContain("Most");
  });
  it("unavailable entity: unknown status, grey bars", async () => {
    const r = await setup({ entity: "sensor.unavailable_thing" });
    expect(r.text()).toContain("Unknown");
    expect(new Set(paths(r).map((p) => p.props.fill))).toEqual(new Set(["#c9c9c9"]));
  });
  it("missing entity option and unreadable entity", async () => {
    expect((await setup({ entity: "" })).text()).toContain("entity");
    const m = await setup({ entity: "binary_sensor.missing" });
    expect(m.text()).toContain("Unknown");
  });
  it("history without permission shows a note", async () => {
    const r = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, history: false } }, config: base as never, entities: ents() as never });
    expect(r.text()).toContain("history isn't available");
  });
  it("no history at all: grey bars; flat history from mock", async () => {
    const r = await setup({}, { history: () => [] });
    expect(new Set(paths(r).map((p) => p.props.fill))).toEqual(new Set(["#c9c9c9"]));
    const flat = await setup({}, { history: mock.history.flips });
    expect(barCount(flat)).toBe(36);
  });
  it("cleans up on unmount", async () => {
    const r = await setup({});
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
