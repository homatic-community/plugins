import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { contrast } from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const lamp = (o: Record<string, unknown> = {}) => ({ "light.lamp": { state: "on", attributes: { friendly_name: "Lamp", brightness: 128, rgb_color: [10, 200, 30], supported_color_modes: ["rgb"], ...o } } });
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = lamp(), extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:compact-light-card", entity: "light.lamp", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });

describe("compact-light-card", () => {
  it("shows name, brightness percent and the light's colour on the bar", async () => {
    const r = await setup({});
    expect(r.text()).toContain("Lamp");
    expect(r.text()).toContain("50");
    expect(r.find("Slider").props.color).toBe("#0ac81e");
    expect(r.find("Slider").props.value).toBe(50);
  });
  it("primary_colour, name, icon, opacity and borders", async () => {
    const r = await setup({ primary_colour: "#112233", name: "Salt", icon: "mdi:lamp", opacity: 0.1, icon_border: true, card_border: true, card_border_colour: "#445566" });
    expect(r.find("Slider").props.color).toBe("#112233");
    expect(r.text()).toContain("Salt");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:lamp")).toBe(true);
    expect(r.find("ZStack").props.opacity).toBe(0.2);
    expect(r.find("ZStack").props.borderColor).toBe("#445566");
    expect(r.findAll("VStack").some((n) => n.props.borderWidth === 3)).toBe(true);
  });
  it("off colours, flat and per theme", async () => {
    const off = { "light.lamp": { state: "off", attributes: { friendly_name: "Lamp", brightness: null } } };
    const a = await setup({ off_colours: { background: "#e0e0e0", text: "#555555" } }, off);
    expect(a.findAll("VStack").some((n) => n.props.background === "#e0e0e0")).toBe(true);
    const d = await setup({ off_colours: { light: { background: "#eeeeee", text: "#111111" }, dark: { background: "#333333", text: "#cccccc" } } }, off, { theme: { colorScheme: "dark" } });
    expect(d.findAll("VStack").some((n) => n.props.background === "#333333")).toBe(true);
  });
  it("icon toggles; dragging the bar sets brightness, zero turns off", async () => {
    const r = await setup({});
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Lamp"));
    await r.slide(r.find("Slider"), 80);
    await r.slide(r.find("Slider"), 0);
    expect(r.calls.map((c) => `${c.service}`)).toEqual(["toggle", "turn_on", "turn_off"]);
    expect(r.calls[1]!.data).toEqual({ brightness_pct: 80 });
    expect(r.calls[1]!.target).toEqual({ entity_id: "light.lamp" });
  });
  it("chevron: default more-info, hold, double tap and perform-action", async () => {
    const r = await setup({ chevron_hold_action: { action: "toggle" }, chevron_double_tap_action: { action: "perform-action", perform_action: "light.turn_on", data: { brightness_pct: 10 } } });
    const chev = r.find("Pressable", (p) => p.props.accessibilityLabel === "more");
    await r.press(chev);
    await r.longPress(chev);
    await r.doubleTap(chev);
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "toggle", "perform-action"]);
  });
  it("lights without dimming show a plain bar; errors", async () => {
    const sw = await setup({}, lamp({ brightness: undefined, supported_color_modes: ["onoff"] }));
    expect(sw.findAll("Slider")).toHaveLength(0);
    const f = await setup({}, lamp(), { serviceError: "EFAILED" });
    await f.press(f.find("Pressable", (p) => p.props.accessibilityLabel === "Lamp"));
    expect(f.text()).toContain("failed");
    expect((await setup({}, { "light.lamp": "unavailable" })).text()).toContain("Not found");
    expect((await setup({ entity: undefined })).text()).toContain("Set the light");
    expect((await setup({ entity: "switch.x" })).text()).toContain("not a light");
  });
  it("contrast picks black on light and white on dark colours", () => {
    expect(contrast("#ffff00")).toBe("#000000");
    expect(contrast("#000080")).toBe("#ffffff");
  });
});
