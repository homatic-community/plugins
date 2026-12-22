import { describe, expect, it } from "vitest";
import { render, renderStory, mock } from "@homatic/testing";
import Card from "../src/index.tsx";
import { circleColor, cssColor, migrate, plainLabel, validate } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import { colors, entities } from "./fixtures.ts";
import manifest from "../manifest.json" with { type: "json" };

type R = Awaited<ReturnType<typeof render>>;
interface Opts { language?: string; serviceError?: "EFAILED" | "EDENIED"; layout?: { width: number }; ents?: Record<string, unknown> }
const setup = (config: Record<string, unknown>, o: Opts = {}) =>
  render(Card, { manifest, config: { type: "custom:rgb-light-card", ...config } as never, entities: (o.ents ?? entities) as never, locale: { language: o.language ?? "en", uses24h: true },
    ...(o.serviceError ? { serviceError: o.serviceError } : {}), ...(o.layout ? { layout: o.layout } : {}) });
const circles = (r: R) => r.findAll("VStack").filter((n) => typeof n.props.width === "number" && n.props.width === n.props.height);
const calls = (r: R) => r.calls.map((c) => ({ s: `${c.domain}.${c.service}`, d: c.data, t: c.target }));

describe("rgb-light-card", () => {
  it("draws a circle per colour with its colour and label", async () => {
    const r = await setup({ entity: "light.example", colors });
    expect(circles(r).map((c) => c.props.background)).toEqual(["#ff7fff", "#fff8b0", "#ffe7c0", "#3935ff"]);
    expect(r.text()).toContain("Pink");
    expect(r.text()).toContain("Cream");
    expect(r.text()).not.toContain("<b>");
    expect(circles(r)[0]!.props).toMatchObject({ width: 32, height: 32, cornerRadius: 16 });
  });

  it("light colours call light.turn_on with all the options as data", async () => {
    const r = await setup({ entity: "light.example", colors });
    await r.press(r.findAll("Pressable")[0]!);
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { rgb_color: [255, 127, 255], brightness: 220, transition: 1 }, t: { entity_id: "light.example" } }]);
    await r.press(r.findAll("Pressable")[1]!);
    expect(calls(r)[1]!.d).toEqual({ hs_color: [60, 30] });
  });

  it("a colour's entity_id overrides the card's entity; the entity is optional", async () => {
    const r = await setup({ colors: [{ entity_id: "light.other", rgb_color: [1, 2, 3] }] });
    await r.press(r.find("Pressable"));
    expect(calls(r)).toEqual([{ s: "light.turn_on", d: { rgb_color: [1, 2, 3] }, t: { entity_id: "light.other" } }]);
  });

  it("type: action calls any named service with its data (here a scene)", async () => {
    const r = await setup({ colors: [{ type: "action", action: "scene.turn_on", data: { entity_id: "scene.romantic" }, icon_color: "#f1a5cb" }] });
    expect(circles(r)[0]!.props.background).toBe("#f1a5cb");
    await r.press(r.find("Pressable"));
    expect(calls(r)).toEqual([{ s: "scene.turn_on", d: {}, t: { entity_id: "scene.romantic" } }]);
  });

  it("actions the app never grants from a config (script.turn_on, notify) are refused", async () => {
    const r = await setup({ colors: [
      { type: "action", action: "script.turn_on", data: { entity_id: "script.night_mode" } },
      { type: "action", action: "notify.mobile_app_pixel", data: { title: "Hey" } },
    ] });
    for (const p of r.findAll("Pressable")) await r.press(p);
    expect(calls(r)).toEqual([]);
  });

  it("old keys keep working: call-service, service, service_data", async () => {
    const r = await setup({ colors: [{ type: "call-service", service: "scene.turn_on", service_data: { entity_id: "scene.romantic" } }] });
    await r.press(r.find("Pressable"));
    expect(calls(r)).toHaveLength(1);
    expect(migrate({ service: "a.b" })).toEqual({ action: "a.b" });
  });

  it("size and label_size", async () => {
    const r = await setup({ entity: "light.example", colors, size: 40, label_size: 16 });
    expect(circles(r)[0]!.props).toMatchObject({ width: 40, cornerRadius: 20 });
    expect(r.find("Text").props.size).toBe(16);
    expect(circles(await setup({ entity: "light.example", colors, size: 100 }))[0]!.props.width).toBe(48);
    expect(circles(await setup({ entity: "light.example", colors, size: "abc" }))[0]!.props.width).toBe(32);
  });

  it("hide_when_off hides the circles while the light is off or unavailable", async () => {
    expect((await setup({ entity: "light.off", colors, hide_when_off: true })).findAll("Pressable")).toHaveLength(0);
    expect((await setup({ entity: "light.gone", colors, hide_when_off: true })).findAll("Pressable")).toHaveLength(0);
    expect((await setup({ entity: "light.example", colors, hide_when_off: true })).findAll("Pressable")).toHaveLength(4);
    expect((await setup({ entity: "light.off", colors })).findAll("Pressable")).toHaveLength(4);
    const r = await setup({ entity: "light.off", colors, hide_when_off: true });
    await r.setEntity("light.off", "on");
    expect(r.findAll("Pressable")).toHaveLength(4);
  });

  it("justify places the free space", async () => {
    const kinds = async (j: string) => (await setup({ entity: "light.example", colors: colors.slice(0, 2), justify: j })).find("HStack", (n) => n.props.align === "top").children.map((c) => c.type);
    expect(await kinds("left")).toEqual(["VStack", "VStack", "Spacer"]);
    expect(await kinds("right")).toEqual(["Spacer", "VStack", "VStack"]);
    expect(await kinds("center")).toEqual(["Spacer", "VStack", "VStack", "Spacer"]);
    expect(await kinds("between")).toEqual(["VStack", "Spacer", "VStack"]);
    expect(await kinds("around")).toEqual(["Spacer", "VStack", "Spacer", "VStack", "Spacer"]);
    expect(await kinds("bogus")).toEqual(["VStack", "VStack", "Spacer"]);
  });

  it("wraps into rows at the card width", async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ rgb_color: [i * 20, 0, 0] }));
    expect((await setup({ entity: "light.example", colors: many })).findAll("HStack").filter((n) => n.props.align === "top")).toHaveLength(2);
    expect((await setup({ entity: "light.example", colors: many }, { layout: { width: 160 } })).findAll("HStack").filter((n) => n.props.align === "top").length).toBeGreaterThan(2);
  });

  it("validates the config like the original", async () => {
    const en = strings("en");
    expect((await setup({ entity: "light.example" })).text()).toContain("array of colors");
    expect((await setup({ entity: "switch.plug", colors })).text()).toContain("must be a light");
    expect((await setup({ colors: [{ rgb_color: [1, 2, 3] }] })).text()).toContain("colors[0].entity_id");
    expect((await setup({ colors: [{ entity_id: "switch.plug" }] })).text()).toContain("valid light entity");
    expect((await setup({ colors: [{ type: "weird" }] })).text()).toContain("Invalid type 'weird'");
    expect((await setup({ colors: [{ type: "action" }] })).text()).toContain("colors[0].action");
    expect((await setup({ colors: [{ type: "action", action: "nodot" }] })).text()).toContain("valid action");
    expect((await setup({ colors: [{ type: "action", action: "nodot" }] }, { language: "hu" })).text()).toContain("nem érvényes művelet");
    expect(validate({ colors: [] }, en)).toBeUndefined();
  });

  it("a failed service call doesn't break the card", async () => {
    const r = await setup({ entity: "light.example", colors }, { serviceError: "EFAILED" });
    await r.press(r.find("Pressable"));
    await r.settle();
    expect(r.findAll("Pressable")).toHaveLength(4);
  });

  it("colour helpers", () => {
    expect(cssColor("gold")).toBe("#ffd700");
    expect(cssColor("rgba(42, 204, 77, 0.5)")).toBe("#2acc4d");
    expect(cssColor("hsl(0, 100%, 50%)")).toBe("#ff0000");
    expect(cssColor("#fa0")).toBe("#ffaa00");
    expect(cssColor("linear-gradient(15deg, #0250c5, #d43f8d)")).toBe("#0250c5");
    expect(cssColor("center/120% url('x.png')")).toBeUndefined();
    expect(circleColor({ color_name: "red" })).toBe("#ff0000");
    expect(circleColor({ rgbw_color: [1, 2, 3, 4] })).toBe("#010203");
    expect(circleColor({ brightness: 255 })).toBe("#fdd835ff");
    expect(circleColor({})).toBe("#7f848e");
    expect(circleColor({ color_temp_kelvin: 6500 }).length).toBe(7);
    expect(plainLabel('<span style="color: #609fc6">Blue</span> &amp; red')).toBe("Blue & red");
    void mock;
  });
});

describe("rgb-light-card: stories", () => {
  for (const st of stories) it(st.name, async () => { const r = await renderStory(Card, st, { manifest }); r.unmount(); });
});
