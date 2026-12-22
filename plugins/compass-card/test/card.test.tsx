import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { abbreviation, colourOf, directionOf, dynamicsOf, resolveStyle, roseFor } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { entities, minimal, sun, uvBands, wind } from "./fixtures.ts";

type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, JSONValue>, o: { ents?: Record<string, unknown>; language?: string; width?: number; serviceError?: "EFAILED" } = {}) =>
  render(Card, { manifest, config: { type: "custom:compass-card", ...config }, entities: (o.ents ?? entities()) as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: true }, ...(o.width ? { layout: { width: o.width } } : {}) });
const withInd = (c: Record<string, JSONValue>, ind: Record<string, JSONValue> = {}) => ({ ...minimal, ...c, indicator_sensors: [{ sensor: "sensor.wind_dir", ...ind }] }) as Record<string, JSONValue>;
const paths = (r: R) => r.findAll("Path");
const label = (r: R, l: string) => r.findAll("Text").find((t) => r.text(t) === l);

describe("compass-card model", () => {
  it("directions: numbers wrap, abbreviations in the language and in English", () => {
    expect(directionOf(370, roseFor("en", "en"))).toBe(10);
    expect(directionOf(-90, roseFor("en", "en"))).toBe(270);
    expect(directionOf("NNE", roseFor("en", "en"))).toBe(22.5);
    expect(directionOf("ÉK", roseFor("hu", "en"))).toBe(45);
    expect(directionOf("unavailable", roseFor("en", "en"))).toBeUndefined();
    expect(abbreviation(359, roseFor("de", "en"))).toBe("N");
    expect(abbreviation(112.5, roseFor("de", "en"))).toBe("OSO");
    expect(roseFor("zz", "hu")[0]).toBe("É");
  });

  it("dynamic styles: highest band at or below the value, unknown for non-numbers, object or list", () => {
    const d = dynamicsOf(uvBands);
    const at = (v: number | undefined) => resolveStyle({ color: "green", show: true }, d, () => v);
    expect(at(1)).toEqual({ color: "green", show: true });
    expect(at(3).color).toBe("yellow");
    expect(at(7.9).color).toBe("orange");
    expect(at(30).color).toBe("red");
    expect(at(undefined)).toEqual({ color: "grey", show: true });
    expect(dynamicsOf([uvBands, uvBands])).toHaveLength(2);
    expect(dynamicsOf({ bands: [{ from_value: "x" }] })[0]!.bands).toEqual([]);
  });

  it("colours: tokens, hex, short hex, rgb(), CSS names, theme variables", () => {
    expect(colourOf("accent")).toBe("accent");
    expect(colourOf("#F0f")).toBe("#ff00ff");
    expect(colourOf("rgb(255, 0, 16)")).toBe("#ff0010");
    expect(colourOf("Orange")).toBe("#ffa500");
    expect(colourOf("var(--primary-text-color)")).toBe("primary");
    expect(colourOf("var(--weird)")).toBeUndefined();
  });
});

describe("compass-card", () => {
  it("default card: circle, one outward arrow, direction text and value with the entity's unit", async () => {
    const r = await setup(minimal);
    expect(r.text()).toContain("SW");
    expect(r.text()).toContain("225");
    expect(r.text()).toContain("°");
    expect(paths(r)).toHaveLength(2);
    const [circle, arrow] = paths(r);
    expect(circle!.props.stroke).toBe("primary");
    expect(circle!.props.strokeWidth).toBe(2);
    expect(arrow!.props.fill).toBe("accent");
  });

  it("header title and icon, value sensors with decimals, units and the sensor's unit", async () => {
    const r = await setup(wind);
    expect(r.text()).toContain("Wind");
    expect(r.text()).toContain("12.3");
    expect(r.text()).toContain("km/h");
    const s = await setup(sun);
    expect(s.text()).toContain("32.3");
    expect(s.find("Icon").props.name).toBe("mdi:weather-sunny");
    expect(s.find("Icon").props.color).toBe("#ffa500");
    expect(s.text()).toContain("SE");
  });

  it("units: a `units` option wins, an attribute has none by default, units can be hidden", async () => {
    const r = await setup({ ...wind, value_sensors: [{ sensor: "sensor.wind_speed", units: "mph" }] });
    expect(r.text()).toContain("mph");
    expect(r.text()).not.toContain("km/h");
    const h = await setup({ ...wind, value_sensors: [{ sensor: "sensor.wind_speed", state_units: { show: false } }] });
    expect(h.text()).not.toContain("km/h");
    const a = await setup({ ...sun, value_sensors: [{ sensor: "sun.sun", attribute: "elevation" }] });
    expect(a.text()).toContain("32");
  });

  it("indicator.image: arrow_inward, circle, mdi icon, /local image", async () => {
    const outward = paths(await setup(withInd({}, { indicator: { image: "arrow_outward" } })))[1]!.props.d;
    const inward = paths(await setup(withInd({}, { indicator: { image: "arrow_inward" } })))[1]!.props.d;
    expect(inward).not.toBe(outward);
    const c = paths(await setup(withInd({}, { indicator: { image: "circle", color: "#ff0000" } })))[1]!;
    expect(c.props.fill).toBe("#ff0000");
    const m = await setup(withInd({ header: undefined as never }, { indicator: { image: "mdi:weather-sunset-down", size: 10, radius: 80, opacity: 0.5 } }));
    expect(m.find("Icon").props).toMatchObject({ name: "mdi:weather-sunset-down", opacity: 0.5 });
    const i = await setup(withInd({}, { indicator: { image: "/local/images/person.png", size: 30 } }));
    expect(i.find("Image").props.path).toBe("/local/images/person.png");
    expect(i.find("Image").props.width).toBeGreaterThan(20);
  });

  it("an http(s) image falls back to a circle; that is a documented gap", async () => {
    const r = await setup(withInd({}, { indicator: { image: "https://example.com/a.png" } }));
    expect(r.findAll("Image")).toHaveLength(0);
    expect(paths(r)).toHaveLength(2);
  });

  it("indicator radius and compass offset move the indicator", async () => {
    const near = paths(await setup(withInd({}, { indicator: { radius: 40, image: "circle" } })))[1]!.props.d;
    const far = paths(await setup(withInd({}, { indicator: { radius: 70, image: "circle" } })))[1]!.props.d;
    expect(near).not.toBe(far);
    const turned = paths(await setup(withInd({ compass: { north: { offset: 90 } } }, { indicator: { image: "circle" } })))[1]!.props.d;
    expect(turned).not.toBe(far);
  });

  it("compass.north / east / south / west letters in the card's language, north bold; hidden by default", async () => {
    const r = await setup({ ...minimal, language: "hu", compass: { north: { show: true, color: "red" }, east: { show: true }, south: { show: true }, west: { show: true, color: "#00ff00" } } });
    expect(label(r, "É")!.props).toMatchObject({ weight: "bold", color: "#ff0000" });
    expect(label(r, "K")).toBeDefined();
    expect(label(r, "D")).toBeDefined();
    expect(label(r, "Ny")!.props.color).toBe("#00ff00");
    expect(label(await setup(minimal), "N")).toBeUndefined();
  });

  it("circle: show, color, stroke_width; ticks: step, radius, color", async () => {
    const hidden = await setup({ ...minimal, compass: { circle: { show: false } } });
    expect(paths(hidden)).toHaveLength(1);
    const r = await setup({ ...minimal, compass: { circle: { color: "blue", stroke_width: 5 }, ticks: { show: true, step: 30, radius: 50, color: "red" } } });
    const [circle, ticks] = paths(r);
    expect(circle!.props).toMatchObject({ stroke: "#0000ff", strokeWidth: 5 });
    expect(ticks!.props.stroke).toBe("#ff0000");
    const fine = paths(await setup({ ...minimal, compass: { ticks: { show: true, step: 5 } } }))[1]!.props.dash as number[];
    const coarse = paths(await setup({ ...minimal, compass: { ticks: { show: true, step: 45 } } }))[1]!.props.dash as number[];
    expect(coarse[1]).toBeGreaterThan(fine[1]!);
    expect(paths(await setup({ ...minimal, compass: { ticks: { show: false } } }))).toHaveLength(2);
  });

  it("circle.background_image shows a /local image with its opacity", async () => {
    const r = await setup({ ...minimal, compass: { circle: { background_image: "/local/compass.png", background_opacity: 0.4 } } });
    expect(r.find("Image").props).toMatchObject({ path: "/local/compass.png", opacity: 0.4 });
  });

  it("dynamic styles on the circle, header, indicator and value, following the right sensor", async () => {
    const cfg = {
      ...sun,
      header: { ...sun.header, icon: { value: "mdi:white-balance-sunny", color: "green", dynamic_style: uvBands } },
      indicator_sensors: [{ sensor: "sensor.wind_dir", indicator: { color: "green", show: false, dynamic_style: { sensor: "sun.sun", attribute: "elevation", bands: [{ from_value: 0, show: true }] } } }],
      value_sensors: [{ sensor: "sensor.wind_speed", state_value: { color: "green", dynamic_style: { bands: [{ from_value: 10, color: "red" }] } } }],
      compass: { circle: { color: "green", dynamic_style: uvBands } },
    };
    const r = await setup(cfg);
    expect(r.find("Icon").props.color).toBe("#ffa500"); // uvi 7: header follows the first value sensor's own sensor unless the style names one
    expect(paths(r)[0]!.props.stroke).toBe("#ffa500");
    expect(paths(r)).toHaveLength(2); // indicator shown: sun elevation 32 >= 0
    const wspeed = r.findAll("Text").find((t) => r.text(t) === "12");
    expect(wspeed!.props.color).toBe("#ff0000"); // the value follows its own sensor
    const gone = await setup(cfg, { ents: { ...entities(), "sun.sun": { state: "below_horizon", attributes: { azimuth: 10, elevation: -3 } } } });
    expect(paths(gone)).toHaveLength(1);
    const unknown = await setup(cfg, { ents: { ...entities(), "sensor.uvi": "unavailable" } });
    expect(paths(unknown)[0]!.props.stroke).toBe("#808080");
  });

  it("unknown_direction: north (default), last, hide", async () => {
    const gone = { ...entities(), "sensor.wind_dir": "unavailable" };
    const north = await setup(minimal, { ents: gone });
    expect(north.text()).toContain("unavailable");
    expect(paths(north)).toHaveLength(2);
    const hide = await setup({ ...minimal, unknown_direction: "hide" }, { ents: gone });
    expect(paths(hide)).toHaveLength(1);
    expect(hide.text()).not.toContain("unavailable");
    const last = await setup({ ...minimal, unknown_direction: "last" }, { ents: entities() });
    const before = paths(last)[1]!.props.d;
    await last.setEntity("sensor.wind_dir", "unavailable");
    expect(paths(last)[1]!.props.d).toBe(before);
    expect(last.text()).toContain("SW");
  });

  it("several indicators; entries beyond ten and entries without a sensor are dropped", async () => {
    const r = await setup({ ...minimal, indicator_sensors: [{ sensor: "sensor.wind_dir" }, { sensor: "sensor.friend_dir", indicator: { image: "circle" } }, { nothing: 1 }] });
    expect(paths(r)).toHaveLength(3);
    const many = await setup({ ...minimal, indicator_sensors: Array.from({ length: 14 }, () => ({ sensor: "sensor.wind_dir" })) });
    expect(paths(many)).toHaveLength(11);
  });

  it("the direction state can be an abbreviation; the language option changes the letters", async () => {
    const r = await setup({ ...minimal, language: "de", indicator_sensors: [{ sensor: "sensor.wind_name" }] });
    expect(r.text()).toContain("NNO");
    expect((await setup({ ...minimal, language: "hu" })).text()).toContain("DNy");
    expect((await setup(minimal, { language: "hu" })).text()).toContain("DNy");
  });

  it("scale zooms the compass; auto scale keeps far indicators inside the card", async () => {
    const full = await setup(minimal);
    const half = await setup({ ...minimal, compass: { scale: 50 } });
    expect(Number(half.find("ZStack").props.width)).toBeLessThan(Number(full.find("ZStack").props.width));
    const wide = await setup(withInd({}, { indicator: { radius: 90 } }));
    expect(Number(wide.find("ZStack").props.width)).toBeLessThanOrEqual(342);
    const narrow = await setup(minimal, { width: 200 });
    expect(Number(narrow.find("ZStack").props.width)).toBeLessThanOrEqual(184);
  });

  it("tap actions: the card opens the first indicator's more-info by default; sensors have their own", async () => {
    const r = await setup({ ...wind, value_sensors: [{ sensor: "sensor.wind_speed", tap_action: { action: "more-info" } }] });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Compass"));
    expect(r.actions).toEqual([{ action: { action: "more-info" }, entity: "sensor.wind_dir" }]);
    await r.press(r.findAll("Pressable").find((p) => String(p.props.accessibilityLabel).includes("12 km/h"))!);
    expect(r.actions.at(-1)).toEqual({ action: { action: "more-info" }, entity: "sensor.wind_speed" });
  });

  it("tap_action: navigate, perform-action with a service from the config, toggle, none, url", async () => {
    const card = (a: Record<string, JSONValue>) => setup({ ...wind, tap_action: a });
    const nav = await card({ action: "navigate", navigation_path: "/lovelace/map" });
    await nav.press(nav.find("Pressable"));
    expect(nav.actions[0]!.action.action).toBe("navigate");
    const call = await setup({ ...wind, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.kitchen" } } }, { ents: { ...entities(), ...mock.entities(mock.light("light.kitchen")) } });
    await call.press(call.find("Pressable"));
    expect(call.calls).toEqual([{ domain: "light", service: "turn_on", data: {}, target: { entity_id: "light.kitchen" } }]);
    const legacy = await setup({ ...wind, tap_action: { action: "call-service", service: "light.turn_on", service_data: { entity_id: "light.kitchen" } } }, { ents: { ...entities(), ...mock.entities(mock.light("light.kitchen")) } });
    await legacy.press(legacy.find("Pressable"));
    expect(legacy.calls).toHaveLength(1);
    const tog = await card({ action: "toggle", entity: "sensor.wind_dir" });
    await tog.press(tog.find("Pressable"));
    expect(tog.calls[0]).toMatchObject({ domain: "sensor", service: "toggle" });
    const none = await card({ action: "none" });
    await none.press(none.find("Pressable"));
    expect(none.actions).toHaveLength(0);
    const url = await card({ action: "url", url: "https://example.com" });
    await url.press(url.find("Pressable"));
    expect(url.text()).toContain("not available");
  });

  it("a failed tap action is reported", async () => {
    const r = await setup({ ...wind, tap_action: { action: "navigate", navigation_path: "nowhere" } });
    await r.press(r.find("Pressable"));
    expect(r.text()).toContain("failed");
  });

  it("missing, empty and invalid config show a message", async () => {
    expect((await setup({})).text()).toContain("indicator_sensors");
    expect((await setup({ indicator_sensors: [] })).text()).toContain("indicator_sensors");
    expect((await setup({ indicator_sensors: [{ foo: 1 }] })).text()).toContain("must be a list");
    expect((await setup({}, { language: "hu" })).text()).toContain("legalább egy");
  });

  it("unavailable and non-numeric sensors render without crashing", async () => {
    const r = await setup(wind, { ents: { ...entities(), "sensor.wind_speed": "unavailable", "sensor.wind_dir": "unknown" } });
    expect(r.text()).toContain("unavailable");
    expect(r.text()).toContain("unknown");
    const odd = await setup(wind, { ents: { ...entities(), "sensor.wind_speed": "windy" } });
    expect(odd.text()).toContain("windy");
    const missing = await setup(minimal, { ents: {} });
    expect(missing.text()).toContain("unavailable");
  });

  it("debug, test_gui and an unknown language are accepted and ignored", async () => {
    const r = await setup({ ...minimal, debug: true, test_gui: true, language: "xx" });
    expect(r.text()).toContain("SW");
  });
});
