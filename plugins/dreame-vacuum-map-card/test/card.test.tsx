import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { calibrate, calibrationPoints, inPolygon, polygonsPath, roomList, zoneOf } from "../src/map.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { CAMERA, VACUUM, calibrationPoints as points, config, dreameMap, entities, type Fake } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, JSONValue>; ents?: Record<string, unknown>; fake?: Fake | null; language?: string; width?: number; serviceError?: "EFAILED" } = {}) => {
  const r = await render(Card, {
    manifest, config: o.config ?? config, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError,
    integrations: o.fake === null ? undefined : { dreame_map: o.fake ?? dreameMap() },
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358, viewportWidth: (o.width ?? 358) + 32, viewportHeight: 844 } as never,
  });
  await r.settle();
  return r;
};
const press = (r: R, label: string) => r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === label));
const has = (r: R, label: string) => r.findAll("Pressable").some((n) => n.props.accessibilityLabel === label);
const map = (r: R) => r.find("Pressable", (n) => n.props.accessibilityLabel === "Vacuum map");
const mode = (r: R, m: string) => r.pick(r.findAll("Picker")[0]!, m);
// Display points of a vacuum point at the default width (350 × 313).
const disp = (x: number, y: number) => { const c = calibrate(points)!; const m = c.toMap({ x, y }); return [(m.x * 350) / 570 / 350, (m.y * 350) / 570 / 313] as const; };

describe("map geometry", () => {
  it("calibrates both ways, with 3 or 4 points", () => {
    const c = calibrate(points)!;
    expect(c.toMap({ x: 1000, y: 1000 })).toEqual({ x: 300, y: 240 });
    const v = c.toVacuum({ x: 300, y: 240 });
    expect(Math.round(v.x)).toBe(1000);
    expect(Math.round(v.y)).toBe(1000);
    const four = calibrate([...points, { vacuum: { x: 1000, y: 1000 }, map: { x: 300, y: 240 } }])!;
    expect(Math.round(four.toMap({ x: 500, y: 500 }).x)).toBe(270);
    expect(calibrate(points.slice(0, 2))).toBeUndefined();
    expect(calibrate([points[0]!, points[0]!, points[0]!])).toBeUndefined();
    expect(calibrationPoints(JSON.stringify(points))).toHaveLength(3);
    expect(calibrationPoints("nonsense")).toEqual([]);
  });
  it("rooms from objects, lists and Dreame's per-map lists", () => {
    expect(roomList({ 16: { name: "Hall", x0: 1, y0: 2, x1: 3, y1: 4 } })).toEqual([{ id: "16", name: "Hall", icon: undefined, x0: 1, y0: 2, x1: 3, y1: 4 }]);
    expect(roomList({ "Map 1": [{ id: 1, name: "A" }, { id: 2, name: "B" }] }).map((r) => r.id)).toEqual(["1", "2"]);
    expect(roomList([{ room_id: 5, name: "C" }])[0]!.id).toBe("5");
    expect(roomList("x")).toEqual([]);
  });
  it("polygons, zones", () => {
    const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(inPolygon({ x: 5, y: 5 }, sq)).toBe(true);
    expect(inPolygon({ x: 15, y: 5 }, sq)).toBe(false);
    expect(polygonsPath([sq])).toBe("M0 0L10 0L10 10L0 10Z");
    expect(zoneOf({ x: 10.4, y: 5 }, { x: 2, y: 9.6 })).toEqual([2, 5, 10, 10]);
  });
});

describe("dreame-vacuum-map-card", () => {
  it("shows the vacuum, the camera map sized by the calibration's image size, and full cleaning by default", async () => {
    const fake = dreameMap();
    const r = await setup({ fake });
    expect(fake.requests).toEqual([{ type: "dreame_map/calibration", entity_id: CAMERA }]);
    expect(r.text()).toContain("Dreame L10s");
    expect(r.text()).toContain("87%");
    const img = r.find("Image");
    expect(img.props).toMatchObject({ entity: CAMERA, width: 350, height: 313, contentMode: "fill", refreshSeconds: 60 });
    await press(r, "Clean all");
    expect(r.calls).toEqual([{ domain: "vacuum", service: "start", data: { entity_id: VACUUM }, target: undefined }]);
    expect(r.text()).toContain("Starting full cleaning");
  });

  it("room mode on the map: tap rooms in order, clean with repeats, suction and water", async () => {
    const r = await setup({ config: { ...config, default_mode: "room" } });
    expect(r.text()).toContain("Tap rooms");
    await r.tapAt(map(r), ...disp(3250, -750));
    await r.tapAt(map(r), ...disp(-1000, -500));
    expect(r.text()).toContain("1. Kitchen");
    expect(r.text()).toContain("2. Living Room");
    const filled = r.findAll("Path").find((p) => p.props.fill === "#2196f366")!;
    expect(String(filled.props.d).match(/Z/g)).toHaveLength(2);
    await r.pick(r.findAll("Picker").find((p) => p.props.accessibilityLabel === "Cleaning times")!, "2");
    await r.pick(r.findAll("Picker").find((p) => p.props.accessibilityLabel === "Suction")!, "3");
    await r.pick(r.findAll("Picker").find((p) => p.props.accessibilityLabel === "Water")!, "1");
    await press(r, "Clean 2 rooms");
    expect(r.calls[0]).toEqual({ domain: "dreame_vacuum", service: "vacuum_clean_segment", data: { entity_id: VACUUM, segments: [2, 1], repeats: 2, suction_level: 3, water_volume: 1 }, target: undefined });
    // A tap outside every room does nothing; tapping a selected room deselects it.
    await r.tapAt(map(r), 0.01, 0.01);
    await r.tapAt(map(r), ...disp(3250, 2500));
    await r.tapAt(map(r), ...disp(3250, 2500));
    expect(r.text()).not.toContain("1. Bathroom");
  });

  it("room list view (default_room_view: list) and the map/list switch", async () => {
    const r = await setup({ config: { ...config, default_mode: "room", default_room_view: "list" } });
    await press(r, "Bedroom");
    await press(r, "Kitchen");
    await press(r, "Clear");
    await press(r, "Bathroom");
    await press(r, "Clean 1 room");
    expect(r.calls[0]!.data).toEqual({ entity_id: VACUUM, segments: [4], repeats: 1 });
    await r.pick(r.findAll("Picker")[1]!, "map");
    expect(has(r, "Bedroom")).toBe(false);
  });

  it("nothing selected: a hint instead of a call", async () => {
    const r = await setup({ config: { ...config, default_mode: "room" } });
    await press(r, "Clean rooms");
    expect(r.calls).toHaveLength(0);
    expect(r.text()).toContain("Select at least one room first.");
    await mode(r, "zone");
    await press(r, "Clean zone");
    expect(r.text()).toContain("Draw a zone first.");
  });

  it("zone mode: drag draws zones (at most 5), tap removes one, clean sends vacuum coordinates", async () => {
    const r = await setup({ config: { ...config, default_mode: "zone" } });
    expect(map(r).props.onDragLocation).toBeDefined();
    await r.drag(map(r), [[20 / 350, 20 / 313], [60 / 350, 50 / 313], [100 / 350, 80 / 313]]);
    await press(r, "Clean 1 zone");
    const z = r.calls[0]!.data.zone as number[][];
    expect(r.calls[0]).toMatchObject({ domain: "dreame_vacuum", service: "vacuum_clean_zone", data: { entity_id: VACUUM, repeats: 1 } });
    expect(z).toHaveLength(1);
    expect(z[0]![0]).toBeCloseTo(-3457, -2);
    expect(z[0]![1]).toBeCloseTo(2827, -2);
    expect(z[0]![2]).toBeCloseTo(-1285, -2);
    expect(z[0]![3]).toBeCloseTo(4457, -2);
    // Tiny drags are ignored; a tap inside a zone removes it.
    await r.drag(map(r), [[20 / 350, 20 / 313], [22 / 350, 22 / 313]]);
    for (let i = 0; i < 2; i++) await r.drag(map(r), [[(200 + i * 60) / 350, 150 / 313], [(240 + i * 60) / 350, 200 / 313]]);
    expect(r.text()).toContain("Clean 2 zones");
    await r.tapAt(map(r), 220 / 350, 175 / 313);
    expect(r.text()).toContain("Clean 1 zone");
    for (let i = 0; i < 5; i++) await r.drag(map(r), [[(10 + i * 60) / 350, 200 / 313], [(50 + i * 60) / 350, 260 / 313]]);
    expect(r.text()).toContain("Clean 5 zones");
    expect(r.text()).toContain("At most 5 zones.");
  });

  it("while cleaning: pause, stop, dock; paused: resume; stop_and_dock", async () => {
    const r = await setup({ ents: entities({ activity: "cleaning" }) });
    expect(r.text()).toContain("Room cleaning");
    expect(r.find("Image").props.refreshSeconds).toBe(5);
    await press(r, "Pause");
    await press(r, "Stop");
    await press(r, "Dock");
    expect(r.calls.map((c) => c.service)).toEqual(["pause", "stop", "return_to_base"]);
    const p = await setup({ ents: entities({ activity: "paused" }), config: { ...config, buttons: [{ type: "stop", action: "stop_and_dock" }] } });
    await press(p, "Resume");
    await press(p, "Stop and dock");
    expect(p.calls.map((c) => c.service)).toEqual(["start", "stop", "return_to_base"]);
  });

  it("overlays: room labels (scaled), vacuum and charger markers", async () => {
    const r = await setup({ config: { ...config, map_overlays: ["room_labels", "vacuum", "charger"], room_label_scale: 0.6 } });
    expect(r.text()).toContain("Kitchen");
    expect(r.findAll("Text").find((t) => r.text(t) === "Kitchen")!.props.size).toBe(8);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:robot-vacuum" && i.props.offsetX !== undefined)).toBe(true);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:lightning-bolt")).toBe(true);
    const plain = await setup();
    expect(plain.text()).not.toContain("Kitchen");
  });

  it("room_names by id or by name, title, map_height, language", async () => {
    const r = await setup({ config: { ...config, title: "Downstairs", default_mode: "room", default_room_view: "list", room_names: { 2: "Kitchenette", Bedroom: "Guest room" }, map_height: "200px", language: "hu" } });
    expect(r.text()).toContain("Downstairs");
    expect(r.text()).toContain("Kitchenette");
    expect(r.text()).toContain("Guest room");
    expect(r.text()).toContain("Szobák");
    expect(r.find("Image").props).toMatchObject({ height: 200, width: 224 });
    const vh = await setup({ config: { ...config, map_height: "25vh" } });
    expect(vh.find("Image").props.height).toBe(211);
    const de = await setup({ config: { ...config, language: "de" }, language: "hu" });
    expect(de.text()).toContain("Clean all");
  });

  it("landscape: controls beside the map on wide cards", async () => {
    const r = await setup({ width: 900 });
    expect(r.find("Image").props.width).toBe(900 - 8 - 332);
  });

  it("errors: missing/wrong/unknown entity, no map entity, camera missing, calibration missing, profile, size, service", async () => {
    expect((await setup({ config: { type: "custom:dreame-vacuum-map-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { ...config, entity: "light.x" } })).text()).toContain("must be a vacuum");
    expect((await setup({ config: { ...config, entity: "vacuum.none" } })).text()).toContain("vacuum.none not found");
    const noMap = await setup({ config: { type: "custom:dreame-vacuum-map-card", entity: VACUUM, default_mode: "room" } });
    expect(noMap.text()).toContain("Set `map_entity`");
    expect(noMap.findAll("Image")).toHaveLength(0);
    expect(has(noMap, "Kitchen")).toBe(true); // the room list from the vacuum still works
    const cam = await setup({ ents: entities({ camera: false }) });
    expect(cam.text()).toContain("is not available");
    const cal = await setup({ fake: dreameMap({ noCalibration: true }), config: { ...config, default_mode: "room" } });
    expect(cal.text()).toContain("has no calibration");
    expect(cal.findAll("Picker")[0]!.props.options).toHaveLength(2); // no zone mode without calibration
    expect(has(cal, "Kitchen")).toBe(true);
    const prof = await setup({ fake: null });
    expect(prof.text()).toContain("isn't available to this card");
    const failed = await setup({ fake: dreameMap({ fail: true }) });
    expect(failed.text()).toContain("has no calibration");
    const size = await setup({ fake: dreameMap({ noSize: true }) });
    expect(size.text()).toContain("doesn't report its image size");
    const svc = await setup({ serviceError: "EFAILED" });
    await press(svc, "Clean all");
    expect(svc.text()).toContain("didn't accept");
    const off = await setup({ ents: entities({ unavailable: true }) });
    expect(off.text()).toContain("Unavailable");
    expect(off.find("Pressable", (n) => n.props.accessibilityLabel === "Clean all").props.disabled).toBe(true);
  });

  it("cleans up", async () => {
    const r = await setup();
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
