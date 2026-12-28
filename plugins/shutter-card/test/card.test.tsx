import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const cover = (state: string, pos?: number, name = "Left shutter") => ({ state, attributes: { friendly_name: name, ...(pos === undefined ? {} : { current_position: pos }) } });
const ents = { "cover.left": cover("open", 60), "cover.bed": cover("closed", 0, "Bedroom") };
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = ents, extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:shutter-card", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });
const by = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);

describe("shutter-card", () => {
  it("title, names, position text and the slider value", async () => {
    const r = await setup({ title: "My shutters", entities: [{ entity: "cover.left", name: "Left" }, "cover.bed"] });
    const t = r.text();
    expect(t).toContain("My shutters");
    expect(t).toContain("Left");
    expect(t).toContain("60%");
    expect(t).toContain("Closed");
    expect(r.findAll("Slider").map((s) => s.props.value)).toEqual([60, 0]);
  });
  it("open, stop, close and dragging the window", async () => {
    const r = await setup({ entities: ["cover.left"] });
    await r.press(by(r, "Open"));
    await r.press(by(r, "Stop"));
    await r.press(by(r, "Close"));
    await r.slide(r.find("Slider"), 25);
    expect(r.calls.map((c) => c.service)).toEqual(["open_cover", "stop_cover", "close_cover", "set_cover_position"]);
    expect(r.calls[3]).toMatchObject({ data: { position: 25 }, target: { entity_id: "cover.left" } });
  });
  it("invert_percentage, offset_closed_percentage and always_percentage", async () => {
    const inv = await setup({ entities: [{ entity: "cover.left", invert_percentage: true }] });
    expect(inv.find("Slider").props.value).toBe(40);
    await inv.slide(inv.find("Slider"), 30);
    expect(inv.calls[0]!.data.position).toBe(70);
    const off = await setup({ entities: [{ entity: "cover.left", offset_closed_percentage: 70 }] });
    expect(off.text()).toContain("Closed");
    const a = await setup({ entities: [{ entity: "cover.bed", always_percentage: true }, { entity: "cover.left" }] }, { ...ents, "cover.left": cover("open", 100) });
    expect(a.text()).toContain("0%");
    expect(a.text()).toContain("Open");
  });
  it("partial_close_percentage, can_tilt and disable_end_buttons", async () => {
    const r = await setup({ entities: [{ entity: "cover.left", partial_close_percentage: 30, can_tilt: true }] });
    await r.press(by(r, "Partially closed 30%"));
    await r.press(by(r, "Tilt open"));
    await r.press(by(r, "Tilt close"));
    expect(r.calls.map((c) => c.service)).toEqual(["set_cover_position", "open_cover_tilt", "close_cover_tilt"]);
    expect(r.calls[0]!.data.position).toBe(70);
    const d = await setup({ entities: [{ entity: "cover.bed", disable_end_buttons: true }] });
    expect(by(d, "Close").props.disabled).toBe(true);
    expect(by(d, "Open").props.disabled).toBeFalsy();
  });
  it("button and title positions, shutter_width_px", async () => {
    for (const p of ["left", "right", "top", "bottom"]) {
      const r = await setup({ entities: [{ entity: "cover.left", buttons_position: p, title_position: "bottom", shutter_width_px: 100 }] });
      expect(r.findAll("Pressable").length).toBe(3);
      expect(r.find("Slider").props.thickness).toBe(100);
    }
  });
  it("errors: no entities, missing cover, failing service, opening state", async () => {
    expect((await setup({})).text()).toContain("Set entities");
    expect((await setup({ entities: ["cover.ghost"] })).text()).toContain("Not found: cover.ghost");
    const f = await setup({ entities: ["cover.left"] }, ents, { serviceError: "EFAILED" });
    await f.press(by(f, "Open"));
    await f.settle();
    expect(f.text()).toContain("did not accept");
    expect((await setup({ entities: ["cover.left"] }, { "cover.left": cover("opening", 30) })).text()).toContain("Opening");
  });
});
