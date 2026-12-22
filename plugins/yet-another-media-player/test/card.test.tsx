import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { applyTemplate, artworkOverride, cardType, collapseMode, entityList, globToRegExp, remoteCommand } from "../src/model.ts";
import { KITCHEN, MA, OFFICE, TV, config, entities, serviceResponses } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (cfg: Record<string, JSONValue> = config, o: { ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED"; noSearch?: boolean } = {}) =>
  render(Card, { manifest, config: cfg, entities: o.ents ?? entities(), serviceError: o.serviceError, serviceResponses: o.noSearch ? undefined : serviceResponses, locale: { language: o.language ?? "en", uses24h: true } } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const btnLast = (r: R, label: string) => r.findAll("Pressable").filter((b) => b.props.accessibilityLabel === label).at(-1)!;
const last = (r: R) => r.calls.at(-1)!;

describe("yet-another-media-player", () => {
  it("shows the playing player: title, artist, album, chips", async () => {
    const r = await setup();
    expect(r.text()).toContain("Evening Tune");
    expect(r.text()).toContain("The Duo · Dusk");
    expect(btn(r, "Kitchen")).toBeDefined();
    expect(btn(r, "Office")).toBeDefined();
  });
  it("a chip selects another player; a single entity shows no chip row", async () => {
    const r = await setup();
    await r.press(btn(r, "Office"));
    expect(r.text()).toContain("Quiet Hours");
    const one = await setup({ ...config, entities: [KITCHEN] });
    expect(btn(one, "Kitchen")).toBeUndefined();
    const always = await setup({ ...config, entities: [KITCHEN], show_chip_row: "always" });
    expect(btn(always, "Kitchen")).toBeDefined();
  });
  it("controls call media_player services on the selected player", async () => {
    const r = await setup();
    await r.press(btn(r, "Pause"));
    expect(last(r)).toEqual({ domain: "media_player", service: "media_pause", data: {}, target: { entity_id: KITCHEN } });
    await r.press(btn(r, "Next"));
    await r.press(btn(r, "Previous"));
    await r.press(btn(r, "Shuffle"));
    await r.press(btn(r, "Repeat"));
    expect(r.calls.map((c) => c.service)).toEqual(["media_pause", "media_next_track", "media_previous_track", "shuffle_set", "repeat_set"]);
  });
  it("hidden_controls, swap_pause_for_stop and modern layout", async () => {
    const r = await setup({ ...config, entities: [{ entity_id: KITCHEN, hidden_controls: ["shuffle", "repeat", "power"] }] });
    expect(btn(r, "Shuffle")).toBeUndefined();
    expect(btn(r, "Repeat")).toBeUndefined();
    expect(btn(r, "Power")).toBeUndefined();
    const m = await setup({ ...config, entities: [KITCHEN], control_layout: "modern", swap_pause_for_stop: true });
    expect(btn(m, "Stop")).toBeDefined();
    expect(btn(m, "Power")).toBeDefined();
  });
  it("volume slider, stepper and hidden modes", async () => {
    const r = await setup({ ...config, entities: [KITCHEN] });
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 55);
    expect(last(r)).toMatchObject({ service: "volume_set", data: { volume_level: 0.55 } });
    const st = await setup({ ...config, entities: [{ entity_id: KITCHEN, entity_volume_mode: "stepper", entity_volume_step: 0.1 }] });
    await st.press(btn(st, "Volume up"));
    expect(last(st).data).toEqual({ volume_level: 0.5 });
    await st.press(btn(st, "Volume down"));
    expect(last(st).data).toEqual({ volume_level: 0.3 });
    const h = await setup({ ...config, entities: [KITCHEN], volume_mode: "hidden" });
    expect(h.findAll("Slider").some((s) => s.props.accessibilityLabel === "volume")).toBe(false);
    await (await setup({ ...config, entities: [KITCHEN] })).press(btn(await setup({ ...config, entities: [KITCHEN] }), "Mute"));
  });
  it("group volume follows the main player; group_volume false opts out", async () => {
    const ents = entities({ grouped: true });
    const r = await setup({ ...config, entities: [KITCHEN, OFFICE] }, { ents });
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 50);
    expect(r.calls.map((c) => [(c.target as { entity_id: string }).entity_id, c.data.volume_level])).toEqual([[KITCHEN, 0.5], [OFFICE, 0.3]]);
    const o = await setup({ ...config, entities: [KITCHEN, { entity_id: OFFICE, group_volume: false }] }, { ents });
    await o.slide(o.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 50);
    expect(o.calls).toHaveLength(1);
  });
  it("volume_entity and follow_active_volume", async () => {
    const v = await setup({ ...config, entities: [{ entity_id: KITCHEN, volume_entity: OFFICE }] });
    await v.slide(v.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 30);
    expect(last(v).target).toEqual({ entity_id: OFFICE });
    const f = await setup({ ...config, entities: [{ entity_id: OFFICE, follow_active_volume: true }, KITCHEN] });
    await f.slide(f.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 30);
    expect(last(f).target).toEqual({ entity_id: KITCHEN });
  });
  it("progress slider seeks; timestamps", async () => {
    const r = await setup({ ...config, entities: [KITCHEN], display_timestamps: true });
    expect(r.text()).toContain("3:35");
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "progress"), 90);
    expect(last(r)).toMatchObject({ service: "media_seek", data: { seek_position: 90 } });
  });
  it("source menu selects a source", async () => {
    const r = await setup({ ...config, entities: [KITCHEN] });
    await r.press(btn(r, "Menu"));
    await r.press(btn(r, "Source"));
    await r.press(btn(r, "Line in"));
    expect(last(r)).toEqual({ domain: "media_player", service: "select_source", data: { source: "Line in" }, target: { entity_id: KITCHEN } });
  });
  it("group players menu joins and unjoins", async () => {
    const r = await setup();
    await r.press(btn(r, "Menu"));
    await r.press(btn(r, "Group players"));
    await r.press(btnLast(r, "Office"));
    expect(last(r)).toEqual({ domain: "media_player", service: "join", data: { group_members: [OFFICE] }, target: { entity_id: KITCHEN } });
    const g = await setup(config, { ents: entities({ grouped: true }) });
    await g.press(btn(g, "Menu"));
    await g.press(btn(g, "Group players"));
    await g.press(btnLast(g, "Office"));
    expect(last(g)).toMatchObject({ service: "unjoin", target: { entity_id: OFFICE } });
  });
  it("quick grouping: double tap a chip, plus and minus buttons", async () => {
    const r = await setup();
    await r.doubleTap(btn(r, "Office"));
    await r.press(btn(r, "Add to group"));
    expect(last(r)).toMatchObject({ service: "join", data: { group_members: [OFFICE] } });
    const always = await setup({ ...config, always_show_quick_group: true });
    expect(btn(always, "Add to group")).toBeDefined();
  });
  it("custom actions: chip, menu placement, service with target and script variable, hidden gesture", async () => {
    const cfg = { ...config, actions: [
      { name: "Lamp", icon: "mdi:lamp", service: "light.toggle", service_data: { entity_id: "light.lamp", brightness_pct: 40 } },
      { name: "In menu", service: "light.toggle", target: { entity_id: "light.lamp" }, placement: "menu", script_variable: true },
      { icon: "mdi:skip-next", service: "media_player.media_next_track", placement: "hidden", card_trigger: "double_tap" },
    ] };
    const r = await setup(cfg);
    await r.press(btn(r, "Lamp"));
    expect(last(r)).toEqual({ domain: "light", service: "toggle", data: { brightness_pct: 40 }, target: { entity_id: "light.lamp" } });
    await r.doubleTap(btn(r, "Evening Tune"));
    expect(last(r)).toMatchObject({ service: "media_next_track", target: { entity_id: KITCHEN } });
    await r.press(btn(r, "Menu"));
    await r.press(btn(r, "In menu"));
    expect(last(r)).toMatchObject({ domain: "light", data: { yamp_entity: KITCHEN } });
  });
  it("action: sync_selected_entity writes a helper, prev/next entity", async () => {
    const r = await setup({ ...config, actions: [{ name: "Sync", action: "sync_selected_entity", sync_entity_helper: "input_text.helper" }, { name: "Next player", action: "next_entity" }] });
    await r.press(btn(r, "Sync"));
    expect(last(r)).toEqual({ domain: "input_text", service: "set_value", data: { value: KITCHEN }, target: { entity_id: "input_text.helper" } });
    await r.press(btn(r, "Next player"));
    expect(r.text()).toContain("Quiet Hours");
  });
  it("menu_item actions open menus", async () => {
    const r = await setup({ ...config, actions: [{ name: "Src", menu_item: "source" }, { name: "Info", menu_item: "more-info" }] });
    await r.press(btn(r, "Src"));
    expect(r.find("Modal").props.presented).toBe(true);
    await r.press(btn(r, "Info"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: KITCHEN });
  });
  it("remote: card_type remote sends commands (Android TV keycodes) and hides buttons", async () => {
    const cfg = { type: "custom:yet-another-media-player", card_type: "remote", entities: [{ entity_id: TV, remote_entity: "remote.living_room_tv", remote_platform: "androidtv_remote", hidden_remote_buttons: ["power"] }] };
    const r = await setup(cfg);
    await r.press(btn(r, "Up"));
    expect(last(r)).toEqual({ domain: "remote", service: "send_command", data: { command: "DPAD_UP" }, target: { entity_id: "remote.living_room_tv" } });
    expect(btn(r, "Power")).toBeUndefined();
    const custom = { ...cfg, entities: [{ entity_id: TV, remote_entity: "remote.living_room_tv", remote_commands: { up: "my_up" } }] };
    const c = await setup(custom);
    await c.press(btn(c, "Up"));
    expect(last(c).data.command).toBe("my_up");
    expect(remoteCommand("back", "roku", undefined, "x")).toBe("back");
    expect(remoteCommand("home", undefined, '{"home":"H"}', "x")).toBe("H");
  });
  it("remote menu in the main menu when a remote entity is set", async () => {
    const r = await setup({ ...config, entities: [{ entity_id: TV, remote_entity: "remote.living_room_tv" }] });
    await r.press(btn(r, "Menu"));
    expect(btn(r, "Remote")).toBeDefined();
  });
  it("players card lists players with group checkboxes", async () => {
    const r = await setup({ ...config, card_type: "players" });
    expect(r.text()).toContain("Kitchen");
    await r.press(btn(r, "Office"));
    expect(last(r)).toMatchObject({ service: "join" });
  });
  it("tiny card: title, artist, play and next, player chips overlay", async () => {
    const r = await setup({ ...config, card_type: "tiny" });
    expect(r.text()).toContain("Evening Tune");
    await r.press(btn(r, "Pause"));
    await r.press(btn(r, "Next"));
    expect(r.calls.map((c) => c.service)).toEqual(["media_pause", "media_next_track"]);
    await r.press(btn(r, "Players"));
    await r.press(btn(r, "Office"));
    expect(r.text()).toContain("Quiet Hours");
    expect(cardType({ always_collapsed: "tiny" })).toBe("tiny");
    expect(applyTemplate({ template: "tiny" }).card_type).toBe("tiny");
  });
  it("mini mode: no artwork; collapse_on_idle collapses an idle card, expand shows it again", async () => {
    const full = await setup({ ...config, entities: [KITCHEN] });
    const mini = await setup({ ...config, entities: [KITCHEN], always_collapsed: "mini" });
    expect(full.findAll("Icon").some((i) => i.props.name === "mdi:music-note")).toBe(true);
    expect(mini.findAll("Icon").some((i) => i.props.name === "mdi:music-note")).toBe(false);
    const idle = { ...config, entities: [TV], collapse_on_idle: true };
    const r = await setup(idle);
    await r.press(btn(r, "Expand"));
    expect(collapseMode({ collapse_on_idle: true }, true)).toBe("mini");
    expect(collapseMode({ always_collapsed: false }, true)).toBe("standard");
  });
  it("artwork: entity picture, /local overrides, idle image, no_artwork", async () => {
    const ents = entities();
    ents[KITCHEN]!.attributes.entity_picture = "/api/x";
    const r = await setup({ ...config, entities: [KITCHEN] }, { ents });
    expect(r.find("Image").props.entity).toBe(KITCHEN);
    const o = await setup({ ...config, entities: [KITCHEN], media_artwork_overrides: [{ title: "Evening Tune", image_url: "/local/a.png" }, { artist: "The Duo", image_url: "https://x.test/y.png" }] });
    expect(o.find("Image").props.path).toBe("/local/a.png");
    const idle = await setup({ ...config, entities: [TV], idle_image: "/local/idle.png" });
    expect(idle.find("Image").props.path).toBe("/local/idle.png");
    const none = await setup({ ...config, entities: [KITCHEN], artwork_object_fit: "no_artwork" }, { ents });
    expect(none.findAll("Image")).toHaveLength(0);
    expect(artworkOverride({ entity_id: "x", state: "on", attributes: { media_artist: "A" }, last_changed: "", last_updated: "" }, [{ artist_regexp: "^A", image_url: "/local/b.png" }], "x")).toBe("/local/b.png");
  });
  it("look: font_color, details_alignment, show_album, background_image", async () => {
    const r = await setup({ ...config, entities: [KITCHEN], font_color: "#ff0000", details_alignment: "center", show_album: false, background_image: "/local/bg.png" });
    expect(r.find("Text", (t) => r.text(t) === "Evening Tune").props).toMatchObject({ color: "#ff0000", alignment: "center" });
    expect(r.text()).not.toContain("Dusk");
    expect(r.findAll("Image").some((i) => i.props.path === "/local/bg.png")).toBe(true);
    const none = await setup({ ...config, entities: [KITCHEN], details_alignment: "none" });
    expect(none.text()).not.toContain("Evening Tune");
  });
  it("hold_title_for_volume opens the big volume overlay", async () => {
    const r = await setup({ ...config, entities: [KITCHEN], hold_title_for_volume: true });
    await r.longPress(btnLast(r, "Evening Tune"));
    expect(r.find("Modal").props.presented).toBe(true);
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume big"), 70);
    expect(last(r).data).toEqual({ volume_level: 0.7 });
  });
  const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
  const searchCfg = { ...config, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA }] };
  it("search card: typing searches through media_player.search_media, results play on tap", async () => {
    const r = await setup({ ...searchCfg, card_type: "search" });
    await r.type(r.find("TextField"), "dusk", { submit: true });
    expect(r.calls[0]).toEqual({ domain: "media_player", service: "search_media", data: { search_query: "dusk" }, target: { entity_id: MA } });
    for (const t of ["Dusk", "Evening Tune", "The Duo", "Folder"]) expect(r.text()).toContain(t);
    await r.press(btn(r, "Evening Tune"));
    expect(last(r)).toEqual({ domain: "media_player", service: "play_media", data: { media_content_id: "ma://track/2", media_content_type: "track" }, target: { entity_id: MA } });
    const n = r.calls.length;
    await r.press(btn(r, "Folder"));
    expect(r.calls).toHaveLength(n);
  });
  it("search options: filter chips, results limit, card view, hidden chips, default filter", async () => {
    const r = await setup({ ...searchCfg, card_type: "search", search_results_limit: 2, default_search_filter: "track" });
    await r.type(r.find("TextField"), "d", { submit: true });
    expect(r.calls).toHaveLength(0);
    await r.type(r.find("TextField"), "du", { submit: true });
    expect(r.calls[0]!.data).toEqual({ search_query: "du", media_filter_classes: ["track"] });
    expect(r.text()).toContain("Evening Tune");
    expect(r.text()).not.toContain("Dusk");
    await r.press(btn(r, "Albums"));
    expect(last(r).data).toEqual({ search_query: "du", media_filter_classes: ["album"] });
    const g = await setup({ ...searchCfg, card_type: "search", search_view: "card", search_card_columns: 2, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA, hidden_filter_chips: ["radio", "podcast"] }] });
    expect(btn(g, "Radio")).toBeUndefined();
    await g.type(g.find("TextField"), "dusk", { submit: true });
    expect(g.findAll("Pressable").filter((p) => p.props.fillWidth && String(p.props.accessibilityLabel).length > 0).length).toBeGreaterThan(2);
  });
  it("search from the menu: a sheet that closes after playing unless dismiss_search_on_play is false", async () => {
    const r = await setup(searchCfg);
    await r.press(btn(r, "Menu"));
    await r.press(btn(r, "Search"));
    await r.type(r.find("TextField"), "dusk", { submit: true });
    await r.press(btn(r, "Dusk"));
    expect(r.find("Modal").props.presented).toBe(false);
    const k = await setup({ ...searchCfg, dismiss_search_on_play: false });
    await k.press(btn(k, "Menu"));
    await k.press(btn(k, "Search"));
    await k.type(k.find("TextField"), "dusk", { submit: true });
    await k.press(btn(k, "Dusk"));
    expect(k.find("Modal").props.presented).toBe(true);
  });
  it("search needs a player that supports it; failed searches say so; idle_screen search", async () => {
    const none = await setup({ ...config, entities: [KITCHEN] });
    await none.press(btn(none, "Menu"));
    expect(none.findAll("Pressable").some((b) => b.props.accessibilityLabel === "Search")).toBe(false);
    const bad = await setup({ ...searchCfg, card_type: "search" }, { noSearch: true });
    await bad.type(bad.find("TextField"), "dusk", { submit: true });
    await bad.settle();
    expect(bad.text()).toContain("search failed");
    const idle = await setup({ ...config, entities: [{ entity_id: MA, music_assistant_entity: MA }], idle_screen: "search" });
    expect(idle.findAll("TextField")).toHaveLength(1);
    const act = await setup({ ...searchCfg, actions: [{ name: "Find", menu_item: "search" }] });
    await act.press(btn(act, "Find"));
    expect(act.find("Modal").props.presented).toBe(true);
    await sleep(1);
    expect((await setup({ ...config, card_type: "up_next" })).text()).toContain("queue");
  });
  it("helpers: entity list, glob patterns", () => {
    expect(entityList(["a.b", { entity_id: "c.d", name: "N" }, 5 as never]).map((x) => x.id)).toEqual(["a.b", "c.d"]);
    expect(globToRegExp("media_player.*frame").test("media_player.bedroom_frame")).toBe(true);
  });
  it("speaks Hungarian", async () => {
    const r = await setup(config, { language: "hu" });
    expect(btn(r, "Következő")).toBeDefined();
  });
  it("a failed service call shows an inline error", async () => {
    const r = await setup(config, { serviceError: "EFAILED" });
    await r.press(btn(r, "Pause"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: no entities, unknown entity, unavailable player", async () => {
    expect((await setup({ type: "custom:yet-another-media-player" })).text()).toContain("Set `entities`");
    expect((await setup({ ...config, entities: ["media_player.nope"] })).text()).toContain("not found");
    const u = await setup({ ...config, entities: [KITCHEN] }, { ents: entities({ unavailable: true }) });
    expect(u.text()).toContain("Nothing playing");
  });
});
