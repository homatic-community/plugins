import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { arcPathOf, daylightMinutes, fmtDuration, phaseOf, sunOnArc, thresholdsOf } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents, minimal } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue> = {}, o: { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED"; uses24h?: boolean } = {}) =>
  render(Card, { manifest, config: { ...minimal, ...config }, entities: (o.ents ?? ents()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: o.uses24h ?? true } });
const hm = (iso: string, h12 = false) => new Date(iso).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: h12 });

describe("sun-position-card model", () => {
  it("phases, thresholds, arc and durations", () => {
    const t = thresholdsOf({});
    expect(t).toEqual({ morning: 150, noon: 200, afternoon: 255, dusk: 10 });
    expect(thresholdsOf({ morning_azimuth: 100 }).morning).toBe(100);
    expect(phaseOf(-5, 10, t, false)).toBe("below_horizon");
    expect(phaseOf(5, 90, t, false)).toBe("dawn");
    expect(phaseOf(5, 270, t, false)).toBe("dusk");
    expect(phaseOf(30, 120, t, false)).toBe("morning");
    expect(phaseOf(60, 180, t, false)).toBe("noon");
    expect(phaseOf(40, 230, t, false)).toBe("afternoon");
    expect(phaseOf(20, 290, t, false)).toBe("evening");
    expect(phaseOf(60, 0, t, true)).toBe("noon");
    expect(phaseOf(60, 180, t, true)).toBe("morning");
    const east = sunOnArc(60, 0, 300, 100, false), west = sunOnArc(300, 0, 300, 100, false), noon = sunOnArc(180, 60, 300, 100, false);
    expect(east).toEqual({ x: 0, y: 100 });
    expect(west).toEqual({ x: 300, y: 100 });
    expect(noon).toEqual({ x: 150, y: 0 });
    expect(arcPathOf(300, 100)).toBe("M0 100A150 100 0 0 1 300 100");
    const d = daylightMinutes(Date.parse("2026-06-16T03:20:00Z"), Date.parse("2026-06-15T19:10:00Z"));
    expect(d).toBe(950);
    expect(fmtDuration(950)).toBe("15:50");
    expect(daylightMinutes(undefined, 1)).toBeUndefined();
  });
});

describe("sun-position-card", () => {
  it("default: state row with sunrise and sunset, weather and solar badges", async () => {
    const r = await setup({ weather_entity: "weather.home", solar_entity: "sensor.solar", solar_decimals: 0, temperature_decimals: 1 });
    const t = r.text();
    expect(t).toContain("Noon");
    expect(t).toContain("Sunrise");
    expect(t).toContain(hm("2026-06-16T03:20:00+00:00"));
    expect(t).toContain("Sunset");
    expect(t).toContain("21.4°");
    expect(t).toContain("1,834 W");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-partly-cloudy")).toBe(true);
  });
  it("temp_entity overrides the weather temperature; badges can be hidden", async () => {
    const r = await setup({ weather_entity: "weather.home", temp_entity: "sensor.temp", temperature_decimals: 0, show_solar_badge: false, solar_entity: "sensor.solar" });
    expect(r.text()).toContain("20°");
    expect(r.text()).not.toContain("1,834");
    expect((await setup({ weather_entity: "weather.home", show_weather_badge: false })).text()).not.toContain("°");
  });
  it("views: classic icon, calculated height, arc and dome", async () => {
    const day = await setup({ view_mode: "classic" });
    expect(day.findAll("Icon").some((i) => i.props.name === "mdi:white-balance-sunny" && i.props.size === 64)).toBe(true);
    expect((await setup({ view_mode: "classic", moon_entity: "sensor.moon" }, { ents: ents({ elevation: -8 }) })).findAll("Icon").some((i) => i.props.name === "mdi:moon-waxing-gibbous")).toBe(true);
    const arc = await setup({ view_mode: "arc", sun_size: 40 });
    expect(arc.findAll("Path")).toHaveLength(2);
    const sunIcon = arc.findAll("Icon").find((i) => i.props.name === "mdi:white-balance-sunny")!;
    expect(sunIcon.props.size).toBe(40);
    expect(Number(sunIcon.props.offsetX)).toBeGreaterThan(100);
    const calc = await setup({ view_mode: "calculated" });
    expect(calc.findAll("Path")).toHaveLength(1);
    const dome = await setup({ view_mode: "dome" });
    expect(dome.text()).toContain("S");
    expect((await setup({ show_image: false, view_mode: "arc" })).findAll("Path")).toHaveLength(0);
  });
  it("night: the moon, optionally on the arc", async () => {
    const night = ents({ elevation: -12, azimuth: 330 });
    const r = await setup({ view_mode: "arc", show_night_arc: true, moon_entity: "sensor.moon" }, { ents: night });
    expect(r.text()).toContain("Below Horizon");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:moon-waxing-gibbous")).toBe(true);
    const flat = await setup({ view_mode: "arc", moon_entity: "sensor.moon" }, { ents: night });
    const moon = flat.findAll("Icon").find((i) => i.props.name === "mdi:moon-waxing-gibbous")!;
    expect(Number(moon.props.offsetY)).toBe(24);
  });
  it("state position, moon phase position and the moon row", async () => {
    const above = await setup({ state_position: "above", moon_entity: "sensor.moon", moon_phase_position: "above", show_moon_icon_in_text: true });
    expect(above.text()).toContain("Waxing Gibbous");
    expect(above.text().indexOf("Noon")).toBeLessThan(above.text().indexOf("Sunrise"));
    expect((await setup({ state_position: "hide" })).text()).not.toContain("Noon");
    const row = await setup({ moon_entity: "sensor.moon", times_to_show: ["next_rising", "moon_phase"] });
    expect(row.text()).toContain("Moon Phase");
    expect(row.text()).toContain("Waxing Gibbous");
    const day = await setup({ moon_entity: "sensor.moon", times_to_show: ["moon_phase"], hide_moon_phase_on_day: true });
    expect(day.text()).not.toContain("Waxing");
  });
  it("times: all kinds, daylight, weather, degrees, 12 hour clock and dividers", async () => {
    const r = await setup({ weather_entity: "weather.home", times_to_show: ["next_dawn", "next_dusk", "next_noon", "next_midnight", "daylight_duration", "weather"], show_degrees: true, show_degrees_in_list: true });
    const t = r.text();
    for (const w of ["Dawn", "Dusk", "Noon", "Midnight", "Daylight Duration", "15:50", "Weather", "Partly cloudy"]) expect(t).toContain(w);
    expect(t).toContain("Azimuth 190° · Elevation 42°");
    expect(t).toContain("190° / 42°");
    const h12 = await setup({ use_12h_format: true });
    expect(h12.text()).toMatch(/AM|PM/);
    const nd = await setup({ show_dividers: false, times_to_show: ["next_rising", "next_setting"] });
    expect(nd.findAll("HStack").filter((h) => h.props.height === 1)).toHaveLength(0);
    expect((await setup()).findAll("HStack").filter((h) => h.props.height === 1).length).toBeGreaterThan(0);
  });
  it("time_position right and above, hemisphere and thresholds", async () => {
    const right = await setup({ time_position: "right" });
    expect(right.findAll("HStack").some((h) => h.props.align === "center" && h.children.length === 2)).toBe(true);
    const south = await setup({ hemisphere: "south" }, { ents: ents({ azimuth: 10, elevation: 40 }) });
    expect(south.text()).toContain("Noon");
    const custom = await setup({ noon_azimuth: 185 });
    expect(custom.text()).toContain("Afternoon");
  });
  it("actions and a failing one", async () => {
    const r = await setup({ tap_action: { action: "more-info" }, hold_action: { action: "navigate", navigation_path: "/sun" } });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sun.sun" });
    await r.longPress(r.find("Pressable"));
    expect(r.actions[1]!.action).toMatchObject({ action: "navigate" });
    const f = await setup({ tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.x" } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    expect(f.text()).toContain("The action failed");
  });
  it("title, languages and errors", async () => {
    expect((await setup({ title: "Sun" })).text()).toContain("Sun");
    expect((await setup({ language: "de" })).text()).toContain("Sonnenaufgang");
    expect((await setup({}, { language: "hu" })).text()).toContain("Napkelte");
    expect((await setup({ entity: undefined as never })).text()).toContain("Please define a sun entity");
    expect((await setup({ entity: "sun.nope" }, { ents: {} })).text()).toContain("sun.nope");
  });
});
