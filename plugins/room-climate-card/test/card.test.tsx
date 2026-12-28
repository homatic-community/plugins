import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { levelOf, metricOf, paletteColour, profileFor, roomsOf, scaleFor, sortRooms, toC } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal, rooms } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true } });

describe("room-climate-card model", () => {
  it("metrics, profiles, levels, palettes and scales", () => {
    expect(metricOf("carbon_dioxide", undefined)).toBe("co2");
    expect(metricOf(undefined, "°F")).toBe("temperature");
    expect(metricOf(undefined, "%")).toBe("humidity");
    expect(metricOf(undefined, "W")).toBeUndefined();
    expect(profileFor("temperature", "fridge").name).toBe("fridge");
    expect(profileFor("humidity", "fridge").name).toBe("humidity");
    expect(profileFor("temperature", { profile: "outdoor" }).name).toBe("outdoor");
    const p = profileFor("temperature", undefined).profile;
    expect(levelOf(p, 21).key).toBe("optimal");
    expect(levelOf(p, 15).key).toBe("cold");
    expect(levelOf(p, 40).key).toBe("hot");
    expect(paletteColour("#86d19a", "vivid")).toBe("#22c55e");
    expect(paletteColour("#86d19a", "#123456")).toBe("#123456");
    expect(scaleFor(p, [10, 35])).toEqual([10, 35]);
    expect(scaleFor(p, [20])).toEqual([14, 30]);
    expect(toC(68, "°F")).toBeCloseTo(20);
  });
  it("rooms: dedupe, names, sorting", () => {
    const r = roomsOf([{ entity: "a" }, { entity: "a" }, { entity: "b", short: "B" }, "x"]);
    expect(r).toHaveLength(2);
    expect(r[1]!.name).toBe("B");
    const s = sortRooms([{ name: "b", value: 2 }, { name: "a", value: undefined }, { name: "c", value: 1 }], "value_asc");
    expect(s.map((x) => x.name)).toEqual(["c", "b", "a"]);
    expect(sortRooms([{ name: "b", value: 2 }, { name: "a", value: 1 }], "name")[0]!.name).toBe("a");
  });
});

describe("room-climate-card", () => {
  it("one sensor: title, value, status pill, no chips", async () => {
    const r = await setup();
    const t = r.text();
    expect(t).toContain("Temperature");
    expect(t).toContain("21.4");
    expect(t).toContain("°C");
    expect(t).toContain("Optimal");
    expect(r.findAll("Pressable")).toHaveLength(1);
  });
  it("rooms alone average, chips sorted by value, hidden for a single room", async () => {
    const r = await setup({ entity: undefined as never, rooms });
    expect(r.text()).toContain("21.2");
    expect(r.text()).toContain("Average of 3 rooms");
    const chips = r.findAll("Pressable").slice(1).map((p) => p.props.accessibilityLabel);
    expect(chips).toEqual(["Bedroom", "Living Room", "Kitchen"]);
    const one = await setup({ entity: undefined as never, rooms: [rooms[0]!] });
    expect(one.findAll("Pressable")).toHaveLength(1);
    expect(one.text()).toContain("Kitchen");
    const shown = await setup({ entity: undefined as never, rooms: [rooms[0]!], show: { rooms: true } });
    expect(shown.findAll("Pressable")).toHaveLength(2);
  });
  it("sensor plus rooms: chips, room labels, sort order", async () => {
    const r = await setup({ rooms, room_sort: "configured", room_label: "name" });
    expect(r.findAll("Pressable").slice(1).map((p) => p.props.accessibilityLabel)).toEqual(["Kitchen", "Bedroom", "Living Room"]);
    expect(r.text()).toContain("Living Room");
    expect((await setup({ rooms })).text()).toContain("LR");
  });
  it("unavailable rooms show -- unless hidden", async () => {
    const r = await setup({ rooms }, { ents: ents({ unavailableKitchen: true }) });
    expect(r.text()).toContain("--");
    const h = await setup({ rooms, show: { unavailable_rooms: false } }, { ents: ents({ unavailableKitchen: true }) });
    expect(h.text()).not.toContain("--");
  });
  it("other measurements: humidity, CO2 and Fahrenheit", async () => {
    expect((await setup({ entity: "sensor.humidity" })).text()).toContain("Humidity");
    const co2 = await setup({ entity: "sensor.co2" });
    expect(co2.text()).toContain("CO₂");
    expect(co2.text()).toContain("Elevated");
    const f = await setup({ entity: "sensor.house_f", decimals: 0 });
    expect(f.text()).toContain("71");
    expect(f.text()).toContain("Optimal");
  });
  it("classification outdoor and palette change the level", async () => {
    const r = await setup({ classification: "fridge", entity: "sensor.house" });
    expect(r.text()).toContain("Too warm");
    const v = await setup({ palette: "vivid" });
    expect(v.find("Icon").props.color).toBe("#22c55e");
  });
  it("title, subtitle, caption, icon, show and decimals", async () => {
    const r = await setup({ title: "Home", subtitle: "Today", entity_label: "House", icon: "mdi:home", decimals: 0, show: { pill: false } });
    expect(r.text()).toContain("Home");
    expect(r.text()).toContain("Today");
    expect(r.text()).toContain("House");
    expect(r.findAll("Text").some((t) => r.text(t) === "Optimal")).toBe(false);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:home")).toBe(true);
    expect((await setup({ title: "" })).text()).not.toContain("Temperature");
  });
  it("views: range, extremes, carousel and swipe", async () => {
    const r = await setup({ rooms, range_entity: "sensor.range", trend_entity: "sensor.rate", auto_slide: false }, { });
    expect(r.text()).toContain("Minimum");
    expect(r.text()).toContain("17.2");
    expect(r.text()).toMatch(/\d\d:\d\d/);
    await r.swipe(r.find("Swipe"), "left");
    expect(r.text()).toContain("Optimal");
    expect(r.text()).toContain("0.4 °C/h");
    await r.swipe(r.find("Swipe"), "left");
    expect(r.text()).toContain("Coldest");
    expect(r.text()).toContain("Warmest");
    expect(r.text()).toContain("Bedroom");
    const s = await setup({ rooms, views: ["extremes"], swipe: false });
    expect(s.text()).toContain("Coldest");
    const st = await setup({ rooms, range_entity: "sensor.range", start_view: "scale", auto_slide: false });
    expect(st.text()).toContain("Optimal 20");
  });
  it("auto-slide rotates the views", async () => {
    const r = await setup({ rooms, rotation_seconds: 1 });
    expect(r.text()).not.toContain("Coldest");
    await new Promise((res) => setTimeout(res, 1100));
    expect(r.text()).toContain("Coldest");
  });
  it("tap and hold actions: default more-info, per room override, none", async () => {
    const r = await setup({ rooms, rooms_: undefined as never, hold_action: { action: "none" } });
    await r.press(r.findAll("Pressable")[0]!);
    await r.press(r.findAll("Pressable")[1]!);
    expect(r.actions.map((a) => a.entity)).toEqual(["sensor.house", "sensor.bedroom"]);
    await r.longPress(r.findAll("Pressable")[0]!);
    const nav = await setup({ rooms: [{ ...rooms[0]!, tap_action: { action: "navigate", navigation_path: "/lovelace/kitchen" } }, rooms[1]!] });
    await nav.press(nav.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Kitchen")!);
    expect(nav.actions[0]!.action).toMatchObject({ action: "navigate" });
  });
  it("accent line, no sources, no value and hungarian", async () => {
    expect((await setup({ accent_line: "bottom" })).text()).toContain("21.4");
    expect((await setup({ entity: undefined as never })).text()).toContain("Set at least one sensor");
    expect((await setup({ entity: "sensor.nope" }, { ents: {} })).text()).toContain("No usable value");
    const h = await setup({}, { language: "hu" });
    expect(h.text()).toContain("Hőmérséklet");
    expect(h.text()).toContain("Optimális");
  });
});
