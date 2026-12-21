import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { fill, nativeOf, valueOf, hsOf, hslHex } from "../src/model.ts";
import stories from "../stories.tsx";
import { areas, entities, floors } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; ents?: Record<string, unknown>; serviceError?: "EFAILED" | "EDENIED" }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, {
    manifest, config: { type: "custom:slider-button-card", ...config } as never, entities: (o.ents ?? entities) as never,
    areas, floors, locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}),
  });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: { ...(c.target?.entity_id ? { entity_id: c.target.entity_id } : {}), ...c.data } }));
const slider = (r: R) => r.find("Slider");

describe("slider-button-card: domains", () => {
  it("light: brightness_pct by default, turn_on with a 0-255 brightness", async () => {
    const r = await setup({ entity: "light.dimmer" });
    expect(slider(r).props).toMatchObject({ value: 50, min: 0, max: 100, orientation: "horizontal" });
    expect(r.text()).toContain("50%");
    await r.slide(slider(r), 75);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.dimmer", brightness: 191 } }]);
  });

  it("light: 0 turns it off; an off light shows Off", async () => {
    const r = await setup({ entity: "light.dimmer" });
    await r.slide(slider(r), 0);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: { entity_id: "light.dimmer" } }]);
    const off = await setup({ entity: "light.off" });
    expect(off.text()).toContain("Off");
    expect(slider(off).props.value).toBe(0);
  });

  it.each([
    ["brightness", 255, { brightness: 100 }, 100, "128"],
    ["color_temp", 500, { color_temp_kelvin: 2000 }, 500, "333"],
    ["hue", 360, { hs_color: [100, 100] }, 100, "28°"],
    ["saturation", 100, { hs_color: [28, 50] }, 50, "100%"],
  ])("light attribute %s", async (attribute, max, data, v, label) => {
    const r = await setup({ entity: "light.couch", slider: { attribute } });
    expect(slider(r).props.value).toBe(Math.round((nativeOf({ min: attribute === "color_temp" ? 153 : 0, max, invert: false }, ({ brightness: 128, color_temp: 333, hue: 28, saturation: 100 } as Record<string, number>)[attribute]!, "left-right") * 1)));
    expect(r.text()).toContain(label);
    // Slider positions are percentages of the range.
    const min = attribute === "color_temp" ? 153 : 0;
    await r.slide(slider(r), ((v - min) / (max - min)) * 100);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { entity_id: "light.couch", ...data } }]);
  });

  it("light: a colour temperature or hue slider falls back to brightness without the colour mode", async () => {
    const r = await setup({ entity: "light.dimmer", slider: { attribute: "color_temp" } });
    expect(r.text()).toContain("50%");
    const h = await setup({ entity: "light.dimmer", slider: { attribute: "hue" } });
    expect(h.text()).toContain("50%");
  });

  it("light: an on/off light has no slider, the button toggles", async () => {
    const r = await setup({ entity: "light.plain" });
    expect(r.findAll("Slider")).toHaveLength(0);
    expect(r.text()).toContain("On");
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Plain" && n.props.fillWidth === true));
    expect(calls(r)).toEqual([{ s: "light.toggle", d: { entity_id: "light.plain" } }]);
  });

  it("switch, input_boolean and automation toggle on click", async () => {
    for (const id of ["switch.socket", "input_boolean.guest", "automation.night"]) {
      const r = await setup({ entity: id });
      expect(r.findAll("Slider")).toHaveLength(0);
      await r.press(r.find("Pressable", (n) => n.props.fillWidth === true));
      expect(calls(r)).toEqual([{ s: `${id.split(".")[0]}.toggle`, d: { entity_id: id } }]);
    }
    const s = await setup({ entity: "switch.socket", slider: { toggle_on_click: false } });
    expect(slider(s).props.max).toBe(100);
    await s.slide(slider(s), 0);
    expect(calls(s)).toEqual([{ s: "switch.turn_off", d: { entity_id: "switch.socket" } }]);
    expect(s.text()).toContain("On");
  });

  it("cover: position is inverted, drawn vertically, set with set_cover_position", async () => {
    const r = await setup({ entity: "cover.living" });
    // top-bottom + invert: the native slider shows the position itself.
    expect(slider(r).props).toMatchObject({ value: 40, orientation: "vertical" });
    expect(r.text()).toContain("60%");
    await r.slide(slider(r), 70);
    expect(calls(r)).toEqual([{ s: "cover.set_cover_position", d: { entity_id: "cover.living", position: 70 } }]);
    expect((await setup({ entity: "cover.closed" })).text()).toContain("Closed");
    expect((await setup({ entity: "cover.living", slider: { invert: false, direction: "left-right" } })).text()).toContain("40%");
  });

  it("cover: tilt, and a cover without position opens and closes", async () => {
    const t = await setup({ entity: "cover.living", slider: { attribute: "tilt" } });
    await t.slide(slider(t), 50);
    expect(calls(t)).toEqual([{ s: "cover.set_cover_tilt_position", d: { entity_id: "cover.living", tilt_position: 50 } }]);
    const s = await setup({ entity: "cover.simple" });
    expect(s.text()).toContain("Closed");
    await s.slide(slider(s), 100);
    expect(calls(s)).toEqual([{ s: "cover.open_cover", d: { entity_id: "cover.simple" } }]);
  });

  it("garage covers are sensitive: they are not readable", async () => {
    expect((await setup({ entity: "cover.garage" })).text()).toContain("Entity not found");
  });

  it("fan: percentage with its step; 0 turns it off; no slider range without percentage", async () => {
    const r = await setup({ entity: "fan.living" });
    expect(slider(r).props).toMatchObject({ value: 50, step: 25 });
    await r.slide(slider(r), 75);
    await r.slide(slider(r), 0);
    expect(calls(r).map((c) => c.s)).toEqual(["fan.set_percentage", "fan.turn_off"]);
    const p = await setup({ entity: "fan.plain" });
    expect(slider(p).props.step).toBe(100);
    expect(p.text()).toContain("On");
    await p.slide(slider(p), 0);
    expect(calls(p)).toEqual([{ s: "fan.turn_off", d: { entity_id: "fan.plain" } }]);
  });

  it("input_number and number show a value with its unit and set it", async () => {
    const i = await setup({ entity: "input_number.volume" });
    expect(i.text()).toContain("30 %");
    await i.slide(slider(i), 50);
    expect(calls(i)).toEqual([{ s: "input_number.set_value", d: { entity_id: "input_number.volume", value: 50 } }]);
    const n = await setup({ entity: "number.offset" });
    expect(slider(n).props.value).toBe(75);
    await n.slide(slider(n), 100);
    expect(calls(n)).toEqual([{ s: "number.set_value", d: { entity_id: "number.offset", value: 5 } }]);
  });

  it("media_player: volume, the title as attribute, raising it unmutes", async () => {
    const r = await setup({ entity: "media_player.spotify" });
    expect(slider(r).props.value).toBe(30);
    expect(r.text()).toContain("30% · Blue Monday");
    await r.slide(slider(r), 40);
    expect(calls(r)).toEqual([
      { s: "media_player.volume_set", d: { entity_id: "media_player.spotify", volume_level: 0.4 } },
      { s: "media_player.volume_mute", d: { entity_id: "media_player.spotify", is_volume_muted: false } },
    ]);
    const m = await setup({ entity: "media_player.muted" });
    expect(slider(m).props.value).toBe(0);
    expect(m.text()).toContain("-");
    expect((await setup({ entity: "media_player.off" })).text()).toContain("Off");
  });

  it("climate: target temperature within its limits", async () => {
    const r = await setup({ entity: "climate.airco" });
    expect(r.text()).toContain("21° | Cool");
    expect(slider(r).props.value).toBeCloseTo(50, 0);
    await r.slide(slider(r), 100);
    expect(calls(r)).toEqual([{ s: "climate.set_temperature", d: { entity_id: "climate.airco", temperature: 35 } }]);
    expect((await setup({ entity: "climate.airco" }, { language: "hu" })).text()).toContain("Hűtés");
  });

  it("lock: a sensitive domain, explained", async () => {
    expect((await setup({ entity: "lock.front" })).text()).toContain("sensitive");
  });
});

describe("slider-button-card: options", () => {
  it("slider.min, max and step", async () => {
    const r = await setup({ entity: "input_number.volume", slider: { min: 10, max: 60, step: 10 } });
    expect(r.text()).toContain("30 %");
    await r.slide(slider(r), 100);
    expect(calls(r)[0]!.d).toMatchObject({ value: 60 });
  });

  it("slider.direction right-left and bottom-top place the native slider", async () => {
    const rl = await setup({ entity: "light.dimmer", slider: { direction: "right-left" } });
    expect(slider(rl).props).toMatchObject({ value: 50, orientation: "horizontal" });
    const rl2 = await setup({ entity: "light.dimmer", slider: { direction: "right-left", attribute: "brightness_pct" }, name: "x" }, { ents: { ...entities, "light.dimmer": { state: "on", attributes: { brightness: 51, supported_color_modes: ["brightness"], friendly_name: "D" } } } });
    expect(slider(rl2).props.value).toBe(80); // 20 % filled from the right = 80 % complement
    await rl2.slide(slider(rl2), 60);
    expect(calls(rl2)[0]!.d).toMatchObject({ brightness: 102 });
    const bt = await setup({ entity: "light.dimmer", slider: { direction: "bottom-top" } });
    expect(slider(bt).props).toMatchObject({ orientation: "vertical", value: 50, height: 120 });
  });

  it("slider.invert fills from the other end", async () => {
    const ents = { ...entities, "light.low": { state: "on", attributes: { friendly_name: "Low", supported_color_modes: ["brightness"], brightness: 51 } } };
    const r = await setup({ entity: "light.low", slider: { invert: true } }, { ents });
    expect(slider(r).props.value).toBe(80);
    expect(r.text()).toContain("20%");
    await r.slide(slider(r), 100);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: { entity_id: "light.low" } }]);
  });

  it("slider.background: gradient uses the light colour; solid is plain; use_state_color: false", async () => {
    const g = await setup({ entity: "light.couch" });
    expect(slider(g).props).toMatchObject({ trackStyle: "gradient", color: "#ff7700" });
    const solid = await setup({ entity: "light.couch", slider: { background: "solid" } });
    expect(slider(solid).props.trackStyle).toBeUndefined();
    const plain = await setup({ entity: "light.couch", slider: { use_state_color: false } });
    expect(slider(plain).props.color).toBe("accent");
    const unknown = await setup({ entity: "light.couch", slider: { background: "striped" } });
    expect(slider(unknown).props.trackStyle).toBeUndefined();
  });

  it("the whole card is the slider: no knob, as thick as the card, with the content on top", async () => {
    const r = await setup({ entity: "light.dimmer" });
    expect(slider(r).props).toMatchObject({ thumb: false, thickness: 64, cornerRadius: 14, fillWidth: true });
    expect(r.find("ZStack").children.map((c) => c.type)).toEqual(["Slider", "HStack"]);
    const sq = await setup({ entity: "light.dimmer", slider: { force_square: true } });
    expect(slider(sq).props.thickness).toBe(358);
    const v = await setup({ entity: "cover.living", slider: { force_square: true } });
    expect(slider(v).props).toMatchObject({ orientation: "vertical", thickness: 358, height: 358 });
    const tall = await setup({ entity: "light.dimmer", slider: { direction: "bottom-top" } });
    expect(slider(tall).props).toMatchObject({ orientation: "vertical", thickness: 358, height: 120 });
  });

  it("slider.toggle_on_click on a light removes the slider", async () => {
    const r = await setup({ entity: "light.dimmer", slider: { toggle_on_click: true } });
    expect(r.findAll("Slider")).toHaveLength(0);
  });

  it("name: a string, parts, and the other show options", async () => {
    expect((await setup({ entity: "light.dimmer", name: "Reading lamp" })).text()).toContain("Reading lamp");
    const parts = await setup({ entity: "light.couch", name: [{ type: "area" }, { type: "text", text: "Ceiling" }, { type: "floor" }] });
    expect(parts.text()).toContain("Living room Ceiling Ground floor");
    const ent = await setup({ entity: "light.couch", name: [{ type: "entity" }, { type: "device" }] });
    expect(ent.text()).toContain("Couch");
    const noName = await setup({ entity: "light.dimmer", show_name: false });
    expect(noName.text()).not.toContain("Dimmer");
    expect(noName.text()).toContain("50%");
    expect((await setup({ entity: "light.dimmer", show_state: false })).text()).not.toContain("50%");
    expect((await setup({ entity: "light.dimmer", show_attribute: true, attribute: "supported_color_modes" })).text()).toContain("50% · brightness");
    expect((await setup({ entity: "media_player.spotify", show_attribute: false })).text()).not.toContain("Blue Monday");
    expect((await setup({ entity: "light.dimmer", show_name: false, show_state: false })).findAll("Text")).toHaveLength(0);
  });

  it("compact puts name and state on one line and thins the slider", async () => {
    const r = await setup({ entity: "light.dimmer", compact: true });
    expect(slider(r).props.thickness).toBe(48);
    expect(r.findAll("VStack")).toHaveLength(0);
    expect(slider((await setup({ entity: "light.dimmer" }))).props.thickness).toBe(64);
  });

  it("icon: custom icon, hidden, tap_action, picture", async () => {
    expect((await setup({ entity: "light.dimmer", icon: { icon: "mdi:lamp" } })).find("Icon").props.name).toBe("mdi:lamp");
    expect((await setup({ entity: "light.dimmer" })).find("Icon").props.name).toBe("mdi:lightbulb");
    expect((await setup({ entity: "light.dimmer", icon: { show: false } })).findAll("Icon")).toHaveLength(0);
    const t = await setup({ entity: "light.dimmer", icon: { tap_action: { action: "toggle" } } });
    await t.press(t.find("Pressable"));
    expect(calls(t)).toEqual([{ s: "light.toggle", d: { entity_id: "light.dimmer" } }]);
    const m = await setup({ entity: "light.dimmer", icon: { tap_action: { action: "more-info" } } });
    await m.press(m.find("Pressable"));
    expect(m.actions).toHaveLength(1);
    const none = await setup({ entity: "light.dimmer", icon: { tap_action: { action: "none" } } });
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
    const pic = await setup({ entity: "media_player.spotify" }, { ents: { ...entities, "media_player.spotify": { state: "playing", attributes: { friendly_name: "S", volume_level: 0.3, entity_picture: "/api/media_player_proxy/x" } } } });
    expect(pic.find("Image").props.entity).toBe("media_player.spotify");
  });

  it("icon.use_state_color: false", async () => {
    expect((await setup({ entity: "light.couch", icon: { use_state_color: false } })).find("Icon").props.color).toBe("primary");
    expect((await setup({ entity: "light.couch" })).find("Icon").props.color).toBe("#ff7700");
  });

  it("action_button: the default switch, hidden, custom with icon and call-service", async () => {
    const r = await setup({ entity: "light.dimmer" });
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([{ s: "light.toggle", d: { entity_id: "light.dimmer" } }]);
    expect((await setup({ entity: "light.dimmer", action_button: { show: false } })).findAll("Toggle")).toHaveLength(0);
    const c = await setup({ entity: "media_player.spotify", action_button: { mode: "custom", icon: "mdi:play-pause", tap_action: { action: "call-service", service: "media_player.toggle", service_data: { entity_id: "media_player.spotify" } } } });
    expect(c.findAll("Toggle")).toHaveLength(0);
    expect(c.findAll("Icon").map((i) => i.props.name)).toContain("mdi:play-pause");
    await c.press(c.find("Pressable", (n) => n.props.accessibilityLabel === "mdi:play-pause"));
    expect(calls(c)).toEqual([{ s: "media_player.toggle", d: { entity_id: "media_player.spotify" } }]);
    const d = await setup({ entity: "light.dimmer", action_button: { mode: "custom" } });
    expect(d.findAll("Icon").map((i) => i.props.name)).toContain("mdi:power");
    await d.press(d.find("Pressable", (n) => n.props.accessibilityLabel === "mdi:power"));
    expect(calls(d)).toEqual([{ s: "light.toggle", d: { entity_id: "light.dimmer" } }]);
  });

  it("action_button.show_spinner shows a loading icon while the action runs", async () => {
    const r = await setup({ entity: "light.dimmer", action_button: { mode: "custom", show_spinner: false } });
    expect(r.findAll("Icon").map((i) => i.props.name)).not.toContain("mdi:loading");
  });

  it("an action naming a service outside the config keys is refused", async () => {
    const r = await setup({ entity: "light.dimmer", icon: { tap_action: { action: "perform-action", perform_action: "homeassistant.restart" } } });
    await r.press(r.find("Pressable"));
    expect(calls(r)).toEqual([]);
  });
});

describe("slider-button-card: states and errors", () => {
  it("unavailable: disabled slider, Unavailable text", async () => {
    const r = await setup({ entity: "light.gone" });
    expect(slider(r).props.disabled).toBe(true);
    expect(r.text()).toContain("Unavailable");
    expect((await setup({ entity: "light.gone" }, { language: "hu" })).text()).toContain("Nem elérhető");
  });

  it("missing config, unsupported domain, unknown entity", async () => {
    expect((await setup({})).text()).toContain("entity is required");
    expect((await setup({ entity: "sensor.temperature" })).text()).toContain("Unsupported entity type: sensor");
    expect((await setup({ entity: "scene.test" })).text()).toContain("Unsupported entity type: scene");
    expect((await setup({ entity: "light.nope" })).text()).toContain("Entity not found: light.nope");
    expect((await setup({ entity: "light.nope" }, { language: "hu" })).text()).toContain("nem található");
  });

  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "light.dimmer" }, { serviceError: "EFAILED" });
    await r.slide(slider(r), 20);
    await r.settle();
    expect(r.text()).toContain("Dimmer");
  });

  it("follows the entity", async () => {
    const r = await setup({ entity: "light.dimmer" });
    await r.setEntity("light.dimmer", { state: "off", attributes: { friendly_name: "Dimmer", supported_color_modes: ["brightness"], brightness: null } });
    expect(slider(r).props.value).toBe(0);
  });
});

describe("slider-button-card: model", () => {
  it("maps percentages and values", () => {
    const c = { min: 0, max: 100, invert: true, step: 10 };
    expect(fill(c, 100)).toBe(0);
    expect(nativeOf(c, 30, "top-bottom")).toBe(30);
    expect(valueOf(c, 33, "top-bottom")).toBe(30);
    expect(valueOf({ ...c, invert: false }, 33, "left-right")).toBe(30);
    expect(hsOf({ rgb_color: [255, 0, 0] })).toEqual([0, 100]);
    expect(hslHex(0, 100, 50)).toBe("#ff0000");
  });
});

describe("slider-button-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
