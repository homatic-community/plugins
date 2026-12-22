import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { actionFor, chooseImage, imageLocation, positionOf, steps, subjects, textSet } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import stories from "../stories.tsx";
import { config, entities, floorplan, unplacedRule } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = async (o: { config?: Record<string, unknown>; language?: string; serviceError?: "EFAILED"; viewportWidth?: number } = {}) => {
  const r = await render(Card, {
    manifest, config: (o.config ?? config) as never, entities: entities() as never, serviceError: o.serviceError,
    locale: { language: o.language ?? "en", uses24h: true }, layout: { width: 358, viewportWidth: o.viewportWidth ?? 390, viewportHeight: 844 } as never,
  });
  await r.settle();
  return r;
};
const by = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);
const withFp = (fp: Record<string, unknown>) => ({ ...config, config: { ...floorplan, ...fp } });

describe("model", () => {
  it("images: path, location, sizes by window width, mobile, svg and non-local", () => {
    expect(imageLocation({ sizes: [{ min_width: 0, location: "/local/a.png" }, { min_width: 1024, location: "/local/b.png" }] }, 800)).toBe("/local/a.png");
    expect(imageLocation({ sizes: [{ min_width: 0, location: "/local/a.png" }, { min_width: 1024, location: "/local/b.png" }] }, 1200)).toBe("/local/b.png");
    expect(chooseImage({ image: { location: "/local/x.png", cache: true } }, 390)).toEqual({ path: "/local/x.png" });
    expect(chooseImage({ image: "/local/x.png", image_mobile: "/local/m.jpg" }, 390)).toEqual({ path: "/local/m.jpg" });
    expect(chooseImage({ image: "/local/x.png", image_mobile: "/local/m.jpg" }, 1024)).toEqual({ path: "/local/x.png" });
    expect(chooseImage({ image: "/local/x.svg" }, 390)).toMatchObject({ error: "svg" });
    expect(chooseImage({ image: "https://example.com/x.png" }, 390)).toMatchObject({ error: "path" });
    expect(chooseImage({}, 390)).toEqual({ error: "none" });
  });
  it("subjects: entity/element pairs, entities lists use their own ids, element-only rules", () => {
    expect(subjects({ entity: "light.a", element: "lamp" })).toEqual([{ entity: "light.a", element: "lamp" }]);
    expect(subjects({ entities: ["light.a", { entity: "light.b", element: "b" }] })).toEqual([{ entity: "light.a", element: "light.a" }, { entity: "light.b", element: "b" }]);
    expect(subjects({ element: "button" })).toEqual([{ element: "button" }]);
    expect(subjects({ entity: "*" })).toEqual([]);
    expect(subjects({ entity: "light.a", elements: ["x", "y"] })).toEqual([{ entity: "light.a", element: "x" }, { entity: "light.a", element: "y" }]);
    expect(positionOf({ lamp: { x: 10, y: "20%" } }, { entity: "light.a", element: "lamp" })).toEqual({ x: 0.1, y: 0.2 });
    expect(positionOf({ "light.a": [150, -5] }, { entity: "light.a", element: "lamp" })).toEqual({ x: 1, y: 0 });
  });
  it("actions: defaults, false, shorthand strings, services, floorplan services and JavaScript", () => {
    expect(actionFor({}, { tap_action: "more-info" }, "tap_action")).toBe("more-info");
    expect(actionFor({ tap_action: false }, { tap_action: "more-info" }, "tap_action")).toBeUndefined();
    expect(steps("toggle", "light.a")).toEqual([{ kind: "run", action: { action: "toggle", entity: "light.a" } }]);
    expect(steps("light.turn_on", "light.a")).toEqual([{ kind: "run", action: { action: "call-service", service: "light.turn_on", data: { entity_id: "light.a" } } }]);
    expect(steps({ service: "homeassistant.toggle" }, "light.a")).toEqual([{ kind: "run", action: { action: "toggle", entity: "light.a" } }]);
    expect(steps({ action: "more-info", entity_id: "climate.x" }, "switch.a")).toEqual([{ kind: "run", action: { action: "more-info", entity: "climate.x" } }]);
    expect(steps([{ service: "floorplan.class_set" }, "more-info"], "light.a").map((s) => s.kind)).toEqual(["unsupported", "run"]);
    expect(steps({ service: "light.turn_on", service_data: { brightness: "${entity.state}" } }, "light.a")[0]!.kind).toBe("unsupported");
    expect(steps({ action: "url", url_path: "x" }, "light.a")[0]!.kind).toBe("unsupported");
    expect(textSet({ state_action: { service: "floorplan.text_set", service_data: "Hello" } })).toBe("Hello");
    expect(textSet({ state_action: { service: "floorplan.text_set", service_data: { text: "${entity.state}" } } })).toBeUndefined();
  });
});

describe("ha-floorplan", () => {
  it("shows the PNG with markers at their positions, values for sensors", async () => {
    const r = await setup();
    expect(r.text()).toContain("Home");
    expect(r.find("Image").props).toMatchObject({ path: "/local/floorplan/examples/home/home.png", width: 350, height: 219 });
    const garage = by(r, "Garage light");
    expect([garage.props.offsetX, garage.props.offsetY]).toEqual([Math.round(0.18 * 350 - 175), Math.round(0.3 * 219 - 109.5)]);
    expect(r.text()).toContain("21.7 °C");
    expect(r.text()).not.toContain("no position");
    const missing = await setup({ config: withFp({ rules: [...floorplan.rules, unplacedRule] }) });
    expect(missing.text()).toContain("1 element has no position");
    expect(by(r, "Front door").props.disabled).toBe(true); // tap_action: false
  });

  it("runs actions: toggle, homeassistant.toggle as toggle, service shorthand, defaults, hold", async () => {
    const r = await setup();
    await r.press(by(r, "Garage light"));
    await r.press(by(r, "Bedroom light"));
    await r.press(by(r, "Living fan"));
    expect(r.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(["light.toggle", "light.toggle", "switch.toggle"]);
    expect(r.actions.slice(0, 2).map((a) => a.entity)).toEqual(["light.garage", "light.main_bedroom"]);
    expect(r.calls[2]!.data).toEqual({ entity_id: "switch.living_area_fan" });
    await r.longPress(by(r, "Living fan"));
    expect(r.actions.at(-1)).toMatchObject({ action: { action: "more-info", entity: "switch.living_area_fan" } });
    await r.press(by(r, "TV"));
    expect(r.calls.at(-1)).toMatchObject({ domain: "media_player", service: "media_play_pause", data: { entity_id: "media_player.tv" } });
  });

  it("floorplan.* services and failures show a message", async () => {
    const r = await setup();
    await r.doubleTap(by(r, "TV"));
    expect(r.text()).toContain("floorplan.class_toggle can't run in the app.");
    const f = await setup({ serviceError: "EFAILED" });
    await f.press(by(f, "Living fan"));
    expect(f.text()).toContain("The action failed.");
  });

  it("text_set labels, icons, marker size, mobile image", async () => {
    const r = await setup({ config: withFp({ homatic: { ...floorplan.homatic, size: 44, icons: { "light.garage": "mdi:garage" } }, rules: [{ entity: "light.garage", element: "light.garage", state_action: { service: "floorplan.text_set", service_data: "GARAGE" } }] }) });
    expect(r.text()).toContain("GARAGE");
    expect(r.find("Icon").props).toMatchObject({ name: "mdi:garage", width: 44 });
    const mob = await setup({ config: withFp({ homatic: { ...floorplan.homatic, image: undefined }, image: "/local/plan.png", image_mobile: "/local/plan-mobile.png" }) });
    expect(mob.find("Image").props.path).toBe("/local/plan-mobile.png");
  });

  it("notices: svg only, no aspect ratio, no positions, no rules, config file, no config", async () => {
    const svg = await setup({ config: withFp({ homatic: { positions: floorplan.homatic.positions } }) });
    expect(svg.text()).toContain("SVG floorplans can't be shown");
    expect(svg.text()).toContain("aspect_ratio");
    expect(svg.findAll("Image")).toHaveLength(0);
    expect(svg.findAll("Pressable").length).toBeGreaterThan(0);
    expect((await setup({ config: withFp({ homatic: { image: "/local/x.png", image_size: [800, 500] } }) })).text()).toContain("Place the rules' elements");
    expect((await setup({ config: withFp({ rules: [] }) })).text()).toContain("No rules");
    expect((await setup({ config: { type: "custom:floorplan-card", config: "/local/floorplan.yaml" } })).text()).toContain("YAML file");
    expect((await setup({ config: { type: "custom:floorplan-card" } })).text()).toContain("Add the floorplan's");
    expect((await setup({ config: withFp({ homatic: { ...floorplan.homatic, image: "https://x/y.png" } }) })).text()).toContain("isn't a PNG/JPEG/WebP file");
  });

  it("Hungarian", async () => {
    const r = await setup({ language: "hu", config: withFp({ rules: [...floorplan.rules, unplacedRule] }) });
    expect(r.text()).toContain("1 elemnek nincs pozíciója");
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
