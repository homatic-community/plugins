import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { barbPath, combinedProbability, cssColour, dayNight, lookOf, spansOf, sunElevation, type Seg } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, forecasts, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; forecasts?: unknown; serviceError?: "EFAILED"; width?: number } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? forecasts) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}), templates: { name: "Next hours", num_segments: "6", offset: "1", label_spacing: "3" } as never });
const bars = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("HStack").filter((h) => h.props.height === 30);

describe("hourly-weather model", () => {
  it("colours: hex, rgba, hsla, names, variables, invalid", () => {
    expect(cssColour("#abc")).toBe("#aabbcc");
    expect(cssColour("rgba(255, 255, 255, 0.5)")).toBe("#ffffff80");
    expect(cssColour("hsl(0, 100%, 50%)")).toBe("#ff0000");
    expect(cssColour("lightgray")).toBe("#d3d3d3");
    expect(cssColour("var(--primary-color)")).toBe("accent");
    expect(cssColour("nonsense")).toBeUndefined();
  });
  it("look: defaults, fallbacks, overrides", () => {
    expect(lookOf("rainy", undefined)).toEqual({ background: "#44739d", foreground: "primary" });
    expect(lookOf("pouring", undefined).background).toBe("#44739d");
    expect(lookOf("windy", { sunny: "#bbccee" }).background).toBe("#bbccee");
    expect(lookOf("windy", { windy: { background: "lightgray", foreground: "#000" } })).toEqual({ background: "#d3d3d3", foreground: "#000000" });
    expect(lookOf("sunny", { sunny: "bad colour" }).background).toBe("#90cbff");
    expect(lookOf("snowy-rainy", undefined).background).toBe("#b3dbff");
  });
  it("sun position and day/night conditions", () => {
    const loc = { lat: 47.5, lon: 19.04 };
    expect(sunElevation(loc.lat, loc.lon, Date.UTC(2026, 5, 21, 11, 0))).toBeGreaterThan(60);
    expect(sunElevation(loc.lat, loc.lon, Date.UTC(2026, 5, 21, 23, 0))).toBeLessThan(0);
    expect(dayNight("sunny", loc, Date.UTC(2026, 5, 21, 23, 0))).toBe("clear-night");
    expect(dayNight("clear-night", loc, Date.UTC(2026, 5, 21, 11, 0))).toBe("sunny");
    expect(dayNight("partlycloudy", loc, Date.UTC(2026, 5, 21, 23, 0))).toBe("night-partly-cloudy");
    expect(dayNight("rainy", loc, Date.UTC(2026, 5, 21, 23, 0))).toBe("rainy");
    expect(dayNight("sunny", undefined, 0)).toBe("sunny");
  });
  it("spans, probability, barbs", () => {
    const seg = (c: string): Seg => ({ t: 0, condition: c, temperature: 1, precipitation: 0, probability: 0, wind_speed: 0, wind_bearing: 0 });
    expect(spansOf(["a", "a", "b", "a"].map(seg))).toEqual([{ condition: "a", from: 0, to: 2 }, { condition: "b", from: 2, to: 3 }, { condition: "a", from: 3, to: 4 }]);
    expect(combinedProbability([50, 50])).toBe(75);
    expect(combinedProbability([undefined])).toBeUndefined();
    expect(barbPath(0, 0)).toContain("A");
    expect(barbPath(90, 50).split("M").length).toBeGreaterThan(2);
    expect(barbPath(90, 15)).toMatch(/^M/);
  });
});

describe("hourly-weather", () => {
  it("default: title, 12 segments in coloured spans, hour labels and temperatures", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Hourly Weather");
    const total = bars(r).reduce((a, h) => a + (h.props.width as number), 0);
    expect(Math.round(total)).toBe(342);
    expect(r.text()).toMatch(/\d\d:00/);
    expect(r.text()).toContain("°");
    expect(bars(r)[0]!.props.background).toMatch(/^#/);
  });
  it("missing and unavailable entity", async () => {
    expect((await setup({ entity: undefined as never })).text()).toContain("weather entity");
    expect((await setup({ entity: "weather.nope" }, { ents: {} })).text()).toContain("weather.nope");
  });
  it("name null hides the title; templates for name and numbers", async () => {
    expect((await setup({ name: null })).text()).not.toContain("Hourly Weather");
    const t = await setup({ name: "{{ 'Next hours' }}", num_segments: "{{ 3 + 3 }}", offset: "{{ 1 }}", label_spacing: "{{ 3 }}" });
    await t.settle();
    expect(t.text()).toContain("Next hours");
    expect(bars(t).length).toBeGreaterThan(0);
  });
  it("num_segments, offset, label_spacing and num_hours", async () => {
    const a = await setup({ num_segments: 6, label_spacing: 3, hide_bar: true });
    expect(a.findAll("Text").filter((x) => /^\d\d:00$/.test(a.text(x)))).toHaveLength(2);
    const b = await setup({ num_hours: 4, label_spacing: 1 });
    expect(b.findAll("Text").filter((x) => /^\d\d:00$/.test(b.text(x)))).toHaveLength(4);
    const c = await setup({ num_segments: 4, label_spacing: 1, offset: 2 });
    const d = await setup({ num_segments: 4, label_spacing: 1, offset: 0 });
    expect(c.text()).not.toBe(d.text());
  });
  it("auto_label_spacing widens the spacing on narrow cards", async () => {
    const plain = await setup({ num_segments: 24, label_spacing: 1 }, { width: 300 });
    const auto = await setup({ num_segments: 24, label_spacing: 1, auto_label_spacing: true }, { width: 300 });
    const count = (r: typeof plain) => r.findAll("Text").filter((x) => /^\d\d:00$/.test(r.text(x))).length;
    expect(count(plain)).toBe(24);
    expect(count(auto)).toBeLessThan(24);
  });
  it("show_current prepends Now", async () => {
    const r = await setup({ show_current: true, num_segments: 5 });
    expect(r.text()).toContain("Now");
    expect(r.text()).toContain("18.4°");
    const without = await setup({ num_segments: 5 });
    expect(without.text()).not.toContain("Now");
  });
  it("hide_hours, hide_minutes, hide_temperatures, round_temperatures, hide_bar", async () => {
    expect((await setup({ hide_hours: true })).text()).not.toMatch(/\d\d:00/);
    const hm = await setup({ hide_minutes: true, num_segments: 4, label_spacing: 1, hide_bar: true });
    expect(hm.findAll("Text").some((t) => /^\d\d$/.test(hm.text(t)))).toBe(true);
    const noT = await setup({ hide_temperatures: true });
    expect(noT.text()).not.toContain("°");
    const rnd = await setup({ round_temperatures: true, show_current: true });
    expect(rnd.text()).toContain("18°");
    expect(bars(await setup({ hide_bar: true }))).toHaveLength(0);
  });
  it("icons, icon_fill and icon_map", async () => {
    const single = await setup({ icons: true });
    const full = await setup({ icons: true, icon_fill: "full" });
    const every = await setup({ icons: true, icon_fill: 2 });
    const n = (r: typeof single) => r.findAll("Icon").length;
    expect(n(single)).toBeGreaterThan(0);
    expect(n(full)).toBeGreaterThan(n(single));
    expect(n(every)).toBeGreaterThanOrEqual(n(single));
    expect(n(full)).toBeGreaterThanOrEqual(n(every));
    const mapped = await setup({ icons: true, icon_map: { sunny: "mdi:emoticon-cool", cloudy: "phu:nextcloud" } });
    expect(mapped.findAll("Icon").some((i) => i.props.name === "mdi:emoticon-cool")).toBe(true);
    const text = await setup({});
    expect(text.findAll("Icon")).toHaveLength(0);
    expect(text.text()).toMatch(/Sunny|Cloudy|Rainy/);
  });
  it("colors option changes the bar", async () => {
    const r = await setup({ colors: { sunny: "#bbccee", rainy: { background: "red", foreground: "#000" } } });
    const bg = bars(r).map((h) => h.props.background);
    expect(bg).toContain("#bbccee");
    expect(bg).toContain("#ff0000");
  });
  it("show_wind in every mode", async () => {
    const t = await setup({ show_wind: true, label_spacing: 1, num_segments: 4, hide_bar: true });
    expect(t.text()).toMatch(/\d+ km\/h/);
    expect(t.text()).toMatch(/[NESW]{1,3}/);
    const speed = await setup({ show_wind: "speed", num_segments: 4, label_spacing: 1 });
    expect(speed.text()).toMatch(/km\/h/);
    const dir = await setup({ show_wind: "direction", num_segments: 4, label_spacing: 1 });
    expect(dir.text()).not.toMatch(/km\/h/);
    const barb = await setup({ show_wind: "barb", num_segments: 4, label_spacing: 1 });
    expect(barb.findAll("Path").length).toBe(4);
    expect(barb.text()).not.toMatch(/km\/h/);
    const all = await setup({ show_wind: "barb-speed-and-direction", num_segments: 4, label_spacing: 1 });
    expect(all.findAll("Path").length).toBe(4);
    expect(all.text()).toMatch(/km\/h/);
    expect((await setup({ show_wind: "barb-and-speed", num_segments: 4, label_spacing: 1 })).text()).toMatch(/km\/h/);
    expect((await setup({ show_wind: "barb-and-direction", num_segments: 4, label_spacing: 1 })).findAll("Path")).toHaveLength(4);
  });
  it("precipitation amounts and combined probability per label interval", async () => {
    const r = await setup({ show_precipitation_amounts: true, show_precipitation_probability: true, label_spacing: 2, num_segments: 6, hide_bar: true });
    expect(r.text()).toMatch(/\d(\.\d)? mm/);
    expect(r.text()).toMatch(/\d+%/);
  });
  it("show_date boundary and all", async () => {
    const all = await setup({ show_date: "all", num_segments: 6, label_spacing: 2 });
    expect(all.findAll("Text").filter((t) => /^\d+ [A-Z][a-z]+$/.test(all.text(t)))).toHaveLength(3);
    const b = await setup({ show_date: "boundary", num_segments: 24, label_spacing: 4 });
    expect(b.findAll("Text").filter((t) => /^\d+ [A-Z][a-z]+$/.test(b.text(t))).length).toBeGreaterThanOrEqual(1);
    const nd = await setup({});
    expect(nd.findAll("Text").filter((t) => /^\d+ [A-Z][a-z]+$/.test(nd.text(t)))).toHaveLength(0);
  });
  it("forecast_type: daily, twice-daily and the finest available", async () => {
    const d = await setup({ forecast_type: "daily", num_segments: 5 });
    expect(d.requests.some((q) => q.kind === "forecast" && (q as never as { payload: { type: string } }).payload?.type === "daily")).toBe(true);
    const tw = await setup({ forecast_type: "twice-daily", num_segments: 5 });
    expect(tw.requests.some((q) => JSON.stringify(q).includes("twice_daily"))).toBe(true);
    const only = await setup({ num_segments: 5 }, { ents: ents({ forecasts: ["daily"] }) });
    expect(only.requests.some((q) => JSON.stringify(q).includes('"daily"'))).toBe(true);
    const finest = await setup({ num_segments: 5 });
    expect(finest.requests.some((q) => JSON.stringify(q).includes('"hourly"'))).toBe(true);
  });
  it("language option", async () => {
    const r = await setup({ language: "hu", show_current: true });
    expect(r.text()).toContain("Óránkénti időjárás");
    expect(r.text()).toContain("Most");
  });
  it("actions: default more-info, hold, double tap, url and failure", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/x" }, double_tap_action: { action: "more-info" } });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "weather.home" });
    await r.longPress(r.find("Pressable"));
    expect(r.actions[1]!.action.action).toBe("navigate");
    const none = await setup({ tap_action: { action: "none" } });
    expect(none.find("Pressable").props.onPress).toBeUndefined();
    const u = await setup({ tap_action: { action: "url", url: "https://x.y" } });
    await u.press(u.find("Pressable"));
    expect(u.text()).toContain("web links");
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    await f.settle();
    expect(f.text()).toContain("failed");
  });
  it("no forecast and an unavailable weather entity", async () => {
    expect((await setup({}, { forecasts: {} })).text()).toContain("No forecast");
    expect((await setup({}, { ents: { ...ents(), "weather.home": "unavailable" } })).text()).toContain("weather.home");
  });
  it("without zone.home the reported condition is used and unmount releases", async () => {
    const { "zone.home": _z, ...rest } = ents();
    void _z;
    const r = await setup({ icons: true }, { ents: rest });
    expect(r.findAll("Icon").length).toBeGreaterThan(0);
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
    void mock;
  });
});
