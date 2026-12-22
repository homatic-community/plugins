import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { buildCall, conditionsMet, fill, mergeById, resolveModes, selectionValue, tileValue, type Mode } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { CAMERA, VACUUM, calibrationPoints, config, entities, pointsMode, roomsMode, tapOf, xiaomiMap, zonesMode, type Fake } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, JSONValue>; ents?: Record<string, unknown>; fake?: Fake | null; language?: string; serviceError?: "EFAILED" } = {}) => {
  const r = await render(Card, {
    manifest, config: (o.config ?? config) as never, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError,
    integrations: o.fake === null ? undefined : { xiaomi_map: o.fake ?? xiaomiMap() },
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: 358 } as never,
  });
  await r.settle();
  return r;
};
const by = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const press = (r: R, label: string) => r.press(by(r, label));
const has = (r: R, label: string) => r.findAll("Pressable").some((n) => n.props.accessibilityLabel === label);
const map = (r: R) => by(r, "Vacuum map");
const start = (r: R) => r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel) === "Start"));

describe("model", () => {
  const ctx = (m: Record<string, unknown>) => resolveModes({ map_modes: [m] }, [])[0]!;
  it("platform templates, defaults and unsupported ones", () => {
    expect(resolveModes({}, []).map((m) => m.template)).toEqual(["vacuum_clean_zone", "vacuum_goto"]);
    expect(resolveModes({ vacuum_platform: "Tasshack/dreame-vacuum" }, []).map((m) => [m.template, !!m.error])).toEqual([["vacuum_clean_zone", false], ["vacuum_clean_point", true], ["vacuum_goto", false]]);
    expect(resolveModes({ vacuum_platform: "Hypfer/Valetudo" }, []).length).toBe(0);
    expect(ctx({ template: "vacuum_follow_path" }).error).toContain("script.vacuum_follow_path");
    expect(resolveModes({ vacuum_platform: "humbertogontijo/homeassistant-roborock", map_modes: [{ template: "vacuum_goto" }] }, [])[0]!.error).toContain("roborock.vacuum_goto");
    expect(ctx({ template: "vacuum_clean_segment" }).error).toContain("predefined_selections");
    expect(resolveModes({ map_modes: [{ template: "vacuum_clean_segment" }] }, [{ id: "16", name: "Hall", x0: 1, y0: 2, x1: 3, y1: 4 }])[0]!.predefined).toHaveLength(1);
    expect(ctx({ name: "X", icon: "mdi:x", selection_type: "MANUAL_POINT", service_call_schema: { service: "a.b", evaluate_data_as_template: true } }).error).toContain("templates");
    expect(ctx({ name: "X", icon: "mdi:x", selection_type: "NOPE", service_call_schema: { service: "a.b" } }).error).toContain("selection_type");
  });
  it("selections with repeats types and rounding", () => {
    const zone = ctx({ template: "vacuum_clean_zone" });
    const z = { zones: [[1.4, 2.6, 3, 4]], points: [], picked: [] };
    expect(selectionValue(zone, z, 2).selection).toEqual([[1, 3, 3, 4]]);
    expect(selectionValue({ ...zone, repeatsType: "INTERNAL" }, z, 2).selection).toEqual([[1, 3, 3, 4, 2]]);
    const seg = ctx(roomsMode);
    expect(selectionValue(seg, { zones: [], points: [], picked: [1, 0] }, 2).selection).toEqual([17, 16, 17, 16]);
    const raw = ctx({ ...roomsMode, coordinates_rounding: false });
    expect(selectionValue({ ...raw, selection: "MANUAL_PATH" }, { zones: [], points: [{ x: 1.23456, y: 2 }], picked: [] }, 1).selection).toEqual([[1.235, 2]]);
  });
  it("service data placeholders, variables and jsonify", () => {
    const vars = { entity_id: "vacuum.x", selection: [[1, 2]] as JSONValue, repeats: 2, n: 5 };
    expect(fill({ a: "[[entity_id]]", b: "[[selection]]", c: "zone [[repeats]]x", d: "[[missing]]", e: "[1, [[n]]]|[[jsonify]]" }, vars))
      .toEqual({ a: "vacuum.x", b: [[1, 2]], c: "zone 2x", d: "[[missing]]", e: [1, 5] });
    const custom = ctx({ name: "Send", icon: "mdi:send", selection_type: "MANUAL_RECTANGLE", repeats_type: "INTERNAL", max_repeats: 3, variables: { cmd: "app_zoned_clean" }, service_call_schema: { service: "vacuum.send_command", service_data: { command: "[[cmd]]", params: "[[selection]]", size: "[[selection_size]]", text: "[[selection_unwrapped]]" }, target: { entity_id: "[[entity_id]]" } } });
    expect(buildCall(custom, { zones: [[1, 2, 3, 4]], points: [], picked: [] }, 2, "vacuum.x", {})).toEqual({
      domain: "vacuum", service: "send_command", data: { command: "app_zoned_clean", params: [[1, 2, 3, 4, 2]], size: 1, text: "[1,2,3,4,2]" }, target: { entity_id: "vacuum.x" },
    });
  });
  it("conditions, merging and tile values", () => {
    const st = (id: string) => (id === "vacuum.x" ? { entity_id: id, state: "docked", attributes: { fan: "max" }, last_changed: "", last_updated: "" } : undefined);
    expect(conditionsMet([{ entity: "vacuum.x", value: "docked" }, { entity: "vacuum.x", attribute: "fan", value_not: "min" }], st, {})).toBe(true);
    expect(conditionsMet([{ internal_variable: "v", value: "1" }], st, { v: 2 })).toBe(false);
    expect(conditionsMet([{ entity: "sensor.none", value: "on" }], st, {})).toBe(false);
    const gen = [{ id: "a", order: 0, n: 1 }, { id: "b", order: 1, n: 2 }];
    expect(mergeById(gen, [], false).map((x) => x.id)).toEqual(["a", "b"]);
    expect(mergeById(gen, [{ id: "c", order: -1, n: 3 }], false).map((x) => x.id)).toEqual(["c"]);
    expect(mergeById(gen, [{ id: "c", order: -1, n: 3 }], true).map((x) => x.id)).toEqual(["c", "a", "b"]);
    expect(mergeById(gen, [{ id: "a", order: 5, n: 9, replace: true }, { id: "b", order: 0, n: 0, replace: true, remove: true }], true)).toEqual([{ id: "a", order: 5, n: 9, replace: true }]);
    expect(tileValue({ entity: "vacuum.x", attribute: "fan", order: 0, translations: { max: "Turbo" } }, st, {})).toBe("Turbo");
    expect(tileValue({ internal: "v", multiplier: 0.5, precision: 1, unit: "h", order: 0 }, st, { v: 3 })).toBe("1.5 h");
  });
});

describe("xiaomi-vacuum-map-card", () => {
  it("default modes (zone, pin & go), map sized from the calibration, icons and tiles", async () => {
    const fake = xiaomiMap();
    const r = await setup({ fake });
    expect(fake.requests).toEqual([{ type: "xiaomi_map/calibration", entity_id: CAMERA }]);
    expect(r.find("Image").props).toMatchObject({ entity: CAMERA, width: 350, height: 292, refreshSeconds: 30 });
    expect(has(r, "Zone cleanup")).toBe(true);
    expect(has(r, "Pin & Go")).toBe(true);
    for (const l of ["Start cleaning", "Return to base", "Clean spot", "Locate"]) expect(has(r, l)).toBe(true);
    expect(has(r, "Pause")).toBe(false);
    for (const t of ["Charging", "92 %", "Standard", "Filter left", "120 h", "312"]) expect(r.text()).toContain(t);
    await press(r, "Locate");
    expect(r.calls).toEqual([{ domain: "vacuum", service: "locate", data: { entity_id: VACUUM }, target: undefined }]);
    await r.pick(r.find("Picker", (p) => p.props.accessibilityLabel === "Fan speed"), "Turbo");
    expect(r.calls[1]).toMatchObject({ service: "set_fan_speed", data: { entity_id: VACUUM, fan_speed: "Turbo" } });
  });

  it("zone cleanup: drag a zone, repeats, start with xiaomi_miio.vacuum_clean_zone", async () => {
    const r = await setup();
    expect(map(r).props.onDragLocation).toBeDefined();
    const a = tapOf(22000, 29000), b = tapOf(24000, 27000);
    await r.drag(map(r), [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]);
    await press(r, "×1");
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[0]).toEqual({ domain: "xiaomi_miio", service: "vacuum_clean_zone", data: { zone: [[22000, 27000, 24000, 29000]], repeats: 2, entity_id: VACUUM }, target: undefined });
    expect(r.text()).toContain("Sent to the vacuum.");
    expect(r.findAll("Path").some((p) => p.props.fill === "#2196f340")).toBe(false); // cleared on start
  });

  it("pin & go: a tap sets the point; xiaomi_miio.vacuum_goto with rounded coordinates", async () => {
    const r = await setup();
    await press(r, "Pin & Go");
    expect(map(r).props.onDragLocation).toBeUndefined();
    await r.tapAt(map(r), ...tapOf(27000, 23000));
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[0]).toEqual({ domain: "xiaomi_miio", service: "vacuum_goto", data: { x_coord: 27000, y_coord: 23000, entity_id: VACUUM }, target: undefined });
  });

  it("rooms: tap outlines (and icons) to pick, segments repeated (REPEAT), run_immediately", async () => {
    const r = await setup({ config: { ...config, map_modes: [roomsMode] } });
    expect(r.text()).toContain("Living room");
    await r.tapAt(map(r), ...tapOf(28250, 23000));
    await r.tapAt(map(r), ...tapOf(23500, 24500));
    await press(r, "×1");
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (2)")));
    expect(r.calls[0]).toMatchObject({ domain: "xiaomi_miio", service: "vacuum_clean_segment", data: { segments: [17, 16, 17, 16], entity_id: VACUUM } });
    const now = await setup({ config: { ...config, map_modes: [{ ...roomsMode, run_immediately: true, max_selections: 1 }] } });
    await now.tapAt(map(now), ...tapOf(23500, 28500));
    expect(now.calls[0]!.data.segments).toEqual([18]);
  });

  it("rooms from the camera when the mode lists none; default_state", async () => {
    const r = await setup({ config: { ...config, map_modes: [{ template: "vacuum_clean_segment" }] } });
    expect(r.text()).toContain("Kitchen");
    await r.tapAt(map(r), ...tapOf(28000, 28000));
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[0]!.data.segments).toEqual([19]);
    const def = await setup({ config: { ...config, map_modes: [{ ...roomsMode, predefined_selections: roomsMode.predefined_selections.map((p, i) => ({ ...p, default_state: i === 2 ? "selected" : "unselected" })) }] } });
    expect(has(def, "Start (1)")).toBe(true);
  });

  it("predefined zones and points; max_selections", async () => {
    const r = await setup({ config: { ...config, map_modes: [zonesMode, pointsMode] } });
    await r.tapAt(map(r), ...tapOf(22000, 27800));
    await r.tapAt(map(r), ...tapOf(27100, 23100));
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[0]!.data.zone).toEqual([[21200, 27200, 23000, 28500], [23200, 27200, 25800, 28000], [26200, 22200, 28000, 24000]]);
    await press(r, "Points");
    await r.tapAt(map(r), ...tapOf(29500, 29000));
    await r.tapAt(map(r), ...tapOf(22000, 22800)); // single selection: replaces
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[1]!.data).toEqual({ x_coord: 22000, y_coord: 22800, entity_id: VACUUM });
  });

  it("custom map mode with its own service (servicesFromConfig), variables and a manual path", async () => {
    const cfg = { ...config, map_modes: [{ name: "Path", icon: "mdi:map-marker-path", selection_type: "MANUAL_PATH", variables: { mode: "individual" }, service_call_schema: { service: "script.vacuum_follow_path", service_data: { path: "[[selection]]", mode: "[[mode]]", entity_id: "[[entity_id]]" } } }] };
    const r = await setup({ config: cfg });
    await r.tapAt(map(r), ...tapOf(22000, 23000));
    await r.tapAt(map(r), ...tapOf(25000, 23000));
    await r.tapAt(map(r), ...tapOf(25000, 26000));
    expect(r.findAll("Path").some((p) => p.props.lineJoin === "round")).toBe(true);
    await r.press(r.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(r.calls[0]).toEqual({ domain: "script", service: "vacuum_follow_path", data: { path: [[22000, 23000], [25000, 23000], [25000, 26000]], mode: "individual", entity_id: VACUUM }, target: undefined });
  });

  it("Dreame and Roborock (humbertogontijo) platforms use their own services", async () => {
    const d = await setup({ config: { ...config, vacuum_platform: "Tasshack/dreame-vacuum" } });
    expect(d.text()).toContain("Clean point: not available");
    await press(d, "Pin & Go");
    await d.tapAt(map(d), ...tapOf(27000, 23000));
    await d.press(d.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(d.calls[0]).toMatchObject({ domain: "dreame_vacuum", service: "vacuum_goto", data: { x: 27000, y: 23000 } });
    const rr = await setup({ config: { ...config, vacuum_platform: "humbertogontijo/homeassistant-roborock", map_modes: [roomsMode, { template: "vacuum_clean_zone" }] } });
    expect(rr.text()).toContain("roborock.vacuum_clean_zone");
    await rr.tapAt(map(rr), ...tapOf(23500, 24500));
    await rr.press(rr.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(rr.calls[0]).toMatchObject({ domain: "roborock", service: "vacuum_clean_segment", data: { segments: [16], repeats: 1, entity_id: VACUUM } });
  });

  it("calibration from config points, an entity attribute, identity; /local/ image with image_size", async () => {
    const pts = await setup({ config: { ...config, calibration_source: { calibration_points: calibrationPoints }, map_modes: [{ template: "vacuum_goto" }] }, fake: xiaomiMap({ noCalibration: true }) });
    await pts.tapAt(map(pts), ...tapOf(27000, 23000));
    await pts.press(pts.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(pts.calls[0]!.data).toMatchObject({ x_coord: 27000, y_coord: 23000 });
    const ent = await setup({ config: { ...config, calibration_source: { entity: "sensor.map_calibration", attribute: "points" }, map_modes: [{ template: "vacuum_goto" }] }, fake: xiaomiMap({ noCalibration: true }), ents: entities({ extra: { "sensor.map_calibration": { state: "ok", attributes: { points: JSON.stringify(calibrationPoints) } } } }) });
    expect(ent.text()).not.toContain("no calibration");
    const img = await setup({ config: { ...config, map_source: { image: "/local/vacuum/map.png", image_size: [600, 500] }, calibration_source: { identity: true }, map_modes: [{ template: "vacuum_goto" }] }, fake: null });
    expect(img.find("Image").props).toMatchObject({ path: "/local/vacuum/map.png", height: 292 });
    await img.tapAt(map(img), 0.5, 0.5);
    await img.press(img.find("Pressable", (n) => String(n.props.accessibilityLabel).startsWith("Start (")));
    expect(img.calls[0]!.data).toMatchObject({ x_coord: 300, y_coord: 250 });
  });

  it("presets: switch, conditions, activate (on switch), internal variables", async () => {
    const cfg = {
      ...config, preset_name: "Ground floor", activate: { service: "select.select_option", service_data: { entity_id: "select.map", option: "Ground" } },
      additional_presets: [
        { ...config, preset_name: "Upstairs", activate_on_switch: true, activate: { service: "select.select_option", service_data: { entity_id: "select.map", option: "Upstairs" } }, map_modes: [roomsMode] },
        { ...config, preset_name: "Hidden", conditions: [{ entity: VACUUM, value: "cleaning" }] },
      ],
    };
    const r = await setup({ config: cfg, ents: entities({ extra: { "select.map": { state: "Ground", attributes: { options: ["Ground", "Upstairs"] } } } }) });
    const picker = r.find("Picker", (p) => p.props.accessibilityLabel === "Map");
    expect((picker.props.options as { label: string }[]).map((o) => o.label)).toEqual(["Ground floor", "Upstairs"]);
    await press(r, "Activate");
    expect(r.calls[0]).toMatchObject({ domain: "select", service: "select_option", data: { entity_id: "select.map", option: "Ground" } });
    await r.pick(picker, "1");
    expect(r.calls[1]).toMatchObject({ data: { option: "Upstairs" } });
    expect(has(r, "Rooms")).toBe(false); // only one mode: no chips
    expect(r.text()).toContain("Kitchen");
  });

  it("user icons and tiles: replace_config, remove, append, conditions, actions, menu, action handler", async () => {
    const cfg = {
      ...config, action_handler_id: "card1", internal_variables: { level: "1" }, append_icons: true, append_tiles: true,
      icons: [
        { icon_id: "locate", replace_config: true, remove: true },
        { icon: "mdi:water", tooltip: "Mop", tap_action: { action: "call-service", service: "select.select_option", service_data: { entity_id: "select.mop", option: "high" } }, order: -1 },
        { icon: "mdi:numeric-2-box", tooltip: "Level 2", tap_action: { action: "fire-dom-event", xiaomi_vacuum_map_card: { action_handler_id: "card1", action: "internal_variable.set", data: { variable: "level", value: "2" } } } },
        { icon: "mdi:eye-off", tooltip: "Only when docked", conditions: [{ entity: VACUUM, value_not: "docked" }] },
        { type: "menu", menu_id: "water", icon: "mdi:water", tooltip: "Water", entity: "select.mop", available_values_attribute: "options", icon_mapping: { low: "mdi:water-minus" }, value_translation_keys: { low: "Little" },
          tap_action: { action: "call-service", service: "select.select_option", service_data: { option: "[[value]]", entity_id: "[[entity_id]]" } } },
      ],
      tiles: [
        { tile_id: "fan_speed", replace_config: true, remove: true },
        { label: "Level", internal_variable: "level", icon: "mdi:numeric", tooltip: "Level" },
        { label: "Filter", entity: VACUUM, attribute: "filter_left", multiplier: 60, precision: 0, unit: "min", tap_action: { action: "more-info" } },
      ],
    };
    const r = await setup({ config: cfg, ents: entities({ extra: { "select.mop": { state: "low", attributes: { options: ["low", "high"] } } } }) });
    expect(has(r, "Locate")).toBe(false);
    expect(has(r, "Only when docked")).toBe(false);
    expect(r.text()).not.toContain("Standard");
    expect(r.text()).toContain("7200 min");
    await press(r, "Mop");
    expect(r.calls[0]).toMatchObject({ domain: "select", service: "select_option", data: { entity_id: "select.mop", option: "high" } });
    await press(r, "Level 2");
    expect(r.text()).toContain("Level");
    expect(r.findAll("Text").some((t) => r.text(t) === "2")).toBe(true);
    const water = r.find("Picker", (p) => p.props.accessibilityLabel === "Water");
    expect(water.props.options).toEqual([{ value: "v:low", label: "Little" }, { value: "v:high", label: "high" }]);
    await r.pick(water, "v:high");
    expect(r.calls[1]).toMatchObject({ domain: "select", service: "select_option", data: { option: "high", entity_id: "select.mop" } });
    await press(r, "Filter");
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" } });
  });

  it("only user icons/tiles when not appended; action handler mode and repeats actions", async () => {
    const r = await setup({ config: { ...config, action_handler_id: "h", icons: [
      { icon: "mdi:skip-next", tooltip: "Next", tap_action: { action: "fire-dom-event", xiaomi_vacuum_map_card: { action_handler_id: "h", action: "map_mode.next" } } },
      { icon: "mdi:plus", tooltip: "More", tap_action: { action: "fire-dom-event", xiaomi_vacuum_map_card: { action_handler_id: "h", action: "repeats.increment" } } },
    ], tiles: [{ label: "Only", entity: VACUUM, attribute: "cleaning_count" }] } });
    expect(has(r, "Return to base")).toBe(false);
    expect(r.findAll("Picker").some((p) => p.props.accessibilityLabel === "Fan speed")).toBe(false);
    expect(r.text()).not.toContain("Battery");
    await press(r, "More");
    expect(has(r, "×2")).toBe(true);
    await press(r, "Next");
    expect(r.text()).toContain("Tap the map to set a point.");
  });

  it("while cleaning: pause and stop icons, faster map refresh", async () => {
    const r = await setup({ ents: entities({ activity: "cleaning" }) });
    expect(has(r, "Pause")).toBe(true);
    expect(has(r, "Start cleaning")).toBe(false);
    expect(r.find("Image").props.refreshSeconds).toBe(5);
    await press(r, "Pause");
    expect(r.calls[0]!.service).toBe("pause");
  });

  it("title, language", async () => {
    const r = await setup({ config: { ...config, title: "Robot", language: "hu" } });
    expect(r.text()).toContain("Robot");
    expect(has(r, "Zónatakarítás")).toBe(true);
  });

  it("errors", async () => {
    expect((await setup({ config: { type: "custom:xiaomi-vacuum-map-card" } })).text()).toContain("Set `entity`");
    expect((await setup({ config: { ...config, entity: "vacuum.none" } })).text()).toContain("vacuum.none not found");
    expect((await setup({ config: { type: "custom:xiaomi-vacuum-map-card", entity: VACUUM } })).text()).toContain("Set `map_source`");
    expect((await setup({ config: { ...config, map_source: { image: "https://x/map.png" } } })).text()).toContain("/local/");
    expect((await setup({ ents: entities({ camera: false }) })).text()).toContain("is not available");
    expect((await setup({ fake: xiaomiMap({ noCalibration: true }) })).text()).toContain("no calibration");
    expect((await setup({ fake: null })).text()).toContain("isn't available to this card");
    expect((await setup({ fake: xiaomiMap({ fail: true }) })).text()).toContain("no calibration");
    expect((await setup({ fake: xiaomiMap({ noSize: true }) })).text()).toContain("image size is unknown");
    expect((await setup({ config: { ...config, calibration_source: { platform: "x" } } })).text()).toContain("platform` isn't supported");
    expect((await setup({ config: { ...config, map_modes: [{ template: "vacuum_clean_zone_predefined" }] } })).text()).toContain("predefined_selections are missing");
    const svc = await setup({ serviceError: "EFAILED" });
    await press(svc, "Locate");
    expect(svc.text()).toContain("The action failed.");
    const empty = await setup();
    await start(empty);
    expect(empty.text()).toContain("Select something on the map first.");
    const off = await setup({ ents: entities({ unavailable: true }) });
    expect(off.text()).toContain("Unavailable");
  });

  it("cleans up", async () => {
    const r = await setup();
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
