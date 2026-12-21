import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { bump, hourLabel, parseTime } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, o: { language?: string; serviceError?: "EFAILED" | "EDENIED" } = {}) =>
  render(Card, { manifest, config: { type: "custom:time-picker-card", ...config } as never, entities: entities as never,
    areas: [{ area_id: "bed", name: "Bedroom", floor_id: "up", icon: null, entities: ["input_datetime.alarm"] }], floors: [{ floor_id: "up", name: "Upstairs", level: 1, icon: null }],
    locale: { language: o.language ?? "en", uses24h: true }, ...(o.serviceError ? { serviceError: o.serviceError } : {}) });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target?.entity_id }));
const btn = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

describe("time-picker-card", () => {
  it("shows the name and the time in 24 hour mode", async () => {
    const r = await setup({ entity: "input_datetime.alarm" });
    expect(r.text()).toContain("Alarm time");
    expect(r.text()).toContain("07");
    expect(r.text()).toContain("30");
    expect(r.findAll("Text").some((t) => t.children[0]?.props.value === "AM")).toBe(false);
  });

  it("minutes step by 5, hours by 1, and the entity is set with input_datetime.set_datetime", async () => {
    const r = await setup({ entity: "input_datetime.alarm" });
    await r.press(btn(r, "Minutes +"));
    await r.press(btn(r, "Hours -"));
    expect(r.text()).toContain("06");
    expect(r.text()).toContain("35");
    expect(calls(r)).toHaveLength(2);
    expect(calls(r)[1]).toEqual({ s: "input_datetime.set_datetime", d: { time: "06:35:00" }, t: "input_datetime.alarm" });
  });

  it("time entities use time.set_value", async () => {
    const r = await setup({ entity: "time.alarm" });
    await r.press(btn(r, "Minutes +"));
    expect(calls(r)).toEqual([{ s: "time.set_value", d: { time: "23:03:00" }, t: "time.alarm" }]);
  });

  it("hour_step, minute_step, second_step and hide.seconds", async () => {
    const r = await setup({ entity: "input_datetime.alarm", hour_step: 3, minute_step: 15, second_step: 10, hide: { seconds: false } });
    expect(r.findAll("Pressable").filter((p) => String(p.props.accessibilityLabel).startsWith("Seconds"))).toHaveLength(2);
    await r.press(btn(r, "Hours +"));
    await r.press(btn(r, "Minutes -"));
    await r.press(btn(r, "Seconds +"));
    expect(calls(r).at(-1)!.d).toEqual({ time: "10:15:10" });
    expect((await setup({ entity: "input_datetime.alarm" })).findAll("Pressable").some((p) => String(p.props.accessibilityLabel).startsWith("Seconds"))).toBe(false);
  });

  it("link_values carries minute overflow into the hour", async () => {
    const plain = await setup({ entity: "time.alarm", minute_step: 5 });
    await plain.press(btn(plain, "Minutes +"));
    await plain.press(btn(plain, "Minutes +"));
    expect(calls(plain).at(-1)!.d).toEqual({ time: "23:08:00" });
    const linked = await setup({ entity: "time.alarm", minute_step: 5, link_values: true });
    await linked.press(btn(linked, "Minutes +"));
    expect(calls(linked)[0]!.d).toEqual({ time: "00:03:00" });
    const back = await setup({ entity: "input_datetime.alarm", link_values: true, minute_step: 40 });
    await back.press(btn(back, "Minutes -"));
    expect(calls(back)[0]!.d).toEqual({ time: "06:50:00" });
  });

  it("12 hour mode with an AM/PM picker; tapping a period changes it", async () => {
    const r = await setup({ entity: "input_datetime.both", hour_mode: 12 });
    expect(r.text()).toContain("10");
    expect(btn(r, "PM")).toBeTruthy();
    expect(btn(r, "AM")).toBeTruthy();
    await r.press(btn(r, "AM"));
    expect(calls(r)).toEqual([{ s: "input_datetime.set_datetime", d: { time: "10:45:10" }, t: "input_datetime.both" }]);
    await r.press(btn(r, "Hours +"));
    await r.press(btn(r, "Hours +"));
    await r.press(btn(r, "Hours +"));
    expect(r.text()).toContain("01");
    expect(calls(r).at(-1)!.d).toEqual({ time: "01:45:10" });
  });

  it("layout.hour_mode single: one tappable period", async () => {
    const r = await setup({ entity: "input_datetime.both", hour_mode: 12, layout: { hour_mode: "single" } });
    expect(r.findAll("Pressable").filter((p) => p.props.accessibilityLabel === "AM" || p.props.accessibilityLabel === "PM")).toHaveLength(1);
    await r.press(btn(r, "PM"));
    expect(calls(r)[0]!.d).toEqual({ time: "10:45:10" });
  });

  it("delay waits before calling the service and merges quick presses", async () => {
    const r = await setup({ entity: "input_datetime.alarm", delay: 60 });
    await r.press(btn(r, "Minutes +"));
    await r.press(btn(r, "Minutes +"));
    expect(calls(r)).toEqual([]);
    expect(r.text()).toContain("40");
    await wait(120);
    await r.settle();
    expect(calls(r)).toEqual([{ s: "input_datetime.set_datetime", d: { time: "07:40:00" }, t: "input_datetime.alarm" }]);
  });

  it("name: string, structured parts, hide.name, layout.name inside with icon and hide.icon", async () => {
    expect((await setup({ entity: "time.alarm", name: "Wake up" })).text()).toContain("Wake up");
    expect((await setup({ entity: "input_datetime.alarm", name: [{ type: "area" }, { type: "text", text: "alarm" }, { type: "floor" }, { type: "device" }] })).text()).toContain("Bedroom alarm Upstairs");
    expect((await setup({ entity: "time.alarm", hide: { name: true } })).text()).not.toContain("Time alarm");
    const inside = await setup({ entity: "time.alarm", layout: { name: "inside" } });
    expect(inside.text()).toContain("Time alarm");
    expect(inside.findAll("Icon").map((i) => i.props.name)).toContain("mdi:clock");
    expect((await setup({ entity: "time.alarm", layout: { name: "inside" }, hide: { icon: true } })).findAll("Icon").map((i) => i.props.name)).not.toContain("mdi:clock");
    expect((await setup({ entity: "time.alarm" })).findAll("Icon").map((i) => i.props.name)).not.toContain("mdi:clock");
  });

  it("layout.align_controls, thin and embedded", async () => {
    const kinds = async (a: string) => (await setup({ entity: "time.alarm", layout: { align_controls: a } })).find("HStack", (n) => n.props.fillWidth === true).children.map((c) => c.type);
    expect(await kinds("left")).toEqual(["HStack", "Spacer"]);
    expect(await kinds("right")).toEqual(["Spacer", "HStack"]);
    expect(await kinds("center")).toEqual(["Spacer", "HStack", "Spacer"]);
    const thin = await setup({ entity: "time.alarm", layout: { thin: true } });
    expect(thin.find("VStack", (n) => n.props.fillWidth === true).props.padding).toBe(4);
    const emb = await setup({ entity: "time.alarm", layout: { embedded: true } });
    expect(emb.find("VStack", (n) => n.props.fillWidth === true).props.padding).toBe(0);
    expect(emb.text()).not.toContain("Time alarm");
  });

  it("tap, double tap and hold actions on the name (default more-info)", async () => {
    const r = await setup({ entity: "time.alarm" });
    const p = btn(r, "Time alarm");
    await r.press(p); await r.longPress(p); await r.doubleTap(p);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "more-info", "more-info"]);
    const custom = await setup({ entity: "time.alarm", tap_action: { action: "navigate", navigation_path: "/lovelace/1" }, hold_action: { action: "none" }, double_tap_action: { action: "perform-action", perform_action: "time.set_value", target: { entity_id: "time.alarm" }, data: { time: "06:00:00" } } });
    const q = btn(custom, "Time alarm");
    await custom.press(q); await custom.longPress(q); await custom.doubleTap(q);
    expect(custom.actions.map((a) => a.action.action)).toEqual(["navigate", "perform-action"]);
    expect(calls(custom)).toEqual([{ s: "time.set_value", d: { time: "06:00:00" }, t: "time.alarm" }]);
  });

  it("errors and states", async () => {
    expect((await setup({})).text()).toContain("entity is required");
    expect((await setup({ entity: "sensor.temperature" })).text()).toContain("must be a time or input_datetime");
    expect((await setup({ entity: "input_datetime.date_only" })).text()).toContain("has_time");
    expect((await setup({ entity: "time.nope" })).text()).toContain("Entity not found");
    expect((await setup({ entity: "time.nope" }, { language: "hu" })).text()).toContain("nem található");
    const gone = await setup({ entity: "time.gone" });
    expect(gone.text()).toContain("Unavailable");
    expect(btn(gone, "Minutes +").props.disabled).toBe(true);
  });

  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "time.alarm" }, { serviceError: "EFAILED" });
    await r.press(btn(r, "Minutes +"));
    await wait(10);
    await r.settle();
    expect(r.text()).toContain("Time alarm");
  });

  it("helpers", () => {
    expect(parseTime("2026-01-02T22:45:10+00:00")).toEqual({ h: 22, m: 45, s: 10 });
    expect(parseTime("25:00:00")).toBeUndefined();
    expect(hourLabel(0, true)).toBe("12");
    expect(bump({ h: 11, m: 0, s: 0 }, "h", 1, { h: 1, m: 5, s: 5 }, true, false).h).toBe(0);
    expect(bump({ h: 23, m: 0, s: 0 }, "h", 1, { h: 1, m: 5, s: 5 }, false, false).h).toBe(0);
  });
});

describe("time-picker-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
