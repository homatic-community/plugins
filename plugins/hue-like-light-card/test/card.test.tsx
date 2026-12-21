import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { colorOf, describe as describeLights, fillText, iconScale, lightsOf, rgbToHs, sceneTitle } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; serviceError?: "EFAILED" | "EDENIED"; ents?: Record<string, unknown> }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, { manifest, config: { type: "custom:hue-like-light-card", ...config } as never, entities: (o.ents ?? entities) as never, locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}) });
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target?.entity_id }));
const card = (r: R) => r.find("VStack", (n) => n.props.cornerRadius === 16);

describe("hue-like-light-card: the tile", () => {
  it("shows the title, the automatic description and the brightness of lit lights", async () => {
    const r = await setup({ entity: "light.color1" });
    expect(r.text()).toContain("Color1");
    expect(r.text()).toContain("1 light on");
    expect(r.find("Slider").props).toMatchObject({ value: 80, min: 1, max: 100 });
    expect(r.find("Toggle").props.value).toBe(true);
    expect(r.find("Icon").props.name).toBe("mdi:lightbulb");
  });

  it("several lights: average colour and brightness, icon by count, description by count", async () => {
    const two = await setup({ entities: ["light.color1", "light.off"] });
    expect(two.text()).toContain("1/2 lights on");
    expect(two.find("Icon").props.name).toBe("mdi:lightbulb-multiple");
    const three = await setup({ entities: ["light.color1", "light.color2", "light.warm"] });
    expect(three.text()).toContain("All lights on");
    expect(three.find("Icon").props.name).toBe("mdi:lightbulb-group");
    expect(three.find("Slider").props.value).toBe(Math.round((80 + 40 + 50) / 3));
    expect((await setup({ entities: ["light.off", "light.gone"] })).text()).toContain("Off");
  });

  it("entities as objects, a switch, an entity next to entities, duplicates", async () => {
    const r = await setup({ entity: "light.color1", entities: [{ entity: "light.color1", title: "x" }, { entity: "switch.plug", title: "Plug" }, "light.warm"] });
    expect(r.text()).toContain("All lights on");
    expect(lightsOf({ entity: "light.a", entities: ["light.a", "sensor.x", { entity: "light.b" }] } as never).map((e) => e.entity)).toEqual(["light.a", "light.b"]);
  });

  it("title and description templates with %s", async () => {
    const r = await setup({ title: "TV - {{ light.color1 }} {{ light.color1.brightness }} {{ light.nope }}", description: "Lit: %s ({{ light.color2.brightness }})", entities: ["light.color1", "light.color2"] });
    expect(r.text()).toContain("TV - on 204 unavailable");
    expect(r.text()).toContain("Lit: 2 (102)");
    expect((await setup({ entity: "light.color1", description: false })).findAll("Text").map((t) => t.children[0]?.props.value)).not.toContain("1 light on");
  });

  it("icon and iconSize", async () => {
    expect((await setup({ entity: "light.color1", icon: "mdi:sofa" })).find("Icon").props.name).toBe("mdi:sofa");
    expect((await setup({ entity: "light.color1", iconSize: "big" })).find("Icon").props.size).toBe(48);
    expect((await setup({ entity: "light.color1", iconSize: "small" })).find("Icon").props.size).toBe(24);
    expect((await setup({ entity: "light.color1", iconSize: 0.5 })).find("Icon").props.size).toBe(12);
    expect(iconScale("original")).toBeCloseTo(1.4167, 3);
  });

  it("the toggle turns all lights on or off, switches too", async () => {
    const r = await setup({ entities: ["light.color1", "light.warm", "switch.plug"] });
    await r.toggle(r.find("Toggle"), false);
    expect(calls(r)).toEqual([
      { s: "light.turn_off", d: {}, t: ["light.color1", "light.warm"] },
      { s: "switch.turn_off", d: {}, t: ["switch.plug"] },
    ]);
    const on = await setup({ entities: ["light.off"] });
    await on.toggle(on.find("Toggle"), true);
    expect(calls(on)).toEqual([{ s: "light.turn_on", d: {}, t: ["light.off"] }]);
  });

  it("showSwitch: false hides the toggle; slider: none and a switch-only card hide the slider", async () => {
    const tile = (r: R) => r.findAll("Slider").filter((n) => n.props.thickness === 28);
    expect((await setup({ entity: "light.color1", showSwitch: false })).findAll("Toggle")).toHaveLength(0);
    expect(tile(await setup({ entity: "light.color1", slider: "none" }))).toHaveLength(0);
    expect(tile(await setup({ entity: "switch.plug" }))).toHaveLength(0);
    expect(tile(await setup({ entity: "light.dumb" }))).toHaveLength(0);
    expect(tile(await setup({ entity: "light.color1", slider: "mushroom" }))).toHaveLength(1);
  });

  it("the slider sets brightness_pct on release; live updates while dragging", async () => {
    const r = await setup({ entities: ["light.color1", "light.color2"] });
    await r.slide(r.find("Slider"), 30);
    // one live update while dragging, one on release
    expect(calls(r)).toEqual([
      { s: "light.turn_on", d: { brightness_pct: 30 }, t: ["light.color1", "light.color2"] },
      { s: "light.turn_on", d: { brightness_pct: 30 }, t: ["light.color1", "light.color2"] },
    ]);
    const quiet = await setup({ entity: "light.color1", liveUpdate: false });
    await quiet.slide(quiet.find("Slider"), 30);
    expect(calls(quiet)).toEqual([{ s: "light.turn_on", d: { brightness_pct: 30 }, t: ["light.color1"] }]);
  });

  it("allowZero: the slider reaches 0 and releasing there turns the lights off; otherwise the minimum is 1", async () => {
    const r = await setup({ entity: "light.color1", allowZero: true, liveUpdate: false });
    expect(r.find("Slider").props.min).toBe(0);
    await r.slide(r.find("Slider"), 0);
    expect(calls(r)).toEqual([{ s: "light.turn_off", d: {}, t: ["light.color1"] }]);
  });

  it("colours: the lit lights' colour, defaultColor without one, offColor when off", async () => {
    expect(card(await setup({ entity: "light.color1" })).props.background).toBe("#ff5000");
    expect(card(await setup({ entity: "light.dumb" })).props.background).toBe("#ffd18a");
    expect(card(await setup({ entity: "light.dumb", defaultColor: "cold" })).props.background).toBe("#cfe3ff");
    expect(card(await setup({ entity: "light.dumb", defaultColor: "rgb(1,2,3)" })).props.background).toBe("#010203");
    expect(card(await setup({ entity: "light.off" })).props.background).toBe("#666666");
    expect(card(await setup({ entity: "light.off", offColor: "#363636" })).props.background).toBe("#363636");
    expect(card(await setup({ entity: "light.off", offColor: "theme-color" })).props.background).toBe("accent");
    expect(colorOf("DarkSeaGreen", "x")).toBe("#8fbc8f");
    expect(colorOf("#fffa", "x")).toBe("#ffffff");
    expect(colorOf(5, "fb")).toBe("fb");
  });

  it("groupEntity turns the lights on or off at once; switchOnScene activates a scene on switching on", async () => {
    const g = await setup({ entities: ["light.color1", "light.warm"], groupEntity: "light.group" });
    await g.toggle(g.find("Toggle"), false);
    expect(calls(g)).toEqual([{ s: "light.turn_off", d: {}, t: ["light.group"] }]);
    const r = await setup({ entity: "light.off", switchOnScene: "scene.relax" });
    await r.toggle(r.find("Toggle"), true);
    expect(calls(r)).toEqual([{ s: "scene.turn_on", d: {}, t: "scene.relax" }]);
    const on = await setup({ entity: "light.color1", switchOnScene: "scene.relax" });
    await on.toggle(on.find("Toggle"), false);
    expect(calls(on)[0]!.s).toBe("light.turn_off");
  });

  it("isVisible: false hides the card", async () => {
    expect((await setup({ entity: "light.color1", isVisible: false })).findAll("Toggle")).toHaveLength(0);
  });

  it("unavailable lights and missing configuration", async () => {
    const r = await setup({ entity: "light.gone" });
    expect(r.text()).toContain("Unavailable");
    expect(r.find("Toggle").props.disabled).toBe(true);
    expect((await setup({})).text()).toContain("Define entity");
    expect((await setup({ entity: "sensor.x" }, { language: "hu" })).text()).toContain("legalább egy fényt");
  });

  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "light.color1" }, { serviceError: "EFAILED" });
    await r.toggle(r.find("Toggle"), false);
    await r.settle();
    expect(r.text()).toContain("Color1");
  });
});

describe("hue-like-light-card: click and hold", () => {
  const press = async (r: R, how: "press" | "longPress") => { const p = r.find("Pressable"); await r[how](p); };
  it("defaults: click opens the Hue screen, hold opens more-info", async () => {
    const r = await setup({ entity: "light.color1" });
    expect(r.find("Modal").props.presented).toBe(false);
    await press(r, "press");
    expect(r.find("Modal").props.presented).toBe(true);
    const h = await setup({ entities: ["light.off", "light.color1"] });
    await press(h, "longPress");
    expect(h.actions).toEqual([{ action: { action: "more-info", entity: "light.color1" }, entity: "light.color1" }]);
  });
  it("on and off variants, turn-on, turn-off, none, scene and more-info with data", async () => {
    const r = await setup({ entity: "light.off", offClickAction: "turn-on", onClickAction: "turn-off" });
    await press(r, "press");
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: {}, t: ["light.off"] }]);
    const on = await setup({ entity: "light.color1", offClickAction: "turn-on", onClickAction: "turn-off" });
    await press(on, "press");
    expect(calls(on)[0]!.s).toBe("light.turn_off");
    const none = await setup({ entity: "light.color1", onClickAction: "none", onHoldAction: "none" });
    await press(none, "press"); await press(none, "longPress");
    expect(calls(none)).toEqual([]);
    expect(none.find("Modal").props.presented).toBe(false);
    const scene = await setup({ entity: "light.color1", onClickAction: "scene", onClickData: { scene: "scene.tv_citron" }, onHoldAction: "more-info", onHoldData: { entity: "media_player.tv" } });
    await press(scene, "press"); await press(scene, "longPress");
    expect(calls(scene)).toEqual([{ s: "scene.turn_on", d: {}, t: "scene.tv_citron" }]);
    expect(scene.actions[0]!.entity).toBe("media_player.tv");
    const plain = await setup({ entity: "light.off", offClickAction: "scene", offClickData: "scene.relax", offHoldAction: "more-info", offHoldData: "media_player.tv" });
    await press(plain, "press"); await press(plain, "longPress");
    expect(calls(plain)[0]!.t).toBe("scene.relax");
    expect(plain.actions[0]!.entity).toBe("media_player.tv");
    const group = await setup({ entities: ["light.color1"], groupEntity: "light.group" });
    await press(group, "longPress");
    expect(group.actions[0]!.entity).toBe("light.group");
  });
});

describe("hue-like-light-card: the Hue screen", () => {
  const open = async (config: Record<string, unknown>, o: Opts = {}) => {
    const r = await setup(config, o);
    await r.press(r.find("Pressable"));
    return r;
  };
  const sliders = (r: R, label: string) => r.findAll("Slider").filter((n) => n.props.accessibilityLabel === label);
  it("brightness, temperature, hue and saturation controls by what the lights support", async () => {
    const r = await open({ entities: ["light.color1", "light.warm"], onClickAction: "default" });
    expect(sliders(r, "Brightness")).toHaveLength(2);
    expect(sliders(r, "Hue")).toHaveLength(1);
    expect(sliders(r, "Saturation")).toHaveLength(1);
    expect(sliders(r, "Color temperature")).toHaveLength(1);
    const plain = await open({ entity: "light.dumb" });
    expect(plain.findAll("Slider")).toHaveLength(0);
    expect(plain.text()).toContain("No scenes configured");
  });
  it("the controls set the lights", async () => {
    const r = await open({ entities: ["light.color1", "light.warm"] });
    await r.slide(sliders(r, "Hue")[0]!, 200);
    await r.slide(sliders(r, "Saturation")[0]!, 40);
    await r.slide(sliders(r, "Color temperature")[0]!, 4000);
    const own = calls(r).filter((c) => c.d.hs_color || c.d.color_temp_kelvin);
    expect(own).toEqual([
      { s: "light.turn_on", d: { hs_color: [200, 100] }, t: ["light.color1"] },
      { s: "light.turn_on", d: { hs_color: [200, 40] }, t: ["light.color1"] },
      { s: "light.turn_on", d: { color_temp_kelvin: 4000 }, t: ["light.color1", "light.warm"] },
    ]);
  });
  it("scenes: strings and objects, title, icon, colour, custom activation", async () => {
    const r = await open({ title: "TV", entity: "light.color1", hueScreenBgColor: "#222222", scenes: [
      "scene.tv_citron",
      { entity: "scene.tv_blue", color: "cyan", icon: "mdi:tree-outline" },
      { entity: "scene.relax", title: "Chill", icon: "", color: "white", activation: "scene.turn_on", activationData: { transition: 2 } },
    ] });
    expect(r.text()).toContain("citron");
    expect(r.text()).not.toContain("TV citron");
    expect(r.text()).toContain("Blue ocean");
    expect(r.text()).toContain("Chill");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:lemon");
    expect(r.find("VStack", (n) => n.props.background === "#222222")).toBeTruthy();
    await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Chill"));
    expect(calls(r)).toEqual([{ s: "scene.turn_on", d: { transition: 2 }, t: "scene.relax" }]);
    expect(sceneTitle({ entity: "scene.x" }, undefined, "")).toBe("scene.x");
  });
  it("a custom activation service from the config is allowed; an unlisted one is not", async () => {
    const ok = await open({ entity: "light.color1", scenes: [{ entity: "scene.relax", activation: "hue.activate_scene", activationData: { dynamic: true } }] });
    await ok.press(ok.find("Pressable", (n) => n.props.accessibilityLabel === "Relax"));
    expect(calls(ok)).toEqual([{ s: "hue.activate_scene", d: { dynamic: true }, t: "scene.relax" }]);
    const bad = await open({ entity: "light.color1", scenes: [{ entity: "scene.relax", activation: "shell_command.x" }] });
    await bad.press(bad.find("Pressable", (n) => n.props.accessibilityLabel === "Relax"));
    expect(calls(bad)).toEqual([]);
  });
  it("scenes: [] shows no scenes", async () => {
    expect((await open({ entity: "light.color1", scenes: [] })).text()).toContain("No scenes configured");
  });
});

describe("hue-like-light-card: helpers", () => {
  it("descriptions and colours", () => {
    const s = strings("en");
    expect([describeLights(0, 3, s), describeLights(3, 3, s), describeLights(1, 1, s), describeLights(2, 3, s)]).toEqual(["Off", "All lights on", "1 light on", "2/3 lights on"]);
    expect(strings("hu").someOn(1, 2)).toBe("1/2 lámpa világít");
    expect(rgbToHs(0, 255, 0)).toEqual([120, 100]);
    expect(fillText("a %s", {}, 3)).toBe("a 3");
  });
});

describe("hue-like-light-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
