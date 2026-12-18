import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { htmlColor, imagePath, openingText, readCover, resolve, stateKey } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, o: { language?: string; serviceError?: "EFAILED" | "EDENIED"; width?: number } = {}) =>
  render(Card, { manifest, config: { type: "custom:enhanced-shutter-card", ...config } as never, entities: entities as never, locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}), ...(o.width ? { layout: { width: o.width } } : {}) });
const calls = (r: R) => r.calls.map((c) => ({ s: c.service, d: c.data, t: c.target?.entity_id }));
const btn = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Pressable").some((n) => n.props.accessibilityLabel === label);
const one = { entities: [{ entity: "cover.living" }] };

describe("enhanced-shutter-card: basics", () => {
  it("shows the name, the position text and a window with a shutter covering the closed part", async () => {
    const r = await setup(one);
    expect(r.text()).toContain("Living");
    expect(r.text()).toContain("70%");
    const shutter = r.find("VStack", (n) => n.props.width === 150 && n.props.height === 45);
    expect(shutter.props.background).toBe("#8a8f98");
  });
  it("entities as plain strings, the title, several covers and a single `entity`", async () => {
    const r = await setup({ title: "Shutters", entities: ["cover.living", "cover.bedroom"] });
    expect(r.text()).toContain("Shutters");
    expect(r.text()).toContain("Bedroom");
    expect((await setup({ entity: "cover.living" })).text()).toContain("Living");
  });
  it("Open and Closed texts, moving states, and always_percentage", async () => {
    expect((await setup({ entities: ["cover.curtain"] })).text()).toContain("Open");
    expect((await setup({ entities: ["cover.awning"] })).text()).toContain("Closed");
    expect((await setup({ entities: ["cover.moving"] })).text()).toContain("Closing");
    expect((await setup({ entities: ["cover.curtain"], always_percentage: true })).text()).toContain("100%");
    expect((await setup({ entities: ["cover.curtain"] }, { language: "hu" })).text()).toContain("Nyitva");
  });
  it("errors: nothing configured, unknown entity, unavailable cover", async () => {
    expect((await setup({})).text()).toContain("at least one cover");
    expect((await setup({ entities: ["cover.nope"] })).text()).toContain("Entity not found: cover.nope");
    expect((await setup({ entities: ["cover.gone"] })).text()).toContain("Unavailable");
    expect((await setup({ entities: ["cover.garage"] })).text()).toContain("Entity not found");
  });
});

describe("enhanced-shutter-card: controls", () => {
  it("open, stop and close", async () => {
    const r = await setup(one);
    await r.press(btn(r, "Open")); await r.press(btn(r, "Stop")); await r.press(btn(r, "Close"));
    expect(calls(r).map((c) => c.s)).toEqual(["open_cover", "stop_cover", "close_cover"]);
    expect(calls(r)[0]!.t).toBe("cover.living");
  });
  it("invert_open_close_cover swaps the commands; invert_open_close_ui swaps the texts", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", invert_open_close_cover: true }] });
    await r.press(btn(r, "Open"));
    expect(calls(r)[0]!.s).toBe("close_cover");
    expect((await setup({ entities: [{ entity: "cover.curtain", invert_open_close_ui: true }] })).text()).toContain("Closed");
  });
  it("hide states, end buttons and show_standard_buttons", async () => {
    expect(has(await setup({ entities: [{ entity: "cover.moving", button_up_hide_states: ["closing"], button_stop_hide_states: ["open"] }] }), "Open")).toBe(false);
    const r = await setup({ entities: [{ entity: "cover.curtain", button_up_hide_states: ["closing"], button_stop_hide_states: ["open"] }] });
    expect(has(r, "Stop")).toBe(false);
    expect(has(r, "Open")).toBe(true);
    const end = await setup({ entities: [{ entity: "cover.curtain", disable_end_buttons: true }] });
    expect(btn(end, "Open").props.disabled).toBe(true);
    expect(btn(end, "Close").props.disabled).toBe(false);
    expect(has(await setup({ entities: [{ entity: "cover.living", show_standard_buttons: false }] }), "Stop")).toBe(false);
    expect(has(await setup({ entities: [{ entity: "cover.living", disable_standard_buttons: true }] }), "Stop")).toBe(false);
  });
  it("partial open button", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", partial_close_percentage: 85 }] });
    await r.press(btn(r, "Go to 85%"));
    expect(calls(r)).toEqual([{ s: "set_cover_position", d: { position: 85 }, t: "cover.living" }]);
    expect(has(await setup({ entities: [{ entity: "cover.living", partial_close_percentage: 85, show_partial_open_buttons: false }] }), "Go to 85%")).toBe(false);
    expect(has(await setup({ entities: [{ entity: "cover.living" }] }), "Go to 0%")).toBe(false);
  });
  it("open/close slider and tapping the window set the position", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", show_open_close_slider: true }] });
    expect(r.find("Slider", (n) => n.props.accessibilityLabel === "Position").props.value).toBe(70);
    await r.slide(r.find("Slider", (n) => n.props.accessibilityLabel === "Position"), 30);
    await r.tapAt(btn(r, "Living"), 0.5, 0.25);
    expect(calls(r).map((c) => c.d)).toEqual([{ position: 30 }, { position: 75 }]);
  });
  it("percentage inversions: ui shows and drags the opposite, cover sends the opposite", async () => {
    const ui = await setup({ entities: [{ entity: "cover.living", invert_percentage_ui: true, show_open_close_slider: true }] });
    expect(ui.text()).toContain("30%");
    await ui.slide(ui.find("Slider", (n) => n.props.accessibilityLabel === "Position"), 10);
    expect(calls(ui)[0]!.d).toEqual({ position: 90 });
    const dev = await setup({ entities: [{ entity: "cover.living", invert_percentage_cover: true, show_open_close_slider: true }] });
    expect(dev.text()).toContain("30%");
    await dev.slide(dev.find("Slider", (n) => n.props.accessibilityLabel === "Position"), 20);
    expect(calls(dev)[0]!.d).toEqual({ position: 80 });
  });
  it("tilt: buttons, slider, angle text, inversions", async () => {
    const r = await setup({ entities: [{ entity: "cover.bedroom", tilt_angle_max: 90 }] });
    expect(r.text()).toContain("Tilt 40% (36°)");
    await r.press(btn(r, "Tilt open")); await r.press(btn(r, "Tilt close")); await r.press(btn(r, "Tilt stop"));
    await r.slide(r.find("Slider", (n) => n.props.accessibilityLabel === "Tilt"), 75);
    expect(calls(r).map((c) => c.s)).toEqual(["open_cover_tilt", "close_cover_tilt", "stop_cover_tilt", "set_cover_tilt_position"]);
    expect(calls(r)[3]!.d).toEqual({ tilt_position: 75 });
    const inv = await setup({ entities: [{ entity: "cover.bedroom", invert_percentage_tilt_cover: true, invert_percentage_tilt_ui: true }] });
    expect(inv.find("Slider", (n) => n.props.accessibilityLabel === "Tilt").props.value).toBe(40);
    await inv.slide(inv.find("Slider", (n) => n.props.accessibilityLabel === "Tilt"), 10);
    expect(calls(inv)[0]!.d).toEqual({ tilt_position: 10 });
    const hidden = await setup({ entities: [{ entity: "cover.bedroom", show_tilt_buttons: false, show_tilt_slider: false }] });
    expect(has(hidden, "Tilt open")).toBe(false);
    expect(hidden.findAll("Slider")).toHaveLength(0);
    expect(has(await setup({ entities: [{ entity: "cover.bedroom", tilt_slider_only: true, show_tilt: false }] }), "Tilt open")).toBe(false);
    expect(has(await setup(one), "Tilt open")).toBe(false);
  });
  it("passive_mode keeps the interface but sends nothing", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", passive_mode: true }] });
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:lock");
    expect(btn(r, "Open").props.disabled).toBe(true);
    await r.tapAt(btn(r, "Living"), 0.5, 0.5).catch(() => {});
    expect(calls(r)).toEqual([]);
  });
  it("a failed service call doesn't break the card", async () => {
    const r = await setup(one, { serviceError: "EFAILED" });
    await r.press(btn(r, "Close"));
    await r.settle();
    expect(r.text()).toContain("Living");
  });
});

describe("enhanced-shutter-card: look", () => {
  it("sizes: base size, resize percent, offsets, limited to the card", async () => {
    const r = await setup({ entities: [{ entity: "cover.curtain", base_width_px: 100, base_height_px: 80, resize_width_pct: 200, resize_height_pct: 50 }] });
    expect(r.find("ZStack").props).toMatchObject({ width: 200, height: 40 });
    const off = await setup({ entities: [{ entity: "cover.awning", top_offset_pct: 10, bottom_offset_pct: 50, base_height_px: 100 }] });
    const shutter = off.find("VStack", (n) => n.props.offsetY === 10);
    expect(shutter.props.height).toBe(40);
    expect((await setup({ entities: [{ entity: "cover.curtain", base_width_px: 400 }] }, { width: 200 })).find("ZStack").props.width).toBe(110);
  });
  it("closing_direction: down, left and right", async () => {
    const e = (d: string) => ({ entities: [{ entity: "cover.living", closing_direction: d, base_width_px: 100, base_height_px: 100 }] });
    expect((await setup(e("right"))).find("VStack", (n) => n.props.width === 30 && n.props.height === 100).props.offsetX).toBe(0);
    expect((await setup(e("left"))).find("VStack", (n) => n.props.width === 30 && n.props.height === 100).props.offsetX).toBe(70);
    expect((await setup(e("down"))).find("VStack", (n) => n.props.width === 100 && n.props.height === 30)).toBeTruthy();
  });
  it("images and colours: view_image, shutter_slat_image, window_image, image_map", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", view_image: "#AAFFEE", shutter_slat_image: "rgb(255,255,0)", window_image: "esc-window2.png" }] });
    expect(r.find("VStack", (n) => n.props.background === "#aaffee")).toBeTruthy();
    expect(r.find("VStack", (n) => n.props.background === "#ffff00")).toBeTruthy();
    expect(r.find("Image").props.path).toBe("/local/community/enhanced-shutter-card/esc-window2.png");
    const mapped = await setup({ image_map: "/local/mine", entities: [{ entity: "cover.living", shutter_slat_image: "slat.png", view_image: "/local/other/view.png" }] });
    expect(mapped.findAll("Image").map((i) => i.props.path)).toEqual(["/local/other/view.png", "/local/mine/slat.png"]);
    expect(htmlColor("nonsense.png")).toBeUndefined();
    expect(imagePath("../x.png", "/local/a")).toBeUndefined();
  });
  it("show_window: false hides the window; compact preset shows a slider instead", async () => {
    expect((await setup({ entities: [{ entity: "cover.living", show_window: false }] })).findAll("ZStack")).toHaveLength(0);
    const c = await setup({ shutter_preset: "compact", entities: ["cover.living"] });
    expect(c.findAll("ZStack")).toHaveLength(0);
    expect(c.findAll("Slider")).toHaveLength(1);
    expect(has(c, "Go to 85%")).toBe(false);
  });
  it("presets: global and per entity; the awning inverts the ui", async () => {
    const r = await setup({ entities: [{ entity: "cover.awning", shutter_preset: "awning" }] });
    expect(r.text()).toContain("Open");
    expect(resolve({}, { shutter_preset: "curtain" }).closing_direction).toBe("down");
    expect(resolve({ shutter_preset: "shade" }, {}).shutter_slat_image).toBe("#00000080");
    expect(resolve({ shutter_preset: "blind" }, { shutter_preset: "shade" }).closing_direction).toBe("down");
  });
  it("show_name, show_opening, name, inline_header, name_position", async () => {
    expect((await setup({ entities: [{ entity: "cover.living", show_name: false }] })).text()).not.toContain("Living");
    expect((await setup({ entities: [{ entity: "cover.living", name_disabled: true }] })).text()).not.toContain("Living");
    expect((await setup({ entities: [{ entity: "cover.living", show_opening: false }] })).text()).not.toContain("70%");
    expect((await setup({ entities: [{ entity: "cover.living", opening_disabled: true }] })).text()).not.toContain("70%");
    expect((await setup({ entities: [{ entity: "cover.living", name: "Terrace" }] })).text()).toContain("Terrace");
    const inline = await setup({ entities: [{ entity: "cover.living", inline_header: true }] });
    expect(inline.findAll("VStack").filter((n) => n.props.spacing === 2)).toHaveLength(0);
    expect((await setup(one)).findAll("VStack").filter((n) => n.props.spacing === 2)).toHaveLength(1);
    const bottom = await setup({ entities: [{ entity: "cover.living", name_position: "bottom" }] });
    const kids = bottom.find("VStack", (n) => n.props.align === "center" && n.props.fillWidth === true).children.map((c) => c.type);
    expect(kids.at(-1)).toBe("VStack");
  });
  it("buttons_position: left, right, top, bottom", async () => {
    const order = async (p: string) => (await setup({ entities: [{ entity: "cover.living", buttons_position: p }] })).find("Pressable", (n) => n.props.accessibilityLabel === "Living").parent?.children.map((c) => c.type);
    void order;
    const left = await setup({ entities: [{ entity: "cover.living", buttons_position: "left" }] });
    expect(left.find("HStack", (n) => n.props.spacing === 12).children[0]!.type).toBe("VStack");
    const right = await setup({ entities: [{ entity: "cover.living", buttons_position: "right" }] });
    expect(right.find("HStack", (n) => n.props.spacing === 12).children[0]!.type).toBe("Pressable");
    expect((await setup({ entities: [{ entity: "cover.living", buttons_position: "top" }] })).find("HStack", (n) => n.props.spacing === 14)).toBeTruthy();
    expect((await setup({ entities: [{ entity: "cover.living", buttons_position: "bottom" }] })).find("HStack", (n) => n.props.spacing === 14)).toBeTruthy();
  });
  it("battery and signal entities, icons_position", async () => {
    const r = await setup({ entities: [{ entity: "cover.living", battery_entity: "sensor.living_battery", signal_entity: "sensor.living_signal" }] });
    expect(r.text()).toContain("84%");
    expect(r.text()).toContain("-61dBm");
    const auto = await setup({ entities: [{ entity: "cover.living", battery_entity: "auto", signal_entity: "auto" }] });
    expect(auto.text()).not.toContain("%".repeat(2));
    const bottom = await setup({ entities: [{ entity: "cover.living", battery_entity: "sensor.living_battery", icons_position: "bottom" }] });
    expect(bottom.find("VStack", (n) => n.props.fillWidth === true && n.props.align === "center").children.at(-1)!.type).toBe("HStack");
  });
  it("stacked horizontally scrolls", async () => {
    expect((await setup({ stacked: "horizontal", entities: ["cover.living", "cover.bedroom"] })).findAll("ScrollView")).toHaveLength(1);
    expect((await setup({ entities: ["cover.living", "cover.bedroom"] })).findAll("ScrollView")).toHaveLength(0);
  });
  it("show_group_members, scale_* and the group-only options are accepted", async () => {
    expect((await setup({ show_group_members: true, scale_texts: 1.5, scale_buttons: true, scale_icons: false, entities: ["cover.living"] })).text()).toContain("Living");
  });
  it("model helpers", () => {
    const o = resolve({}, { offset_closed_percentage: 10 });
    const e = entities["cover.living"]!;
    expect(readCover({ ...e, attributes: { ...e.attributes, current_position: 5 } }, o).position).toBe(0);
    expect(readCover(entities["cover.simple"]!, o).position).toBe(0);
    expect(stateKey(readCover(entities["cover.living"]!, o))).toBe("partial_open");
    expect(openingText(readCover(entities["cover.simple"]!, o), o, strings("en"))).toBe("Closed");
  });
});

describe("enhanced-shutter-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
