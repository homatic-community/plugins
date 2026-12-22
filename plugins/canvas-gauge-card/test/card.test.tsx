import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { boxText, cssColor, highlightsOf, lengthOf, splitAlpha } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, full, half, halfNamed, small } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number } = {}) =>
  render(Card, { manifest, config: config as never, entities: (o.ents ?? entities()) as never, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const withGauge = (g: Record<string, JSONValue>, c: Record<string, JSONValue> = {}) => ({ type: "custom:canvas-gauge-card", entity: "sensor.processor_use", ...c, gauge: { type: "radial-gauge", ...g } }) as Record<string, JSONValue>;
const paths = (r: R) => r.findAll("Path");

describe("model", () => {
  it("css colours with alpha", () => {
    expect(cssColor("rgba(200, 50, 50, .75)")).toBe("#c83232bf");
    expect(cssColor("#abc")).toBe("#aabbcc");
    expect(cssColor("#ddd")).toBe("#dddddd");
    expect(cssColor("rgb(10%, 20%, 30%)")).toBe("#1a334d");
    expect(cssColor("transparent")).toBe("#00000000");
    expect(cssColor("nonsense")).toBeUndefined();
    expect(splitAlpha("#c8323280")).toEqual({ color: "#c83232", alpha: 0x80 / 255 });
    expect(splitAlpha("#112233")).toEqual({ color: "#112233", alpha: 1 });
  });
  it("value box text pads like canvas-gauges", () => {
    expect(boxText(42.5, 3, 2)).toBe("042.50");
    expect(boxText(-5, 2, 0)).toBe("-05");
    expect(boxText(1234.5, 3, 1)).toBe("1234.5");
  });
  it("highlights and lengths", () => {
    expect(highlightsOf([{ from: 1, to: 2, color: "red" }, { from: 1 }, "x"])).toEqual([{ from: 1, to: 2, color: "#ff0000" }]);
    expect(highlightsOf(false)).toEqual([]);
    expect(highlightsOf("x")).toBeUndefined();
    expect(lengthOf("15%", 200)).toBe(30);
    expect(lengthOf("1em", 0, 14)).toBe(14);
    expect(lengthOf("62px", 0)).toBe(62);
    expect(lengthOf("big", 0)).toBeUndefined();
  });
});

describe("canvas-gauge-card radial", () => {
  it("the README's half gauge: highlight, ticks, numbers, needle, hub; only the top half is shown", async () => {
    const r = await setup(half);
    const ps = paths(r);
    expect(ps.some((p) => p.props.stroke === "#c83232")).toBe(true);
    expect(r.findAll("Text").map((t) => r.text(t))).toEqual(expect.arrayContaining(["50", "Processor (%)"]));
    const z = r.find("ZStack");
    expect(Number(z.props.height)).toBeLessThan(Number(z.props.width)); // card_height 125 of 220
    expect(ps.length).toBeGreaterThan(5);
    expect(ps.at(-1)!.props.fill).toBe("#e8e8e8");
  });

  it("a full 280 degree gauge with units and a named shadow band", async () => {
    const r = await setup(full);
    expect(r.text()).toContain("%");
    expect(r.text()).toContain("Processor (%)");
    const band = r.findAll("Text").find((t) => r.text(t) === "Processor (%)")!;
    expect(band.props.height).toBeGreaterThan(20);
    expect(band.props.background).toBe("primary");
  });

  it("startAngle and ticksAngle place the scale; the needle follows the value and the range", async () => {
    const needleD = async (c: Record<string, JSONValue>, state = "42.5") => String(paths(await setup(withGauge({ borders: false, ...c }), { ents: { "sensor.processor_use": state } })).find((p) => p.props.fill === "#f08080")!.props.d);
    const a = await needleD({});
    expect(await needleD({ startAngle: 90, ticksAngle: 180 })).not.toBe(a);
    expect(await needleD({}, "80")).not.toBe(a);
    expect(await needleD({ minValue: 0, maxValue: 200 }, "100")).toBe(await needleD({ minValue: 0, maxValue: 100 }, "50"));
    expect(await needleD({}, "500")).toBe(await needleD({}, "100")); // clamped
    const line = paths(await setup(withGauge({ needleType: "line", needleWidth: 4, colorNeedle: "#00ff00" }))).find((p) => p.props.stroke === "#00ff00")!;
    expect(line.props.strokeWidth).toBeGreaterThan(2);
    expect(paths(await setup(withGauge({ needle: false }))).some((p) => p.props.fill === "#f08080")).toBe(false);
  });

  it("major and minor ticks, strokeTicks, numbers and their colours", async () => {
    const r = await setup(withGauge({ majorTicks: ["0", "25", "50", "75", "100"], minorTicks: 5, colorNumbers: "#ff0000", colorMajorTicks: "blue", colorMinorTicks: "#00ff00", ticksWidth: 3, ticksWidthMinor: 2 }));
    const labels = r.findAll("Text").map((t) => r.text(t));
    expect(labels).toEqual(expect.arrayContaining(["0", "25", "50", "75", "100"]));
    expect(r.findAll("Text").find((t) => r.text(t) === "25")!.props.color).toBe("#ff0000");
    const maj = paths(r).find((p) => p.props.stroke === "#0000ff" && p.props.strokeWidth !== undefined && String(p.props.d).split("M").length === 6)!;
    expect(maj.props.strokeWidth).toBe(3);
    expect((String(paths(r).find((p) => p.props.stroke === "#00ff00")!.props.d).match(/M/g) ?? []).length).toBe(16);
    const noRing = await setup(withGauge({ strokeTicks: false }));
    const withRing = await setup(withGauge({ strokeTicks: true }));
    expect(paths(withRing).length).toBe(paths(noRing).length + 1);
    expect((await setup(withGauge({ fontNumbersSize: 0 }))).findAll("Text").filter((t) => /^\d+$/.test(String(t.children))).length).toBe(0);
  });

  it("highlights: default bands, custom, none, width and colours with alpha", async () => {
    const dflt = await setup(withGauge({}));
    expect(paths(dflt).filter((p) => p.props.strokeWidth !== undefined && p.props.stroke === "#999999")).toHaveLength(1);
    const custom = await setup(withGauge({ highlights: [{ from: 0, to: 50, color: "rgba(0, 255, 0, .5)" }], highlightsWidth: 30 }));
    const band = paths(custom).find((p) => p.props.stroke === "#00ff00")!;
    expect(band.props.opacity).toBeCloseTo(0.5, 1);
    expect(band.props.strokeWidth).toBeGreaterThan(20);
    expect(paths(await setup(withGauge({ highlights: false }))).some((p) => p.props.stroke === "#999999")).toBe(false);
    expect(paths(await setup(withGauge({ highlights: [{ from: 50, to: 10, color: "red" }] }))).some((p) => p.props.stroke === "#ff0000")).toBe(false);
  });

  it("title, units, value box with its digits and colours", async () => {
    const r = await setup(withGauge({ title: "CPU", units: "%", colorTitle: "#123456", valueBox: true, valueInt: 2, valueDec: 1, colorValueBoxBackground: "#000000", colorValueText: "#ffffff" }));
    expect(r.text()).toContain("CPU");
    expect(r.text()).toContain("42.5");
    const box = r.findAll("Text").find((t) => r.text(t) === "42.5")!;
    expect(box.props).toMatchObject({ background: "#000000", color: "#ffffff" });
    expect(r.findAll("Text").find((t) => r.text(t) === "CPU")!.props.color).toBe("#123456");
    const def = await setup(withGauge({}));
    expect(def.text()).toContain("042.50");
    expect((await setup(withGauge({ valueBox: false }))).text()).not.toContain("042.50");
  });

  it("borders: default rings, individual widths, none; plate colour", async () => {
    const withBorders = await setup(withGauge({}));
    const none = await setup(withGauge({ borders: false }));
    expect(paths(withBorders).length).toBeGreaterThan(paths(none).length + 2);
    const one = await setup(withGauge({ borderOuterWidth: 0, borderMiddleWidth: 0, borderShadowWidth: 0, colorBorderInner: "#ff0000" }));
    expect(paths(one).some((p) => p.props.fill === "#ff0000")).toBe(true);
    expect(paths(await setup(withGauge({ borders: false, colorPlate: "#222" }))).some((p) => p.props.fill === "#222222")).toBe(true);
  });

  it("bar and bar progress", async () => {
    const r = await setup(withGauge({ barWidth: 10, colorBar: "#111111", colorBarProgress: "#00ff88", borders: false }));
    const prog = paths(r).find((p) => p.props.stroke === "#00ff88")!;
    expect(String(prog.props.d)).toMatch(/^M/);
    expect(paths(r).some((p) => p.props.stroke === "#111111")).toBe(true);
    expect(paths(await setup(withGauge({ barWidth: 10, barProgress: false, colorBarProgress: "#00ff88" }))).some((p) => p.props.stroke === "#00ff88")).toBe(false);
  });

  it("hub circles", async () => {
    const r = await setup(small);
    expect(paths(r).filter((p) => p.props.fill === "#f0f0f0")).toHaveLength(1);
    expect(paths(r).filter((p) => p.props.fill === "#e8e8e8")).toHaveLength(0);
    const both = await setup(withGauge({ borders: false, needleCircleInner: true, needleCircleOuter: true }));
    expect(paths(both).filter((p) => p.props.fill === "#e8e8e8")).toHaveLength(1);
  });

  it("card options: background_color, card_height, name band, font_size, shadow_bottom, dropshadow", async () => {
    const r = await setup(small);
    expect(r.find("VStack").props.background).toBe("#ffffff");
    expect(Number(r.find("ZStack").props.height)).toBeLessThan(Number(r.find("ZStack").props.width));
    const named = await setup(halfNamed);
    expect(named.findAll("Text").some((t) => named.text(t) === "Processor (%)")).toBe(true);
    const big = await setup({ ...halfNamed, font_size: "2em" }), tiny = await setup({ ...halfNamed, font_size: "0.5em" });
    const size = (x: R) => Number(x.findAll("Text").find((t) => x.text(t) === "Processor (%)")!.props.size);
    expect(size(big)).toBeGreaterThan(size(tiny));
    expect(Number((await setup({ ...halfNamed, shadow_bottom: "20" })).find("VStack").props.spacing)).toBeGreaterThan(Number(named.find("VStack").props.spacing));
    expect((await setup({ ...halfNamed, dropshadow: false })).findAll("Text").find((t) => t.props.background === "primary")!.props.backgroundOpacity).toBeLessThan(0.1);
    expect((await setup(withGauge({}))).findAll("Text").some((t) => t.props.background === "primary")).toBe(false);
  });

  it("the gauge scales down to the card width and keeps its aspect ratio", async () => {
    const wide = await setup(withGauge({ width: 300, height: 300 }), { width: 358 });
    const narrow = await setup(withGauge({ width: 300, height: 300 }), { width: 200 });
    expect(Number(wide.find("ZStack").props.width)).toBe(300);
    expect(Number(narrow.find("ZStack").props.width)).toBe(184);
    expect(Number(narrow.find("ZStack").props.height)).toBe(184);
  });

  it("unavailable and non-numeric states show the state and no needle", async () => {
    const gone = await setup(withGauge({}), { ents: { "sensor.processor_use": "unavailable" } });
    expect(gone.text()).toContain("unavailable");
    expect(paths(gone).some((p) => p.props.fill === "#f08080")).toBe(false);
    expect((await setup(withGauge({}), { ents: { "sensor.processor_use": "busy" } })).text()).toContain("busy");
    expect((await setup(withGauge({}), { ents: {}, language: "hu" })).text()).toContain("nem elérhető");
  });

  it("missing entity, bad gauge, empty gauge, odd values", async () => {
    expect((await setup({ type: "custom:canvas-gauge-card" })).text()).toContain("Set `entity`");
    expect((await setup({ type: "custom:canvas-gauge-card", entity: "sensor.processor_use", gauge: "radial" })).text()).toContain("must be a map");
    const plain = await setup({ type: "custom:canvas-gauge-card", entity: "sensor.processor_use" });
    expect(paths(plain).length).toBeGreaterThan(5);
    const odd = await setup(withGauge({ minValue: 5, maxValue: 5, majorTicks: "x" as never, minorTicks: -1 as never, startAngle: "a" as never, width: "wide" as never, highlights: 3 as never }));
    expect(odd.find("ZStack")).toBeDefined();
  });
});

describe("canvas-gauge-card linear", () => {
  const lin = (g: Record<string, JSONValue> = {}, c: Record<string, JSONValue> = {}) => setup({ type: "custom:canvas-gauge-card", entity: "sensor.processor_use", ...c, gauge: { type: "linear-gauge", ...g } });
  it("a vertical bar with ticks, numbers, highlights, progress and a needle", async () => {
    const r = await lin({ highlights: [{ from: 80, to: 100, color: "red" }], colorBar: "#222222", colorBarProgress: "#00ff00" });
    expect(Number(r.find("ZStack").props.height)).toBeGreaterThan(Number(r.find("ZStack").props.width));
    const ps = paths(r);
    expect(ps.some((p) => p.props.stroke === "#222222" && p.props.lineCap === "round")).toBe(true);
    expect(ps.some((p) => p.props.stroke === "#ff0000")).toBe(true);
    expect(ps.some((p) => p.props.stroke === "#00ff00")).toBe(true);
    expect(ps.some((p) => p.props.fill === "#f08080")).toBe(true);
    expect(r.findAll("Text").map((t) => r.text(t))).toEqual(expect.arrayContaining(["0", "100"]));
  });
  it("horizontal when wider than tall; progress follows the value; options", async () => {
    const h = await lin({ width: 400, height: 100, minValue: 0, maxValue: 200, barBeginCircle: false, needle: false, valueBox: false, title: "T", units: "u", tickSide: "left", majorTicks: ["0", "100", "200"] });
    expect(Number(h.find("ZStack").props.width)).toBeGreaterThan(Number(h.find("ZStack").props.height));
    expect(h.text()).toContain("T");
    expect(h.text()).toContain("u");
    expect(paths(h).some((p) => p.props.fill === "#f08080")).toBe(false);
    const v = await lin({ barProgress: true, colorBarProgress: "#abcdef" });
    expect(paths(v).some((p) => p.props.stroke === "#abcdef")).toBe(true);
    expect((await lin({ barProgress: false, colorBarProgress: "#abcdef" })).findAll("Path").some((p) => p.props.stroke === "#abcdef")).toBe(false);
    expect((await lin({})).text()).toContain("042.50");
  });
});
