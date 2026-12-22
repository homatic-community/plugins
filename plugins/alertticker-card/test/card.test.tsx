import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { compare, fill, fmtTimer, getPath, timeInRange, wild, themeOf, colour } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, areas, base, co2, door, entities, forecast, smoke } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
type Opts = { ents?: Record<string, unknown>; language?: string; m?: unknown; storage?: Record<string, JSONValue>; user?: { isAdmin?: boolean; name?: string }; serviceError?: "EFAILED"; now?: number };
const setup = async (c: Cfg, o: Opts = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, now: o.now ?? NOW, areas: areas as never, forecasts: { "weather.home": { daily: forecast } } as never,
    storage: o.storage, user: o.user, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } });
  await r.settle(); await r.settle();
  return r;
};
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };
const t = async (c: Cfg, o: Opts = {}) => (await setup(c, o)).text();
const cfg = (...alerts: Record<string, unknown>[]) => ({ ...base, alerts }) as Cfg;

describe("alertticker-card alerts", () => {
  it("shows the active alert with theme icon, badge and message; inactive alerts show nothing", async () => {
    const r = await setup(cfg(door));
    expect(r.text()).toContain("Front door is open");
    expect(r.text()).toContain("🚪");
    expect(r.text()).toContain("WARNING");
    expect((await setup(cfg({ ...door, entity: "binary_sensor.back_door" }))).findAll("Text")).toHaveLength(0);
  });

  it("sorts by priority and shows a counter; the ticker cycles and ◀ ▶ navigate", async () => {
    const r = await setup({ ...cfg(co2, door, smoke), cycle_interval: 5 } as Cfg);
    expect(r.text()).toContain("Smoke in the kitchen");
    expect(r.text()).toContain("1/3");
    r.advance(5000); await r.settle();
    expect(r.text()).toContain("Front door is open");
    expect(r.text()).toContain("2/3");
    await press(r, "Next alert");
    expect(r.text()).toContain("3/3");
    await press(r, "Previous alert");
    expect(r.text()).toContain("2/3");
    expect(await t({ ...cfg(co2, door, smoke), show_counter: false })).not.toContain("1/3");
  });

  it("operators and attribute paths", async () => {
    const a = (extra: Record<string, unknown>) => t(cfg({ entity: "sensor.co2", message: "M", ...extra }));
    expect(await a({ operator: ">=", state: "1200" })).toContain("M");
    expect(await a({ operator: "<", state: "1200" })).not.toContain("M");
    expect(await a({ operator: "!=", state: "0" })).toContain("M");
    expect(await a({ operator: "contains", state: "20" })).toContain("M");
    expect(await a({ operator: "not_contains", state: "20" })).not.toContain("M");
    expect(await a({ attribute: "forecast.0.level", state: "high" })).toContain("M");
    expect(await t(cfg({ entity: "sensor.phone_battery", attribute: "battery_level", operator: "<=", state: "15", message: "Low" }))).toContain("Low");
    expect(await t(cfg({ entity: "sensor.updated", operator: "older", state: "600", message: "Stale" }))).toContain("Stale");
    expect(await t(cfg({ entity: "sensor.updated", operator: "newer", state: "600", message: "Fresh" }))).not.toContain("Fresh");
    expect(compare("5", ">", "x", 0)).toBe(false);
    expect(getPath({ a: [{ b: 1 }] }, "a.0.b")).toBe(1);
  });

  it("templates in state and message", async () => {
    const r = await setup(cfg({ entity: "sensor.co2", operator: ">", state: "{{ states('input_number.threshold') }}", message: "CO2 {{ states('sensor.co2') }} ppm" }));
    expect(r.text()).toContain("CO2 1200 ppm");
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(2);
    const high = await setup(cfg({ entity: "sensor.co2", operator: ">", state: "{{ states('input_number.threshold') | int + 500 }}", message: "x" }));
    expect(high.findAll("Text")).toHaveLength(0);
  });

  it("on_change, auto_dismiss_after, trigger_delay, persistent, enabled, time_range", async () => {
    const ch = await setup(cfg({ entity: "sensor.outdoor", on_change: true, message: "Changed: {state}", auto_dismiss_after: 15 }));
    expect(ch.findAll("Text")).toHaveLength(0);
    await ch.setEntity("sensor.outdoor", "20");
    await ch.settle();
    expect(ch.text()).toContain("Changed: 20");
    ch.advance(16_000); await ch.settle();
    expect(ch.text()).not.toContain("Changed");
    const delay = await setup(cfg({ ...door, trigger_delay: 30 }));
    expect(delay.text()).not.toContain("Front door is open");
    delay.advance(31_000); await delay.settle();
    expect(delay.text()).toContain("Front door is open");
    const auto = await setup(cfg({ ...door, auto_dismiss_after: 10 }));
    expect(auto.text()).toContain("Front door is open");
    auto.advance(11_000); await auto.settle();
    expect(auto.text()).not.toContain("Front door is open");
    const pers = await setup(cfg({ ...door, persistent: true }));
    expect(pers.text()).toContain("Front door is open");
    await pers.setEntity("binary_sensor.front_door", "off"); await pers.settle(); await pers.settle();
    expect(pers.text()).toContain("Front door is open");
    await press(pers, "Dismiss");
    expect(pers.text()).not.toContain("Front door is open");
    expect(await t(cfg({ ...door, enabled: false }))).not.toContain("Front door");
    expect(await t(cfg({ ...door, time_range: { from: "22:00", to: "07:00" } }))).not.toContain("Front door");
    expect(await t(cfg({ ...door, time_range: { from: "07:00", to: "09:00" } }))).toContain("Front door");
    expect(timeInRange({ from: "22:00", to: "07:00" }, new Date(2026, 5, 15, 23).getTime())).toBe(true);
  });

  it("visible_to: admin, non_admin, names", async () => {
    expect(await t(cfg({ ...door, visible_to: "admin" }), { user: { isAdmin: true } })).toContain("Front door");
    expect(await t(cfg({ ...door, visible_to: "admin" }), { user: { isAdmin: false } })).not.toContain("Front door");
    expect(await t(cfg({ ...door, visible_to: "non_admin" }), { user: { isAdmin: false } })).toContain("Front door");
    expect(await t(cfg({ ...door, visible_to: ["Anna", "Ben"] }), { user: { name: "Anna" } })).toContain("Front door");
    expect(await t(cfg({ ...door, visible_to: "Ben" }), { user: { name: "Anna" } })).not.toContain("Front door");
  });

  it("entity_filter, device_class, area_filter, exclude, label_filter, placeholders", async () => {
    const x = await t(cfg({ entity_filter: "battery", attribute: "battery_level", operator: "<=", state: "20", message: "Low battery: {name} ({state}%) {entity}" }));
    expect(x).toContain("Low battery: Phone Battery (15%) sensor.phone_battery");
    expect(await t(cfg({ entity_filter: "sensor.*battery", operator: "<", state: "90", message: "{name}", entity_filter_exclude: ["sensor.phone_battery"] }))).not.toContain("Phone Battery");
    const dc = await setup(cfg({ device_class: ["door", "window"], state: "on", message: "{name} is open", theme: "caution" }));
    expect(dc.text()).toContain("1/2");
    expect(await t(cfg({ device_class: "smoke", state: "on", message: "Smoke: {name}", theme: "fire" }))).toContain("Smoke: Kitchen smoke");
    expect(await t(cfg({ area_filter: "kitchen", state: "on", message: "{name}" }))).toContain("1/2");
    expect(await t(cfg({ label_filter: "no_alert", state: "on", message: "L" }))).not.toContain("L");
    expect(await t(cfg({ entity_filter: "smoke", state: "on", message: "m", show_filter_name: false }))).not.toContain("Kitchen smoke");
    expect(await t(cfg({ entity_filter: "smoke", state: "on", message: "m", show_filter_state: true }))).toContain("Kitchen smoke · On");
    expect(wild("a*b").test("axxb")).toBe(true);
  });

  it("timer, secondary values, secondary_text, trigger placeholders, battery_trim_name", async () => {
    expect(await t(cfg({ entity: "timer.tea", state: "active", message: "Tea in {timer}", theme: "info" }))).toContain("Tea in 03:05");
    expect(fmtTimer(3_725_000)).toBe("1:02:05");
    const sec = await t(cfg({ entity: "sensor.open_zones", operator: "!=", state: "0", message: "Zones open", secondary_entity: "sensor.open_zones", secondary_attribute: "zone_names", show_secondary_name: true }));
    expect(sec).toContain("Open zones: Garage, Attic");
    expect(await t(cfg({ ...door, secondary_text: "Check {name}" }))).toContain("Check Front door");
    expect(await t(cfg({ ...door, secondary_entity: "sensor.co2", secondary_value_align: "right" }))).toContain("1200");
    expect(await t(cfg({ entity: "sensor.phone_battery", operator: "<", state: "50", message: "{name} was {trigger_state} at {trigger_attribute}", theme: "battery", battery_trim_name: true }))).toContain("Phone was 15");
    expect(fill("{name}|{nope}", { name: "A", entity: "", state: "" })).toBe("A|{nope}");
  });

  it("extra conditions with and / or", async () => {
    const c = (logic: string, st: string) => cfg({ entity: "binary_sensor.front_door", state: st, conditions_logic: logic, conditions: [{ entity: "input_boolean.night", operator: "=", state: "on" }, { entity: "light.desk", state: "on" }], message: "Door at night" });
    expect(await t(c("and", "on"))).not.toContain("Door at night");
    expect(await t(c("or", "on"))).toContain("Door at night");
    expect(await t(c("or", "off"))).toContain("Door at night");
    expect(await t(cfg({ entity: "binary_sensor.front_door", conditions: [{ entity: "input_boolean.night" }], conditions_logic: "or", message: "only extra" }))).toContain("only extra");
  });

  it("icons, badge and look: icon, use_ha_icon, icon_image, use_entity_picture, show_badge, badge_label, compact, vertical, center, scale, height", async () => {
    expect((await setup(cfg({ ...door, icon: "mdi:door-open", icon_color: "#ff0000" }))).findAll("Icon").some((i) => i.props.name === "mdi:door-open" && i.props.color === "#ff0000")).toBe(true);
    expect(await t(cfg({ ...door, icon: "🔥" }))).toContain("🔥");
    expect((await setup(cfg({ entity: "sensor.phone_battery", operator: "<", state: "50", message: "x", use_ha_icon: true }))).findAll("Icon").some((i) => i.props.name === "mdi:cellphone")).toBe(true);
    expect((await setup(cfg({ ...door, icon_image: "/local/door.png", icon_size: "3rem" }))).find("Image").props.path).toBe("/local/door.png");
    expect(await t(cfg({ ...door, show_badge: false }))).not.toContain("WARNING");
    expect(await t(cfg({ ...door, badge_label: "Custom" }))).toContain("CUSTOM");
    const e = entities(); (e["binary_sensor.front_door"].attributes as Record<string, unknown>).entity_picture = "/api/image/x";
    expect((await setup(cfg({ ...door, use_entity_picture: true }), { ents: e })).find("Image").props.entity).toBe("binary_sensor.front_door");
    expect((await setup({ ...cfg(door), compact: true } as Cfg)).text()).toContain("Front door is open");
    const v = await setup({ ...cfg(door), vertical: true, text_align: "center" } as Cfg);
    expect(v.findAll("Text").some((n) => n.props.alignment === "center")).toBe(true);
    expect((await setup({ ...cfg(door), font_scale: 2 } as Cfg)).findAll("Text").some((n) => Number(n.props.size) >= 34)).toBe(true);
    expect((await setup({ ...cfg(door), card_height: 200 } as Cfg)).findAll("VStack").some((n) => n.props.height === 200)).toBe(true);
    expect((await setup({ ...cfg(door), severity_border: false } as Cfg)).findAll("HStack").some((n) => n.props.borderWidth !== undefined)).toBe(false);
    expect(themeOf("nope").level).toBe("critical");
    expect(colour("tomato")).toBeUndefined();
    expect(await t({ ...cfg(door), cycle_animation: "glitch", disable_animation: true, ha_theme: true, card_background: true, card_border: true } as Cfg)).toContain("Front door");
  });

  it("test_mode shows every alert", async () => {
    expect(await t({ ...cfg({ ...door, entity: "binary_sensor.back_door" }), test_mode: true } as Cfg)).toContain("Front door is open");
  });

  it("errors: no alerts, unreadable entity, unavailable entity", async () => {
    expect(await t(base)).toContain("No alerts configured");
    expect(await t(cfg(door), { ents: {} })).not.toContain("Front door is open");
    expect(await t(cfg(door), { ents: { ...entities(), "binary_sensor.front_door": "unavailable" } })).not.toContain("Front door is open");
    expect(await t(cfg({ entity: "lock.front", state: "unlocked", message: "Unlocked" }))).toContain("Unlocked");
    const m = { ...manifest, permissions: { ...manifest.permissions, entities: { ...manifest.permissions.entities, sensitiveDomains: [] } } };
    expect(await t(cfg({ entity: "lock.front", state: "unlocked", message: "Unlocked" }), { m })).not.toContain("Unlocked");
  });
});

describe("alertticker-card controls", () => {
  it("snooze: menu, fixed duration, snooze_action, bar and resume", async () => {
    const r = await setup(cfg(door, smoke));
    await press(r, "Snooze");
    expect(r.find("Modal").props.presented).toBe(true);
    await press(r, "Snooze 1 h");
    expect(r.text()).not.toContain("Smoke in the kitchen");
    expect(r.text()).toContain("1 snoozed");
    await press(r, "Resume");
    expect(r.text()).toContain("Smoke in the kitchen");
    const fixed = await setup({ ...cfg({ ...door, snooze_action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: "light.desk" } } }), snooze_default_duration: 4 } as Cfg);
    await press(fixed, "Snooze");
    expect(fixed.calls[0]).toMatchObject({ domain: "light", service: "turn_off" });
    expect(fixed.find("Modal").props.presented).toBe(false);
    expect(fixed.findAll("Text").some((n) => fixed.text(n).includes("Front door is open"))).toBe(false);
    const own = await setup(cfg({ ...door, snooze_duration: 8 }));
    await press(own, "Snooze");
    expect(own.storage).toBeTruthy();
    const nobar = await setup({ ...cfg(door, smoke), show_snooze_bar: false, snooze_default_duration: 1 } as Cfg);
    await press(nobar, "Snooze");
    expect(nobar.text()).not.toContain("snoozed");
    const dm = await setup({ ...cfg(door), snooze_menu_dismiss: true });
    await press(dm, "Snooze");
    await press(dm, "Dismiss");
    expect(dm.text()).not.toContain("Front door is open");
    expect(dm.text()).toContain("Dismissed");
    await press(dm, "Restore");
    expect(dm.text()).toContain("Front door is open");
  });

  it("buttons: show_snooze_button, show_history_button, large_buttons, swipe_to_snooze", async () => {
    const c = (extra: Record<string, JSONValue>) => ({ ...cfg(door), ...extra }) as Cfg;
    expect((await setup(c({ show_snooze_button: false }))).findAll("Pressable").some((p) => p.props.accessibilityLabel === "Snooze")).toBe(false);
    expect((await setup(c({ show_history_button: false }))).findAll("Pressable").some((p) => p.props.accessibilityLabel === "History")).toBe(false);
    expect((await setup(c({ large_buttons: true }))).findAll("Text").some((n) => n.props.cornerRadius === 12)).toBe(true);
    const sw = await setup(c({ swipe_to_snooze: true, snooze_default_duration: 1 }));
    await sw.swipe(sw.find("Swipe"), "left");
    await sw.settle();
    expect(sw.text()).not.toContain("Front door is open");
  });

  it("history: records activations, clear, max events, history_message", async () => {
    const r = await setup({ ...cfg({ ...door, history_message: "Opened {name}" }), history_max_events: 5 } as Cfg);
    await press(r, "History");
    expect(r.text()).toContain("Opened Front door");
    await press(r, "Clear");
    expect(r.text()).toContain("No alerts yet");
    await press(r, "Back");
    expect(r.text()).toContain("Front door is open");
  });

  it("actions: tap, hold, double tap, dismiss, undismiss, confirmation, failures", async () => {
    const r = await setup(cfg({ ...door, tap_action: { action: "more-info", entity_id: "binary_sensor.front_door" }, hold_action: { action: "navigate", navigation_path: "/lovelace/doors" }, double_tap_action: { action: "dismiss" } }));
    const card = () => r.find("Pressable", (p) => p.props.accessibilityLabel === "Front door is open");
    await r.press(card()); await r.settle();
    expect(r.actions[0].action.action).toBe("more-info");
    await r.longPress(card()); await r.settle();
    expect(r.actions[1].action.action).toBe("navigate");
    await r.doubleTap(card()); await r.settle();
    expect(r.text()).not.toContain("Front door is open");
    const fail = await setup(cfg({ ...door, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" }, confirmation: true } }), { serviceError: "EFAILED" });
    await fail.press(fail.find("Pressable", (p) => p.props.accessibilityLabel === "Front door is open")); await fail.settle();
    expect(fail.text()).toContain("!");
    const noop = await setup(cfg({ ...door, tap_action: { action: "assist" } }));
    await noop.press(noop.find("Pressable", (p) => p.props.accessibilityLabel === "Front door is open"));
    expect(noop.actions).toHaveLength(0);
  });

  it("show_widget_in_cycle adds the clear widget as a slide", async () => {
    const r = await setup({ ...cfg(door), show_widget_in_cycle: true, clear_display_mode: "clock", cycle_interval: 5 } as Cfg);
    expect(r.text()).toContain("1/2");
    r.advance(5000); await r.settle();
    expect(r.text()).toContain("2/2");
    expect(r.text()).toContain("08:00");
  });
});

describe("alertticker-card all clear", () => {
  const clear = (extra: Record<string, JSONValue> = {}) => ({ ...cfg({ ...door, entity: "binary_sensor.back_door" }), show_when_clear: true, ...extra }) as Cfg;
  it("is hidden unless show_when_clear; message mode with icon and badge", async () => {
    expect((await setup(cfg({ ...door, entity: "binary_sensor.back_door" }))).findAll("Text")).toHaveLength(0);
    const r = await setup(clear({ clear_message: "All good", clear_badge_label: "Calm", clear_icon: "mdi:check", clear_icon_color: "#00ff00", clear_theme: "check" }));
    expect(r.text()).toContain("All good");
    expect(r.text()).toContain("CALM");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:check" && i.props.color === "#00ff00")).toBe(true);
    expect(await t(clear())).toContain("✅");
  });

  it("clock mode: seconds, 12h, size, date and its position", async () => {
    expect(await t(clear({ clear_display_mode: "clock" }))).toContain("08:00:00");
    expect(await t(clear({ clear_display_mode: "clock", clear_clock_show_seconds: false }))).toContain("08:00");
    expect(await t(clear({ clear_display_mode: "clock", clear_clock_12h: true, clear_clock_show_seconds: false }))).toMatch(/08:00\s?AM/);
    expect(await t(clear({ clear_display_mode: "clock", clear_clock_show_date: false }))).not.toContain("Monday");
    expect(await t(clear({ clear_display_mode: "clock" }))).toContain("Monday, June 15");
    const big = await setup(clear({ clear_display_mode: "clock", clear_clock_size: 2, clear_clock_date_position: "above" }));
    expect(big.findAll("Text").some((n) => Number(n.props.size) >= 60)).toBe(true);
  });

  it("weather, forecast and combinations", async () => {
    const w = await t(clear({ clear_display_mode: "weather", clear_weather_entity: "weather.home", clear_weather_temperature_entity: "sensor.outdoor", clear_weather_aqi_entity: "sensor.co2" }));
    expect(w).toContain("19°");
    expect(w).toContain("55%");
    expect(w).toContain("AQI 1200");
    expect(await t(clear({ clear_display_mode: "weather", clear_weather_entity: "weather.home" }))).toContain("21°");
    const f = await t(clear({ clear_display_mode: "forecast", clear_weather_entity: "weather.home" }));
    expect(f).toContain("Mon");
    expect(f).toContain("24°");
    expect(f).toContain("10%");
    expect(await t(clear({ clear_display_mode: "forecast", clear_weather_entity: "weather.home", clear_forecast_show_date: false, clear_forecast_show_rain: false }))).not.toContain("10%");
    expect(await t(clear({ clear_display_mode: "weather_clock", clear_weather_entity: "weather.home" }))).toContain("08:00");
    const wf = await setup(clear({ clear_display_mode: "weather_forecast", clear_weather_entity: "weather.home", weather_forecast_interval: 5 }));
    expect(wf.text()).toContain("21°");
    wf.advance(5000); await wf.settle();
    expect(wf.text()).toContain("Tue");
  });

  it("clear actions", async () => {
    const r = await setup(clear({ clear_tap_action: { action: "navigate", navigation_path: "/lovelace/home" } }));
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Resolved"));
    await r.settle();
    expect(r.actions[0].action.navigation_path).toBe("/lovelace/home");
  });

  it("works in Hungarian", async () => {
    expect(await t({ ...cfg(door), show_history_button: true } as Cfg, { language: "hu" })).toContain("Front door is open");
    expect(await t(clear({ clear_display_mode: "message" }), { language: "hu" })).toContain("MEGOLDVA");
  });
});

describe("alertticker-card stories", () => {
  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup(cfg({ ...door, tap_action: { action: "toggle", entity: "light.desk" } }));
    await press(r, "Front door is open");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
