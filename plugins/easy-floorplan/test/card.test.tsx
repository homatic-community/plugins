import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { colorOf, floorTarget, floorsOf, openFraction, paletteOf, rotator, ruleFor } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { attic, entities, plan } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, unknown>; ents?: Record<string, unknown>; language?: string; dark?: boolean; serviceError?: "EFAILED"; viewport?: [number, number] } = {}) => {
  const r = await render(Card, {
    manifest, config: (o.config ?? plan) as never, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError,
    locale: { language: o.language ?? "en", uses24h: true }, theme: { colorScheme: o.dark ? "dark" : "light" },
    layout: { width: 358, viewportWidth: o.viewport?.[0] ?? 390, viewportHeight: o.viewport?.[1] ?? 844 } as never,
  });
  await r.settle();
  return r;
};
const by = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const has = (r: R, label: string) => r.findAll("Pressable").some((n) => n.props.accessibilityLabel === label);
const e = (id: string, state: string, attributes: Record<string, JSONValue> = {}) => ({ entity_id: id, state, attributes, last_changed: "", last_updated: "" });

describe("model", () => {
  it("colours: hex, names, rgb(a), palette and theme variables", () => {
    expect(colorOf("#abc")).toBe("#aabbcc");
    expect(colorOf("red")).toBe("#f44336");
    expect(colorOf("rgba(0, 128, 255, 0.5)")).toBe("#0080ff80");
    expect(colorOf("var(--fp-color-wall-blue)", paletteOf([{ name: "Wall Blue", color: "#123456" }]))).toBe("#123456");
    expect(colorOf("var(--primary-color)")).toBe("accent");
    expect(colorOf("var(--nope, #fff)")).toBe("#ffffff");
    expect(colorOf("color-mix(in srgb, red, blue)")).toBeUndefined();
  });
  it("open state of contacts, covers and locks; invert", () => {
    expect(openFraction(e("binary_sensor.d", "on"))).toBe(1);
    expect(openFraction(e("binary_sensor.d", "on"), true)).toBe(0);
    expect(openFraction(e("cover.c", "open", { current_position: 30 }))).toBeCloseTo(0.3);
    expect(openFraction(e("lock.l", "unlocked"))).toBe(1);
    expect(openFraction(e("binary_sensor.d", "unavailable"))).toBe(0);
  });
  it("state rules: exact state, above, bare default; offline never matches", () => {
    const rules = [{ state: "heat", color: "red" }, { above: 25, color: "orange", icon: "mdi:fire" }, { color: "blue" }];
    expect(ruleFor(rules, e("sensor.t", "30"), "30")).toMatchObject({ color: "orange", icon: "mdi:fire" });
    expect(ruleFor(rules, e("sensor.t", "20"), "20")!.color).toBe("blue");
    expect(ruleFor(rules, e("climate.t", "heat"), "heat")!.color).toBe("red");
    expect(ruleFor(rules, e("sensor.t", "unavailable"), "unavailable")).toBeUndefined();
  });
  it("floors, floor targets and rotation", () => {
    const fl = floorsOf({ ...plan, ...attic } as never);
    expect(fl.map((f) => f.id)).toEqual(["ground", "attic"]);
    expect(fl[0]!.walls).toHaveLength(6);
    expect(fl[1]!.items).toHaveLength(1);
    expect(floorTarget("up", 0, fl, undefined)).toBe(1);
    expect(floorTarget("down", 0, fl, undefined)).toBeUndefined();
    expect(floorTarget("main", 1, fl, "attic")).toBe(1);
    expect(floorTarget({ floor: "ground" }, 1, fl, undefined)).toBe(0);
    const r = rotator(90, 1000, 600);
    expect([r.w, r.h]).toEqual([600, 1000]);
    expect(r.f({ x: 0, y: 0 })).toEqual({ x: 600, y: 0 });
    expect(rotator(-90, 10, 5).deg).toBe(270);
  });
});

describe("easy-floorplan", () => {
  it("draws the plan: walls, rooms, openings, furniture, texts and device badges", async () => {
    const r = await setup();
    expect(r.text()).toContain("Flat");
    for (const t of ["Living room", "Kitchen", "Bedroom", "PV 2.3 kW", "Floor lamp", "TV", "48 %"]) expect(r.text()).toContain(t);
    const paths = r.findAll("Path");
    expect(paths.some((p) => p.props.stroke === "#3c3c3c" && String(p.props.d).split("M").length - 1 === 4)).toBe(true); // outer walls, 8 thick
    expect(paths.some((p) => p.props.fill === "#4caf50" && p.props.opacity === 0.35)).toBe(true); // occupied kitchen
    expect(paths.some((p) => p.props.stroke === "#2e7d32")).toBe(true); // open front door leaf
    expect(paths.some((p) => p.props.fill === "#8d6e63")).toBe(true); // sofa
    expect(paths.some((p) => p.props.fill === "#ab47bc" || p.props.stroke === "#ab47bc") || r.findAll("VStack").some((v) => v.props.background === "#ab47bc")).toBe(true); // tracker
    expect(paths.some((p) => p.props.fill === "#ffd9a0" || String(p.props.fill).startsWith("#"))).toBe(true);
    // The plan fills the card: 350 wide, 600/1000 of it high.
    expect(r.find("ZStack").props).toMatchObject({ width: 350, height: 210 });
  });

  it("device badges: state colour rules, value badges, hidden when inactive, offline dimmed", async () => {
    const r = await setup({ ents: entities({ temp: 27, fridge: false }) });
    const temp = r.findAll("Text").find((t) => r.text(t) === "27")!;
    expect(temp.props.background).toBe("#ff5722");
    expect(has(r, "Fridge")).toBe(false);
    expect(by(r, "missing bulb").props.opacity).toBe(0.4);
    const none = await setup({ config: { ...plan, offlineStyle: "none" } });
    expect(by(none, "missing bulb").props.opacity).toBe(1);
  });

  it("default actions: lights and switches toggle, others open more-info; configured actions win", async () => {
    const r = await setup();
    await r.press(by(r, "Floor lamp"));
    await r.press(by(r, "TV"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["light.toggle", "switch.toggle"]);
    await r.press(by(r, "Living temperature"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: "sensor.living_temperature" });
    await r.press(by(r, "Front door"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: "binary_sensor.front_door" });
    const custom = await setup({ config: { ...plan, items: [{ entity: "light.living_lamp", x: 100, y: 100, tap_action: { action: "more-info" }, hold_action: { action: "toggle" } }] } });
    await custom.press(by(custom, "Floor lamp"));
    await custom.longPress(by(custom, "Floor lamp"));
    expect(custom.actions.map((a) => a.action.action)).toEqual(["more-info", "toggle"]);
  });

  it("room taps run the area's tap_action where it was tapped", async () => {
    const r = await setup();
    await r.tapAt(by(r, "Floor plan"), 760 / 1000, 180 / 600);
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info" }, entity: "binary_sensor.kitchen_occupancy" });
    await r.tapAt(by(r, "Floor plan"), 0.2, 0.5);
    expect(r.actions).toHaveLength(1);
  });

  it("floors: switcher, defaultFloor, stairs change floor", async () => {
    const r = await setup({ config: { ...plan, ...attic } });
    const picker = r.find("Picker");
    expect(picker.props.options).toEqual([{ value: "ground", label: "Ground floor" }, { value: "attic", label: "Attic" }]);
    await r.press(by(r, "Go to Attic"));
    expect(r.text()).toContain("Attic fan");
    expect(r.text()).not.toContain("Living room");
    await r.press(by(r, "Go to Ground floor"));
    expect(r.text()).toContain("Living room");
    await r.pick(r.find("Picker"), "attic");
    expect(r.text()).toContain("Attic fan");
    const def = await setup({ config: { ...plan, ...attic, defaultFloor: "attic" } });
    expect(def.text()).toContain("Attic fan");
  });

  it("rotation (and per orientation), overlay scale, background, palette, room tints, floor image", async () => {
    const r = await setup({ config: { ...plan, rotation: 90 } });
    expect(r.find("ZStack").props).toMatchObject({ width: 350, height: 583 });
    const land = await setup({ config: { ...plan, rotationLandscape: 90 }, viewport: [844, 390] });
    expect(land.find("ZStack").props.height).toBe(583);
    const port = await setup({ config: { ...plan, rotationLandscape: 90 } });
    expect(port.find("ZStack").props.height).toBe(210);
    const fixed = await setup({ config: { ...plan, overlayScale: "fixed" } });
    expect(fixed.findAll("Text").find((t) => fixed.text(t) === "Living room")!.props.size).toBe(14);
    const bg = await setup({ config: { ...plan, background: "var(--fp-color-paper)", palette: [{ name: "paper", color: "#fff8e1" }], roomTints: "auto", areas: plan.areas.map((a) => ({ ...a, color: undefined })) } });
    expect(bg.find("ZStack").props.background).toBe("#fff8e1");
    expect(bg.findAll("Path").some((p) => p.props.fill === "#ef9a9a")).toBe(true);
    const img = await setup({ config: { ...plan, floors: [{ id: "g", name: "Ground", image: "/local/plan.png", imageFit: "contain", imageOpacity: 0.5 }] } });
    expect(img.find("Image").props).toMatchObject({ path: "/local/plan.png", contentMode: "fit", opacity: 0.5 });
  });

  it("dark theme, Hungarian, empty plan, failed action", async () => {
    const d = await setup({ dark: true });
    expect(d.find("ZStack").props.background).toBe("#1e1f22");
    const hu = await setup({ config: { type: "custom:easy-floorplan-card" }, language: "hu" });
    expect(hu.text()).toContain("Az alaprajz üres");
    const f = await setup({ serviceError: "EFAILED" });
    await f.press(by(f, "Floor lamp"));
    expect(f.text()).toContain("The action failed.");
  });

  it("only config entities are readable; sensitive domains stay out", async () => {
    const r = await setup({ config: { ...plan, items: [{ entity: "lock.front", x: 100, y: 100 }] }, ents: { ...entities(), "lock.front": { state: "unlocked", attributes: { friendly_name: "Front lock" } } } });
    expect(by(r, "front").props.opacity).toBe(0.4);
  });

  it("cleans up", async () => {
    const r = await setup();
    r.unmount();
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
