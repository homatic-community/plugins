import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { actionFor, boxOf, colour, layoutOf, merge, resolveButton } from "../src/model.ts";
import stories from "../stories.tsx";
import { entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; ents?: Record<string, unknown>; manifest?: boolean; serviceError?: "EFAILED" }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, {
    ...(o.manifest === false ? {} : { manifest }),
    config: { type: "custom:paper-buttons-row", ...config } as never, entities: (o.ents ?? entities) as never, now: mock.NOW,
    locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}),
  });
const calls = (r: R) => r.calls.map((c) => `${c.domain}.${c.service}`);
const button = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);

describe("paper-buttons-row: buttons", () => {
  it("a string is an entity button: icon and name, and it toggles on tap", async () => {
    const r = await setup({ buttons: ["light.bedroom_light"] });
    expect(r.text()).toContain("Bedroom light");
    expect(r.findAll("Icon")).toHaveLength(1);
    await r.press(button(r, "Bedroom light"));
    expect(calls(r)).toEqual(["light.toggle"]);
  });

  it("name, icon, image and state options", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", name: "Lamp", icon: "mdi:lamp", layout: "icon|name|state", state: "custom" }] });
    expect(r.text()).toContain("Lamp");
    expect(r.text()).toContain("custom");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:lamp");
    const img = await setup({ buttons: [{ image: "/local/custom.png", name: "Pic" }] });
    expect(img.find("Image").props.path).toBe("/local/custom.png");
  });

  it("name: false and icon: false", async () => {
    const a = await setup({ buttons: [{ entity: "light.bedroom_light", name: false }] });
    expect(a.text()).toBe("");
    const b = await setup({ buttons: [{ entity: "light.bedroom_light", icon: false }] });
    expect(b.findAll("Icon")).toHaveLength(0);
  });

  it("state: true shows the entity state; the default template is upper case", async () => {
    const a = await setup({ buttons: [{ entity: "light.bedroom_light", layout: "icon|name|state", state: true }] });
    expect(a.text()).toContain("ON");
    const b = await setup({ buttons: [{ entity: "light.bedroom_light", layout: "state" }] });
    expect(b.text()).toBe("ON");
  });

  it("state templates: attribute, prefix, postfix, case, another entity", async () => {
    const r = await setup({ buttons: [{ entity: "fan.bedroom", layout: "state", state: { attribute: "speed", prefix: "<", postfix: ">", case: "upper" } }] });
    expect(r.text()).toBe("<HIGH>");
    const o = await setup({ buttons: [{ entity: "light.bedroom_light", layout: "name|state", name: { entity: "sensor.temperature", case: "first" }, state: { entity: "fan.bedroom", attribute: "speed", case: "first" } }] });
    expect(o.text()).toBe("21.5High");
    const n = await setup({ buttons: [{ entity: "light.bedroom_light", layout: "name", name: { attribute: "friendly_name", postfix: ": " } }] });
    expect(n.text()).toBe("Bedroom light: ");
  });

  it("state_text and state_icons by state", async () => {
    const cfg = { buttons: [{ entity: "fan.bedroom", layout: "icon|state", state: { attribute: "speed" }, state_text: { high: "III", low: "I" }, state_icons: { high: "mdi:fan-speed-3" } }] };
    const r = await setup(cfg);
    expect(r.text()).toBe("III");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:fan-speed-3");
  });

  it("layout as a string, as a list and with columns", async () => {
    expect(layoutOf("icon|name")).toEqual([["icon"], ["name"]]);
    expect(layoutOf("icon_name|state")).toEqual([["icon", "name"], ["state"]]);
    expect(layoutOf([["name", "icon"]])).toEqual([["name", "icon"]]);
    expect(layoutOf(["bogus", "icon"])).toEqual([["icon"]]);
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", layout: "name_icon" }] });
    expect(r.findAll("VStack").some((v) => v.children.map((c) => c.type).join() === "Text,Icon")).toBe(true);
  });

  it("the deprecated align_icon maps to a layout", () => {
    expect(resolveButton({ entity: "a.b", align_icon: "right" }, undefined, undefined, undefined)!.layout).toEqual(["name", "icon"]);
    expect(resolveButton({ entity: "a.b" }, undefined, undefined, "bottom")!.layout).toEqual([["name", "icon"]]);
  });

  it("active states colour the button: default on / open / unlocked, or the `active` option", async () => {
    const on = await setup({ buttons: ["light.bedroom_light"] });
    expect(on.findAll("Icon")[0]!.props.color).toBe("accent");
    const off = await setup({ buttons: ["light.kitchen_light"] });
    expect(off.findAll("Icon")[0]!.props.color).toBe("secondary");
    expect((await setup({ buttons: ["valve.garden"] })).findAll("Icon")[0]!.props.color).toBe("accent");
    expect((await setup({ buttons: [{ entity: "valve.garden", active: "closed" }] })).findAll("Icon")[0]!.props.color).toBe("secondary");
    expect((await setup({ buttons: [{ entity: "media_player.tv", active: ["playing", "paused"] }] })).findAll("Icon")[0]!.props.color).toBe("accent");
  });

  it("a lock is a sensitive entity: it isn't granted, so its button shows as unavailable", async () => {
    const r = await setup({ buttons: ["lock.front_door"] });
    expect(r.find("Pressable").props.opacity).toBe(0.5);
  });

  it("an unavailable entity is dimmed", async () => {
    const r = await setup({ buttons: ["light.bedroom_light"] }, { ents: { ...entities, "light.bedroom_light": { state: "unavailable", attributes: { friendly_name: "Bedroom light" } } } });
    expect(r.find("Pressable").props.opacity).toBe(0.5);
    expect(r.findAll("Icon")[0]!.props.color).toBe("off");
  });

  it("tooltip becomes the accessibility label", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", tooltip: "Bedroom!" }] });
    expect(r.find("Pressable").props.accessibilityLabel).toBe("Bedroom!");
  });

  it("ripple has no effect but is accepted", async () => {
    expect((await setup({ buttons: [{ entity: "light.bedroom_light", ripple: "circle" }] })).findAll("Pressable")).toHaveLength(1);
  });

  it("base_config is merged into every button; the button wins", async () => {
    const r = await setup({ base_config: { layout: "icon", icon: "mdi:star" }, buttons: [{ entity: "light.bedroom_light" }, { entity: "light.kitchen_light", icon: "mdi:moon" }] });
    expect(r.findAll("Icon").map((n) => n.props.name)).toEqual(["mdi:star", "mdi:moon"]);
    expect(merge({ a: { b: 1, c: 2 }, l: [1] }, { a: { c: 3 }, l: [2] })).toEqual({ a: { b: 1, c: 3 }, l: [2] });
  });

  it("the mushroom preset (row and button level)", async () => {
    const r = await setup({ preset: "mushroom", buttons: ["light.bedroom_light", { entity: "light.kitchen_light" }] });
    const [on, off] = r.findAll("Pressable");
    // The preset's 42 pt is a minimum: buttons with a name keep their natural width.
    expect(on!.props).toMatchObject({ height: 42, cornerRadius: 12, backgroundOpacity: 0.2 });
    expect(on!.props.width).toBeUndefined();
    expect(off!.props.backgroundOpacity).toBe(0.05);
    const b = await setup({ buttons: [{ entity: "light.bedroom_light", preset: "mushroom", layout: "icon" }] });
    expect(b.find("Pressable").props.width).toBe(42);
  });

  it("styles and state_styles: the CSS the app can draw", async () => {
    const r = await setup({ buttons: [{
      entity: "fan.bedroom", state: { attribute: "speed" }, layout: "icon|name|state",
      styles: { button: { width: "64px", height: "48px", "border-radius": "20px", "background-color": "#112233" }, name: { color: "red", "font-size": "20px" } },
      state_styles: { high: { icon: { color: "#00ff00" }, button: { opacity: "0.8" } } },
    }] });
    expect(r.find("Pressable").props).toMatchObject({ width: 64, height: 48, cornerRadius: 20, background: "#112233", opacity: 0.8 });
    expect(r.findAll("Text").find((n) => r.text(n) === "Bedroom fan")!.props).toMatchObject({ color: "#f44336", size: 20 });
    expect(r.findAll("Icon")[0]!.props.color).toBe("#00ff00");
    expect(boxOf({ "background-color": "var(--x)" })).toEqual({});
    expect(colour("120, 120, 0")).toBe("#787800");
  });

  it("--pbs-button-* colour variables", async () => {
    const r = await setup({ buttons: [{ entity: "valve.garden", styles: { button: { "--pbs-button-rgb-active-color": "0, 255, 0", "--pbs-button-bg-active-color": "#222222" } } }] });
    expect(r.findAll("Icon")[0]!.props.color).toBe("#00ff00");
    expect(r.find("Pressable").props.background).toBe("#222222");
  });

  it("buttons without an entity", async () => {
    const r = await setup({ buttons: [{ icon: "mdi:power", tap_action: { action: "navigate", navigation_path: "/lovelace/1" } }] });
    await r.press(r.find("Pressable"));
    expect(r.actions[0]!.action).toMatchObject({ action: "navigate" });
    const dead = await setup({ buttons: [{ icon: "mdi:power" }] });
    expect(dead.find("Pressable").props.disabled).toBe(true);
  });
});

describe("paper-buttons-row: actions", () => {
  it("defaults: toggle for toggleable domains, scene.turn_on for scenes, more-info otherwise; hold is more-info", async () => {
    expect(actionFor({ entity: "light.x" }, "tap")).toEqual({ action: "toggle" });
    expect(actionFor({ entity: "sensor.x" }, "tap")).toEqual({ action: "more-info" });
    expect(actionFor({ entity: "scene.x" }, "tap")).toMatchObject({ perform_action: "scene.turn_on" });
    expect(actionFor({ entity: "light.x" }, "hold")).toEqual({ action: "more-info" });
    expect(actionFor({ entity: "light.x" }, "double_tap")).toBeUndefined();
    expect(actionFor({ entity: "light.x", tap_action: { action: "none" } }, "tap")).toBeUndefined();
    const r = await setup({ buttons: ["scene.daylight"] });
    await r.press(button(r, "Daylight"));
    expect(calls(r)).toEqual(["scene.turn_on"]);
  });

  it("hold opens more-info; double tap runs its action", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", double_tap_action: { action: "more-info" } }] });
    await r.longPress(r.find("Pressable"));
    await r.doubleTap(r.find("Pressable"));
    expect(r.actions.map((a) => a.action)).toEqual([{ action: "more-info" }, { action: "more-info" }]);
  });

  it("perform-action / call-service named in the config run", async () => {
    const cfg = { buttons: [{ entity: "media_player.tv", icon: "mdi:play", tap_action: { action: "call-service", service: "media_player.media_play_pause", target: { entity_id: "media_player.tv" } } }] };
    const r = await setup(cfg);
    await r.press(r.find("Pressable"));
    expect(calls(r)).toEqual(["media_player.media_play_pause"]);
    const f = await setup(cfg, { serviceError: "EFAILED" });
    await f.press(f.find("Pressable"));
    expect(f.findAll("Pressable")).toHaveLength(1);
  });

  it("a failed toggle leaves the row working", async () => {
    const r = await setup({ buttons: ["light.bedroom_light"] }, { serviceError: "EFAILED" });
    await r.press(r.find("Pressable"));
    expect(r.findAll("Pressable")).toHaveLength(1);
  });

  it("a service that isn't allowed doesn't break the row (EDENIED)", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", tap_action: { action: "perform-action", perform_action: "homeassistant.toggle", target: { entity_id: "light.bedroom_light" } } }] });
    await r.press(r.find("Pressable"));
    expect(r.findAll("Pressable")).toHaveLength(1);
  });

  it("unsupported actions (url, fire-event, fire-dom-event) don't break the row", async () => {
    for (const action of [{ action: "url", url_path: "https://example.com" }, { action: "fire-event", event_type: "x" }, { action: "fire-dom-event" }]) {
      const r = await setup({ buttons: [{ entity: "light.bedroom_light", tap_action: action }] });
      await r.press(r.find("Pressable"));
      expect(r.findAll("Pressable")).toHaveLength(1);
    }
  });
});

describe("paper-buttons-row: errors and housekeeping", () => {
  it("needs buttons", async () => {
    expect((await setup({})).text()).toContain("needs a list of `buttons`");
    expect((await setup({ buttons: [] })).text()).toContain("needs a list of `buttons`");
    expect((await setup({ buttons: "light.x" })).text()).toContain("needs a list of `buttons`");
  });
  it("rows of buttons say they aren't supported", async () => {
    expect((await setup({ buttons: [["light.bedroom_light"], ["switch.fan"]] })).text()).toContain("aren't supported");
  });
  it("Jinja templates in name, state, icon and image are rendered by Home Assistant", async () => {
    const r = await setup({ buttons: [{
      entity: "light.bedroom_light", layout: "icon|name|state",
      name: "{{ state_attr(config.entity, 'friendly_name') }}: ", state: "{{ states(config.entity) | title }}", icon: "{{ 'mdi:fire' if is_state(entity, 'on') else 'mdi:snowflake' }}",
    }] });
    expect(r.text()).toBe("Bedroom light: On");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:fire");
    await r.setEntity("light.bedroom_light", { state: "off", attributes: { friendly_name: "Bedroom light" } });
    expect(r.text()).toBe("Bedroom light: Off");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:snowflake");
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(3);
  });

  it("only options with a template subscribe; the button's entity is `entity`", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", name: "Static" }, { entity: "switch.fan", name: "{{ entity }}" }] });
    const reqs = r.requests.filter((q) => q.kind === "template").map((q) => q.payload as { configPath: string; variables: { entity: string } });
    expect(reqs.map((q) => [q.configPath, q.variables.entity])).toEqual([["buttons[1].name", "switch.fan"]]);
    expect(r.text()).toContain("switch.fan");
  });

  it("an image template", async () => {
    const r = await setup({ buttons: [{ name: "Pic", image: "{{ '/local/' ~ 'a.png' }}" }] });
    expect(r.find("Image").props.path).toBe("/local/a.png");
  });

  it("at most 8 templates are rendered; the rest are flagged", async () => {
    const r = await setup({ buttons: Array.from({ length: 10 }, () => ({ entity: "light.bedroom_light", name: "{{ 1 }}" })) });
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(8);
    expect(r.text()).toContain("`buttons[8].name` is a template that isn't rendered");
  });

  it("a template that fails shows a note", async () => {
    const r = await setup({ buttons: [{ entity: "light.bedroom_light", name: "{% for x in y %}a{% endfor %}" }] });
    expect(r.text()).toContain("A template couldn't be rendered.");
  });

  it("ignores items that aren't buttons and more than 12 buttons", async () => {
    expect((await setup({ buttons: [42, null, "light.bedroom_light"] })).findAll("Pressable")).toHaveLength(1);
    expect((await setup({ buttons: Array.from({ length: 20 }, () => "light.bedroom_light") })).findAll("Pressable")).toHaveLength(12);
  });
  it("a missing entity shows the id as name", async () => {
    expect((await setup({ buttons: ["light.gone"] }, { ents: {} })).text()).toContain("gone");
  });
  it("speaks Hungarian when the app does", async () => {
    expect((await setup({}, { language: "hu" })).text()).toContain("gomblista");
  });
  it("follows the entity and leaves nothing behind", async () => {
    const r = await setup({ buttons: ["light.kitchen_light"] });
    await r.setEntity("light.kitchen_light", "on");
    expect(r.findAll("Icon")[0]!.props.color).toBe("accent");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
