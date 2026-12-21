import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { colorAtPos, colourOf, parseJson, stopsOf, themed } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, segs, simple } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; theme?: "light" | "dark"; serviceError?: "EFAILED"; templates?: Record<string, string> } = {}) =>
  render(Card, { manifest, config: { ...simple, ...config }, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, templates: o.templates, theme: { colorScheme: o.theme ?? "dark" }, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const paths = (r: R) => r.findAll("Path");
const strokes = (r: R) => paths(r).filter((p) => p.props.stroke !== undefined && p.props.trimEnd !== undefined);
const fillArc = (r: R) => paths(r).find((p) => p.props.trimEnd !== undefined && p.props.opacity === undefined);
const txt = (r: R, t: string) => r.findAll("Text").find((n) => r.text(n) === t);

describe("model", () => {
  it("colours: HA palette variables, light/dark maps", () => {
    expect(colourOf("var(--green-color)")).toBe("#4caf50");
    expect(colourOf("var(--amber-color)")).toBe("#ffc107");
    expect(colourOf("var(--purple-color)")).toBe("#926bc7");
    expect(colourOf("rgb(255, 255, 0)")).toBe("#ffff00");
    expect(themed({ light: "#111", dark: "#eee" }, true)).toBe("#eee");
    expect(themed({ light: "#111" }, true)).toBe("#111");
    expect(themed("red", false)).toBe("red");
  });
  it("segment stops: from colours sit at the midpoint to the next, pos stops are exact, percentages", () => {
    const a = stopsOf([{ from: 0, color: "#000000" }, { from: 50, color: "#ffffff" }], 0, 100);
    expect(a.stops.map((x) => x.pos)).toEqual([0.25, 0.75]);
    expect(a.froms.map((x) => x.from)).toEqual([0, 50]);
    expect(colorAtPos(a.stops, 0.5)).toBe("#808080");
    expect(stopsOf([{ pos: -1, color: "red" }, { pos: 0.5, color: "blue" }], 0, 10).stops.map((x) => x.pos)).toEqual([-1, 0.5]);
    expect(stopsOf([{ from: "50%", color: "red" }], 0, 200).froms[0]!.from).toBe(100);
    expect(stopsOf("nope", 0, 1).stops).toEqual([]);
  });
  it("lists and dicts from templates (tojson or Python style)", () => {
    expect(parseJson('[{"from": 0}]')).toEqual([{ from: 0 }]);
    expect(parseJson("{'icon': 'mdi:battery', 'ok': True}")).toEqual({ icon: "mdi:battery", ok: true });
    expect(parseJson("plain")).toBeUndefined();
  });
});

describe("gauge-card-pro", () => {
  it("a severity gauge: track, fill to the value, the value text with unit", async () => {
    const r = await setup({});
    expect(r.text()).toContain("21.5");
    expect(r.text()).toContain("°C");
    expect(fillArc(r)!.props).toMatchObject({ trimStart: 0, trimEnd: 0.54, stroke: "accent", strokeWidth: 15 });
    expect(paths(r)[0]!.props.opacity).toBe(0.25);
  });

  it("attribute, min and max, header, value overrides the state", async () => {
    const a = await setup({ entity: "sensor.attr", attribute: "level", max: 130 });
    expect(fillArc(a)!.props.trimEnd).toBe(0.5);
    expect((await setup({ header: "Living room" })).text()).toContain("Living room");
    const v = await setup({ value: 30 });
    expect(fillArc(v)!.props.trimEnd).toBe(0.75);
    const noEntity = await setup({ entity: undefined as never, value: 10 }, { ents: {} });
    expect(fillArc(noEntity)!.props.trimEnd).toBe(0.25);
  });

  it("segments colour the fill: basic, interpolation and gradient modes", async () => {
    expect(fillArc(await setup({ segments: segs }))!.props.stroke).toBe("#ffa500");
    const high = { ...entities(), "sensor.temp": "35" };
    expect(fillArc(await setup({ segments: segs }, { ents: high }))!.props.stroke).toBe("#f44336");
    const interp = fillArc(await setup({ segments: segs, severity_color_mode: "interpolation" }))!.props.stroke;
    expect(interp).not.toBe("#ffa500");
    expect(String(interp)).toMatch(/^#[0-9a-f]{6}$/);
    const grad = await setup({ segments: segs, severity_color_mode: "gradient", gradient_resolution: "low" });
    expect(strokes(grad).length).toBeGreaterThan(5);
    expect(new Set(strokes(grad).map((p) => p.props.stroke)).size).toBeGreaterThan(2);
  });

  it("gradient_background, gradient_resolution and pos segments", async () => {
    const bg = await setup({ segments: segs, gradient_background: true, gradient_resolution: "very_low" });
    expect(paths(bg).filter((p) => p.props.opacity === 0.35).length).toBeGreaterThanOrEqual(8);
    const fine = await setup({ segments: segs, gradient_background: true, gradient_resolution: 40 });
    expect(paths(fine).filter((p) => p.props.opacity === 0.35).length).toBeGreaterThan(paths(bg).filter((p) => p.props.opacity === 0.35).length);
    const pos = await setup({ segments: [{ pos: 0, color: "red" }, { pos: 1, color: "blue" }], severity_color_mode: "interpolation" });
    expect(String(fillArc(pos)!.props.stroke)).toMatch(/^#/);
  });

  it("severity_centered fills from the middle; marker; round", async () => {
    const lo = await setup({ severity_centered: true, value: 10 });
    expect(fillArc(lo)!.props).toMatchObject({ trimStart: 0.25, trimEnd: 0.5 });
    const hi = await setup({ severity_centered: true });
    expect(fillArc(hi)!.props).toMatchObject({ trimStart: 0.5, trimEnd: 0.54 });
    expect(fillArc(await setup({ round: "full" }))!.props.lineCap).toBe("round");
    expect(fillArc(await setup({ round: "off" }))!.props.lineCap).toBe("butt");
    const mk = await setup({ marker: true });
    expect(paths(mk).some((p) => p.props.fill === "primary")).toBe(true);
  });

  it("needle gauge: solid segments or a gradient behind a needle; needle colour; ha style", async () => {
    const r = await setup({ needle: true, segments: segs });
    expect(paths(r).filter((p) => p.props.trimEnd !== undefined)).toHaveLength(3);
    const needle = paths(r).pop()!;
    expect(needle.props.fill).toBe("primary");
    expect(String(needle.props.d)).toMatch(/Z$/);
    const coloured = paths(await setup({ needle: true, needle_color: { light: "#000000", dark: "#ff00ff" } })).pop()!;
    expect(coloured.props.fill).toBe("#ff00ff");
    const light = paths(await setup({ needle: true, needle_color: { light: "#000000", dark: "#ff00ff" } }, { theme: "light" })).pop()!;
    expect(light.props.fill).toBe("#000000");
    const g = await setup({ needle: true, segments: segs, gradient: true });
    expect(paths(g).filter((p) => p.props.trimEnd !== undefined).length).toBeGreaterThan(10);
    const ha = paths(await setup({ needle: true, needle_style: "ha" })).pop()!;
    expect(ha.props.fill).toBe("none");
    expect(String(ha.props.d)).toMatch(/^M[\d.-]+ [\d.-]+L/);
    expect(paths(await setup({ needle: true })).filter((p) => p.props.trimEnd !== undefined)).toHaveLength(0); // plain track, no segments, no fill
  });

  it("shapes: custom needle shapes", async () => {
    const r = await setup({ needle: true, shapes: { main_needle: "M -40 0 L -30 -3 L -30 3 Z" } });
    expect(String(paths(r).pop()!.props.d)).toContain("L");
    const dflt = String(paths(await setup({ needle: true })).pop()!.props.d);
    expect(String(paths(r).pop()!.props.d)).not.toBe(dflt);
  });

  it("inner gauge: severity, static, needle and on_main modes, own min and max, layout equal", async () => {
    const base = { entity2: "sensor.target", inner: { max: 100 } };
    const sev = await setup(base);
    const radii = (r: R) => new Set(paths(r).map((p) => /A([\d.]+) /.exec(String(p.props.d))?.[1]));
    expect(radii(sev)).toContain("44");
    expect(radii(sev)).toContain("32");
    const stat = await setup({ ...base, inner: { mode: "static", segments: segs, min: 0, max: 100 } });
    expect(paths(stat).filter((p) => String(p.props.d).includes("A32 ") && p.props.trimEnd !== undefined)).toHaveLength(3);
    const needle = await setup({ ...base, inner: { mode: "needle", needle_color: "#00ff00" } });
    expect(paths(needle).some((p) => p.props.fill === "#00ff00")).toBe(true);
    const onMain = await setup({ ...base, inner: { mode: "on_main", min: 0, max: 100 } });
    expect(radii(onMain)).not.toContain("32");
    expect(paths(onMain).some((p) => p.props.fill === "primary")).toBe(true);
    expect(fillArc(await setup({ ...base, inner: { min: 0, max: 200 } }))).toBeDefined();
    const equal = await setup({ ...base, layout: "equal" });
    expect(radii(equal)).toContain("35");
    const innerFill = paths(await setup(base)).find((p) => String(p.props.d).includes("A32 ") && p.props.trimEnd !== undefined && p.props.opacity === undefined)!;
    expect(innerFill.props.trimEnd).toBe(0.6);
    const innerAttr = await setup({ entity2: "sensor.attr", inner: { attribute: "level", min: 0, max: 130 } });
    expect(paths(innerAttr).find((p) => String(p.props.d).includes("A32 ") && p.props.opacity === undefined)!.props.trimEnd).toBe(0.5);
  });

  it("min and max indicators and the setpoint: types, colours, labels", async () => {
    const r = await setup({
      min_indicator: { type: "entity", value: "sensor.min_today", color: "#00aaff", label: true, precision: 0, opacity: 0.5 },
      max_indicator: { type: "number", value: 30, label: true, label_color: "#222222" },
      setpoint: { type: "attribute", value: "min_temp", color: "blue", label: true, precision: 1 },
    });
    const ticks = paths(r).filter((p) => p.props.strokeWidth === 2);
    expect(ticks).toHaveLength(2);
    expect(ticks[0]!.props).toMatchObject({ stroke: "#00aaff", opacity: 0.5 });
    expect(r.text()).toContain("12");
    expect(r.text()).toContain("30");
    expect(paths(r).some((p) => p.props.fill === "#0000ff")).toBe(false); // attribute of sensor.temp is missing: no setpoint
    const sp = await setup({ entity: "sensor.attr", attribute: "level", max: 100, setpoint: { type: "attribute", value: "min_temp", label: true, precision: 1 } });
    expect(sp.text()).toContain("3.0");
    expect(paths(sp).some((p) => p.props.fill === "error")).toBe(true);
    const tpl = await setup({ max_indicator: { type: "template", value: "{{ 25 }}" } });
    expect(paths(tpl).filter((p) => p.props.strokeWidth === 2)).toHaveLength(1);
    const inner = await setup({ entity2: "sensor.target", inner: { max_indicator: { type: "number", value: 80 } } });
    expect(paths(inner).filter((p) => p.props.strokeWidth === 2)).toHaveLength(1);
  });

  it("value texts: value, colour, unit, unit before value, font reduction, icon(), empty strings", async () => {
    const r = await setup({ value_texts: { primary: { value: "Warm", color: "#ff0000", unit_of_measurement: "deg", unit_before_value: true, font_size_reduction: 10 } } });
    expect(r.text()).toContain("deg");
    expect(r.text()).toContain("Warm");
    const order = r.findAll("Text").map((t) => r.text(t));
    expect(order.indexOf("deg")).toBeLessThan(order.indexOf("Warm"));
    expect(txt(r, "Warm")!.props.color).toBe("#ff0000");
    const small = Number(txt(r, "Warm")!.props.size), big = Number(txt(await setup({}), "21.5")!.props.size);
    expect(small).toBeLessThan(big);
    const icon = await setup({ value_texts: { primary: { value: "icon(mdi:gauge)" } } });
    expect(icon.findAll("Icon").some((i) => i.props.name === "mdi:gauge")).toBe(true);
    const none = await setup({ value_texts: { primary: { value: "", unit_of_measurement: "" } } });
    expect(none.findAll("Text")).toHaveLength(0);
    const legacy = await setup({ primary: "Hi", primary_unit: "u" });
    expect(legacy.text()).toContain("Hi");
    expect(legacy.text()).toContain("u");
  });

  it("secondary value text above the primary with an inner gauge, below without", async () => {
    const withInner = await setup({ entity2: "sensor.target", inner: {} });
    const t = withInner.findAll("Text").map((x) => withInner.text(x));
    expect(t.indexOf("60")).toBeLessThan(t.indexOf("21.5"));
    const without = await setup({ entity2: "sensor.target" });
    const t2 = without.findAll("Text").map((x) => without.text(x));
    expect(t2.indexOf("21.5")).toBeLessThan(t2.indexOf("60"));
    const custom = await setup({ entity2: "sensor.target", value_texts: { secondary: { value: "Humidity", color: "orange", unit_of_measurement: "" } } });
    expect(custom.text()).toContain("Humidity");
  });

  it("titles and icons: battery with threshold, hvac-mode, swing-mode, template", async () => {
    const r = await setup({ titles: { primary: { value: "Temperature", color: "red", font_size: "20px" }, secondary: { value: "Indoor" } } });
    expect(r.text()).toContain("Temperature");
    expect(r.text()).toContain("Indoor");
    expect(txt(r, "Temperature")!.props.color).toBe("#ff0000");
    expect(Number(txt(r, "Temperature")!.props.size)).toBeGreaterThan(Number(txt(r, "Indoor")!.props.size));
    const b = await setup({ icons: { left: { type: "battery", value: "sensor.phone_battery", state: "binary_sensor.charging", threshold: 50 }, right: { type: "hvac-mode", value: "climate.ac" } } });
    expect(b.text()).toContain("18%");
    expect(b.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:battery-charging-20", "mdi:snowflake"]));
    expect((await setup({ icons: { left: { type: "battery", value: "sensor.phone_battery", threshold: 10 } } })).findAll("Icon")).toHaveLength(0);
    expect((await setup({ icons: { left: { type: "battery", value: "sensor.phone_battery", hide_label: true } } })).text()).not.toContain("18%");
    const sw = await setup({ icons: { left: { type: "swing-mode", value: "climate.ac" } } });
    expect(sw.find("Icon").props.name).toBe("mdi:arrow-oscillating-off");
    const iconTpl = "{{ {'icon': 'mdi:flash', 'color': 'orange', 'label': '5 W'} | tojson }}";
    const tpl = await setup({ icons: { right: { type: "template", value: iconTpl } } }, { templates: { [iconTpl]: '{"icon": "mdi:flash", "color": "orange", "label": "5 W"}' } });
    expect(tpl.text()).toContain("5 W");
    expect(tpl.find("Icon").props.name).toBe("mdi:flash");
    const act = await setup({ icons: { left: { type: "hvac-mode", value: "climate.ac", tap_action: { action: "more-info", entity: "climate.ac" } } } });
    await act.press(act.findAll("Pressable").find((p) => p.props.onPress !== undefined && p.props.accessibilityLabel === undefined)!);
    expect(act.actions[0]).toMatchObject({ entity: "climate.ac" });
  });

  it("templates: min, max, value, texts and colours rendered by Home Assistant", async () => {
    const r = await setup({ max: "{{ states('sensor.max_limit') | float }}", value: "{{ states(entity) | float + 1 }}", titles: { primary: { value: "{{ 'Hello' }}", color: "{{ 'red' }}" } } });
    expect(r.requests.filter((q) => q.kind === "template").length).toBe(4);
    expect(txt(r, "Hello")!.props.color).toBe("#ff0000");
    expect(fillArc(r)!.props.trimEnd).toBeCloseTo(22.5 / 40, 2);
    expect(r.text()).toContain("22.5");
    const segTpl = "{{ [{'from': 0, 'color': 'green'}, {'from': 20, 'color': 'red'}] | tojson }}";
    const seg = await setup({ segments: segTpl }, { templates: { [segTpl]: '[{"from": 0, "color": "green"}, {"from": 20, "color": "red"}]' } });
    expect(fillArc(seg)!.props.stroke).toBe("#ff0000");
  });

  it("actions: tap (default more-info), hold, double tap, per value text, none, failing", async () => {
    const r = await setup({ hold_action: { action: "navigate", navigation_path: "/lovelace/climate" }, double_tap_action: { action: "toggle", entity: "light.kitchen" } });
    await r.press(r.find("Pressable"));
    await r.longPress(r.find("Pressable"));
    await r.doubleTap(r.find("Pressable"));
    expect(r.actions.map((a) => a.action.action)).toEqual(["more-info", "navigate", "toggle"]);
    const text = await setup({ value_texts: { primary: { tap_action: { action: "more-info", entity: "sensor.target" } } } });
    await text.press(text.findAll("Pressable")[1]!);
    expect(text.actions[0]).toEqual({ action: { action: "more-info", entity: "sensor.target" }, entity: "sensor.target" });
    const none = await setup({ tap_action: { action: "none" } });
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
    const bad = await setup({ tap_action: { action: "url", url: "https://example.com" } });
    await bad.press(bad.find("Pressable"));
    expect(bad.text()).toContain("failed");
  });

  it("features: adjust-temperature, mode pickers, pages and the overview", async () => {
    const f = [{ type: "overview" }, { type: "adjust-temperature" }, { type: "climate-hvac-modes", hvac_modes: ["off", "cool", "heat"] }, { type: "climate-fan-modes" }, { type: "climate-preset-modes" }, { type: "climate-swing-modes", swing_modes: ["off", "both"] }];
    const r = await setup({ feature_entity: "climate.ac", features: f });
    expect(r.text()).toContain("22");
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Raise"));
    expect(r.calls[0]).toMatchObject({ domain: "climate", service: "set_temperature", data: { temperature: 22.5 }, target: { entity_id: "climate.ac" } });
    await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("Page 2")));
    expect(r.find("Picker").props.options).toEqual([{ value: "off", label: "Off" }, { value: "cool", label: "Cool" }, { value: "heat", label: "Heat" }]);
    await r.pick(r.find("Picker"), "heat");
    expect(r.calls.at(-1)).toMatchObject({ service: "set_hvac_mode", data: { hvac_mode: "heat" } });
    await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("Page 3")));
    await r.pick(r.find("Picker"), "high");
    expect(r.calls.at(-1)).toMatchObject({ service: "set_fan_mode", data: { fan_mode: "high" } });
    await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("Page 4")));
    await r.pick(r.find("Picker"), "boost");
    expect(r.calls.at(-1)).toMatchObject({ service: "set_preset_mode", data: { preset_mode: "boost" } });
    await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("Page 5")));
    await r.pick(r.find("Picker"), "both");
    expect(r.calls.at(-1)).toMatchObject({ service: "set_swing_mode", data: { swing_mode: "both" } });
    expect(r.calls).toHaveLength(5);
  });

  it("custom feature: controls call their actions, highlight with active_state and operators", async () => {
    const controls = [
      { icon: "mdi:lightbulb", action: "light.toggle", entity: "light.kitchen", active_state: "on", icon_color: "var(--amber-color)" },
      { icon: "mdi:brightness-7", action: "light.turn_on", entity: "light.kitchen", attribute: "brightness", active_operator: "gt", active_state: 127, data: { brightness_pct: 100 } },
      { icon: "mdi:brightness-5", action: "light.turn_on", entity: "light.kitchen", attribute: "brightness", active_operator: ">=", active_state: 255 },
      { icon: "mdi:x", action: "light.turn_off", entity: "light.kitchen", active_state: "on", active_operator: "ne" },
    ];
    const r = await setup({ features: [{ type: "custom", page_icon: "mdi:lightbulb-group", controls }] });
    const bs = r.findAll("Pressable").filter((p) => String(p.props.accessibilityLabel).startsWith("mdi:"));
    expect(bs).toHaveLength(4);
    expect(bs.map((b) => b.props.backgroundOpacity)).toEqual([0.3, 0.3, 0.12, 0.12]);
    await r.press(bs[0]!);
    await r.press(bs[1]!);
    expect(r.calls).toEqual([
      { domain: "light", service: "toggle", data: {}, target: { entity_id: "light.kitchen" } },
      { domain: "light", service: "turn_on", data: { brightness_pct: 100 }, target: { entity_id: "light.kitchen" } },
    ]);
    const failed = await setup({ features: [{ type: "custom", controls: [{ icon: "mdi:a", action: "light.toggle", entity: "light.kitchen" }] }] }, { serviceError: "EFAILED" });
    await failed.press(failed.findAll("Pressable").find((p) => p.props.accessibilityLabel === "mdi:a")!);
    expect(failed.text()).toContain("failed");
  });

  it("missing config, unavailable and non-numeric states, Hungarian", async () => {
    expect((await render(Card, { manifest, config: { type: "custom:gauge-card-pro" }, entities: {} })).text()).toContain("Set `entity`");
    expect((await render(Card, { manifest, config: { type: "custom:gauge-card-pro" }, entities: {}, locale: { language: "hu", uses24h: true } })).text()).toContain("Add meg");
    const gone = await setup({}, { ents: { ...entities(), "sensor.temp": "unavailable" } });
    expect(gone.text()).toContain("unavailable");
    expect(fillArc(gone)).toBeUndefined();
    const odd = await setup({}, { ents: { ...entities(), "sensor.temp": "warm" } });
    expect(odd.text()).toContain("warm");
    const missing = await setup({ entity: "sensor.nope" }, { ents: {} });
    expect(missing.text()).toContain("sensor.nope not found");
    const fit = Number(txt(gone, "unavailable")!.props.size);
    expect(fit).toBeLessThan(40);
    expect(fit * 11 * 0.56).toBeLessThanOrEqual(320 * 0.55 + 6);
  });

  it("ignores wrongly typed options and options it can't show", async () => {
    const r = await setup({ min: "x" as never, max: [] as never, segments: 5 as never, inner: 3 as never, icons: "no" as never, titles: 1 as never, hide_background: true, animation_speed: "fast", entity_id: ["sensor.temp"] });
    expect(r.text()).toContain("21.5");
  });

  it("scales with the card width", async () => {
    const narrow = await setup({}, { width: 160 });
    const wide = await setup({}, { width: 358 });
    expect(Number(narrow.find("ZStack").props.width)).toBeLessThanOrEqual(144);
    expect(Number(wide.find("ZStack").props.width)).toBe(320);
  });
});
