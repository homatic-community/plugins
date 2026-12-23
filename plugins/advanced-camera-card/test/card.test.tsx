import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { eventTime } from "../src/index.tsx";
import { conditionsMet, defaultView, elementPosition, mediaHeight, menuButtons, parseCameras, ptzActions } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { DOOR, GARAGE, GARDEN, PERSON, config, entities, frigate, type Fake } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, JSONValue>; ents?: Record<string, unknown>; fake?: Fake | null; language?: string; width?: number } = {}) => {
  const fake = o.fake === undefined ? frigate() : o.fake;
  const r = await render(Card, {
    manifest, config: (o.config ?? config) as never, entities: (o.ents ?? entities()) as never,
    integrations: fake ? { frigate: fake } : undefined,
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: o.width ?? 358 } as never,
  });
  await r.settle();
  return { r, fake };
};
const by = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Pressable").some((n) => n.props.accessibilityLabel === label);
const press = (r: R, label: string) => r.press(by(r, label));
const images = (r: R) => r.findAll("Image").map((n) => n.props);

describe("model", () => {
  const ent = (id: string | undefined) => (entities() as Record<string, { state: string; attributes: Record<string, unknown> }>)[id ?? ""] as never;
  it("cameras: titles, Frigate names from attributes or config, providers", () => {
    const cams = parseCameras(config as never, ent);
    expect(cams.map((c) => [c.key, c.title, c.frigate?.name, c.snapshot])).toEqual([
      [DOOR, "Front door", "front_door", false], [GARDEN, "Garden", "garden", false], [GARAGE, "Garage (snapshots)", undefined, true],
    ]);
    const custom = parseCameras({ cameras: [{ camera_entity: GARAGE, id: "g", frigate: { camera_name: "garage", client_id: "nvr2", labels: ["car"] } }] }, ent);
    expect(custom[0]!.frigate).toEqual({ name: "garage", instance: "nvr2", labels: ["car"], zones: [] });
  });
  it("views, dimensions, menu order", () => {
    expect(defaultView({ view: { default: "clips" } }, true)).toBe("clips");
    expect(defaultView({ view: { default: "clips" } }, false)).toBe("live");
    expect(defaultView({ view: { default: "timeline" } }, true)).toBe("live");
    expect(mediaHeight({}, 320)).toBe(180);
    expect(mediaHeight({ dimensions: { aspect_ratio: "4 / 3" } }, 320)).toBe(240);
    expect(mediaHeight({ dimensions: { height: "300px" } }, 320)).toBe(300);
    const ids = menuButtons({ menu: { buttons: { snapshots: { priority: 90 }, fullscreen: { enabled: false } } } }, { cameras: 1, frigate: true, ptz: false }, []).map((b) => b.id);
    expect(ids).toEqual(["snapshots", "frigate", "live", "clips"]);
  });
  it("conditions, element positions, PTZ actions", () => {
    const ctx = { view: "live" as const, camera: DOOR, state: (id: string) => (id === "light.porch" ? "on" : "off") };
    expect(conditionsMet([{ condition: "view", views: ["live"] }, { condition: "state", entity: "light.porch", state: "on" }], ctx)).toBe(true);
    expect(conditionsMet({ view: ["clips"] }, ctx)).toBe(false);
    expect(conditionsMet({ camera: [DOOR], state: [{ entity: "light.porch", state_not: "on" }] }, ctx)).toBe(false);
    expect(elementPosition({ style: { left: "25%", top: "120%" } })).toEqual({ x: 0.25, y: 1 });
    const [door, , garage] = parseCameras(config as never, ent);
    expect(ptzActions(door!, "left", ["pt", "zoom"])?.frigate?.start).toEqual({ action: "move", argument: "left" });
    expect(ptzActions(door!, "zoom_in", ["pt", "zoom"])?.frigate?.start).toEqual({ action: "zoom", argument: "in" });
    expect(ptzActions(door!, "zoom_in", ["pt"])).toBeUndefined();
    expect(ptzActions(door!, "left")).toBeUndefined();
    expect(ptzActions(door!, "home", ["pt"])).toBeUndefined();
    expect(ptzActions(garage!, "left")).toBeUndefined();
  });
  it("event times in both clock formats", () => {
    const t = Date.UTC(2026, 11, 17, 13, 5) / 1000;
    const local = new Date(t * 1000);
    expect(eventTime(t, "en", true)).toBe(`Dec ${local.getDate()}, ${String(local.getHours()).padStart(2, "0")}:05`);
    expect(eventTime(t, "hu", true)).toMatch(/^dec\. \d+\. \d\d:05$/);
    expect(eventTime(t, "en", false)).toMatch(/^Dec \d+, \d+:05 (AM|PM)$/);
  });
});

describe("card", () => {
  it("live view: the first camera streams, the snapshot camera refreshes", async () => {
    const { r } = await setup();
    expect(images(r)[0]).toMatchObject({ entity: DOOR, live: true });
    expect(r.text()).toContain("Front door");
    await press(r, "Previous");
    expect(images(r)[0]).toMatchObject({ entity: GARAGE, refreshSeconds: 5 });
    expect(images(r)[0]!.live).toBeUndefined();
    await r.swipe(r.find("Swipe"), "right");
    expect(images(r)[0]).toMatchObject({ entity: GARDEN });
  });

  it("hidden menu opens with the Frigate button and switches views", async () => {
    const { r, fake } = await setup();
    expect(has(r, "Clips")).toBe(false);
    await press(r, "Menu");
    expect(["Cameras", "Single / grid", "Live", "Clips", "Snapshots", "Full screen"].every((l) => has(r, l))).toBe(true);
    await press(r, "Clips");
    expect(fake!.sent.at(-1)).toEqual({ type: "frigate/events/get", instance_id: "frigate", cameras: ["front_door"], limit: 50, has_clip: true });
    expect(images(r).map((p) => p.frigateEvent)).toEqual(["frigate/1734430000.1-a1", "frigate/1734428000.3-c3", "frigate/1734427000.4-d4"]);
    expect(r.text()).toContain("Person: Anna");
  });

  it("viewer: clip or snapshot, next/previous, favourite", async () => {
    const { r, fake } = await setup({ config: { ...config, view: { default: "snapshots" } } });
    await press(r, r.findAll("Pressable").find((n) => String(n.props.accessibilityLabel).startsWith("Car"))!.props.accessibilityLabel as string);
    expect(images(r)[0]).toMatchObject({ frigateEvent: "frigate/1734429000.2-b2", frigateMedia: "snapshot" });
    expect(r.text()).toContain("Car 87%");
    await press(r, "Add to favourites");
    expect(fake!.sent.some((m) => m.type === "frigate/event/retain" && m.event_id === "1734429000.2-b2" && m.retain === true)).toBe(true);
    expect(has(r, "Remove from favourites")).toBe(true);
    await press(r, "Next");
    expect(images(r)[0]!.frigateEvent).toBe("frigate/1734428000.3-c3");
    await press(r, "Back");
    expect(r.text()).toContain("Front door · Snapshots");

    const clips = await setup({ config: { ...config, view: { default: "clip" } } });
    expect(images(clips.r)[0]).toMatchObject({ frigateEvent: "frigate/1734430000.1-a1", frigateMedia: "clip" });
  });

  it("PTZ: Frigate moves while held, presets from frigate/ptz/info; config actions", async () => {
    const { r, fake } = await setup({ config: { type: "custom:advanced-camera-card", cameras: [{ camera_entity: DOOR }] } });
    const left = by(r, "Pan left");
    await r.pressStart(left);
    await r.pressEnd(left);
    expect(r.calls).toEqual([
      { domain: "frigate", service: "ptz", data: { action: "move", argument: "left" }, target: { entity_id: DOOR } },
      { domain: "frigate", service: "ptz", data: { action: "stop" }, target: { entity_id: DOOR } },
    ]);
    expect(fake!.sent.some((m) => m.type === "frigate/ptz/info" && m.camera === "front_door")).toBe(true);
    await r.press(r.find("Button", (n) => n.props.accessibilityLabel === "Presets: porch"));
    expect(r.calls.at(-1)).toMatchObject({ data: { action: "preset", argument: "porch" } });

    const cfgPtz = { type: "custom:advanced-camera-card", cameras: [{ camera_entity: GARAGE, ptz: { actions_up: { action: "perform-action", perform_action: "onvif.ptz", data: { entity_id: GARAGE, tilt: "UP" } } } }] };
    const c = await setup({ config: cfgPtz, fake: null });
    expect(has(c.r, "Pan left")).toBe(false);
    await press(c.r, "Tilt up");
    expect(c.r.calls).toEqual([{ domain: "onvif", service: "ptz", data: { entity_id: GARAGE, tilt: "UP" }, target: undefined }]);
  });

  it("grid mode, camera picker and triggers", async () => {
    const { r } = await setup({ config: { ...config, live: { display: { mode: "grid" } } } });
    expect(images(r).map((p) => p.entity)).toEqual([DOOR, GARDEN, GARAGE]);
    await press(r, "Garden");
    expect(images(r)).toHaveLength(1);

    const t = await setup({ config: { ...config, menu: { style: "overlay" }, view: { triggers: { show_trigger_status: true } } } });
    await press(t.r, "Next");
    await t.r.setEntity(PERSON, { state: "on" });
    await t.r.settle();
    expect(images(t.r)[0]!.entity).toBe(DOOR);
    expect(t.r.findAll("VStack").some((n) => n.props.borderColor === "error")).toBe(true);
    await press(t.r, "Cameras");
    expect(t.r.find("Modal", (n) => n.props.presented === true).props.title).toBe("Cameras");
    expect(t.r.text()).toContain("Triggered");
  });

  it("elements: menu state icon toggles, card actions select cameras", async () => {
    const { r } = await setup({ config: { ...config, menu: { style: "overlay" }, elements: [
      { type: "custom:advanced-camera-card-menu-state-icon", entity: "light.porch", title: "Porch light" },
      { type: "custom:frigate-card-menu-icon", icon: "mdi:bell", title: "Garden view", tap_action: { action: "fire-dom-event", frigate_card_action: "camera_select", camera: GARDEN } },
      { type: "state-label", entity: "sensor.porch_temperature", style: { left: "80%", top: "10%" } },
    ] } });
    await press(r, "Porch light");
    expect(r.actions.at(-1)).toEqual({ action: { action: "toggle" }, entity: "light.porch" });
    await press(r, "Garden view");
    expect(images(r)[0]!.entity).toBe(GARDEN);
    expect(r.text()).toContain("3.5 °C");
  });

  it("errors: no cameras, not Frigate, Frigate failing, Hungarian", async () => {
    expect((await setup({ config: { type: "custom:advanced-camera-card" } })).r.text()).toContain("Add at least one camera");
    expect((await setup({ config: { type: "custom:advanced-camera-card", cameras: [{ camera_entity: GARAGE }], view: { default: "clips" } } })).r.text()).not.toContain("Clips");
    expect((await setup({ config: { ...config, view: { default: "clips" } }, fake: frigate({ fail: true }) })).r.text()).toContain("Could not load Frigate events");
    expect((await setup({ config: { ...config, view: { default: "clips" } }, language: "hu" })).r.text()).toContain("Klipek");
  });

  it("every story renders", async () => {
    for (const st of stories) {
      const r = await renderStory(Card, st, { manifest });
      expect(r.text().length + r.findAll("Image").length, st.name).toBeGreaterThan(0);
    }
  });
});
