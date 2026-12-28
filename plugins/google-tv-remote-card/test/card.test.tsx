import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const ents = {
  "media_player.tv": { state: "playing", attributes: { friendly_name: "Living room TV", app_name: "YouTube", volume_level: 0.3, is_volume_muted: false } },
  "remote.tv": { state: "on", attributes: {} },
  "media_player.shield": { state: "off", attributes: { friendly_name: "Shield" } },
  "remote.shield": { state: "on", attributes: {} },
};
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = ents, extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:google-tv-remote-card", entity: "media_player.tv", remote_entity: "remote.tv", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });
const by = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);
const cmds = (r: Awaited<ReturnType<typeof render>>) => r.calls.map((c) => `${c.domain}.${c.service}:${String(c.data.command ?? c.data.activity ?? "")}`);

describe("google-tv-remote-card", () => {
  it("default layout: header, button row, clickpad, volume, media and four apps", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Living room TV");
    expect(r.text()).toContain("YouTube");
    for (const l of ["Power", "Input", "Home", "Back", "Up", "OK", "Volume down", "Play/Pause", "Netflix", "Disney+"]) expect(by(r, l)).toBeTruthy();
  });
  it("buttons send keys to the remote; power toggles the player; hold is a long press", async () => {
    const r = await setup({});
    await r.press(by(r, "Home"));
    await r.press(by(r, "Power"));
    await r.longPress(by(r, "Back"));
    expect(cmds(r)).toEqual(["remote.send_command:HOME", "media_player.toggle:", "remote.send_command:BACK"]);
    expect(r.calls[0]!.target).toEqual({ entity_id: "remote.tv" });
    expect(r.calls[2]!.data.hold_secs).toBe(1);
  });
  it("arrows repeat while held", async () => {
    const r = await setup({});
    await r.pressStart(by(r, "Up"));
    await r.pressEnd(by(r, "Up"));
    expect(cmds(r)[0]).toBe("remote.send_command:DPAD_UP");
  });
  it("gesture pad swipes and taps; toggle flips between pads and corners show", async () => {
    const r = await setup({ rows: [{ dpad: { style: "gesture", toggle: true, top_left: "back" } }] });
    await r.swipe(r.find("Swipe"), "left");
    await r.press(r.find("Swipe"));
    expect(cmds(r)).toEqual(["remote.send_command:DPAD_LEFT", "remote.send_command:DPAD_CENTER"]);
    expect(by(r, "Back")).toBeTruthy();
    await r.press(by(r, "D-pad style"));
    expect(r.findAll("Swipe")).toHaveLength(0);
    expect(by(r, "Up")).toBeTruthy();
  });
  it("volume slider and mute; media row", async () => {
    const r = await setup({ rows: [{ volume: "slider" }, "media"] });
    await r.slide(r.find("Slider"), 55);
    expect(r.calls[0]).toMatchObject({ domain: "media_player", service: "volume_set", data: { volume_level: 0.55 } });
    await r.press(by(r, "Play/Pause"));
    expect(cmds(r)[1]).toBe("remote.send_command:MEDIA_PLAY_PAUSE");
  });
  it("apps: built-in and custom launch through remote.turn_on", async () => {
    const r = await setup({ rows: [{ apps: ["netflix", { name: "Kodi", activity: "org.xbmc.kodi", color: "#17b2e7" }] }] });
    await r.press(by(r, "Netflix"));
    await r.press(by(r, "Kodi"));
    expect(cmds(r)).toEqual(["remote.turn_on:netflix://", "remote.turn_on:org.xbmc.kodi"]);
  });
  it("custom buttons: command, service, hold_command, hold_service", async () => {
    const r = await setup({ rows: [{ buttons: [
      { icon: "mdi:numeric-1", name: "One", command: "1" },
      { icon: "mdi:movie", name: "Movie", service: "script.movie_mode", data: { x: 1 }, hold_service: "script.lights_off" },
      { icon: "mdi:television-guide", name: "Guide", command: "GUIDE", hold_command: "MENU" },
    ] }] });
    await r.press(by(r, "One"));
    await r.press(by(r, "Movie"));
    await r.longPress(by(r, "Movie"));
    await r.longPress(by(r, "Guide"));
    expect(cmds(r)).toEqual(["remote.send_command:1", "script.movie_mode:", "script.lights_off:", "remote.send_command:MENU"]);
  });
  it("keyboard sends text; live keyboard sends letters", async () => {
    const r = await setup({ rows: [["keyboard", "keyboard_live"]] });
    await r.press(by(r, "Keyboard"));
    await r.type(r.find("TextField"), "hello", { submit: true });
    expect(cmds(r)).toEqual(["remote.send_command:text:hello"]);
    await r.press(by(r, "Live keyboard"));
    await r.type(r.find("TextField"), "ab");
    expect(cmds(r).slice(1)).toEqual(["remote.send_command:text:ab"]);
  });
  it("device tabs, name, show_header and the tcl alias", async () => {
    const r = await setup({ entity: undefined, remote_entity: undefined, entities: [{ entity: "media_player.tv", name: "Living", icon: "mdi:television", remote_entity: "remote.tv" }, { entity: "media_player.shield", name: "Shield", remote_entity: "remote.shield" }], rows: [["home"]] });
    await r.press(by(r, "Shield"));
    await r.press(by(r, "Home"));
    expect(r.calls[0]!.target).toEqual({ entity_id: "remote.shield" });
    expect((await setup({ show_header: false, name: "X" })).text()).not.toContain("X");
    expect(manifest.cardTypes).toContain("custom:tcl-remote-card");
  });
  it("errors: no entity, missing player, refused command", async () => {
    expect((await setup({ entity: undefined })).text()).toContain("Set the TV");
    expect((await setup({}, {})).text()).toContain("Not found");
    const f = await setup({}, ents, { serviceError: "EFAILED" });
    await f.press(by(f, "Home"));
    expect(f.text()).toContain("did not accept");
  });
});
