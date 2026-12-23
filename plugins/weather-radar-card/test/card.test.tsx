import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import { entityIcon, type HassEntity, type JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { center, colour, dataSource, frameCount, mapHeight, mapStyle, markers, presets } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { config, entities } from "./fixtures.ts";

const ents = entities({ away: true }) as Record<string, HassEntity>;
const entity = (id: string) => ents[id] && ({ ...ents[id], entity_id: id } as HassEntity);
const setup = async (cfg: Record<string, JSONValue> = config, o: { language?: string; perms?: object } = {}) => {
  const r = await render(Card, {
    manifest: o.perms ? { permissions: o.perms } as never : manifest, config: cfg as never, entities: entities({ away: true }) as never,
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: 358, viewportWidth: 390, viewportHeight: 844 } as never,
  });
  await r.settle();
  return r;
};
const map = (r: Awaited<ReturnType<typeof setup>>) => r.find("RadarMap").props;

describe("model", () => {
  it("data sources, frames, styles, heights, colours", () => {
    expect(dataSource(undefined)).toEqual({ scheme: "universalBlue" });
    expect(dataSource("RainViewer-DarkSky")).toEqual({ scheme: "darkSky" });
    expect(dataSource("DWD")).toEqual({ scheme: "universalBlue", unsupported: "DWD" });
    expect([frameCount({}), frameCount({ past_minutes: 120 }), frameCount({ past_minutes: 600 }), frameCount({ frame_count: 3 })]).toEqual([7, 13, 13, 3]);
    expect([mapStyle({}), mapStyle({ map_style: "GreyDark" }), mapStyle({ map_style: "Satellite" }), mapStyle({ map_style: "OSM", theme_mode: "dark" })]).toEqual(["auto", "dark", "hybrid", "dark"]);
    expect([mapHeight({}, 358, 800), mapHeight({ height: "50vh" }, 358, 800), mapHeight({ square_map: true }, 358, 800), mapHeight({ height: 250 }, 358, 800)]).toEqual([400, 400, 358, 250]);
    expect([colour("red"), colour("#f80"), colour("nope")]).toEqual(["#f44336", "#ff8800", undefined]);
  });
  it("markers: default home, zone.home stays with the app, entities and tracking", () => {
    expect(markers({}, entity, entityIcon)).toEqual({ home: true, list: [], track: undefined });
    expect(markers({ markers: [] }, entity, entityIcon).home).toBe(false);
    const m = markers({ markers: [{ entity: "zone.home" }, { entity: "person.anna", track: "entity" }, { entity: "device_tracker.van", icon: "mdi:car", color: "orange", name: "Our van" }, { entity: "device_tracker.lost" }, { latitude: 99, longitude: 0 }] }, entity, entityIcon);
    expect(m.home).toBe(true);
    expect(m.list).toEqual([
      { latitude: 47.3, longitude: 19.2, icon: "mdi:account", label: "Anna" },
      { latitude: 46.25, longitude: 20.15, icon: "mdi:car", color: "#ff9800", label: "Our van" },
    ]);
    expect(m.track).toEqual({ latitude: 47.3, longitude: 19.2 });
    expect(markers({ show_marker: true, marker_latitude: 1, marker_longitude: 2 }, entity, entityIcon).list).toEqual([{ latitude: 1, longitude: 2, icon: "mdi:map-marker" }]);
  });
  it("centre from numbers or entities, presets", () => {
    expect(center({}, entity)).toBeUndefined();
    expect(center({ center_latitude: "47.5", center_longitude: 19 }, entity)).toEqual({ latitude: 47.5, longitude: 19 });
    expect(center({ center_latitude: "zone.office", center_longitude: "zone.office" }, entity)).toEqual({ latitude: 47.51, longitude: 19.08 });
    expect(center({ center_latitude: "zone.home", center_longitude: "zone.home" }, entity)).toBeUndefined();
    expect(presets({ presets: [{ name: "A", latitude: 1, longitude: 2, zoom: 8 }, { latitude: "x" }] })).toEqual([{ name: "A", latitude: 1, longitude: 2, zoom: 8 }]);
  });
});

describe("card", () => {
  it("defaults: home-centred RainViewer map with a timeline and a colour bar", async () => {
    const r = await setup();
    expect(map(r)).toMatchObject({ zoom: 7, mapStyle: "auto", colorScheme: "universalBlue", frames: 7, frameMs: 500, restartMs: 1000, radarOpacity: 1, interactive: true, scroll: true, homeMarker: true, showProgress: true, height: 400 });
    expect(map(r).latitude).toBeUndefined();
    expect(r.text()).toContain("Light");
  });
  it("options map to the RadarMap", async () => {
    const r = await setup({ ...config, card_title: "Radar", zoom_level: 12, static_map: true, disable_scroll: true, show_playback: true, show_zoom: true, show_range: true, start_paused: true, center_latitude: 40, center_longitude: -3, show_color_bar: false });
    expect(map(r)).toMatchObject({ zoom: 10, interactive: false, scroll: false, showPlayback: true, showZoom: true, showRange: true, startPaused: true, latitude: 40, longitude: -3 });
    expect(r.text()).toContain("Radar");
    expect(r.text()).not.toContain("Heavy");
  });
  it("presets move the map; Default goes back", async () => {
    const r = await setup({ ...config, presets: [{ name: "Balaton", latitude: 46.85, longitude: 17.7, zoom: 9 }] });
    expect(map(r).showRecenter).toBe(true);
    await r.press(r.find("Button", (n) => n.children.some((c) => c.props.value === "Balaton")));
    expect(map(r)).toMatchObject({ latitude: 46.85, longitude: 17.7, zoom: 9 });
    await r.press(r.find("Button", (n) => n.children.some((c) => c.props.value === "Default")));
    expect(map(r).latitude).toBeUndefined();
  });
  it("unsupported sources and overlays are named; Hungarian", async () => {
    expect((await setup({ ...config, data_source: "NOAA", show_wildfires: true })).text()).toContain("NOAA radar isn't available in the app; showing RainViewer. Not shown in the app: show_wildfires.".split(". ")[0]);
    expect((await setup({ ...config }, { language: "hu" })).text()).toContain("Gyenge");
  });
  it("needs the weatherRadar permission", async () => {
    await expect(setup(config, { perms: { entities: { fromConfig: true } } })).rejects.toThrow(/weatherRadar/);
  });
  it("every story renders", async () => {
    for (const st of stories) {
      const r = await renderStory(Card, st, { manifest });
      expect(r.findAll("RadarMap"), st.name).toHaveLength(1);
    }
  });
});
