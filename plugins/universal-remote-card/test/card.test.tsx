import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { callFor, defaultKey, fillValue, layoutOf, templatePaths, textCalls } from "../src/model.ts";
import { androidtv, entities, roku, templates, webos } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (cfg: Record<string, JSONValue>, o: { ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED" } = {}) =>
  render(Card, { manifest, config: cfg, entities: o.ents ?? entities(), templates, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true } } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const last = (r: R) => r.calls.at(-1)!;

describe("universal-remote-card", () => {
  it("default layout: Android TV keys go through remote.send_command", async () => {
    const r = await setup(androidtv);
    await r.press(btn(r, "power"));
    expect(last(r)).toEqual({ domain: "remote", service: "send_command", data: { command: "POWER" }, target: { entity_id: "remote.living_room_tv" } });
    await r.press(btn(r, "home"));
    expect(last(r).data.command).toBe("HOME");
    await r.press(btn(r, "circlepad up"));
    expect(last(r).data.command).toBe("DPAD_UP");
    await r.press(btn(r, "circlepad center"));
    expect(last(r).data.command).toBe("DPAD_CENTER");
  });
  it("layout: nested rows and columns, custom rows, shorthands", async () => {
    const cfg = { ...androidtv, rows: [["home", "back"], [["volume_buttons"], ["navigation_buttons"]], ["numpad"], ["netflix", "youtube"]] };
    const r = await setup(cfg);
    for (const l of ["home", "back", "volume_up", "volume_mute", "volume_down", "up", "left", "center", "5", "9", "Netflix", "YouTube"]) expect(btn(r, l)).toBeDefined();
    expect(layoutOf(undefined)).toHaveLength(7);
    expect(layoutOf([["a", 5 as never]])).toHaveLength(7);
  });
  it("sources: Android TV activity, Roku select_source", async () => {
    const a = await setup({ ...androidtv, rows: [["netflix"]] });
    await a.press(btn(a, "Netflix"));
    expect(last(a)).toEqual({ domain: "remote", service: "turn_on", data: { activity: "https://www.netflix.com" }, target: { entity_id: "remote.living_room_tv" } });
    const r = await setup({ ...roku, rows: [["netflix"]] });
    await r.press(btn(r, "Netflix"));
    expect(last(r)).toEqual({ domain: "media_player", service: "select_source", data: { source: "Netflix" }, target: { entity_id: "media_player.roku" } });
  });
  it("Roku keys, webOS buttons", async () => {
    const r = await setup({ ...roku, rows: [["rewind", "back"]] });
    await r.press(btn(r, "rewind"));
    expect(last(r).data.command).toBe("reverse");
    const w = await setup({ ...webos, rows: [["home", "volume_up"]] });
    await w.press(btn(w, "home"));
    expect(last(w)).toEqual({ domain: "webostv", service: "button", data: { button: "HOME" }, target: { entity_id: "media_player.lg_tv" } });
    expect(defaultKey("center", "Samsung TV")).toBe("KEY_ENTER");
    expect(defaultKey("up", "Kodi")).toBe("Input.Up");
  });
  it("digits are large text; source buttons show label only in rows of up to three", async () => {
    const r = await setup({ ...androidtv, rows: [["numpad"], ["netflix", "youtube"], ["netflix", "youtube", "spotify", "plex"]] });
    const five = btn(r, "5");
    expect(r.findAll("Icon").some((i) => String(i.props.name).startsWith("mdi:numeric"))).toBe(false);
    expect(r.find("Text", (t) => r.text(t) === "5").props.size).toBe(20);
    expect(five).toBeDefined();
    const nf = r.findAll("Pressable").filter((p) => p.props.accessibilityLabel === "Netflix");
    expect(r.text(nf[0]!)).toContain("Netflix");
    expect(r.text(nf[1]!)).toBe("");
  });
  it("keys that a platform lacks leave an empty space", async () => {
    const r = await setup({ ...roku, rows: [["settings", "home"]] });
    expect(btn(r, "settings")).toBeUndefined();
    expect(btn(r, "home")).toBeDefined();
  });
  const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
  it("hold repeat: taps once, repeats while held, stops on release", async () => {
    const r = await setup({ ...androidtv, hold_time: 10, rows: [["volume_up"]] });
    await r.press(btn(r, "volume_up"));
    expect(r.calls).toHaveLength(1);
    const b = btn(r, "volume_up");
    await r.pressStart(b);
    await sleep(330);
    await r.pressEnd(b);
    const n = r.calls.length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(r.calls.every((c) => c.data.command === "VOLUME_UP")).toBe(true);
    await sleep(300);
    expect(r.calls).toHaveLength(n);
  });
  it("momentary: start on finger down, end with hold_secs on finger up, repeat while held", async () => {
    const cfg = { ...androidtv, rows: [["m"]], custom_actions: [{ name: "m", label: "M",
      momentary_start_action: { action: "key", key: "A" }, momentary_repeat_action: { action: "key", key: "R", repeat_delay: 120 },
      momentary_end_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.lamp" }, data: { transition: "{{ hold_secs }}" } } }] };
    const r = await setup(cfg);
    const b = btn(r, "M");
    await r.pressStart(b);
    await sleep(260);
    await r.pressEnd(b);
    expect(r.calls[0]!.data.command).toBe("A");
    expect(r.calls.some((c) => c.data.command === "R")).toBe(true);
    const end = r.calls.at(-1)!;
    expect(end).toMatchObject({ domain: "light", service: "turn_on" });
    expect(typeof end.data.transition).toBe("number");
    const n = r.calls.length;
    await r.press(b);
    expect(r.calls).toHaveLength(n);
  });
  it("custom button: label, icon, tap, hold, double tap, perform-action with target and data", async () => {
    const cfg = { ...androidtv, rows: [["lamp"]], custom_actions: [{ name: "lamp", icon: "mdi:lamp", label: "Lamp", tap_action: { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.lamp" }, data: { brightness_pct: 40 } }, hold_action: { action: "perform-action", perform_action: "light.turn_off", target: { entity_id: "light.lamp" } }, double_tap_action: { action: "more-info" }, entity_id: "light.lamp", styles: "color: #ff0000; background: blue;" }] };
    const r = await setup(cfg);
    await r.press(btn(r, "Lamp"));
    expect(last(r)).toEqual({ domain: "light", service: "toggle", data: { brightness_pct: 40 }, target: { entity_id: "light.lamp" } });
    await r.longPress(btn(r, "Lamp"));
    expect(last(r).service).toBe("turn_off");
    await r.doubleTap(btn(r, "Lamp"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: "light.lamp" });
    expect(btn(r, "Lamp").props.background).toBe("#0000ff");
    expect(r.find("Icon", (i) => i.props.name === "mdi:lamp").props.color).toBe("#ff0000");
  });
  it("a custom element with a default name overrides the default", async () => {
    const r = await setup({ ...androidtv, rows: [["home"]], custom_actions: [{ name: "home", icon: "mdi:account", tap_action: { action: "key", key: "MY_HOME" } }] });
    await r.press(btn(r, "home"));
    expect(last(r).data.command).toBe("MY_HOME");
  });
  it("device option is sent with keys", async () => {
    const r = await setup({ ...androidtv, device: "Samsung", rows: [["home"]] });
    await r.press(btn(r, "home"));
    expect(last(r).data).toEqual({ command: "HOME", device: "Samsung" });
  });
  it("slider: default volume slider sends volume_level", async () => {
    const r = await setup({ ...androidtv, rows: [["slider"]] });
    const s = r.find("Slider");
    expect(s.props.value).toBeCloseTo(0.3);
    await r.slide(s, 0.65);
    expect(last(r)).toEqual({ domain: "media_player", service: "volume_set", data: { volume_level: 0.65 }, target: { entity_id: "media_player.living_room_tv" } });
  });
  it("custom slider: range, step, vertical, value from entity attribute, {{ value }} templates", async () => {
    const cfg = { ...androidtv, rows: [["bright"]], custom_actions: [{ name: "bright", type: "slider", entity_id: "light.lamp", value_attribute: "brightness", range: [0, 255], step: 5, vertical: true, label: "Lamp", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.lamp" }, data: { brightness: "{{ value | int }}" } } }] };
    const r = await setup(cfg);
    const s = r.find("Slider");
    expect(s.props).toMatchObject({ min: 0, max: 255, step: 5, orientation: "vertical", value: 128 });
    await r.slide(s, 200);
    expect(last(r).data).toEqual({ brightness: 200 });
    expect(fillValue({ a: "{{ value | round(1) }}", b: "x{{value}}" }, 2.345)).toEqual({ a: 2.3, b: "x2.345" });
  });
  it("touchpad: swipes run the direction actions, a tap the centre", async () => {
    const r = await setup({ ...androidtv, rows: [["touchpad"]] });
    const t = r.find("Swipe");
    await r.swipe(t, "left");
    expect(last(r).data.command).toBe("DPAD_LEFT");
    await r.swipe(t, "up");
    expect(last(r).data.command).toBe("DPAD_UP");
    await r.press(t);
    expect(last(r).data.command).toBe("DPAD_CENTER");
  });
  it("custom touchpad with its own direction actions", async () => {
    const cfg = { ...androidtv, rows: [["pad"]], custom_actions: [{ name: "pad", type: "touchpad", tap_action: { action: "key", key: "OK" }, up: { tap_action: { action: "key", key: "U" } } }] };
    const r = await setup(cfg);
    await r.swipe(r.find("Swipe"), "up");
    expect(last(r).data.command).toBe("U");
  });
  it("clickwheel and custom circlepad", async () => {
    const r = await setup({ ...androidtv, rows: [["clickwheel"]] });
    await r.press(btn(r, "clickwheel left"));
    expect(last(r).data.command).toBe("MEDIA_REWIND");
    const c = await setup({ ...androidtv, rows: [["cp"]], custom_actions: [{ name: "cp", type: "circlepad", tap_action: { action: "key", key: "C" }, down: { icon: "mdi:arrow-down", tap_action: { action: "key", key: "D" } } }] });
    await c.press(btn(c, "cp down"));
    expect(last(c).data.command).toBe("D");
  });
  it("templates in label and icon are rendered by Home Assistant", async () => {
    const r = await setup({ ...androidtv, rows: [["t"]], custom_actions: [{ name: "t", label: "{{ 'Hello' }}", icon: "{{ 'mdi:home' }}", entity_id: "sensor.temp", tap_action: { action: "none" } }] });
    expect(r.text()).toContain("Hello world");
    expect(r.subscriptions()).toBeGreaterThan(0);
    expect(templatePaths({ custom_actions: Array.from({ length: 12 }, () => ({ label: "{{ 1 }}" })) }).size).toBe(8);
  });
  it("entity values: unit_of_measurement shows the entity value", async () => {
    const r = await setup({ ...androidtv, rows: [["t"]], custom_actions: [{ name: "t", label: "Temp", icon: "mdi:thermometer", entity_id: "sensor.temp", unit_of_measurement: "°C" }] });
    expect(r.text()).toContain("21.5 °C");
  });
  it("keyboard dialogs: Roku sends Lit_ characters; unsupported platforms say so", async () => {
    const r = await setup({ ...roku, rows: [["kb"]], custom_actions: [{ name: "kb", icon: "mdi:keyboard", tap_action: { action: "keyboard" } }] });
    await r.press(btn(r, "kb"));
    expect(r.find("Modal").props.presented).toBe(true);
    await r.type(r.find("TextField"), "hi", { submit: true });
    expect(r.calls.map((c) => c.data.command)).toEqual(["Lit_h", "Lit_i"]);
    const a = await setup({ ...androidtv, rows: [["kb"]], custom_actions: [{ name: "kb", icon: "mdi:keyboard", tap_action: { action: "textbox" } }] });
    await a.press(btn(a, "kb"));
    await a.type(a.find("TextField"), "hi", { submit: true });
    expect(a.text()).toContain("isn't available");
    expect(textCalls("a b", "Fire TV", { player: "media_player.x" })[0]!.data.command).toBe('input text "a%sb"');
  });
  it("more-info, toggle and navigate actions use the app's own handling; url and eval are refused", async () => {
    const cfg = { ...androidtv, rows: [["a", "b", "c"]], custom_actions: [
      { name: "a", label: "A", tap_action: { action: "more-info" }, entity_id: "light.lamp" },
      { name: "b", label: "B", tap_action: { action: "navigate", navigation_path: "/lovelace/1" } },
      { name: "c", label: "C", tap_action: { action: "url", url_path: "https://example.test" } },
    ] };
    const r = await setup(cfg);
    await r.press(btn(r, "A"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" } });
    await r.press(btn(r, "B"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "navigate" } });
    await r.press(btn(r, "C"));
    expect(r.text()).toContain("isn't available in the app");
  });
  it("source and key actions of a custom element use the element's platform and ids", async () => {
    const cfg = { ...androidtv, rows: [["x"]], custom_actions: [{ name: "x", label: "X", tap_action: { action: "key", key: "up", platform: "Roku", remote_id: "remote.roku" } }] };
    const r = await setup(cfg);
    await r.press(btn(r, "X"));
    expect(last(r)).toMatchObject({ domain: "remote", data: { command: "up" }, target: { entity_id: "remote.roku" } });
    expect(callFor({ action: "key", key: "x" }, "Unified Remote", {}, undefined)).toBeUndefined();
  });
  it("title and the legacy type", async () => {
    const r = await setup({ ...androidtv, type: "custom:android-tv-card", title: "Living room" });
    expect(r.text()).toContain("Living room");
  });
  it("speaks Hungarian in dialogs", async () => {
    const r = await setup({ ...roku, rows: [["kb"]], custom_actions: [{ name: "kb", icon: "mdi:keyboard", tap_action: { action: "search" } }] }, { language: "hu" });
    await r.press(btn(r, "kb"));
    expect(r.find("Modal").props.title).toBe("Keresés");
  });
  it("a failed service call shows an inline error", async () => {
    const r = await setup(androidtv, { serviceError: "EFAILED" });
    await r.press(btn(r, "power"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: no entities, unknown platform", async () => {
    expect((await setup({ type: "custom:universal-remote-card" })).text()).toContain("Set `remote_id`");
    expect((await setup({ ...androidtv, platform: "Atari" })).text()).toContain("Unknown platform");
  });
});
