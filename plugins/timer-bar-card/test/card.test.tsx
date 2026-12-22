import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { at, config, entities, single, timer } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: Record<string, unknown>; serviceError?: "EFAILED"; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const bars = (r: R) => r.findAll("Progress");
const one = (c: Record<string, JSONValue>, ents?: Record<string, unknown>) => setup({ config: { ...single, ...c }, ents });

describe("timer-bar-card", () => {
  it("a Home Assistant timer: bar, countdown, name, icon", async () => {
    const r = await one({});
    expect(r.text()).toContain("Alarm");
    expect(r.text()).toContain("1:30");
    expect(bars(r)[0]!.props.value).toBeCloseTo(0.5);
    await r.advance(30_000);
    expect(r.text()).toContain("1:00");
    expect(bars(r)[0]!.props.value).toBeCloseTo(2 / 3);
  });

  it("several entities with a title; idle, paused and waiting show their status", async () => {
    const r = await setup({ config: { ...config, name: "Timers" } });
    expect(r.text()).toContain("Timers");
    expect(bars(r)).toHaveLength(3);
    expect(r.text()).toContain("Paused");
    expect(r.text()).toContain("Idle");
    expect(bars(r)[1]!.props.value).toBeCloseTo(2 / 3);
    expect(bars(r)[2]!.props.value).toBe(0);
  });

  it("filter hides idle timers and sorts by status; show_empty", async () => {
    const e = { ...entities(), "timer.alarm": timer("Alarm", "paused"), "timer.alarm_two": timer("Alarm two", "active", 60) };
    const r = await setup({ config: { ...config, filter: true }, ents: e });
    expect(bars(r)).toHaveLength(2);
    expect(String(bars(r)[0]!.props.accessibilityLabel)).toContain("Alarm two"); // active first
    expect(r.text()).not.toContain("Alarm three");
    const none = await setup({ config: { ...config, entities: ["timer.alarm_three"], filter: true, show_empty: "Nothing running" } });
    expect(none.text()).toContain("Nothing running");
    expect(bars(none)).toHaveLength(0);
  });

  it("compressed uses less spacing", async () => {
    const gap = (r: R) => r.tree.root.children[r.tree.root.children.length - 1]!.props.spacing;
    expect(gap(await setup({ config: { ...config, compressed: true } }))).toBeLessThan(gap(await setup()));
  });

  it("header_entity and header_secondary", async () => {
    const r = await setup({ config: { ...config, header_entity: "binary_sensor.sprinklers", header_secondary: "last-changed" } });
    expect(r.text()).toContain("Sprinklers");
    expect(r.text()).toContain("10 min ago");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:sprinkler-variant")).toBe(true);
  });

  it("per-entity overrides: name, icon, translations", async () => {
    const r = await setup({ config: { ...config, entities: ["timer.alarm", { entity: "timer.alarm_three", name: "Third", icon: "mdi:circle", translations: { idle: "Gas, gas, gas!" } }] } });
    expect(r.text()).toContain("Third");
    expect(r.text()).toContain("Gas, gas, gas!");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:circle")).toBe(true);
  });

  it("name overrides the entity name in a single-entity card", async () => {
    expect((await one({ name: "Kettle" })).text()).toContain("Kettle");
  });

  it("the sun example: active_state, end_time attribute and translations", async () => {
    const r = await setup({ config: { type: "custom:timer-bar-card", name: "Sun", text_width: "5em", bar_radius: "4px", entities: [
      { entity: "sun.sun", name: "Sunrise", icon: "mdi:weather-sunset-up", active_state: "below_horizon", end_time: { attribute: "next_rising" }, translations: { above_horizon: "Not yet" } },
      { entity: "sun.sun", name: "Sunset", active_state: "above_horizon", end_time: { attribute: "next_setting" }, translations: { below_horizon: "Not yet" } },
    ] } });
    expect(r.text()).toContain("Not yet");
    expect(r.text()).toContain("3:00:00");
    expect(bars(r)[0]!.props.cornerRadius).toBe(4);
  });

  it("start_time and end_time of an opensprinkler-like station, default active states", async () => {
    const r = await one({ entity: "sensor.station" }, entities());
    expect(r.text()).toContain("8:00");
    expect(bars(r)[0]!.props.value).toBeCloseTo(0.2);
  });

  it("units: minutes, hours and seconds for durations and remaining times", async () => {
    const e = { ...entities(), "sensor.m": { state: "on", attributes: { duration: 10, remain_time: 4 } } };
    const m = await one({ entity: "sensor.m", duration: { attribute: "duration", units: "minutes" }, remain_time: { attribute: "remain_time", units: "minutes" } }, e);
    expect(m.text()).toContain("4:00");
    expect(bars(m)[0]!.props.value).toBeCloseTo(0.6);
    const h = await one({ entity: "sensor.m", duration: { attribute: "duration", units: "hours" }, remain_time: { attribute: "remain_time", units: "hours" } }, e);
    expect(h.text()).toContain("4:00:00");
  });

  it("a property from another entity, from the state, fixed, and from a script", async () => {
    const other = await one({ entity: "switch.cat_toy", end_time: { fixed: at(10) }, duration: { entity: "input_number.slider", units: "seconds" } });
    expect(other.text()).toContain("10");
    expect(bars(other)[0]!.props.value).toBeCloseTo(0.5);
    const state = await one({ entity: "sensor.washer", active_state: "running", end_time: { entity: "sensor.washer_end", state: true }, duration: { fixed: "1:00:00" } });
    expect(state.text()).toContain("30:00");
    const fixedDuration = await one({ entity: "switch.cat_toy", duration: { fixed: "0:00:20" }, start_time: { fixed: at(-5) } });
    expect(fixedDuration.text()).toContain("15");
    const script = await one({ entity: "switch.cat_toy", duration: { script: "script.on_10s" }, remain_time: { fixed: 10 } });
    expect(bars(script)[0]!.props.value).toBeCloseTo(0.75);
  });

  it("an attribute on the entity itself (timespan)", async () => {
    const r = await one({ entity: "switch.cat_toy", duration: { attribute: "timespan" }, remain_time: { fixed: 5 } });
    expect(r.text()).toContain("5");
    expect(bars(r)[0]!.props.value).toBeCloseTo(0.5);
  });

  it("state_attribute and guess_mode", async () => {
    const r = await one({ entity: "sensor.washer", state_attribute: "minutes_left", active_state: "30", end_time: { attribute: "end" }, duration: { fixed: "1:00:00" } });
    expect(r.text()).toContain("30:00");
    const g = await one({ entity: "sensor.washer", guess_mode: true, end_time: { attribute: "end" }, duration: { fixed: "1:00:00" } });
    expect(g.text()).toContain("30:00");
    const off = await one({ entity: "sensor.washer", end_time: { attribute: "end" }, duration: { fixed: "1:00:00" } });
    expect(off.text()).toContain("Running");
  });

  it("pause_state and waiting_state", async () => {
    const p = await one({ entity: "sensor.washer", pause_state: "running" });
    expect(p.text()).toContain("Paused");
    const w = await one({ entity: "sensor.washer", waiting_state: ["running"] });
    expect(w.text()).toContain("Waiting");
  });

  it("a timer without an entity: state fixed with two time properties", async () => {
    const r = await setup({ config: { type: "custom:timer-bar-card", name: "Fixed", state: { fixed: "active" }, start_time: { fixed: at(-30) }, duration: { fixed: "0:01:00" } } });
    expect(r.text()).toContain("30");
    expect(bars(r)[0]!.props.value).toBeCloseTo(0.5);
    const idle = await setup({ config: { type: "custom:timer-bar-card", state: { fixed: "idle" } } });
    expect(idle.text()).toContain("Idle");
  });

  it("invert, bar_direction, colors, height, radius and width", async () => {
    const r = await one({ invert: true, bar_foreground: "orange", bar_background: "#222", bar_height: "12px", bar_radius: "6px", bar_width: "35%" }, undefined);
    const b = bars(r)[0]!;
    expect(b.props).toMatchObject({ value: 0.5, color: "#ffa500", trackColor: "#222222", thickness: 12, cornerRadius: 6 });
    expect(b.props.width).toBeGreaterThan(50);
    const rtl = await one({ bar_direction: "rtl", bar_foreground: "red", bar_background: "blue" });
    expect(bars(rtl)[0]!.props).toMatchObject({ value: 0.5, color: "#0000ff", trackColor: "#ff0000" });
    const grow = await one({ bar_direction: "rtl" });
    expect(bars(grow)[0]!.props.value).toBeCloseTo(0.5);
    await grow.advance(30_000);
    expect(bars(grow)[0]!.props.value).toBeCloseTo(1 / 3);
  });

  it("layout: hide_name and full_row; text_width 0 hides the time", async () => {
    const full = await one({});
    expect(full.text()).toContain("Alarm");
    const hn = await one({ layout: "hide_name" });
    expect(hn.text()).not.toContain("Alarm");
    expect(hn.findAll("Icon").length).toBeGreaterThan(0);
    const fr = await one({ layout: "full_row" });
    expect(fr.findAll("Icon")).toHaveLength(0);
    const nt = await one({ text_width: "0px" });
    expect(nt.text()).not.toContain("1:30");
  });

  it("format and resolution", async () => {
    expect((await one({ format: "%m minutes" })).text()).toContain("2 minutes");
    expect((await one({ resolution: "minutes" })).text()).toContain("2");
    expect((await one({ format: "%MM:%SS / %dur:MM:%dur:SS" })).text()).toContain("01:30 / 03:00");
    expect((await one({ format: "%perc%" })).text()).toContain("50%");
  });

  it("modifications change the bar and icon as the timer progresses", async () => {
    const mods = [{ elapsed: "40%", bar_foreground: "orange", active_icon: "mdi:fire", bar_height: "12px" }, { elapsed: "70%", bar_foreground: "red", active_icon: "mdi:fire-alert" }];
    const r = await one({ modifications: mods });
    expect(bars(r)[0]!.props).toMatchObject({ color: "#ffa500", thickness: 12 });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:fire")).toBe(true);
    await r.advance(45_000);
    expect(bars(r)[0]!.props.color).toBe("#ff0000");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:fire-alert")).toBe(true);
  });

  it("icons per state, state_color and image", async () => {
    const r = await setup({ config: { ...config, icon: "mdi:water-outline", active_icon: "mdi:water", pause_icon: "mdi:pause", idle_icon: "mdi:sleep" } });
    const names = r.findAll("Icon").map((i) => i.props.name);
    expect(names).toEqual(["mdi:water", "mdi:pause", "mdi:sleep"]);
    const c = await one({ state_color: true });
    expect(c.findAll("Icon")[0]!.props.color).toBe("accent");
    const img = await one({ image: "/local/timer.png" });
    expect(img.find("Image").props.path).toBe("/local/timer.png");
    expect((await one({ image: "https://x.test/a.png" })).findAll("Image")).toHaveLength(0);
  });

  it("tap, hold and double tap actions", async () => {
    const r = await one({ tap_action: { action: "call-service", service: "script.switch_on_10s", target: { entity_id: "switch.cat_toy" } }, hold_action: { action: "more-info" }, double_tap_action: { action: "toggle", entity: "switch.cat_toy" } });
    const surface = r.find("Pressable");
    await r.press(surface);
    await r.longPress(surface);
    await r.doubleTap(surface);
    expect(r.calls[0]).toMatchObject({ domain: "script", service: "switch_on_10s" });
    expect(r.actions.map((a) => a.action.action)).toEqual(expect.arrayContaining(["more-info", "toggle"]));
    const none = await one({ tap_action: "none" });
    expect(none.findAll("Pressable")).toHaveLength(0);
  });

  it("a rejected action does not break the card", async () => {
    const r = await one({ tap_action: { action: "toggle", entity: "switch.cat_toy" } }, undefined);
    const e = await setup({ config: { ...single, tap_action: { action: "toggle", entity: "switch.cat_toy" } }, serviceError: "EFAILED" });
    await e.press(e.find("Pressable"));
    await e.settle();
    expect(e.text()).toContain("Alarm");
    void r;
  });

  it("mushroom style: primary and secondary info, colour, vertical layout, icon_type", async () => {
    const r = await one({ mushroom: { color: "green", primary_info: "name", secondary_info: "state" } });
    expect(r.text()).toContain("Alarm");
    expect(r.text()).toContain("1:30");
    expect(bars(r)[0]!.props.color).toBe("#008000");
    const v = await one({ mushroom: { layout: "vertical", icon_type: "none", secondary_info: "last-changed" } });
    expect(v.text()).toContain("10 min ago");
    expect(v.findAll("Icon")).toHaveLength(0);
    const empty = await one({ mushroom: null as never });
    expect(bars(empty)).toHaveLength(1);
  });

  it("extend_paper_buttons_row adds buttons beside the card", async () => {
    const r = await setup({ config: { ...config, extend_paper_buttons_row: { position: "right", buttons: [{ icon: "mdi:party-popper", tap_action: { action: "more-info", entity: "timer.alarm" } }] } } });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "mdi:party-popper"));
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" } });
  });

  it("debug shows the computed values", async () => {
    expect((await one({ debug: true })).text()).toContain("timer.alarm: active -> active");
  });

  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(r.text()).toContain("Szünetel");
  });

  it("errors: nothing to show, unknown entity, unavailable entity", async () => {
    expect((await setup({ config: { type: "custom:timer-bar-card" } })).text()).toContain("Set `entity`");
    const u = await one({ entity: "timer.none" });
    expect(u.text()).toContain("Unavailable");
    const un = await setup({ config: single, ents: { "timer.alarm": { state: "unavailable", attributes: { friendly_name: "Alarm" } } } });
    expect(un.text()).toContain("Unavailable");
    expect(bars(un)[0]!.props.value).toBe(0);
  });
});
