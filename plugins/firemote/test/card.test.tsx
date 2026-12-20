import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { actionOf, adbText, colour, launchers, resolveLaunch, rokuLit } from "../src/model.ts";
import { apple, entities, fire, roku, shield } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (cfg: Record<string, JSONValue>, o: { ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED"; layout?: { width: number } } = {}) =>
  render(Card, { manifest, config: cfg, entities: o.ents ?? entities(), serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.layout ? { layout: o.layout } : {}) } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const last = (r: R) => r.calls.at(-1)!;

describe("firemote", () => {
  it("Fire TV: buttons send adb key events to the media player", async () => {
    const r = await setup(fire);
    for (const [label, key] of [["Up", "KEYCODE_DPAD_UP"], ["Home", "KEYCODE_HOME"], ["Back", "KEYCODE_BACK"], ["OK", "KEYCODE_DPAD_CENTER"], ["Volume up", "KEYCODE_VOLUME_UP"], ["Mute", "KEYCODE_VOLUME_MUTE"], ["Play / pause", "KEYCODE_MEDIA_PLAY_PAUSE"], ["Channel up", "KEYCODE_CHANNEL_UP"]] as const) {
      await r.press(btn(r, label));
      expect(last(r)).toEqual({ domain: "androidtv", service: "adb_command", data: { command: `input keyevent ${key}` }, target: { entity_id: "media_player.fire_tv" } });
    }
  });
  it("Android TV remote entity: buttons use remote.send_command", async () => {
    const r = await setup(shield);
    await r.press(btn(r, "Left"));
    expect(last(r)).toEqual({ domain: "remote", service: "send_command", data: { command: "KEYCODE_DPAD_LEFT" }, target: { entity_id: "remote.shield" } });
  });
  it("Apple TV: remote commands, power through the media player, mute isn't offered", async () => {
    const r = await setup(apple);
    await r.press(btn(r, "Up"));
    expect(last(r)).toMatchObject({ domain: "remote", service: "send_command", data: { command: "up" }, target: { entity_id: "remote.apple_tv" } });
    await r.press(btn(r, "Back"));
    expect(last(r).data.command).toBe("menu");
    await r.press(btn(r, "Power"));
    expect(last(r)).toMatchObject({ domain: "media_player", service: "turn_off", target: { entity_id: "media_player.apple_tv" } });
    expect(r.findAll("Pressable").some((b) => b.props.accessibilityLabel === "Mute")).toBe(false);
  });
  it("Roku: remote commands and select_source launchers", async () => {
    const r = await setup(roku);
    await r.press(btn(r, "Rewind"));
    expect(last(r).data.command).toBe("reverse");
    await r.press(btn(r, "Netflix"));
    expect(last(r)).toEqual({ domain: "media_player", service: "select_source", data: { source: "Netflix" }, target: { entity_id: "media_player.roku" } });
    await r.press(btn(r, "HDMI 2"));
    expect(last(r).data).toEqual({ source: "HDMI 2" });
  });
  it("app launchers: Android package, HDMI name, Apple source", async () => {
    const r = await setup(fire);
    await r.press(btn(r, "Netflix"));
    expect(last(r).data).toEqual({ command: "monkey -p com.netflix.ninja -c android.intent.category.LAUNCHER 1" });
    await r.press(btn(r, "Cable"));
    expect(last(r).data).toEqual({ command: "input keyevent KEYCODE_TV_INPUT_HDMI_1" });
    const a = await setup(apple);
    await a.press(btn(a, "App Store"));
    expect(last(a).data).toEqual({ source: "App Store" });
    expect(resolveLaunch("com.example.app", {}).kind).toBe("app");
    expect(launchers({ app_launch_2: "b", app_launch_10: "c", app_launch_1: "a" }).map((x) => x.value)).toEqual(["a", "b", "c"]);
  });
  it("more than four launchers wrap into rows", async () => {
    const many = { ...fire, app_launch_5: "spotify", app_launch_6: "plex" };
    const r = await setup(many);
    expect(btn(r, "Spotify")).toBeDefined();
    expect(btn(r, "Plex")).toBeDefined();
  });
  it("custom launchers: action with target and data, label, colours; script is refused", async () => {
    const cfg = { ...fire, app_launch_1: "customlauncher Red Lamp", app_launch_2: "customlauncher flash", app_launch_3: "", app_launch_4: "", custom_launchers: [
      { friendly_name: "Red Lamp", label: "red", icon: "mdi:lamp", color: "red", background: "blue", action: "light.toggle", target: { entity_id: "light.bedroom_lamp" }, data: { color_name: "red", brightness_pct: 100 } },
      { friendly_name: "flash", label: "FLASH", script: "flashthelablight", data: { color: "green" } },
    ] };
    const r = await setup(cfg);
    const lamp = btn(r, "red");
    expect(lamp.props.background).toBe("#0000ff");
    await r.press(lamp);
    expect(last(r)).toEqual({ domain: "light", service: "toggle", data: { color_name: "red", brightness_pct: 100 }, target: { entity_id: "light.bedroom_lamp" } });
    await r.press(btn(r, "FLASH"));
    expect(r.text()).toContain("Scripts by name can't be run");
  });
  it("button_overrides: action, hidden, script note", async () => {
    const cfg = { ...fire, button_overrides: { "volume-up-button": { action: "light.toggle", target: { entity_id: "light.bedroom_lamp" }, data: { brightness_pct: 50 } }, "power-button": { hidden: true }, "mute-button": { script: "receiver_mute_script" } } };
    const r = await setup(cfg);
    await r.press(btn(r, "Volume up"));
    expect(last(r)).toEqual({ domain: "light", service: "toggle", data: { brightness_pct: 50 }, target: { entity_id: "light.bedroom_lamp" } });
    expect(btn(r, "Power")).toBeUndefined();
    await r.press(btn(r, "Mute"));
    expect(r.text()).toContain("Scripts by name");
    expect(actionOf({ action: "bad" })).toBeUndefined();
  });
  it("d-pad and volume buttons repeat while held and stop on release", async () => {
    const r = await setup(fire);
    const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
    const up = btn(r, "Up");
    await r.press(up);
    expect(r.calls).toHaveLength(1);
    await r.pressStart(up);
    await sleep(900);
    await r.pressEnd(up);
    const n = r.calls.length;
    expect(n).toBeGreaterThanOrEqual(3);
    await sleep(350);
    expect(r.calls).toHaveLength(n);
  });
  it("function launchers run a button", async () => {
    const r = await setup({ ...fire, app_launch_1: "function-mute" });
    const mute = r.findAll("Pressable").filter((b) => b.props.accessibilityLabel === "Mute");
    await r.press(mute.at(-1)!);
    expect(last(r).data.command).toBe("input keyevent KEYCODE_VOLUME_MUTE");
  });
  it("highlights: power and play/pause follow the state; hide_button_highlights", async () => {
    const r = await setup(fire);
    expect(btn(r, "Power").props.background).toBe("success");
    expect(btn(r, "Play / pause").props.background).toBe("success");
    const off = await setup(fire, { ents: entities({ state: "off" }) });
    expect(btn(off, "Power").props.background).toBe("secondary");
    const hidden = await setup({ ...fire, hide_button_highlights: true });
    expect(btn(hidden, "Power").props.background).toBe("secondary");
  });
  it("name, name_position and colour", async () => {
    const top = await setup({ ...fire, visible_name_text: "Game Room", name_position: "top", visible_name_text_color: "#ff0000" });
    expect(top.text().indexOf("Game Room")).toBeLessThan(top.text().indexOf("Prime"));
    expect(top.find("Text", (t) => top.text(t) === "Game Room").props.color).toBe("#ff0000");
    const hide = await setup({ ...fire, visible_name_text: "Game Room", name_position: "hidden" });
    expect(hide.text()).not.toContain("Game Room");
    const bottom = (await setup({ ...fire, visible_name_text: "X" })).text();
    expect(bottom.indexOf("X")).toBeGreaterThan(bottom.indexOf("YouTube"));
  });
  it("scale resizes the remote; buttons stay at least 40 pt", async () => {
    const big = await setup({ ...fire, scale: "120" });
    const small = await setup({ ...fire, scale: 60 });
    const w = (r: R) => r.findAll("VStack").find((v) => v.props.cornerRadius === 24)!.props.width;
    expect(w(big)).toBe(336);
    expect(w(small)).toBe(200);
    for (const p of small.findAll("Pressable")) expect(p.props.height).toBeGreaterThanOrEqual(40);
  });
  it("skin, use_theme_background, hide_button_group_frame, show_version_number", async () => {
    const r = await setup({ ...fire, useCustomSkin: true, skin: "#223344", hide_button_group_frame: true, show_version_number: true });
    const body = r.findAll("VStack").find((v) => v.props.cornerRadius === 24)!;
    expect(body.props.background).toBe("#223344");
    expect(r.findAll("VStack").some((v) => v.props.borderWidth === 1)).toBe(false);
    expect(r.text()).toContain("Firemote 0.1.0");
    const t = await setup({ ...fire, use_theme_background: true });
    expect(t.findAll("VStack").find((v) => v.props.cornerRadius === 24)!.props.backgroundOpacity).toBe(0);
  });
  it("show_media_controls adds Chromecast's rewind and fast forward", async () => {
    const cc = { ...shield, device_family: "chromecast" };
    expect((await setup(cc)).findAll("Pressable").some((b) => b.props.accessibilityLabel === "Rewind")).toBe(false);
    expect((await setup({ ...cc, show_media_controls: true })).findAll("Pressable").some((b) => b.props.accessibilityLabel === "Rewind")).toBe(true);
  });
  it("keyboard override sends text: adb for Android, Lit_ for Roku", async () => {
    const r = await setup({ ...fire, button_overrides: { "keyboard-button": {} } });
    await r.press(btn(r, "Keyboard"));
    expect(r.find("Modal").props.presented).toBe(true);
    await r.type(r.find("TextField"), "hi there", { submit: true });
    expect(last(r)).toEqual({ domain: "androidtv", service: "adb_command", data: { command: 'input text "hi%sthere"' }, target: { entity_id: "media_player.fire_tv" } });
    expect(adbText("a;b")).toBe('input text "ab"');
    expect(rokuLit("ab")).toEqual(["Lit_a", "Lit_b"]);
  });
  it("entity none: only overrides work", async () => {
    const r = await setup({ type: "custom:firemote-card", entity: "none", device_family: "none", button_overrides: { "home-button": { action: "light.toggle", target: { entity_id: "light.bedroom_lamp" } } } });
    await r.press(btn(r, "Home"));
    expect(last(r)).toMatchObject({ domain: "light", service: "toggle" });
    const bare = await setup({ type: "custom:firemote-card", entity: "none", device_family: "none" });
    expect(bare.text()).toContain("only buttons with an override");
  });
  it("accepts the style, device and compatibility options without changing the commands", async () => {
    const r = await setup({ ...fire, defaultRemoteStyle_override: "AF2", compatibility_mode: "event3", dpad_style: "minimal" });
    await r.press(btn(r, "Down"));
    expect(last(r).data.command).toBe("input keyevent KEYCODE_DPAD_DOWN");
  });
  it("speaks Hungarian", async () => {
    const r = await setup(fire, { language: "hu" });
    expect(btn(r, "Főmenü")).toBeDefined();
  });
  it("a failed service call shows an inline error", async () => {
    const r = await setup(fire, { serviceError: "EFAILED" });
    await r.press(btn(r, "Up"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: missing entity, unknown family, missing remote entity; unavailable device disables buttons", async () => {
    expect((await setup({ type: "custom:firemote-card" })).text()).toContain("Set `entity`");
    expect((await setup({ ...fire, device_family: "samsung" })).text()).toContain("Unknown device_family");
    expect((await setup({ ...apple, apple_tv_remote_entity: undefined as never })).text()).toContain("apple_tv_remote_entity");
    const u = await setup(fire, { ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("Device unavailable");
    expect(u.findAll("Pressable").filter((b) => b.props.accessibilityLabel !== "Send").every((b) => b.props.disabled === true)).toBe(true);
    expect(colour("rgb(255,0,0)")).toBe("#ff0000");
  });
});
