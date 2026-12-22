import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { beaufort } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { daily, ents, sensors, weatherOnly } from "./fixtures.ts";

const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; forecasts?: unknown; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: config as never, entities: (o.ents ?? ents()) as never, forecasts: (o.forecasts ?? mock.forecast) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
const only = (sec: string) => ({ show_section_overview: sec === "overview", show_section_extended: sec === "extended", show_section_slots: sec === "slots", show_section_daily_forecast: sec === "daily_forecast" });

describe("platinum-weather-card", () => {
  it("beaufort scale", () => { expect(beaufort(0)).toBe(0); expect(beaufort(5)).toBe(3); expect(beaufort(40)).toBe(12); });
  it("an empty card explains itself", async () => {
    expect((await setup({ type: "custom:platinum-weather-card" })).text()).toContain("choose entities");
  });
  it("a weather entity alone fills overview, slots and daily forecast", async () => {
    const r = await setup(weatherOnly);
    const t = r.text();
    expect(t).toContain("18°C");
    expect(t).toContain("Feels like 17°C");
    expect(t).toContain("Partly cloudy");
    expect(t).toContain("Forecast Max");
    expect(t).toContain("62%");
    expect(t).toContain("1,016 hPa");
    expect(t).toContain("SW");
    expect(t).toContain("(Gust 28 km/h)");
    expect(t).toContain("Today");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:weather-partly-cloudy")).toBe(true);
  });
  it("sensors: overview with titles, update time, decimals, separator", async () => {
    const r = await setup({ ...sensors, ...only("overview"), text_card_title: "Home", text_card_title_2: "Budapest", text_update_time_prefix: "Updated", option_show_overview_decimals: true, option_show_overview_separator: true });
    const t = r.text();
    expect(t).toContain("21.6°C");
    expect(t).toContain("Feels like 19.2°C");
    expect(t).toContain("Home");
    expect(t).toContain("Budapest");
    expect(t).toMatch(/Updated \d\d:\d\d/);
    expect(t).toContain("Showers clearing");
    expect(r.findAll("VStack").some((v) => v.props.height === 1)).toBe(true);
    const attr = await setup({ ...sensors, ...only("overview"), entity_update_time: "sun.sun", update_time_use_attr: true, update_time_name_attr: "next_rising" });
    expect(attr.text()).toMatch(/\d\d:\d\d/);
  });
  it("overview layouts", async () => {
    const o = (overview_layout: string) => setup({ ...sensors, ...only("overview"), overview_layout, text_card_title: "T" });
    const obs = await o("observations");
    expect(obs.text()).toContain("22°C");
    expect(obs.text()).not.toContain("Showers");
    const fc = await o("forecast");
    expect(fc.text()).not.toContain("22°C");
    expect(fc.text()).toContain("Showers clearing");
    const title = await o("title only");
    expect(title.text()).toMatch(/^T\d\d:\d\d$/);
    expect((await o("complete")).text()).toContain("22°C");
  });
  it("extended section with uv and fire danger appended, from state and from an attribute", async () => {
    const r = await setup({ type: "custom:platinum-weather-card", entity_extended: "sensor.extended", entity_todays_uv_forecast: "sensor.today_uv", entity_todays_fire_danger: "sensor.today_fire", ...only("extended") });
    expect(r.text()).toBe("Showers easing during the afternoon. UV is high. Fire danger is severe.");
    const a = await setup({ type: "custom:platinum-weather-card", entity_extended: "sun.sun", extended_use_attr: true, extended_name_attr: "next_rising", ...only("extended") });
    expect(a.text()).toContain("T");
  });
  it("slots: every kind", async () => {
    const all: Record<string, string> = { l1: "pop", l2: "popforecast", l3: "possible_today", l4: "possible_tomorrow", l5: "rainfall", l6: "humidity", l7: "pressure", l8: "observed_max", r1: "observed_min", r2: "forecast_max", r3: "forecast_min", r4: "temp_next", r5: "temp_following", r6: "temp_maximums", r7: "temp_minimums", r8: "uv_summary" };
    const cfg: Record<string, JSONValue> = { ...sensors, ...only("slots"), entity_possible_tomorrow: "sensor.pos_tom", entity_rainfall: "sensor.rain", entity_observed_max: "sensor.obs_max", entity_observed_min: "sensor.obs_min", entity_temp_next: "sensor.next", entity_temp_next_label: "sensor.next_label", entity_temp_following: "sensor.following", entity_temp_following_label: "sensor.following_label", option_today_temperature_decimals: true, option_today_rainfall_decimals: true };
    for (const [k, v] of Object.entries(all)) cfg[`slot_${k}`] = v;
    const r = await setup(cfg);
    const t = r.text();
    for (const x of ["40%", "40% - 3 to 6mm", "Forecast 3 to 6mm", "Fore Tom 1 to 3mm", "5.0 mm", "67%", "1,018 hPa", "Observed Max 19.0°C", "Observed Min 4.0°C", "Forecast Max 21.0°C", "Forecast Min 6.0°C", "Max 20.0°C", "Overnight Min 5.0°C", "Obs Max 19.0°C (Fore 21.0°C)", "Obs Min 4.0°C (Fore 6.0°C)", "UV High"]) expect(t).toContain(x);
    const second: Record<string, JSONValue> = { ...sensors, ...only("slots"), entity_wind_speed_kt: "sensor.wind_kt", entity_wind_gust_kt: "sensor.gust_kt", entity_visibility: "sensor.vis", custom1_value: "sensor.custom", custom1_icon: "mdi:molecule-co2", custom1_units: "ppm", slot_l1: "wind", slot_l2: "wind_kt", slot_l3: "visibility", slot_l4: "sun_next", slot_l5: "sun_following", slot_l6: "custom1", slot_l7: "empty", slot_l8: "fire_danger", slot_r1: "remove", slot_r2: "remove", slot_r3: "remove", slot_r4: "remove", slot_r5: "remove" };
    const w = await setup(second);
    for (const x of ["SSW 9 km/h (Gust 13 km/h)", "SSW 5Kt (Gust 7Kt)", "24.1 km", "42 ppm", "CATASTROPHIC"]) expect(w.text()).toContain(x);
    expect(w.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:weather-sunset-down", "mdi:weather-sunset-up", "mdi:molecule-co2"]));
  });
  it("slots: defaults, beaufort, fire colour toggle and missing entities hide slots", async () => {
    const r = await setup({ ...sensors, ...only("slots"), option_show_beaufort: true, option_pressure_decimals: 2 });
    expect(r.text()).toContain("Bft");
    expect(r.text()).toContain("1,018.26 hPa");
    const fire = await setup({ ...sensors, entity_fire_danger: "sensor.fire_c", ...only("slots"), slot_r1: "fire_danger" });
    expect(fire.findAll("Text").find((t) => fire.text(t) === "Extreme")!.props.color).toBe("#d8001d");
    const plain = await setup({ ...sensors, entity_fire_danger: "sensor.fire_c", option_color_fire_danger: false, ...only("slots"), slot_r1: "fire_danger" });
    expect(plain.findAll("Text").find((t) => plain.text(t) === "Extreme")!.props.color).toBeUndefined();
    const none = await setup({ type: "custom:platinum-weather-card", entity_temperature: "sensor.temp", ...only("slots") });
    expect(none.findAll("HStack")).toHaveLength(0);
  });
  it("daily forecast: horizontal columns, days limit, sensors and weather entity", async () => {
    const r = await setup({ type: "custom:platinum-weather-card", ...daily, ...only("daily_forecast"), daily_forecast_days: 3 });
    expect(r.text()).toContain("Sunny");
    expect(r.text()).toContain("24°");
    expect(r.text()).toContain("12°");
    expect(r.text()).toContain("80%");
    const one = await setup({ type: "custom:platinum-weather-card", ...daily, ...only("daily_forecast"), daily_forecast_days: 1 });
    expect(one.text()).not.toContain("Showers");
    const wx = await setup({ ...weatherOnly, ...only("daily_forecast"), daily_forecast_days: 4 });
    expect(wx.findAll("VStack").filter((v) => v.props.align === "center" && v.props.width !== undefined)).toHaveLength(4);
  });
  it("daily forecast: vertical with extended text and fire danger colour", async () => {
    const r = await setup({ type: "custom:platinum-weather-card", ...daily, ...only("daily_forecast"), daily_forecast_layout: "vertical", daily_forecast_days: 3, daily_extended_forecast_days: 2 });
    expect(r.text()).toContain("Showers easing during the afternoon.");
    expect(r.text()).toContain("CATASTROPHIC");
    expect(r.findAll("Text").find((t) => r.text(t) === "Extreme")!.props.color).toBe("#d8001d");
    const none = await setup({ type: "custom:platinum-weather-card", ...daily, ...only("daily_forecast"), daily_forecast_layout: "vertical", daily_forecast_days: 3, daily_extended_forecast_days: 0 });
    expect(none.text()).not.toContain("Showers easing");
    const nofire = await setup({ type: "custom:platinum-weather-card", ...daily, ...only("daily_forecast"), daily_forecast_layout: "vertical", daily_forecast_days: 3, option_daily_color_fire_danger: false });
    expect(nofire.findAll("Text").find((t) => nofire.text(t) === "Extreme")!.props.color).toBeUndefined();
  });
  it("no daily data and no forecast", async () => {
    expect((await setup({ ...weatherOnly, ...only("daily_forecast") }, { forecasts: {} })).text()).toContain("No forecast");
  });
  it("section order and visibility", async () => {
    const r = await setup({ ...sensors, section_order: ["slots", "overview"], show_section_daily_forecast: false, show_section_extended: false });
    const t = r.text();
    expect(t.indexOf("67%")).toBeLessThan(t.indexOf("22°C"));
    const hidden = await setup({ ...sensors, show_section_overview: false });
    expect(hidden.text()).not.toContain("22°C");
  });
  it("time format and locale options", async () => {
    const h12 = await setup({ ...sensors, ...only("slots"), option_time_format: "12hour", slot_l1: "sun_next" });
    expect(h12.text()).toMatch(/\d{1,2}:\d\dpm|am/i);
    const h24 = await setup({ ...sensors, ...only("slots"), option_time_format: "24hour", slot_l1: "sun_next", option_locale: "hu" });
    expect(h24.text()).toMatch(/\d\d:\d\d/);
  });
  it("actions", async () => {
    const r = await setup({ ...weatherOnly, tap_action: { action: "more-info" }, hold_action: { action: "navigate", navigation_path: "/x" } });
    await r.press(r.find("Pressable"));
    await r.longPress(r.find("Pressable"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate"]);
    const u = await setup({ ...weatherOnly, tap_action: { action: "url", url_path: "https://x.y" } });
    await u.press(u.find("Pressable"));
    expect(u.text()).toContain("web links");
    const f = await setup({ ...weatherOnly, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    await f.settle();
    expect(f.text()).toContain("failed");
    expect((await setup(weatherOnly)).findAll("Pressable")).toHaveLength(0);
  });
  it("unavailable entities show nothing instead of garbage, Hungarian", async () => {
    const r = await setup({ ...sensors, ...only("overview") }, { ents: { ...ents(), "sensor.temp": "unavailable" } });
    expect(r.text()).not.toContain("°C°C");
    const hu = await setup(weatherOnly, { language: "hu" });
    expect(hu.text()).toContain("Hőérzet");
    expect(hu.text()).toContain("Részben felhős");
  });
  it("unmount releases", async () => {
    const r = await setup(weatherOnly);
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
