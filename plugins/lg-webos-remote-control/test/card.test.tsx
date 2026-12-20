import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { colour, dims, parseStyle, titleOf } from "../src/model.ts";
import { config, entities } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (o: { config?: Record<string, JSONValue>; ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED"; layout?: { width: number } } = {}) =>
  render(Card, { manifest, config: o.config ?? config, entities: o.ents ?? entities(), serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.layout ? { layout: o.layout } : {}) } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const press = async (r: R, label: string) => r.press(btn(r, label));
const last = (r: R) => r.calls.at(-1)!;

describe("lg-webos-remote-control", () => {
  it("every direction, menu and media button calls its webostv service on the TV", async () => {
    const r = await setup();
    for (const [label, button] of [["Up", "UP"], ["Down", "DOWN"], ["Left", "LEFT"], ["Right", "RIGHT"], ["OK", "ENTER"], ["Back", "BACK"], ["Exit", "EXIT"], ["Home", "HOME"], ["Mute", "MUTE"], ["Info", "INFO"], ["Channel up", "CHANNELUP"], ["Channel down", "CHANNELDOWN"]] as const) {
      await press(r, label);
      expect(last(r)).toEqual({ domain: "webostv", service: "button", data: { button }, target: { entity_id: "media_player.lg_tv" } });
    }
    for (const [label, command] of [["Play", "media.controls/play"], ["Pause", "media.controls/pause"], ["Stop", "media.controls/stop"], ["Rewind", "media.controls/rewind"], ["Record", "media.controls/Record"], ["Fast forward", "media.controls/fastForward"]] as const) {
      await press(r, label);
      expect(last(r)).toEqual({ domain: "webostv", service: "command", data: { command }, target: { entity_id: "media_player.lg_tv" } });
    }
  });
  it("buttons are at least 40 pt", async () => {
    const r = await setup();
    for (const p of r.findAll("Pressable")) if (typeof p.props.height === "number") expect(p.props.height).toBeGreaterThanOrEqual(40);
  });
  it("power: off in the red when on, on when off or unavailable-free off state", async () => {
    const on = await setup();
    await press(on, "Power");
    expect(last(on)).toMatchObject({ domain: "media_player", service: "turn_off" });
    const off = await setup({ ents: entities({ state: "off" }) });
    await press(off, "Power");
    expect(last(off)).toMatchObject({ domain: "media_player", service: "turn_on" });
  });
  it("home: a long press opens the quick menu", async () => {
    const r = await setup();
    await r.longPress(btn(r, "Home"));
    expect(last(r)).toMatchObject({ service: "button", data: { button: "MENU" } });
  });
  it("keypad toggles and sends digits", async () => {
    const r = await setup();
    await press(r, "Keypad");
    expect(r.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Up")).toBe(false);
    for (const d of ["1", "5", "0"]) await press(r, d);
    expect(r.calls.map((c) => c.data.button)).toEqual(["1", "5", "0"]);
    await press(r, "Keypad");
    expect(btn(r, "Up")).toBeDefined();
  });
  it("sources: the TV's list, current one marked, select_source", async () => {
    const r = await setup();
    await press(r, "Inputs");
    expect(r.text()).toContain("HDMI 2");
    await press(r, "YouTube");
    expect(last(r)).toEqual({ domain: "media_player", service: "select_source", data: { source: "YouTube" }, target: { entity_id: "media_player.lg_tv" } });
    expect(btn(r, "Up")).toBeDefined();
  });
  it("default app buttons and custom sources", async () => {
    const r = await setup();
    await press(r, "Netflix");
    expect(last(r).data).toEqual({ source: "Netflix" });
    expect(btn(r, "Prime Video")).toBeDefined();
    const custom = await setup({ config: { ...config, sources: [{ name: "Plex", icon: "mdi:plex" }, { name: "Disney+", icon: "disney" }] } });
    expect(btn(custom, "Netflix")).toBeUndefined();
    await press(custom, "Disney+");
    expect(last(custom).data).toEqual({ source: "Disney+" });
    expect(custom.text()).toContain("Disney");
  });
  it("sound output: choose one, the active one is marked", async () => {
    const r = await setup({ ents: entities({ output: "external_arc" }) });
    await press(r, "Sound output");
    expect(btn(r, "HDMI ARC").props.background).toBe("accent");
    await press(r, "Optical");
    expect(last(r)).toEqual({ domain: "webostv", service: "select_sound_output", data: { sound_output: "external_optical" }, target: { entity_id: "media_player.lg_tv" } });
  });
  it("color_buttons shows the four colour keys", async () => {
    expect(btn(await setup(), "Red")).toBeUndefined();
    const r = await setup({ config: { ...config, color_buttons: "enable" } });
    await press(r, "Yellow");
    expect(last(r).data).toEqual({ button: "YELLOW" });
  });
  it("volume: shows the level, + and - call the TV; holding repeats", async () => {
    const r = await setup();
    expect(r.text()).toContain("22");
    await press(r, "Volume up");
    expect(last(r)).toMatchObject({ domain: "media_player", service: "volume_up", target: { entity_id: "media_player.lg_tv" } });
    const down = btn(r, "Volume down");
    await r.pressStart(down);
    await new Promise((res) => setTimeout(res, 800));
    await r.pressEnd(down);
    const n = r.calls.filter((c) => c.service === "volume_down").length;
    expect(n).toBeGreaterThanOrEqual(2);
    await new Promise((res) => setTimeout(res, 350));
    expect(r.calls.filter((c) => c.service === "volume_down")).toHaveLength(n);
  });
  it("ampli_entity takes over the volume while the sound goes to the receiver", async () => {
    const cfg = { ...config, ampli_entity: "media_player.marantz" };
    const arc = await setup({ config: cfg, ents: entities({ output: "external_arc" }) });
    expect(arc.text()).toContain("50");
    await press(arc, "Volume up");
    expect(last(arc).target).toEqual({ entity_id: "media_player.marantz" });
    const speaker = await setup({ config: cfg });
    await press(speaker, "Volume up");
    expect(last(speaker).target).toEqual({ entity_id: "media_player.lg_tv" });
  });
  it("mute shows its state", async () => {
    const r = await setup({ ents: entities({ muted: true }) });
    expect(r.find("Icon", (i) => i.props.name === "mdi:volume-off").props.color).toBe("#ff3b30");
  });
  it("keys overrides: icon and style only keep the action", async () => {
    const r = await setup({ config: { ...config, keys: { PLAY: { icon: "mdi:play-circle", style: "color: green;" } } } });
    const play = btn(r, "Play");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:play-circle" && i.props.color === "#008000")).toBe(true);
    await r.press(play);
    expect(last(r)).toMatchObject({ domain: "webostv", service: "command" });
  });
  it("keys overrides: a service replaces the action and gets only its own data", async () => {
    const r = await setup({ config: { ...config, keys: {
      VOLUME_UP: { service: "media_player.volume_up", data: { entity_id: "media_player.soundbar" } },
      LEFT: { service: "light.toggle", data: { entity_id: "light.tv" } },
      RECORD: { service: "script.movie_mode", icon: "mdi:movie-open" },
      PAUSE: { service: "media_player.volume_mute", data: { entity_id: "media_player.soundbar", is_volume_muted: true } },
    } } });
    await press(r, "Volume up");
    expect(last(r)).toEqual({ domain: "media_player", service: "volume_up", data: {}, target: { entity_id: "media_player.soundbar" } });
    await press(r, "Left");
    expect(last(r)).toEqual({ domain: "light", service: "toggle", data: {}, target: { entity_id: "light.tv" } });
    await press(r, "Record");
    expect(last(r)).toEqual({ domain: "script", service: "movie_mode", data: {}, target: { entity_id: "media_player.lg_tv" } });
    await press(r, "Pause");
    expect(last(r)).toMatchObject({ service: "volume_mute", data: { is_volume_muted: true }, target: { entity_id: "media_player.soundbar" } });
  });
  it("channel pad: a sheet with the configured channels, play_media on tap", async () => {
    const cfg = { ...config, channels: [{ image: "/local/tv_logo/rai1.png", number: "501" }, { number: "502" }] };
    const r = await setup({ config: cfg });
    expect(r.find("Modal").props.presented).toBe(false);
    await press(r, "Channels");
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.find("Image").props.path).toBe("/local/tv_logo/rai1.png");
    await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "502")!);
    expect(last(r)).toEqual({ domain: "media_player", service: "play_media", data: { media_content_type: "channel", media_content_id: "502" }, target: { entity_id: "media_player.lg_tv" } });
    expect(r.find("Modal").props.presented).toBe(false);
  });
  it("channel pad without channels says so", async () => {
    const r = await setup();
    await press(r, "Channels");
    expect(r.text()).toContain("No channels configured");
  });
  it("name: a string, parts and none", async () => {
    expect((await setup({ config: { ...config, name: "Living room TV" } })).text()).toContain("Living room TV");
    expect((await setup()).text()).not.toContain("LG TV");
    expect(titleOf([{ type: "area" }, { type: "text", text: "-" }, { type: "entity" }], { entityName: "LG TV", area: "Lounge" })).toBe("Lounge - LG TV");
    expect(titleOf([{ type: "floor" }, { type: "device" }], { entityName: "x" })).toBe("");
    const r = await setup({ config: { ...config, name: [{ type: "entity" }] } });
    expect(r.text()).toContain("LG TV");
  });
  it("colors, tv_name_color, dimensions", async () => {
    const r = await setup({ config: { ...config, name: "TV", tv_name_color: "orange", colors: { buttons: "#112233", texts: "pink", background: "rgb(1,2,3)", border: "red" }, dimensions: { scale: 0.8, border_width: "3px" } } });
    const frame = r.findAll("VStack").find((v) => v.props.borderWidth === 3)!;
    expect(frame.props).toMatchObject({ background: "#010203", borderColor: "#ff0000", width: 208 });
    expect(btn(r, "Up").props.background).toBe("#112233");
    expect(r.find("Text", (t) => r.text(t) === "TV").props.color).toBe("#ffa500");
    expect(dims({ dimensions: { scale: "9" } }).scale).toBe(1.5);
    expect(colour("var(--primary-text-color)")).toBe("primary");
    expect(parseStyle("color: red; margin: 3px; background-color: #000")).toEqual({ color: "#ff0000", background: "#000000" });
  });
  it("mac and broadcast options still power on through the media player", async () => {
    const r = await setup({ config: { ...config, mac: "00:11:22:33:44:55", broadcast_address: "192.168.1.255", broadcast_port: 9 }, ents: entities({ state: "off" }) });
    await press(r, "Power");
    expect(last(r)).toMatchObject({ domain: "media_player", service: "turn_on" });
  });
  it("speaks Hungarian", async () => {
    const r = await setup({ language: "hu" });
    expect(btn(r, "Fel")).toBeDefined();
    expect(btn(r, "Hangerő fel")).toBeDefined();
  });
  it("a failed service call shows an inline error", async () => {
    const r = await setup({ serviceError: "EFAILED" });
    await press(r, "Up");
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: missing entity, unknown entity; unavailable TV disables the buttons", async () => {
    expect((await setup({ config: { type: "custom:lg-remote-control" } })).text()).toContain("Invalid configuration");
    expect((await setup({ config: { ...config, entity: "media_player.none" } })).text()).toContain("not found");
    const u = await setup({ ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("TV unavailable");
    expect(u.findAll("Pressable").every((p) => p.props.disabled === true)).toBe(true);
  });
});
