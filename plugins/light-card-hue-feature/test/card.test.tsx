import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { hueOf, rgbOfHue, supportsHue } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const entities = mock.entities(
  mock.light("light.color", { rgb: [0, 0, 255] }),
  mock.light("light.warm", { rgb: [255, 128, 0] }),
  mock.light("light.white", { color_mode: "onoff" }),
  mock.light("light.hs_only", { color_mode: "hs", supported_color_modes: ["hs"] }),
  mock.light("light.off", { on: false, rgb: [255, 0, 0] }),
  mock.light("light.gone", { unavailable: true }),
  mock.switch("switch.x", true),
);
const setup = (config: Record<string, unknown>, o: { language?: string; serviceError?: "EFAILED" | "EDENIED"; ents?: typeof entities } = {}) =>
  render(Card, { manifest, config: { type: "custom:light-color-hue", ...config } as never, entities: o.ents ?? entities, locale: { language: o.language ?? "en", uses24h: true }, ...(o.serviceError ? { serviceError: o.serviceError } : {}) });

describe("light-card-hue-feature", () => {
  it("shows the hue of the current colour on a hue track", async () => {
    const r = await setup({ entity: "light.color" });
    expect(r.find("Slider").props).toMatchObject({ value: 240, min: 0, max: 360, step: 1, trackStyle: "hue", accessibilityLabel: "Hue", color: "accent" });
    expect((await setup({ entity: "light.warm" })).find("Slider").props.value).toBe(30);
  });

  it("sets an rgb colour of full saturation and brightness when released", async () => {
    const r = await setup({ entity: "light.color" });
    await r.slide(r.find("Slider"), 120);
    expect(r.calls).toEqual([{ domain: "light", service: "turn_on", data: { rgb_color: [0, 255, 0] }, target: { entity_id: "light.color" } }]);
  });

  it("an off light keeps its slider (muted); a light without colour renders nothing", async () => {
    const off = await setup({ entity: "light.off" });
    expect(off.find("Slider").props).toMatchObject({ value: 0, color: "off" });
    for (const id of ["light.white", "light.hs_only", "switch.x"]) expect((await setup({ entity: id })).findAll("Slider")).toHaveLength(0);
  });

  it("unavailable lights have no colour modes: nothing is drawn", async () => {
    expect((await setup({ entity: "light.gone" })).findAll("Slider")).toHaveLength(0);
  });

  it("missing entity, Hungarian label, failed call", async () => {
    expect((await setup({})).text()).toContain("light tile");
    expect((await setup({ entity: "light.color" }, { language: "hu" })).find("Slider").props.accessibilityLabel).toBe("Színárnyalat");
    const r = await setup({ entity: "light.color" }, { serviceError: "EFAILED" });
    await r.slide(r.find("Slider"), 10);
    await r.settle();
    expect(r.findAll("Slider")).toHaveLength(1);
  });

  it("only the light.turn_on service is allowed", async () => {
    expect(manifest.permissions.services).toEqual(["light.turn_on"]);
  });

  it("colour maths", () => {
    expect(hueOf([255, 0, 0])).toBe(0);
    expect(hueOf([0, 255, 0])).toBe(120);
    expect(hueOf(undefined)).toBe(0);
    expect(rgbOfHue(0)).toEqual([255, 0, 0]);
    expect(rgbOfHue(240)).toEqual([0, 0, 255]);
    expect(rgbOfHue(60)).toEqual([255, 255, 0]);
    expect(supportsHue(entities["light.color"]!)).toBe(true);
  });
});

describe("light-card-hue-feature: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
