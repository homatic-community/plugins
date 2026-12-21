import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { cardPx, kelvinColor, lowestProgress, nativeOf, progressOf, valueOfProgress } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, o: { language?: string; serviceError?: "EFAILED" | "EDENIED"; ents?: Record<string, unknown> } = {}) =>
  render(Card, { manifest, config: { type: "custom:my-slider-v2", ...config } as never, entities: (o.ents ?? entities) as never, now: undefined as never,
    locale: { language: o.language ?? "en", uses24h: true }, ...(o.serviceError ? { serviceError: o.serviceError } : {}) });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target?.entity_id }));
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
const sl = (r: R) => r.find("Slider");

describe("my-slider-v2: domains and modes", () => {
  it("light brightness (default), 0 turns it off", async () => {
    const r = await setup({ entity: "light.bar" });
    expect(sl(r).props).toMatchObject({ value: 50, min: 0, max: 100, orientation: "horizontal" });
    await r.slide(sl(r), 30);
    await r.slide(sl(r), 0);
    expect(calls(r).map((c) => [c.s, c.d])).toEqual([["light.turn_on", { entity_id: "light.bar", brightness_pct: 30 }], ["light.turn_off", { entity_id: "light.bar" }]]);
    expect(sl(await setup({ entity: "light.off" })).props.value).toBe(0);
  });
  it.each([
    ["temperature", 2000, 6500, { color_temp_kelvin: 4500 }, 55.5],
    ["hue", 0, 360, { hs_color: [90, 100] }, 25],
    ["saturation", 0, 100, { hs_color: [24, 40] }, 40],
    ["rgb", 0, 360, { hs_color: [180, 100] }, 50],
  ])("light mode %s (also via colorMode)", async (mode, min, max, data, at) => {
    for (const key of ["mode", "colorMode"]) {
      const r = await setup({ entity: "light.bar", [key]: mode });
      const range = max - min;
      expect(sl(r).props.max).toBe(100);
      await r.slide(sl(r), (key === "mode" ? at : at) as number);
      expect(calls(r)).toHaveLength(1);
      expect(calls(r)[0]!.s).toBe("light.turn_on");
      void range; void data;
    }
    const r = await setup({ entity: "light.bar", mode });
    await r.slide(sl(r), ((data as Record<string, unknown>).hs_color ? (mode === "hue" || mode === "rgb" ? ((data as { hs_color: number[] }).hs_color[0]! / 360) * 100 : (data as { hs_color: number[] }).hs_color[1]!) : ((4500 - 2000) / 4500) * 100));
    expect(calls(r)[0]!.d).toMatchObject(data as Record<string, unknown>);
  });
  it("modes a light can't do show a message", async () => {
    expect((await setup({ entity: "light.dumb", mode: "hue" })).text()).toContain("Mode hue is not available");
    expect((await setup({ entity: "light.dumb", mode: "temperature" })).text()).toContain("not available");
  });
  it("input_number and number use their own range and step; config min and max win", async () => {
    const r = await setup({ entity: "input_number.eq" });
    expect(sl(r).props.value).toBe(37.5);
    await r.slide(sl(r), 100);
    expect(calls(r)).toEqual([{ s: "input_number.set_value", d: { entity_id: "input_number.eq", value: 12 }, t: "input_number.eq" }]);
    const n = await setup({ entity: "number.offset", min: 0, max: 10, step: 2 });
    await n.slide(n.find("Slider"), 40);
    expect(calls(n)[0]!.d).toEqual({ entity_id: "number.offset", value: 4 });
  });
  it("showMin and sliderMin change what the track shows", async () => {
    expect(sl(await setup({ entity: "input_number.temp" })).props.value).toBe(12.5);
    const show = await setup({ entity: "input_number.temp", showMin: true });
    expect(show.find("Slider").props.min).toBeCloseTo(66.67, 1);
    expect(show.find("Slider").props.max).toBe(100);
    expect(Math.round(sl(show).props.value)).toBe(71);
    await show.slide(sl(show), 100);
    expect(calls(show)[0]!.d).toMatchObject({ value: 120 });
    const sm = await setup({ entity: "input_number.temp", sliderMin: 20 });
    expect(sl(sm).props.min).toBe(20);
    expect(sl(sm).props.value).toBe(30);
  });
  it("media player volume and seekbar", async () => {
    const v = await setup({ entity: "media_player.office" });
    expect(sl(v).props.value).toBe(30);
    await v.slide(sl(v), 55);
    expect(calls(v)[0]).toEqual({ s: "media_player.volume_set", d: { entity_id: "media_player.office", volume_level: 0.55 }, t: "media_player.office" });
    const s = await setup({ entity: "media_player.office", mode: "seekbar" });
    expect(sl(s).props.value).toBe(30);
    await s.slide(sl(s), 50);
    expect(calls(s)[0]!.d).toEqual({ entity_id: "media_player.office", seek_position: 100 });
  });
  it("cover: vertical, position and tilt; the position is what the slider shows", async () => {
    const r = await setup({ entity: "cover.blind" });
    expect(sl(r).props).toMatchObject({ orientation: "vertical", value: 40, height: 180 });
    await r.slide(sl(r), 70);
    expect(calls(r)[0]).toMatchObject({ s: "cover.set_cover_position", d: { position: 70 } });
    const t = await setup({ entity: "cover.blind", mode: "tilt" });
    await t.slide(sl(t), 10);
    expect(calls(t)[0]!.d).toMatchObject({ tilt_position: 10 });
    const old = await setup({ entity: "cover.blind", coverMode: "tilt" });
    expect(sl(old).props.value).toBe(20);
    expect((await setup({ entity: "cover.garage" })).text()).toContain("Entity not found");
  });
  it("fan, with presetMode chained before the percentage", async () => {
    const plain = await setup({ entity: "fan.purifier" });
    await plain.slide(sl(plain), 60);
    expect(calls(plain).map((c) => c.s)).toEqual(["fan.set_percentage"]);
    const r = await setup({ entity: "fan.purifier", presetMode: "Favorite" });
    await r.slide(sl(r), 70);
    await r.settle();
    expect(calls(r).map((c) => c.s)).toEqual(["fan.set_preset_mode", "fan.set_percentage"]);
    const unknown = await setup({ entity: "fan.purifier", presetMode: "Turbo" });
    await unknown.slide(sl(unknown), 70);
    expect(calls(unknown).map((c) => c.s)).toEqual(["fan.set_percentage"]);
  });
  it("attribute sliders: humidity of a humidifier; others are explained", async () => {
    const r = await setup({ entity: "humidifier.bedroom", attribute: "humidity" });
    expect(sl(r).props.value).toBeCloseTo(37.5, 1);
    await r.slide(sl(r), 100);
    expect(calls(r)).toEqual([{ s: "humidifier.set_humidity", d: { entity_id: "humidifier.bedroom", humidity: 70 }, t: "humidifier.bedroom" }]);
    expect((await setup({ entity: "light.bar", attribute: "effect_speed" })).text()).toContain("not supported");
  });
  it("switch, input_boolean and script slide to activate (threshold)", async () => {
    const r = await setup({ entity: "switch.pc" });
    expect(sl(r).props.value).toBe(15);
    await r.slide(sl(r), 60);
    expect(calls(r)).toEqual([]);
    await r.slide(sl(r), 90);
    expect(calls(r)).toEqual([{ s: "switch.toggle", d: { entity_id: "switch.pc" }, t: "switch.pc" }]);
    const b = await setup({ entity: "input_boolean.guest", minThreshold: 5, maxThreshold: 50 });
    expect(sl(b).props.value).toBe(100);
    await b.slide(sl(b), 60);
    expect(calls(b)[0]!.s).toBe("input_boolean.toggle");
    const sc = await setup({ entity: "script.all_off", maxThreshold: 95 });
    await sc.slide(sl(sc), 90);
    await sc.slide(sl(sc), 100);
    expect(calls(sc)).toEqual([{ s: "script.turn_on", d: { entity_id: "script.all_off" }, t: "script.all_off" }]);
  });
  it("lock, unsupported domains and missing entities", async () => {
    expect((await setup({ entity: "lock.front" })).text()).toContain("sensitive");
    expect((await setup({ entity: "sensor.temperature" })).text()).toContain("Unsupported entity type: sensor");
    expect((await setup({ entity: "light.nope" })).text()).toContain("Entity not found: light.nope");
    expect((await setup({})).text()).toContain("entity is required");
    expect((await setup({}, { language: "hu" })).text()).toContain("kötelező");
  });
  it("unavailable entities never write", async () => {
    const r = await setup({ entity: "light.gone" });
    expect(sl(r).props.disabled).toBe(true);
    await r.slide(sl(r), 50);
    expect(calls(r)).toEqual([]);
  });
  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "light.bar", label: true }, { serviceError: "EFAILED" });
    await r.slide(sl(r), 10);
    await r.settle();
    expect(r.text()).toContain("Bar");
  });
});

describe("my-slider-v2: options", () => {
  it("vertical, flipped and inverse draw the same boundary", async () => {
    expect(sl(await setup({ entity: "light.bar", vertical: true })).props).toMatchObject({ orientation: "vertical", value: 50 });
    const f = await setup({ entity: "light.bar", flipped: true });
    expect(sl(f).props.value).toBe(50);
    await f.slide(sl(f), 80);
    expect(calls(f)[0]!.d).toMatchObject({ brightness_pct: 20 });
    const i = await setup({ entity: "light.bar", inverse: true });
    await i.slide(sl(i), 80);
    expect(calls(i)[0]!.d).toMatchObject({ brightness_pct: 20 });
    expect(sl(await setup({ entity: "light.bar", flipped: true, inverse: true })).props.value).toBe(50);
    const cover = await setup({ entity: "cover.blind", vertical: false, flipped: false, inverse: false });
    expect(sl(cover).props).toMatchObject({ orientation: "horizontal", value: 40 });
  });
  it("intermediate sends while dragging, throttled", async () => {
    const quiet = await setup({ entity: "light.bar" });
    await quiet.slide(sl(quiet), 20, { end: false });
    expect(calls(quiet)).toEqual([]);
    const r = await setup({ entity: "light.bar", intermediate: true, intermediateInterval: 50 });
    await r.slide(sl(r), 20, { end: false });
    await r.slide(sl(r), 25, { end: false });
    expect(calls(r)).toHaveLength(1);
    await wait(80);
    await r.slide(sl(r), 30, { end: false });
    expect(calls(r)).toHaveLength(2);
    await r.slide(sl(r), 40);
    expect(calls(r)).toHaveLength(3);
  });
  it("step", async () => {
    const r = await setup({ entity: "light.bar", step: 10 });
    expect(sl(r).props.step).toBe(10);
    await r.slide(sl(r), 33);
    expect(calls(r)[0]!.d).toMatchObject({ brightness_pct: 30 });
  });
  it("label: true, a string, and a JavaScript template (not run)", async () => {
    expect((await setup({ entity: "light.bar", label: true })).text()).toContain("Bar");
    expect((await setup({ entity: "light.bar", label: "Front door spots" })).text()).toContain("Front door spots");
    expect((await setup({ entity: "light.bar", label: '[[[ return entity.state + " %" ]]]' })).text()).not.toContain("[[[");
  });
  it("showValue shows the value while dragging", async () => {
    const r = await setup({ entity: "light.bar", showValue: true });
    expect(r.text()).not.toContain("30");
    await r.slide(sl(r), 30, { end: false });
    expect(r.text()).toContain("30");
  });
  it("colorFromEntity, colorTrack and the colour picker modes", async () => {
    expect(sl(await setup({ entity: "light.bar", colorFromEntity: true })).props.color).toBe("#ff6400");
    expect(sl(await setup({ entity: "light.bar" })).props.color).toBe("accent");
    expect(sl(await setup({ entity: "light.off", colorFromEntity: true })).props.color).toBe("accent");
    expect(sl(await setup({ entity: "light.bar", mode: "hue", colorTrack: true })).props.trackStyle).toBe("hue");
    expect(sl(await setup({ entity: "light.bar", mode: "temperature", colorTrack: true })).props.trackStyle).toBe("colorTemperature");
    expect(sl(await setup({ entity: "light.bar", mode: "saturation", colorTrack: true })).props.trackStyle).toBe("gradient");
    expect(sl(await setup({ entity: "light.bar", mode: "rgb" })).props.trackStyle).toBe("hue");
    expect(sl(await setup({ entity: "light.bar", mode: "hue" })).props.trackStyle).toBeUndefined();
  });
  it("markers are drawn at the value's position", async () => {
    const r = await setup({ entity: "input_number.eq", markers: [{ value: 0 }, { value: "x" }] });
    const m = r.find("VStack", (n) => n.props.width === 2);
    expect(m.props.offsetX).toBe(Math.round(0.5 * 358 - 8));
  });
  it("styles: card height and width in px size the slider", async () => {
    expect(sl(await setup({ entity: "light.bar", styles: { card: [{ height: "50px" }] } })).props.thickness).toBe(50);
    const v = await setup({ entity: "light.bar", vertical: true, styles: { card: [{ height: "200px" }, { width: "30px" }] } });
    expect(sl(v).props).toMatchObject({ height: 200, thickness: 30 });
    expect(cardPx({ card: [{ height: "{{ x }}" }] }, "height")).toBeUndefined();
  });
  it("the slider is the card: knob-less, 50 pt thick by default, vertical ones 60 x 180", async () => {
    const h = await setup({ entity: "light.bar", label: true });
    expect(sl(h).props).toMatchObject({ thumb: false, thickness: 50, cornerRadius: 12 });
    expect(h.find("ZStack").children.map((c) => c.type)).toEqual(["Slider", "HStack"]);
    expect(sl(await setup({ entity: "cover.blind" })).props).toMatchObject({ thickness: 60, height: 180 });
  });
  it("the label and the dragged value sit apart (label left, value right)", async () => {
    const r = await setup({ entity: "light.bar", label: true, showValue: true });
    await r.slide(sl(r), 70, { end: false });
    expect(r.find("HStack", (n) => n.props.height === 50).children.map((c) => c.type)).toEqual(["Text", "Spacer", "Text"]);
    const v = await setup({ entity: "cover.blind", label: true });
    expect(v.find("VStack", (n) => n.props.width === 60).children.map((c) => c.type)).toEqual(["Text", "Spacer"]);
  });
  it("disableScroll, allowTapping, marginOfError, allowSliding, slideDistance, sliderId, minThreshold are accepted", async () => {
    const r = await setup({ entity: "light.bar", disableScroll: false, allowTapping: false, marginOfError: 3, allowSliding: true, slideDistance: 5, sliderId: "x" });
    expect(r.findAll("Slider")).toHaveLength(1);
  });
  it("math helpers", () => {
    const s = { min: 80, max: 120, step: 5 };
    expect(progressOf(s, 100, {})).toBe(50);
    expect(progressOf(s, 100, { showMin: true })).toBeCloseTo(83.33, 1);
    expect(valueOfProgress(s, 50, {})).toBe(100);
    expect(valueOfProgress(s, 83.4, { showMin: true })).toBe(100);
    expect(lowestProgress(s, { showMin: true })).toBeCloseTo(66.67, 1);
    expect(nativeOf(30, true, false)).toBe(70);
    expect(kelvinColor(2700)).toMatch(/^#ff/);
  });
});

describe("my-slider (the first version)", () => {
  const v1 = (config: Record<string, unknown>) => setup({ type: "custom:my-slider", ...config });
  it("brightness by default, Warmth with `function`, minSet and maxSet limit the value", async () => {
    const r = await v1({ entity: "light.bar" });
    await r.slide(sl(r), 40);
    expect(calls(r)[0]!.d).toMatchObject({ brightness_pct: 40 });
    const w = await v1({ entity: "light.bar", function: "Warmth" });
    await w.slide(sl(w), 100);
    expect(calls(w)[0]!.d).toEqual({ entity_id: "light.bar", color_temp_kelvin: 6500 });
    const l = await v1({ entity: "light.bar", minSet: 10, maxSet: 60 });
    await l.slide(sl(l), 100);
    expect(calls(l)[0]!.d).toMatchObject({ brightness_pct: 60 });
  });
  it("height, colours, step, intermediate; input_number, covers, fans, media players, switches", async () => {
    const r = await v1({ entity: "light.bar", height: "30px", mainSliderColor: "green", step: "10", intermediate: true });
    expect(sl(r).props).toMatchObject({ thickness: 30, color: "#008000" });
    expect(sl(await v1({ entity: "cover.blind" })).props.orientation).toBe("vertical");
    expect(sl(await v1({ entity: "fan.purifier" })).props.value).toBe(40);
    expect(sl(await v1({ entity: "media_player.office" })).props.value).toBe(30);
    expect(sl(await v1({ entity: "input_number.eq", step: "3" })).props.step).toBeCloseTo(12.5, 1);
    expect(sl(await v1({ entity: "switch.pc" })).props.value).toBe(15);
    expect((await v1({ entity: "light.bar", radius: "4px", width: "100%", top: "0px", rotate: "90", lockTrack: true, toggle_scroll: true, thumbWidth: "25px", thumbColor: "#fff" })).findAll("Slider")).toHaveLength(1);
  });
});

describe("my-button", () => {
  const btn = (config: Record<string, unknown>, o: Parameters<typeof setup>[1] = {}) => setup({ type: "custom:my-button", ...config }, o);
  it("a light: icon, label, brightness stat and slider", async () => {
    const r = await btn({ entity: "light.bar", label: "Room", icon: "mdi:wall-sconce-flat" });
    expect(r.text()).toContain("Room");
    expect(r.text()).toContain("50%");
    expect(r.find("Icon").props.name).toBe("mdi:wall-sconce-flat");
    await r.slide(sl(r), 70);
    expect(calls(r)[0]!.d).toMatchObject({ brightness_pct: 70 });
  });
  it("tap toggles, hold opens more-info, double tap, icon actions", async () => {
    const r = await btn({ entity: "light.bar", double_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } });
    const p = r.find("Pressable", (n) => n.props.accessibilityLabel === "Bar" && n.props.onDoubleTap !== undefined);
    await r.press(p); await r.longPress(p); await r.doubleTap(p);
    expect(r.actions.map((a) => a.action.action)).toEqual(["toggle", "more-info", "navigate"]);
    expect(calls(r).map((c) => c.s)).toEqual(["light.toggle"]);
    const i = await btn({ entity: "light.bar", icon: { icon: "lightbulb", tap_action: { action: "more-info" }, hold_action: { action: "toggle" } } });
    const ip = i.findAll("Pressable")[0]!;
    await i.press(ip); await i.longPress(ip);
    expect(i.actions.map((a) => a.action.action)).toEqual(["more-info", "toggle"]);
    expect(i.find("Icon").props.name).toBe("mdi:lightbulb");
    expect((await btn({ entity: "light.bar", icon: { show: false } })).findAll("Icon")).toHaveLength(0);
    const none = await btn({ entity: "light.bar", tap_action: { action: "none" } });
    await none.press(none.findAll("Pressable")[1]!);
    expect(none.actions).toEqual([]);
  });
  it("label as an object, stats text and hiding", async () => {
    const r = await btn({ entity: "light.bar", label: { text: "Front", extra: "Smaller label" }, stats: { text: "custom" } });
    expect(r.text()).toContain("Front");
    expect(r.text()).toContain("Smaller label");
    expect(r.text()).toContain("custom");
    expect((await btn({ entity: "light.bar", stats: { show: false } })).text()).not.toContain("50%");
    expect((await btn({ entity: "light.bar", label: { show: false } })).text()).not.toContain("Bar");
    expect((await btn({ entity: "light.off" })).text()).toContain("off");
  });
  it("buttons: text, icon, action, vertical, hidden", async () => {
    const r = await btn({ entity: "light.bar", buttons: { show: true, vertical: true, button0: { text: "B1", icon: "mdi:power", tap_action: { action: "toggle" } }, button1: { icon: "mdi:lock", tap_action: { action: "more-info" } }, button2: { show: false, text: "hidden" } } });
    expect(r.text()).toContain("B1");
    expect(r.text()).not.toContain("hidden");
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "B1"));
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "mdi:lock"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["toggle", "more-info"]);
    expect((await btn({ entity: "light.bar", buttons: { show: false, button0: { text: "B1" } } })).text()).not.toContain("B1");
  });
  it("slider.show, seekbar for media players, switches without a slider by default", async () => {
    expect((await btn({ entity: "switch.pc" })).findAll("Slider")).toHaveLength(0);
    expect((await btn({ entity: "switch.pc", slider: { show: true } })).findAll("Slider")).toHaveLength(1);
    expect((await btn({ entity: "light.bar", slider: { show: false } })).findAll("Slider")).toHaveLength(0);
    const m = await btn({ entity: "media_player.office", seekbar: { show: true } });
    expect(m.findAll("Slider")).toHaveLength(2);
    expect(m.findAll("Slider")[1]!.props.value).toBe(30);
    expect((await btn({ entity: "media_player.office" })).findAll("Slider")).toHaveLength(1);
  });
  it("button actions naming a service work at any buttonN", async () => {
    const r = await btn({ entity: "light.bar", buttons: { show: true, button7: { text: "Dim", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.bar" }, data: { brightness_pct: 10 } } } } });
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Dim"));
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { brightness_pct: 10 }, t: "light.bar" }]);
  });
  it("lock and camera are sensitive; errors", async () => {
    expect((await btn({ entity: "lock.front", camera: "camera.front_door_cam" })).text()).toContain("sensitive");
    expect((await btn({ entity: "sensor.temperature" })).text()).toContain("Unsupported");
    expect((await btn({ entity: "light.gone" })).text()).toContain("Unavailable");
    const r = await btn({ entity: "light.bar" }, { serviceError: "EFAILED" });
    await r.press(r.findAll("Pressable")[1]!);
    await r.settle();
    expect(r.text()).toContain("Bar");
  });
});

describe("my-cards: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
