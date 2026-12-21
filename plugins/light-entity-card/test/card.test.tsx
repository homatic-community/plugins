import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { hasFeature, percentOf, tempScale, whiteData, whiteValue } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; serviceError?: "EFAILED" | "EDENIED"; ents?: Record<string, unknown> }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, { manifest, config: { type: "custom:light-entity-card", ...config } as never, entities: (o.ents ?? entities) as never,
    areas: [{ area_id: "living", name: "Living room", floor_id: "ground", icon: null, entities: ["light.rgb"] }], floors: [{ floor_id: "ground", name: "Ground", level: 0, icon: null }],
    locale: { language: o.language ?? "en", uses24h: true }, ...(o.serviceError ? { serviceError: o.serviceError } : {}) });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target?.entity_id }));
const slider = (r: R, label: string) => r.find("Slider", (n) => n.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Slider").some((n) => n.props.accessibilityLabel === label);

describe("light-entity-card: header", () => {
  it("shows the name and toggles", async () => {
    const r = await setup({ entity: "light.rgb" });
    expect(r.text()).toContain("Rgb");
    expect(r.find("Toggle").props.value).toBe(true);
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: {}, t: "light.rgb" }]);
    const off = await setup({ entity: "light.off" });
    await off.toggle(off.find("Toggle"), true);
    expect(calls(off)).toEqual([{ s: "light.turn_on", d: {}, t: "light.off" }]);
  });
  it("switches toggle with the switch service and have no other controls", async () => {
    const r = await setup({ entity: "switch.plug" });
    expect(r.findAll("Slider")).toHaveLength(0);
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([{ s: "switch.turn_off", d: {}, t: "switch.plug" }]);
  });
  it("header: a string, structured parts, hide_header, show_header_icon", async () => {
    expect((await setup({ entity: "light.rgb", header: "Desk" })).text()).toContain("Desk");
    expect((await setup({ entity: "light.rgb", header: [{ type: "area" }, { type: "text", text: "lamp" }, { type: "floor" }] })).text()).toContain("Living room lamp Ground");
    expect((await setup({ entity: "light.rgb", header: [{ type: "device" }] })).text()).toContain("Rgb");
    const hidden = await setup({ entity: "light.rgb", hide_header: true });
    expect(hidden.findAll("Toggle")).toHaveLength(0);
    expect((await setup({ entity: "light.rgb", show_header_icon: true })).find("Icon", (n) => n.props.name === "mdi:lightbulb")).toBeTruthy();
  });
});

describe("light-entity-card: sliders", () => {
  it("brightness 1-255, set with the raw value", async () => {
    const r = await setup({ entity: "light.rgb" });
    expect(slider(r, "Brightness").props).toMatchObject({ value: 204, min: 1, max: 255 });
    await r.slide(slider(r, "Brightness"), 100);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { brightness: 100 }, t: "light.rgb" }]);
    await r.slide(slider(r, "Brightness"), 204);
    expect(calls(r)).toHaveLength(1);
  });
  it("colour temperature: a percentage of the mired range, converted back to kelvin", async () => {
    const r = await setup({ entity: "light.rgb" });
    // 3000 K = 333 mired in 154..500 -> 52 %
    expect(slider(r, "Color Temperature").props).toMatchObject({ value: 52, min: 0, max: 100, trackStyle: "colorTemperature" });
    await r.slide(slider(r, "Color Temperature"), 100);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { color_temp_kelvin: 2000 }, t: "light.rgb" }]);
  });
  it("color_temp_in_kelvin: kelvin slider and label", async () => {
    const r = await setup({ entity: "light.rgb", color_temp_in_kelvin: true });
    expect(slider(r, "Color Temperature").props).toMatchObject({ value: 3000, min: 2000, max: 6500 });
    expect(r.text()).toContain("3000K");
    await r.slide(slider(r, "Color Temperature"), 4000);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { color_temp_kelvin: 4000 }, t: "light.rgb" }]);
  });
  it("older mired attributes keep working", async () => {
    const r = await setup({ entity: "light.old_ct" });
    expect(slider(r, "Color Temperature").props.value).toBe(42);
    await r.slide(slider(r, "Color Temperature"), 0);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { color_temp: 153 }, t: "light.old_ct" }]);
    const k = await setup({ entity: "light.old_ct", color_temp_in_kelvin: true });
    await k.slide(slider(k, "Color Temperature"), 5000);
    expect(calls(k)[0]!.d).toEqual({ color_temp: 200 });
  });
  it("white and warm white for rgbw and rgbww lights", async () => {
    const w = await setup({ entity: "light.rgbw" });
    expect(slider(w, "White").props.value).toBe(40);
    expect(has(w, "Warm White")).toBe(false);
    await w.slide(slider(w, "White"), 255);
    expect(calls(w)[0]!.d).toEqual({ rgbw_color: [10, 20, 30, 255] });
    const ww = await setup({ entity: "light.rgbww" });
    await ww.slide(slider(ww, "White"), 1);
    await ww.slide(slider(ww, "Warm White"), 2);
    expect(calls(ww).map((c) => c.d)).toEqual([{ rgbww_color: [10, 20, 30, 1, 50] }, { rgbww_color: [10, 20, 30, 40, 2] }]);
  });
  it("WLED speed and intensity", async () => {
    const r = await setup({ entity: "light.wled" });
    expect(slider(r, "Speed").props.value).toBe(100);
    await r.slide(slider(r, "Speed"), 200);
    await r.slide(slider(r, "Intensity"), 10);
    expect(calls(r).map((c) => c.d)).toEqual([{ speed: 200 }, { intensity: 10 }]);
    expect(has(await setup({ entity: "light.rgb" }), "Speed")).toBe(false);
    const off = await setup({ entity: "light.wled" }, { ents: { ...entities, "light.wled": { ...entities["light.wled"], state: "off" } } });
    expect(has(off, "Speed")).toBe(true);
  });
  it("show flags turn sliders off", async () => {
    const r = await setup({ entity: "light.wled", brightness: false, color_temp: false, speed: false, intensity: false, color_picker: false, effects_list: false });
    expect(r.findAll("Slider")).toHaveLength(0);
    const rgbw = await setup({ entity: "light.rgbww", white_value: false, warm_white_value: false });
    expect(has(rgbw, "White")).toBe(false);
    expect(has(rgbw, "Warm White")).toBe(false);
  });
  it("percent labels: show_slider_percent, per-slider overrides", async () => {
    const all = await setup({ entity: "light.rgb", show_slider_percent: true });
    expect(all.text()).toContain("80%");
    expect(all.text()).toContain("52%");
    const brightnessOnly = await setup({ entity: "light.rgb", show_brightness_percent: true });
    expect(brightnessOnly.text()).toContain("80%");
    expect(brightnessOnly.text()).not.toContain("52%");
    const noBrightness = await setup({ entity: "light.rgb", show_slider_percent: true, show_brightness_percent: false, show_color_temp_percent: true });
    expect(noBrightness.text()).not.toContain("80%");
    expect(noBrightness.text()).toContain("52%");
    expect((await setup({ entity: "light.rgb" })).text()).not.toContain("%");
  });
  it("icons: defaults and overrides", async () => {
    const r = await setup({ entity: "light.rgb" });
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:weather-sunny");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:thermometer");
    const c = await setup({ entity: "light.rgbww", white_icon: "mdi:star", warm_white_icon: "fire", brightness_icon: "lamp" });
    expect(c.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:star", "mdi:fire", "mdi:lamp"]));
    const w = await setup({ entity: "light.wled", speed_icon: "run", intensity_icon: "flash", temperature_icon: "x" });
    expect(w.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:run", "mdi:flash"]));
  });
  it("transition is added to light calls", async () => {
    const r = await setup({ entity: "light.rgb", transition: "1.5" });
    await r.slide(slider(r, "Brightness"), 10);
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r).map((c) => c.d)).toEqual([{ brightness: 10, transition: 1.5 }, {}]);
    const sw = await setup({ entity: "switch.plug", transition: 2 });
    await sw.toggle(sw.find("Toggle"), false);
    expect(calls(sw)[0]!.d).toEqual({});
  });
  it("features appear only while on unless persist_features; force_features shows all", async () => {
    const off = await setup({ entity: "light.off" });
    expect(off.findAll("Slider")).toHaveLength(0);
    expect(off.findAll("Picker")).toHaveLength(0);
    const persist = await setup({ entity: "light.off", persist_features: true });
    expect(has(persist, "Brightness")).toBe(true);
    expect(persist.findAll("Picker")).toHaveLength(1);
    const forced = await setup({ entity: "light.dumb", force_features: true });
    expect(has(forced, "Brightness")).toBe(true);
    expect(has(forced, "White")).toBe(true);
    expect(has(await setup({ entity: "light.dumb" }), "Brightness")).toBe(false);
  });
});

describe("light-entity-card: colour and effects", () => {
  it("hue and saturation sliders replace the colour wheel", async () => {
    const r = await setup({ entity: "light.rgb" });
    expect(slider(r, "Hue").props).toMatchObject({ value: 24, trackStyle: "hue", max: 360 });
    await r.slide(slider(r, "Hue"), 200);
    await r.slide(slider(r, "Saturation"), 30);
    expect(calls(r).map((c) => c.d)).toEqual([{ hs_color: [200, 100] }, { hs_color: [24, 30] }]);
    expect(has(await setup({ entity: "light.ct" }), "Hue")).toBe(false);
  });
  it("effects: the entity's list, a custom list, an input_select", async () => {
    const r = await setup({ entity: "light.rgb" });
    expect(r.find("Picker").props.value).toBe("Pulse");
    expect(r.find("Picker").props.options.map((o: { value: string }) => o.value)).toEqual(["Rainbow", "Pulse", "Strobe"]);
    await r.pick(r.find("Picker"), "Strobe");
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { effect: "Strobe" }, t: "light.rgb" }]);
    const custom = await setup({ entity: "light.rgb", effects_list: ["effect1", "effect2"] });
    expect(custom.find("Picker").props.value).toBe("");
    expect(custom.find("Picker").props.options.map((o: { value: string }) => o.value)).toEqual(["", "effect1", "effect2"]);
    const sel = await setup({ entity: "light.dumb", effects_list: "input_select.effects" });
    expect(sel.find("Picker").props.options.map((o: { value: string }) => o.value)).toEqual(["", "Mood", "Party"]);
    expect((await setup({ entity: "light.dumb" })).findAll("Picker")).toHaveLength(0);
  });
});

describe("light-entity-card: layout options and errors", () => {
  it("shorten_cards, full_width_sliders, child_card, consolidate_entities and group are accepted", async () => {
    for (const o of [{ shorten_cards: true }, { full_width_sliders: true }, { child_card: true }, { consolidate_entities: true }, { group: true }]) {
      expect((await setup({ entity: "light.rgb", ...o })).findAll("Slider").length).toBeGreaterThan(0);
    }
    const compact = await setup({ entity: "light.rgb", shorten_cards: true });
    expect(compact.find("VStack").props.spacing).toBe(4);
    expect((await setup({ entity: "light.rgb" })).find("VStack").props.spacing).toBe(10);
  });
  it("errors: missing entity, wrong domain, unknown entity, unavailable", async () => {
    expect((await setup({})).text()).toContain("entity required");
    expect((await setup({ entity: "sensor.temperature" })).text()).toContain("Invalid entity: sensor.temperature");
    expect((await setup({ entity: "light.nope" })).text()).toContain("Invalid entity: light.nope");
    expect((await setup({ entity: "group.all" })).text()).toContain("Invalid entity");
    const gone = await setup({ entity: "light.gone" });
    expect(gone.text()).toContain("Unavailable");
    expect(gone.find("Toggle").props.disabled).toBe(true);
    expect((await setup({ entity: "light.gone" }, { language: "hu" })).text()).toContain("Nem elérhető");
    expect((await setup({}, { language: "hu" })).text()).toContain("kötelező");
  });
  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "light.rgb" }, { serviceError: "EFAILED" });
    await r.slide(slider(r, "Brightness"), 5);
    await r.settle();
    expect(r.text()).toContain("Rgb");
  });
  it("helpers", () => {
    expect(percentOf(127, 0, 254)).toBe(50);
    expect(percentOf(undefined, 0, 254)).toBe(0);
    expect(whiteValue({ white_value: 7 }, 3)).toBe(7);
    expect(whiteData(entities["light.rgb"] as never, 3, 5)).toEqual({ white_value: 5 });
    expect(tempScale(entities["light.dumb"] as never)).toBeUndefined();
    expect(hasFeature("brightness", entities["light.off"] as never, {})).toBe(false);
  });
});

describe("light-entity-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
