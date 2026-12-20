import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { artworkOverride, favoritesFor, groupVolumes, pickPlayers, replaceRe, sliderMax } from "../src/model.ts";
import { config, entities, serviceResponses } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof setup>>;
const setup = (cfg: Record<string, JSONValue> = config, o: { ents?: ReturnType<typeof entities>; language?: string; serviceError?: "EFAILED" | "EDENIED"; storage?: Record<string, JSONValue>; noQueue?: boolean } = {}) =>
  render(Card, { manifest, config: cfg, entities: o.ents ?? entities(), serviceError: o.serviceError, storage: o.storage, serviceResponses: o.noQueue ? undefined : serviceResponses, locale: { language: o.language ?? "en", uses24h: true } } as never);
const btn = (r: R, label: string) => r.findAll("Pressable").find((b) => b.props.accessibilityLabel === label)!;
const last = (r: R) => r.calls.at(-1)!;
const K = "media_player.sonos_kitchen"; const H = "media_player.sonos_hallway"; const B = "media_player.sonos_bedroom"; const L = "media_player.sonos_living_room";

describe("sonos-card", () => {
  it("discovers every media player; the playing one is selected; footer sections", async () => {
    const r = await setup();
    expect(r.text()).toContain("Legendary Song");
    expect(r.text()).toContain("Kitchen");
    for (const l of ["Player", "Groups", "Grouping", "Volumes", "Favorites"]) expect(btn(r, l)).toBeDefined();
  });
  it("player: controls call media_player services on the selected player", async () => {
    const r = await setup();
    await r.press(btn(r, "Pause"));
    expect(last(r)).toEqual({ domain: "media_player", service: "media_pause", data: {}, target: { entity_id: K } });
    await r.press(btn(r, "Next"));
    await r.press(btn(r, "Previous"));
    await r.press(btn(r, "Shuffle"));
    expect(last(r)).toMatchObject({ service: "shuffle_set", data: { shuffle: true } });
    await r.press(btn(r, "Repeat"));
    expect(last(r)).toMatchObject({ service: "repeat_set", data: { repeat: "all" } });
    expect(r.calls.map((c) => c.service)).toEqual(["media_pause", "media_next_track", "media_previous_track", "shuffle_set", "repeat_set"]);
  });
  it("volume slider and mute", async () => {
    const r = await setup();
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 45);
    expect(last(r)).toMatchObject({ service: "volume_set", data: { volume_level: 0.45 }, target: { entity_id: K } });
    await r.press(btn(r, "mute"));
    expect(last(r)).toMatchObject({ service: "volume_mute", data: { is_volume_muted: true } });
  });
  it("changeVolumeOnSlide sends while sliding; default only on release", async () => {
    const r = await setup();
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 50, { end: false });
    expect(r.calls).toHaveLength(0);
    const q = await setup({ ...config, changeVolumeOnSlide: true });
    await q.slide(q.find("Slider", (s) => s.props.accessibilityLabel === "volume"), 50, { end: false });
    expect(q.calls).toHaveLength(1);
  });
  it("player options: hide flags, step buttons, fast forward, stop instead of pause, source, playlist", async () => {
    const r = await setup({ ...config, player: { hideControlShuffleButton: true, hideControlRepeatButton: true, hideControlPrevTrackButton: true, hideControlNextTrackButton: true, showFastForwardAndRewindButtons: true, fastForwardAndRewindStepSizeSeconds: 60, stopInsteadOfPause: true, showVolumeUpAndDownButtons: true, showSource: true, hideVolumePercentage: true, hideControlPowerButton: true } });
    expect(btn(r, "Shuffle")).toBeUndefined();
    expect(btn(r, "Next")).toBeUndefined();
    await r.press(btn(r, "Fast forward"));
    expect(last(r)).toMatchObject({ service: "media_seek", data: { seek_position: 102 } });
    await r.press(btn(r, "Stop"));
    expect(last(r).service).toBe("media_stop");
    await r.press(btn(r, "Volume up"));
    expect(last(r).service).toBe("volume_up");
    expect(r.text()).toContain("Legendary");
    expect(r.text()).toContain("Morning");
    const h = await setup({ ...config, player: { hideHeader: true, hideControls: true, hideVolume: true, artwork: { hide: true } } });
    expect(h.text()).not.toContain("Legendary Song");
    expect(h.findAll("Slider")).toHaveLength(1);
  });
  it("progress: elapsed time and seek on release", async () => {
    const r = await setup();
    const p = r.find("Slider", (s) => s.props.accessibilityLabel === "progress");
    expect(p.props.max).toBe(215);
    await r.slide(p, 100);
    expect(last(r)).toMatchObject({ service: "media_seek", data: { seek_position: 100 } });
  });
  it("artwork overrides and fallback use /local images only", async () => {
    const art = { overrides: [{ mediaTitleEquals: "Legendary Song", imageUrl: "/local/art.png" }, { mediaArtistRegexp: "^The", imageUrl: "https://x.test/a.png" }, { ifMissing: true, imageUrl: "/local/none.png" }], borderRadius: 10 };
    const r = await setup({ ...config, player: { artwork: art } });
    expect(r.find("Image").props).toMatchObject({ path: "/local/art.png", cornerRadius: 10 });
    expect(artworkOverride({ entity_id: "x", state: "on", attributes: { media_artist: "The Band" }, last_changed: "", last_updated: "" }, art.overrides)).toBeUndefined();
    expect(replaceRe("Kitchen PLAYER", " PLAYER", "")).toBe("Kitchen");
    expect(replaceRe("x", "(", "")).toBe("x");
  });
  it("entity pictures show for players that have one", async () => {
    const ents = entities();
    ents["media_player.sonos_kitchen"]!.attributes.entity_picture = "/api/media_player_proxy/x";
    const r = await setup(config, { ents });
    expect(r.find("Image").props.entity).toBe(K);
  });
  it("entities list, exclusion and entityId", async () => {
    const r = await setup({ ...config, entities: [B, L], sections: ["groups"] });
    expect(r.text()).toContain("Bedroom");
    expect(r.text()).not.toContain("Kitchen");
    const ex = await setup({ ...config, entities: [B, L], excludeItemsInEntitiesList: true, sections: ["groups"] });
    expect(ex.text()).toContain("Kitchen + Hallway");
    expect(ex.text()).not.toContain("Bedroom");
    const forced = await setup({ ...config, entityId: B });
    expect(forced.text()).toContain("Quiet Tune");
    expect(pickPlayers(["a", "b"], { entities: ["a"], excludeItemsInEntitiesList: true })).toEqual(["b"]);
  });
  it("selection is remembered in storage unless doNotRememberSelectedPlayer", async () => {
    const r = await setup({ ...config, sections: ["groups"] });
    await r.press(btn(r, "Bedroom"));
    expect(JSON.stringify(r.storage)).toContain(B);
    const q = await setup({ ...config, doNotRememberSelectedPlayer: true, sections: ["groups"] });
    await q.press(btn(q, "Bedroom"));
    expect(JSON.stringify(q.storage)).not.toContain(B);
    const s = await setup({ ...config, sections: ["player"] }, { storage: { selected: B } });
    expect(s.text()).toContain("Quiet Tune");
  });
  it("groups: leaders with members, current track, compact, hideCurrentTrack", async () => {
    const r = await setup({ ...config, sections: ["groups"], groups: { title: "Rooms", compact: true } });
    expect(r.text()).toContain("Rooms");
    expect(r.text()).toContain("Kitchen + Hallway");
    expect(r.text()).toContain("Quiet Tune");
    const h = await setup({ ...config, sections: ["groups"], groups: { hideCurrentTrack: true } });
    expect(h.text()).not.toContain("Quiet Tune");
  });
  it("grouping: tick speakers and apply joins them; unticking unjoins", async () => {
    const r = await setup({ ...config, sections: ["grouping"] });
    await r.press(btn(r, "Bedroom"));
    expect(r.calls).toHaveLength(0);
    await r.press(btn(r, "Apply"));
    expect(r.calls).toEqual([{ domain: "media_player", service: "join", data: { group_members: [B] }, target: { entity_id: K } }]);
    const u = await setup({ ...config, sections: ["grouping"] });
    await u.press(btn(u, "Hallway"));
    await u.press(btn(u, "Apply"));
    expect(last(u)).toEqual({ domain: "media_player", service: "unjoin", data: {}, target: { entity_id: H } });
  });
  it("grouping: skipApplyButton, join all, ungroup all, main speaker can't be unticked", async () => {
    const r = await setup({ ...config, sections: ["grouping"], grouping: { skipApplyButton: true } });
    await r.press(btn(r, "Bedroom"));
    expect(last(r)).toMatchObject({ service: "join", data: { group_members: [B] } });
    await r.press(btn(r, "Kitchen"));
    expect(r.calls).toHaveLength(1);
    const a = await setup({ ...config, sections: ["grouping"], grouping: { skipApplyButton: true } });
    await a.press(btn(a, "Group all"));
    expect(last(a)).toMatchObject({ service: "join", data: { group_members: [B, L] } });
    const n = await setup({ ...config, sections: ["grouping"], grouping: { skipApplyButton: true, hideVolumes: true } });
    await n.press(btn(n, "Ungroup all"));
    expect(last(n)).toMatchObject({ service: "unjoin", target: { entity_id: H } });
    const hid = await setup({ ...config, sections: ["grouping"], grouping: { hideUngroupAllButtons: true } });
    expect(btn(hid, "Group all")).toBeUndefined();
  });
  it("predefinedGroups: join, volumes, unmute and media", async () => {
    const cfg = { ...config, sections: ["grouping"], predefinedGroups: [{ name: "Inside", volume: 15, unmuteWhenGrouped: true, media: "Legendary", entities: [B, { player: L, volume: 5 }] }, { name: "Rest", excludeItemsInEntitiesList: true, entities: [K] }] };
    const r = await setup(cfg);
    await r.press(btn(r, "Inside"));
    expect(r.calls.map((c) => `${c.service}:${(c.target as { entity_id: string }).entity_id}`)).toEqual([`join:${B}`, `volume_set:${B}`, `volume_mute:${B}`, `volume_set:${L}`, `volume_mute:${L}`, `select_source:${B}`]);
    expect(r.calls[1]!.data).toEqual({ volume_level: 0.15 });
    expect(r.calls[3]!.data).toEqual({ volume_level: 0.05 });
    await r.press(btn(r, "Rest"));
    expect(last(r)).toMatchObject({ service: "join", data: { group_members: [H, L] }, target: { entity_id: B } });
  });
  it("volumes: all slider, members, mute state, relative adjust, ignore list", async () => {
    const r = await setup({ ...config, sections: ["volumes"], volumes: { title: "Levels", labelForAllSlider: "Everything" }, entitiesToIgnoreVolumeLevelFor: [H] });
    expect(r.text()).toContain("Everything");
    expect(r.text()).toContain("Levels");
    expect(r.findAll("Slider")).toHaveLength(2);
    await r.slide(r.find("Slider", (s) => s.props.accessibilityLabel === "volume all"), 50);
    expect(r.calls.map((c) => c.data.volume_level)).toEqual([0.5]);
    const rel = await setup({ ...config, sections: ["volumes"], adjustVolumeRelativeToMainPlayer: true });
    await rel.slide(rel.find("Slider", (s) => s.props.accessibilityLabel === "volume all"), 50);
    expect(rel.calls.map((c) => c.data.volume_level)).toEqual([0.5, 0.4]);
    expect(groupVolumes([{ id: "a", volume: 10 }], 20, 40, true)).toEqual([{ id: "a", volume: 30 }]);
    await rel.press(btn(rel, "mute all"));
    expect(rel.calls.at(-1)).toMatchObject({ service: "volume_mute", data: { is_volume_muted: true } });
  });
  it("dynamic volume slider", async () => {
    expect(sliderMax({ dynamicVolumeSlider: true, dynamicVolumeSliderMax: 40, dynamicVolumeSliderThreshold: 30 }, 10)).toBe(40);
    expect(sliderMax({ dynamicVolumeSlider: true }, 50)).toBe(100);
    expect(sliderMax({}, 5)).toBe(100);
    const r = await setup({ ...config, dynamicVolumeSlider: true, dynamicVolumeSliderThreshold: 40 });
    expect(r.find("Slider", (s) => s.props.accessibilityLabel === "volume").props.max).toBe(30);
  });
  it("favorites from the player's sources; custom favorites, exclude, topItems, numberToShow", async () => {
    const r = await setup({ ...config, sections: ["media browser"] });
    expect(r.text()).toContain("Country Rocks");
    await r.press(btn(r, "Morning Jazz"));
    expect(last(r)).toEqual({ domain: "media_player", service: "select_source", data: { source: "Morning Jazz" }, target: { entity_id: K } });
    const mb = { favorites: { title: "My favs", customFavorites: { all: [{ title: "BBC", media_content_id: "x-rincon-mp3radio://bbc", media_content_type: "music", thumbnail: "/local/bbc.png" }] }, exclude: ["tv"], topItems: ["Morning Jazz"], numberToShow: 4 }, itemsPerRow: 1 };
    const c = await setup({ ...config, sections: ["media browser"], mediaBrowser: mb });
    expect(c.text()).toContain("My favs");
    expect(c.text()).not.toContain("TV");
    await c.press(btn(c, "BBC"));
    expect(last(c)).toMatchObject({ service: "play_media", data: { media_content_id: "x-rincon-mp3radio://bbc", media_content_type: "music" } });
    expect(c.find("Image").props.path).toBe("/local/bbc.png");
    expect(favoritesFor(K, ["a", "b", "c"], { topItems: ["c"] }).map((f) => f.title)).toEqual(["c", "a", "b"]);
    const none = await setup({ ...config, entityId: L, sections: ["media browser"] });
    expect(none.text()).toContain("no favorites");
  });
  it("sections, startSection, sectionButtonIcons and unsupported sections", async () => {
    const r = await setup({ ...config, sections: ["groups", "player", "queue"], startSection: "groups", sectionButtonIcons: { groups: "mdi:multicast" } });
    expect(r.text()).toContain("Kitchen + Hallway");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:multicast")).toBe(true);
    await r.press(btn(r, "Queue"));
    expect(r.text()).toContain("Second Song");
    const sr = await setup({ ...config, sections: ["player", "search"] });
    await sr.press(btn(sr, "Search"));
    expect(sr.text()).toContain("service response");
    const single = await setup({ ...config, sections: ["player"] });
    expect(single.findAll("Pressable").some((b) => b.props.accessibilityLabel === "Groups")).toBe(false);
  });
  it("queue: lists the Sonos queue, marks the current song, plays and removes items", async () => {
    const r = await setup({ ...config, sections: ["queue"], queue: { title: "Songs" } });
    await r.settle();
    expect(r.text()).toContain("Songs · Kitchen");
    for (const t of ["Legendary Song", "Second Song", "Third Song"]) expect(r.text()).toContain(t);
    expect(r.calls.at(0)).toMatchObject({ domain: "sonos", service: "get_queue", target: { entity_id: K } });
    await r.press(btn(r, "Third Song"));
    expect(last(r)).toEqual({ domain: "sonos", service: "play_queue", data: { queue_position: 2 }, target: { entity_id: K } });
    expect(r.findAll("Pressable").some((b) => b.props.accessibilityLabel === "Remove Legendary Song")).toBe(false);
    await r.press(btn(r, "Remove Second Song"));
    expect(r.calls.find((c) => c.service === "remove_from_queue")).toEqual({ domain: "sonos", service: "remove_from_queue", data: { queue_position: 1 }, target: { entity_id: K } });
  });
  it("queue options: hidden player name, controls and delete buttons, one-line rows, colours; empty and failing queues", async () => {
    const r = await setup({ ...config, sections: ["queue"], queue: { hideActivePlayerName: true, showItemControls: false, twoLineItems: false, itemBackgroundColor: "#112233", selectedItemTextColor: "red" } });
    await r.settle();
    expect(r.text()).not.toContain("Kitchen");
    expect(r.text()).not.toContain("The Band");
    expect(r.findAll("Pressable").some((b) => String(b.props.accessibilityLabel).startsWith("Remove"))).toBe(false);
    expect(r.findAll("HStack").some((h) => h.props.background === "#112233")).toBe(true);
    const bad = await setup({ ...config, sections: ["queue"] }, { noQueue: true });
    await bad.settle();
    expect(bad.text()).toContain("could not be read");
  });
  it("transport row shrinks so eight buttons fit 358 pt", async () => {
    const r = await setup({ ...config, player: { showFastForwardAndRewindButtons: true, controlsLargeIcons: true } });
    const widths = r.findAll("Pressable").filter((b) => ["Shuffle", "Previous", "Rewind", "Pause", "Fast forward", "Next", "Repeat", "Power"].includes(String(b.props.accessibilityLabel))).map((b) => b.props.width as number);
    expect(widths).toHaveLength(8);
    expect(widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(310);
  });
  it("title, entityName and name regex", async () => {
    const r = await setup({ ...config, title: "Home audio", entityNameRegexToReplace: "^Kitchen$", entityNameReplacement: "Cooking" });
    expect(r.text()).toContain("Home audio");
    expect(r.text()).toContain("Cooking");
    const n = await setup({ ...config, entityName: "Speaker" });
    expect(n.text()).toContain("Speaker");
  });
  it("mediaTitleRegexToReplace", async () => {
    const r = await setup({ ...config, mediaTitleRegexToReplace: " Song", mediaTitleReplacement: " tune" });
    expect(r.text()).toContain("Legendary tune");
  });
  it("speaks Hungarian", async () => {
    const r = await setup(config, { language: "hu" });
    expect(btn(r, "Csoportok")).toBeDefined();
  });
  it("a failed call shows an inline error", async () => {
    const r = await setup(config, { serviceError: "EFAILED" });
    await r.press(btn(r, "Pause"));
    await r.settle();
    expect(r.text()).toContain("The action failed.");
  });
  it("errors: no players, unknown entityId, unavailable player", async () => {
    const none = await render(Card, { manifest, config, entities: { "light.x": "on" }, locale: { language: "en", uses24h: true } } as never);
    expect(none.text()).toContain("No media players");
    const missing = await setup({ ...config, entities: ["media_player.nope"], entityId: "media_player.nope" });
    expect(missing.text()).toContain("not found");
    const u = await setup(config, { ents: entities({ unavailable: true }) });
    expect(u.text()).not.toContain("Legendary Song");
    expect(u.text()).toContain("Bedroom");
  });
});
