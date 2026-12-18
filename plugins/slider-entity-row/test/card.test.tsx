import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { clock, controllerFor, snap, timerRemaining } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; ents?: Record<string, unknown>; manifest?: boolean; serviceError?: "EFAILED" | "EDENIED" }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, {
    ...(o.manifest === false ? {} : { manifest }),
    config: { type: "custom:slider-entity-row", ...config } as never, entities: (o.ents ?? entities) as never, now: mock.NOW,
    locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}),
  });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data }));
const label = (r: R, l: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === l);

describe("slider-entity-row: domains", () => {
  it("light: brightness_pct by default, set with turn_on", async () => {
    const r = await setup({ entity: "light.bed_light" });
    const sl = r.find("Slider");
    expect(sl.props).toMatchObject({ value: 50, min: 0, max: 100, step: 5 });
    expect(r.text()).toContain("50 %");
    await r.slide(sl, 75);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.bed_light", brightness: 191 } }]);
  });

  it("light: a brightness of 0 turns it off", async () => {
    const r = await setup({ entity: "light.bed_light" });
    await r.slide(r.find("Slider"), 0);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: { entity_id: "light.bed_light" } }]);
  });

  it("light: an off light shows Off and a zero slider", async () => {
    const r = await setup({ entity: "light.ceiling_lights" });
    expect(r.find("Slider").props.value).toBe(0);
    expect(r.text()).toContain("Off");
  });

  it.each([
    ["brightness", 255, { brightness: 100 }, 100],
    ["color_temp", 6500, { color_temp_kelvin: 5000 }, 5000],
    ["hue", 360, { hs_color: [100, 100] }, 100],
    ["saturation", 100, { hs_color: [24, 50] }, 50],
    ["red", 255, { rgb_color: [10, 100, 0] }, 10],
    ["green", 255, { rgb_color: [255, 20, 0] }, 20],
    ["blue", 255, { rgb_color: [255, 100, 30] }, 30],
  ])("light attribute %s", async (attribute, max, data, value) => {
    const r = await setup({ entity: "light.color_lamp", attribute });
    expect(r.find("Slider").props.max).toBe(max);
    await r.slide(r.find("Slider"), value);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.color_lamp", ...data } }]);
  });

  it("light attribute effect picks from the effect list", async () => {
    const r = await setup({ entity: "light.color_lamp", attribute: "effect" });
    expect(r.find("Slider").props).toMatchObject({ value: 1, max: 2, step: 1 });
    expect(r.text()).toContain("Pulse");
    await r.slide(r.find("Slider"), 2);
    expect(calls(r)[0]!.d).toMatchObject({ effect: "Strobe" });
  });

  it("light attributes white, cold_white and warm_white need the matching colour mode", async () => {
    expect((await setup({ entity: "light.color_lamp", attribute: "white" })).findAll("Slider")).toHaveLength(0);
    const rgbw = { ...entities, "light.w": { state: "on", attributes: { friendly_name: "W", color_mode: "rgbw", supported_color_modes: ["rgbw"], rgbw_color: [10, 20, 30, 255], brightness: 100 } } };
    const r = await setup({ entity: "light.w", attribute: "white" }, { ents: rgbw });
    expect(r.find("Slider").props.value).toBe(100);
    await r.slide(r.find("Slider"), 50);
    expect(calls(r)[0]!.d).toEqual({ entity_id: "light.w", rgbw_color: [10, 20, 30, 128] });
    const ww = { ...entities, "light.ww": { state: "on", attributes: { friendly_name: "WW", color_mode: "rgbww", supported_color_modes: ["rgbww"], rgbww_color: [1, 2, 3, 200, 100] } } };
    const c = await setup({ entity: "light.ww", attribute: "cold_white" }, { ents: ww });
    await c.slide(c.find("Slider"), 100);
    expect(calls(c)[0]!.d).toEqual({ entity_id: "light.ww", rgbww_color: [1, 2, 3, 255, 100] });
    const w = await setup({ entity: "light.ww", attribute: "warm_white" }, { ents: ww });
    expect(w.find("Slider").props.value).toBe(40); // 39 snapped to the step of 5
  });

  it("media_player: volume in percent; raising it unmutes", async () => {
    const r = await setup({ entity: "media_player.tv" });
    expect(r.find("Slider").props.value).toBe(30);
    await r.slide(r.find("Slider"), 40);
    expect(calls(r)).toEqual([{ s: "media_player.volume_set", d: { entity_id: "media_player.tv", volume_level: 0.4 } }]);
    const m = await setup({ entity: "media_player.muted" });
    expect(m.find("Slider").props.value).toBe(0);
    expect(m.text()).toContain("-");
    await m.slide(m.find("Slider"), 20);
    expect(calls(m).map((c) => c.s)).toEqual(["media_player.volume_set", "media_player.volume_mute"]);
  });

  it("climate sets the target temperature within its limits", async () => {
    const r = await setup({ entity: "climate.living_room" });
    expect(r.find("Slider").props).toMatchObject({ value: 21, min: 7, max: 35, step: 1 });
    await r.slide(r.find("Slider"), 23);
    expect(calls(r)).toEqual([{ s: "climate.set_temperature", d: { entity_id: "climate.living_room", temperature: 23 } }]);
  });

  it("water_heater and humidifier", async () => {
    const w = await setup({ entity: "water_heater.boiler" });
    await w.slide(w.find("Slider"), 60);
    expect(calls(w)[0]).toEqual({ s: "water_heater.set_temperature", d: { entity_id: "water_heater.boiler", temperature: 60 } });
    const h = await setup({ entity: "humidifier.air" });
    expect(h.text()).toContain("45 %");
    await h.slide(h.find("Slider"), 50);
    expect(calls(h)[0]).toEqual({ s: "humidifier.set_humidity", d: { entity_id: "humidifier.air", humidity: 50 } });
  });

  it("cover: position, tilt and the open / stop / close buttons", async () => {
    const r = await setup({ entity: "cover.blinds" });
    expect(r.find("Slider").props).toMatchObject({ value: 40, step: 10 });
    await r.slide(r.find("Slider"), 70);
    expect(calls(r)[0]).toEqual({ s: "cover.set_cover_position", d: { entity_id: "cover.blinds", position: 70 } });
    const t = await setup({ entity: "cover.blinds", attribute: "tilt" });
    await t.slide(t.find("Slider"), 50);
    expect(calls(t)[0]).toEqual({ s: "cover.set_cover_tilt_position", d: { entity_id: "cover.blinds", tilt_position: 50 } });
    expect((await setup({ entity: "cover.simple" })).findAll("Slider")).toHaveLength(0);
    expect((await setup({ entity: "cover.closed" })).text()).toContain("Closed");
    const b = await setup({ entity: "cover.blinds", toggle: true });
    await b.press(label(b, "Close"));
    await b.press(label(b, "Stop"));
    await b.press(label(b, "Open"));
    expect(calls(b).map((c) => c.s)).toEqual(["cover.close_cover", "cover.stop_cover", "cover.open_cover"]);
  });

  it("fan: percentage, 0 turns it off; no slider without percentage", async () => {
    const r = await setup({ entity: "fan.bedroom" });
    expect(r.find("Slider").props).toMatchObject({ value: 50, step: 25 });
    await r.slide(r.find("Slider"), 75);
    await r.slide(r.find("Slider"), 0);
    expect(calls(r).map((c) => c.s)).toEqual(["fan.set_percentage", "fan.turn_off"]);
    expect((await setup({ entity: "fan.nospeed" })).findAll("Slider")).toHaveLength(0);
    expect((await setup({ entity: "fan.off" })).text()).toContain("Off");
  });

  it("input_number slider mode, number, input_select", async () => {
    const i = await setup({ entity: "input_number.volume" });
    expect(i.text()).toContain("30 %");
    await i.slide(i.find("Slider"), 35);
    expect(calls(i)[0]).toEqual({ s: "input_number.set_value", d: { entity_id: "input_number.volume", value: 35 } });
    const box = await setup({ entity: "input_number.box" });
    expect(box.findAll("Slider")).toHaveLength(0);
    expect(box.text()).toContain("12");
    const n = await setup({ entity: "number.offset" });
    expect(n.find("Slider").props).toMatchObject({ min: -5, max: 5, step: 0.5, value: 2.5 });
    await n.slide(n.find("Slider"), -1);
    expect(calls(n)[0]).toEqual({ s: "number.set_value", d: { entity_id: "number.offset", value: -1 } });
    const s = await setup({ entity: "input_select.mode" });
    expect(s.find("Slider").props).toMatchObject({ value: 1, max: 2, step: 1 });
    expect(s.text()).toContain("Eco");
    await s.slide(s.find("Slider"), 2);
    expect(calls(s)[0]).toEqual({ s: "input_select.select_option", d: { entity_id: "input_select.mode", option: "Comfort" } });
  });

  it("timer counts down, starts with a duration, finishes at 0", async () => {
    const r = await setup({ entity: "timer.pasta" });
    expect(r.find("Slider").props).toMatchObject({ value: 90, max: 300 });
    expect(r.text()).toContain("1:30");
    await r.slide(r.find("Slider"), 120);
    await r.slide(r.find("Slider"), 0);
    expect(calls(r)).toEqual([
      { s: "timer.start", d: { entity_id: "timer.pasta", duration: 120 } },
      { s: "timer.finish", d: { entity_id: "timer.pasta" } },
    ]);
    expect((await setup({ entity: "timer.idle" })).find("Slider").props.value).toBe(0);
    expect(clock(3725)).toBe("1:02:05");
    expect(timerRemaining({ state: "idle", attributes: {} } as never, 0)).toBe(0);
  });

  it("unsupported domains and missing entities say so", async () => {
    expect((await setup({ entity: "sensor.temperature" })).text()).toContain("Unsupported entity type: sensor");
    expect((await setup({ entity: "light.gone" }, { ents: {} })).text()).toContain("Entity not found: light.gone");
    expect((await setup({})).text()).toContain("No entity specified.");
    expect((await setup({ entity: "light.bed_light", attribute: "color_temp_mired" })).text()).toContain("has been removed");
  });
});

describe("slider-entity-row: options", () => {
  it("min, max and step override the entity's", async () => {
    const r = await setup({ entity: "climate.living_room", min: 10, max: 30, step: 0.5 });
    expect(r.find("Slider").props).toMatchObject({ min: 10, max: 30, step: 0.5 });
    expect(snap(21.26, 0.5)).toBe(21.5);
  });

  it("toggle shows a switch instead of the value", async () => {
    const r = await setup({ entity: "light.bed_light", toggle: true });
    expect(r.findAll("Toggle")).toHaveLength(1);
    expect(r.text()).not.toContain("50 %");
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: { entity_id: "light.bed_light" } }]);
    await r.toggle(r.find("Toggle"), true);
    expect(calls(r)[1]).toEqual({ s: "light.turn_on", d: { entity_id: "light.bed_light" } });
  });

  it("toggle is a mute button for media players", async () => {
    const r = await setup({ entity: "media_player.tv", toggle: true });
    await r.press(label(r, "Mute"));
    expect(calls(r)).toEqual([{ s: "media_player.volume_mute", d: { entity_id: "media_player.tv", is_volume_muted: true } }]);
    const m = await setup({ entity: "media_player.muted", toggle: true });
    await m.press(label(m, "Unmute"));
    expect(calls(m)[0]!.d).toMatchObject({ is_volume_muted: false });
  });

  it("toggle does nothing for entities without one", async () => {
    expect((await setup({ entity: "number.offset", toggle: true })).findAll("Toggle")).toHaveLength(0);
  });

  it("hide_state hides the value, hide_state: false always shows it", async () => {
    expect((await setup({ entity: "light.bed_light", hide_state: true })).text()).not.toContain("50 %");
    expect((await setup({ entity: "light.ceiling_lights", hide_when_off: true, hide_state: false })).text()).toContain("Off");
  });

  it("hide_when_off hides the slider and the value of an off entity", async () => {
    const r = await setup({ entity: "light.ceiling_lights", hide_when_off: true });
    expect(r.findAll("Slider")).toHaveLength(0);
    expect(r.text()).not.toContain("Off");
    expect((await setup({ entity: "light.bed_light", hide_when_off: true })).findAll("Slider")).toHaveLength(1);
  });

  it("the slider takes the free width; grow keeps the name on one line; full_row drops icon and name", async () => {
    const plain = await setup({ entity: "light.bed_light" });
    expect(plain.find("Slider").props.fillWidth).toBe(true);
    expect(plain.getByText("Bed light").props.lineLimit).toBe(2);
    expect((await setup({ entity: "light.bed_light", grow: true })).getByText("Bed light").props.lineLimit).toBe(1);
    expect(plain.text()).toContain("Bed light");
    expect((await setup({ entity: "light.bed_light", grow: true })).find("Slider").props.fillWidth).toBe(true);
    const full = await setup({ entity: "light.bed_light", full_row: true });
    expect(full.find("Slider").props.fillWidth).toBe(true);
    expect(full.text()).not.toContain("Bed light");
    expect(full.findAll("Icon")).toHaveLength(0);
  });

  it("show_icon adds a non-clickable icon to a full row; hide_when_off empties the full row", async () => {
    const r = await setup({ entity: "light.bed_light", full_row: true, show_icon: true });
    expect(r.findAll("Icon")).toHaveLength(1);
    expect(r.findAll("Pressable")).toHaveLength(0);
    const off = await setup({ entity: "light.ceiling_lights", full_row: true, hide_when_off: true });
    expect(off.findAll("Slider")).toHaveLength(0);
  });

  it("colorize styles the track for the attributes that have a colour", async () => {
    expect((await setup({ entity: "light.color_lamp", attribute: "hue", colorize: true })).find("Slider").props.trackStyle).toBe("hue");
    expect((await setup({ entity: "light.color_lamp", attribute: "color_temp", colorize: true })).find("Slider").props.trackStyle).toBe("colorTemperature");
    expect((await setup({ entity: "light.bed_light", colorize: true })).find("Slider").props.trackStyle).toBe("brightness");
    const red = await setup({ entity: "light.color_lamp", attribute: "red", colorize: true });
    expect(red.find("Slider").props).toMatchObject({ trackStyle: "gradient", gradient: ["#000000", "#ff0000"] });
    expect((await setup({ entity: "climate.living_room", colorize: true })).find("Slider").props.trackStyle).toBeUndefined();
    expect((await setup({ entity: "light.bed_light" })).find("Slider").props.trackStyle).toBeUndefined();
  });

  it("name, icon and image", async () => {
    const r = await setup({ entity: "light.bed_light", name: "Lamp", icon: "mdi:lamp" });
    expect(r.text()).toContain("Lamp");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:lamp");
    expect((await setup({ entity: "light.bed_light", image: "/local/a.png" })).find("Image").props.path).toBe("/local/a.png");
  });

  it("tap_action: more-info by default, others as configured", async () => {
    const r = await setup({ entity: "light.bed_light" });
    await r.press(label(r, "Bed light"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "light.bed_light" }]);
    const t = await setup({ entity: "light.bed_light", tap_action: { action: "toggle" } });
    await t.press(label(t, "Bed light"));
    expect(calls(t)[0]!.s).toBe("light.toggle");
  });

  it("hold_action and double_tap_action run on a long press and a double tap", async () => {
    const r = await setup({ entity: "light.bed_light", hold_action: { action: "toggle" }, double_tap_action: { action: "more-info" } });
    await r.longPress(label(r, "Bed light"));
    await r.doubleTap(label(r, "Bed light"));
    expect(calls(r).map((c) => c.s)).toEqual(["light.toggle"]);
    expect(r.actions.map((a) => a.action)).toEqual([{ action: "toggle" }, { action: "more-info" }]);
    const none = await setup({ entity: "light.bed_light" });
    expect(label(none, "Bed light").props.onLongPress).toBeUndefined();
    expect(label(none, "Bed light").props.onDoubleTap).toBeUndefined();
  });

  it("tap_action: none does nothing", async () => {
    const r = await setup({ entity: "light.bed_light", tap_action: { action: "none" } });
    expect(label(r, "Bed light").props.onPress).toBeUndefined();
  });

  it("secondary_info keywords", async () => {
    const t = async (info: string, entity = "light.bed_light") => (await setup({ entity, secondary_info: info })).text();
    expect(await t("entity-id")).toContain("light.bed_light");
    expect(await t("last-changed")).toMatch(/ago/);
    expect(await t("last-updated")).toMatch(/ago/);
    expect(await t("brightness")).toContain("50 %");
    expect(await t("position", "cover.blinds")).toContain("40 %");
    expect(await t("tilt-position", "cover.blinds")).toContain("20 %");
    expect(await t("nonsense")).not.toContain("nonsense");
    const hu = await setup({ entity: "light.bed_light", secondary_info: "last-changed" }, { language: "hu" });
    expect(hu.text()).toContain("órája");
  });

  it("state_color colours the icon of an active entity; off by default", async () => {
    expect((await setup({ entity: "light.bed_light", state_color: true })).findAll("Icon")[0]!.props.color).toBe("accent");
    expect((await setup({ entity: "light.ceiling_lights", state_color: true })).findAll("Icon")[0]!.props.color).toBe("secondary");
    expect((await setup({ entity: "light.bed_light" })).findAll("Icon")[0]!.props.color).toBe("secondary");
  });

  it("without hide_state the value goes when the row is narrow (335 pt, 180 pt for a full row)", async () => {
    const at = (width: number, extra: Record<string, unknown> = {}) => render(Card, { manifest, config: { type: "custom:slider-entity-row", entity: "light.bed_light", ...extra } as never, entities: entities as never, layout: { width } });
    expect(await at(358).then((r) => r.text())).toContain("50 %");
    expect(await at(300).then((r) => r.text())).not.toContain("50 %");
    expect(await at(300, { hide_state: false }).then((r) => r.text())).toContain("50 %");
    expect(await at(300, { full_row: true }).then((r) => r.text())).toContain("50 %");
    expect(await at(170, { full_row: true }).then((r) => r.text())).not.toContain("50 %");
    const r = await at(358);
    await r.setLayout({ width: 320 });
    expect(r.text()).not.toContain("50 %");
  });

  it("dir is accepted (no right-to-left sliders)", async () => {
    expect((await setup({ entity: "light.bed_light", dir: "rtl" })).findAll("Slider")).toHaveLength(1);
  });
});

describe("slider-entity-row: states and errors", () => {
  it("an unavailable entity shows Unavailable and no slider", async () => {
    const ents = { ...entities, "light.bed_light": { state: "unavailable", attributes: { friendly_name: "Bed light" } } };
    const r = await setup({ entity: "light.bed_light" }, { ents });
    expect(r.findAll("Slider")).toHaveLength(0);
    expect(r.text()).toContain("Unavailable");
  });

  it("follows the entity", async () => {
    const r = await setup({ entity: "light.bed_light" });
    await r.setEntity("light.bed_light", mock.light("light.bed_light", { brightness: 255 }));
    expect(r.find("Slider").props.value).toBe(100);
  });

  it("a failed service call leaves the row working", async () => {
    const r = await setup({ entity: "light.bed_light" }, { serviceError: "EFAILED" });
    await r.slide(r.find("Slider"), 20);
    expect(r.findAll("Slider")).toHaveLength(1);
  });

  it("services named in the config work for tap_action", async () => {
    const r = await setup({ entity: "light.bed_light", tap_action: { action: "perform-action", perform_action: "script.turn_off", target: { entity_id: "light.bed_light" } } });
    await r.press(label(r, "Bed light"));
    expect(calls(r)[0]!.s).toBe("script.turn_off");
  });

  it("speaks Hungarian when the app does", async () => {
    expect((await setup({}, { language: "hu" })).text()).toContain("Nincs megadva entitás");
    expect((await setup({ entity: "light.ceiling_lights" }, { language: "hu" })).text()).toContain("Ki");
  });

  it("leaves nothing behind", async () => {
    const r = await setup({ entity: "timer.pasta" });
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  it("controllerFor is undefined for unknown domains", () => {
    expect(controllerFor({ entity_id: "sensor.x", state: "1", attributes: {}, last_changed: "", last_updated: "" }, {}, strings("en"))).toBeUndefined();
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
