import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { batteryIcon, compareColor, formatValue, readValue, totals, type Item } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const base = [{ entity: "sensor.home", preset: "home" }, { entity: "sensor.solar", preset: "solar" }, { entity: "sensor.battery", preset: "battery" }, { entity: "sensor.grid", preset: "grid" }];
type O = { language?: string; serviceError?: "EFAILED"; childCards?: Record<string, string> };
const setup = (config: Record<string, JSONValue>, o: O = {}) => render(Card, { manifest, config: { type: "custom:power-distribution-card", entities: base, ...config } as never, entities: ents() as never, locale: { language: o.language ?? "en", uses24h: true }, serviceError: o.serviceError, childCards: o.childCards });
const arrows = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Icon").filter((i) => /arrow|chevron/.test(String(i.props.name)));

const item = (value: number, o: Partial<Item> = {}): Item => ({ idx: 0, def: {}, placeholder: false, name: "", icon: "", value, raw: value, producer: false, consumer: false, excluded: false, unit: "W", ...o });

describe("model", () => {
  it("values: kW, invert, attribute", () => {
    const e = { entity_id: "a", state: "1.5", attributes: { unit_of_measurement: "kW", x: "7" }, last_changed: "", last_updated: "" };
    expect(readValue(e, {})).toBe(1500);
    expect(readValue(e, { invert_value: true })).toBe(-1500);
    expect(readValue(e, { attribute: "x", unit_of_measurement: "W" })).toBe(7);
    expect(readValue({ ...e, state: "unavailable" }, {})).toBeUndefined();
    expect(readValue(undefined, {})).toBeUndefined();
  });
  it("display units and decimals", () => {
    expect(formatValue(1500, {}, "en", { abs: true })).toEqual({ text: "1,500.00", unit: "W" });
    expect(formatValue(1500, { unit_of_display: "kW", decimals: 1 }, "en", { abs: true })).toEqual({ text: "1.5", unit: "kW" });
    expect(formatValue(-500, { unit_of_display: "adaptive", decimals: 0 }, "en", { abs: false })).toEqual({ text: "-500", unit: "W" });
    expect(formatValue(-2500, { unit_of_display: "adaptive", decimals: 1 }, "en", { abs: true })).toEqual({ text: "2.5", unit: "kW" });
  });
  it("autarky and ratio", () => {
    const t = totals([item(3000, { producer: true }), item(-2000, { consumer: true }), item(-1000, { consumer: true, excluded: true })]);
    expect(t).toMatchObject({ production: 3000, consumption: 2000, autarky: 100, ratio: 67 });
    expect(totals([item(1000, { producer: true }), item(-4000, { consumer: true })]).autarky).toBe(25);
    expect(totals([]).autarky).toBe(0);
    expect(totals([item(-100, { consumer: true })]).ratio).toBe(0);
  });
  it("colours by comparison and battery icons", () => {
    expect(compareColor({ bigger: "green", smaller: "red" }, 5, 0)).toBe("#008000");
    expect(compareColor({ bigger: "green", smaller: "red" }, -5, 0)).toBe("#ff0000");
    expect(compareColor({ bigger: "green", equal: "" }, 0, 0)).toBeUndefined();
    expect(compareColor("x", 1, 0)).toBeUndefined();
    expect(batteryIcon(64)).toBe("mdi:battery-60");
    expect(batteryIcon(100)).toBe("mdi:battery");
    expect(batteryIcon(2)).toBe("mdi:battery-outline");
  });
});

describe("power-distribution-card", () => {
  it("title, presets with names, icons and values", async () => {
    const r = await setup({ title: "Power" });
    for (const t of ["Power", "Home", "Solar", "Battery", "Grid", "3,100.00 W", "3,400.00 W", "1,200.00 W"]) expect(r.text()).toContain(t);
    const icons = r.findAll("Icon").map((i) => i.props.name);
    for (const n of ["mdi:home-assistant", "mdi:solar-power", "mdi:battery-outline", "mdi:transmission-tower"]) expect(icons).toContain(n);
  });
  it("every preset has a default name and icon", async () => {
    const presets = ["battery", "car_charger", "consumer", "grid", "home", "hydro", "pool", "producer", "solar", "wind", "heating"];
    const r = await setup({ entities: presets.map((p) => ({ entity: "sensor.solar", preset: p })) });
    for (const n of ["Battery", "Car charger", "Consumer", "Grid", "Home", "Hydro", "Pool", "Producer", "Solar", "Wind", "Heating"]) expect(r.text()).toContain(n);
    expect(r.findAll("Icon").map((i) => i.props.name)).toEqual(expect.arrayContaining(["mdi:car-electric", "mdi:lightbulb", "mdi:hydro-power", "mdi:pool", "mdi:lightning-bolt-outline", "mdi:wind-turbine", "mdi:radiator"]));
  });
  it("placeholders keep their place", async () => {
    const r = await setup({ entities: [{ entity: "sensor.solar", preset: "solar" }, {}, { preset: "placeholder" }, { entity: "sensor.home", preset: "home" }] });
    expect(r.text()).toContain("Solar");
    expect(r.text()).toContain("Home");
  });
  it("custom name, icon, attribute and unit", async () => {
    const r = await setup({ entities: [{ entity: "climate.heating", attribute: "current_temperature", name: "Dishwasher", icon: "mdi:dishwasher", unit_of_measurement: "W", preset: "consumer" }] });
    expect(r.text()).toContain("Dishwasher");
    expect(r.text()).toContain("21.50 W");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:dishwasher")).toBe(true);
  });
  it("value options: decimals, display_abs, invert_value, threshold, units", async () => {
    const r = await setup({ entities: [{ entity: "sensor.home", preset: "home", display_abs: false, decimals: 0 }, { entity: "sensor.solar", preset: "solar", invert_value: true, display_abs: false, decimals: 1 }, { entity: "sensor.grid", preset: "grid", unit_of_display: "adaptive" }, { entity: "sensor.small", preset: "producer", threshold: 2 }] });
    expect(r.text()).toContain("-3,100 W");
    expect(r.text()).toContain("-3,400.0 W");
    expect(r.text()).toContain("1.20 kW");
    expect(r.text()).toContain("0.00 W");
  });
  it("arrows: directions, invert, hide, colours", async () => {
    const r = await setup({ animation: "none", entities: [{ entity: "sensor.solar", preset: "solar" }, { entity: "sensor.home", preset: "home" }] });
    // left column (index 0): production flows to the centre; right column: production flows to the centre (left arrow)
    expect(arrows(r)[0]!.props.name).toBe("mdi:arrow-right");
    expect(arrows(r)[1]!.props.name).toBe("mdi:arrow-right");
    const inv = await setup({ animation: "none", entities: [{ entity: "sensor.solar", preset: "solar", invert_arrow: true }] });
    expect(arrows(inv)[0]!.props.name).toBe("mdi:arrow-left");
    expect(arrows(await setup({ entities: [{ entity: "sensor.solar", preset: "solar", hide_arrows: true }] }))).toHaveLength(0);
    const col = await setup({ animation: "none", entities: [{ entity: "sensor.solar", preset: "solar", arrow_color: { bigger: "#00ff00" }, icon_color: { bigger: "#ff00ff" } }] });
    expect(arrows(col)[0]!.props.color).toBe("#00ff00");
    expect(col.find("Icon", (n) => n.props.name === "mdi:solar-power").props.color).toBe("#ff00ff");
    const th = await setup({ animation: "none", entities: [{ entity: "sensor.solar", preset: "solar", color_threshold: 5000, arrow_color: { smaller: "#112233" } }] });
    expect(arrows(th)[0]!.props.color).toBe("#112233");
  });
  it("animation: slide draws dashes that flow, flash dims in turns, none is static", async () => {
    const slide = await setup({ animation: "slide" });
    expect(slide.findAll("Path").some((p) => p.props.flowSpeed !== undefined)).toBe(true);
    const flash = await setup({ animation: "flash" });
    const op = () => arrows(flash)[0]!.props.opacity;
    const a = op();
    await flash.advance(1000);
    expect(op()).not.toBe(a);
    const none = await setup({ animation: "none" });
    expect(none.findAll("Path").some((p) => p.props.flowSpeed !== undefined)).toBe(false);
  });
  it("centre bars: autarky, ratio, custom entity with bounds, invert, colours", async () => {
    const r = await setup({ center: { type: "bars", bars: [{ preset: "autarky", name: "Own" }, { preset: "ratio" }, { entity: "sensor.battery_pct", preset: "", name: "Charge", lower_bound: 20, upper_bound: 80, bar_color: "#00ff00", bar_bg_color: "#333333" }, { entity: "sensor.autarky", preset: "", invert_value: true, name: "Inv" }] } });
    expect(r.text()).toContain("Own");
    expect(r.text()).toContain("Ratio");
    expect(r.text()).toContain("64 %");
    expect(r.text()).toContain("-72 %");
    const fills = r.findAll("Path").map((p) => p.props.fill);
    expect(fills).toContain("#00ff00");
    expect(fills).toContain("#333333");
    const full = await setup({ center: { type: "bars", bars: [{ preset: "autarky" }] } });
    expect(full.text()).toMatch(/\d+ %/);
  });
  it("centre bars: taps", async () => {
    const r = await setup({ center: { type: "bars", bars: [{ entity: "sensor.battery_pct", name: "B", tap_action: { action: "more-info" }, double_tap_action: { action: "navigate", navigation_path: "/b" } }] } });
    const p = r.findAll("Pressable").find((x) => x.props.onDoubleTap !== undefined)!;
    await r.press(p);
    expect(r.actions.at(-1)!.action).toMatchObject({ action: "more-info" });
    await r.doubleTap(p);
    expect(r.actions.at(-1)!.action).toMatchObject({ navigation_path: "/b" });
  });
  it("centre card renders a child card; none renders nothing", async () => {
    const r = await setup({ center: { type: "card", card: { type: "glance", entities: ["sensor.solar"] } } }, { childCards: { "center.card": "Glance" } });
    expect(r.childCard(r.find("ChildCard")).card).toMatchObject({ type: "glance" });
    expect((await setup({ center: { type: "none" } })).findAll("ChildCard")).toHaveLength(0);
  });
  it("secondary info, battery level, grid buy and sell", async () => {
    const r = await setup({ entities: [{ entity: "sensor.solar", preset: "solar", secondary_info_entity: "sensor.battery_pct" }, { entity: "sensor.battery", preset: "battery", battery_percentage_entity: "sensor.battery_pct" }, { entity: "sensor.grid", preset: "grid", grid_buy_entity: "sensor.grid_buy", grid_sell_entity: "sensor.grid_sell" }, { entity: "climate.heating", preset: "heating", secondary_info_entity: "climate.heating", secondary_info_attribute: "min_temp", secondary_info_decimals: 1 }] });
    expect(r.text()).toContain("64 %");
    expect(r.text()).toContain("↓ 1500");
    expect(r.text()).toContain("↑ 4200");
    expect(r.text()).toContain("7");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery-60")).toBe(true);
    const rep = await setup({ entities: [{ entity: "sensor.home", preset: "home", secondary_info_entity: "sensor.autarky", secondary_info_replace_name: true }] });
    expect(rep.text()).toContain("72");
    expect(rep.text()).not.toContain("Home");
  });
  it("taps and double taps, failures", async () => {
    const r = await setup({ entities: [{ entity: "sensor.solar", preset: "solar", tap_action: { action: "navigate", navigation_path: "/s" }, double_tap_action: { action: "more-info" } }] });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions.at(-1)!.action).toMatchObject({ navigation_path: "/s" });
    await r.doubleTap(r.findAll("Pressable")[0]!);
    expect(r.actions.at(-1)!.action).toMatchObject({ action: "more-info" });
    const d = await setup({});
    await d.press(d.findAll("Pressable")[0]!);
    expect(d.actions[0]!.action).toMatchObject({ action: "more-info" });
    const f = await setup({ entities: [{ entity: "sensor.solar", preset: "solar", tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.solar" } } }] }, { serviceError: "EFAILED" });
    await f.press(f.findAll("Pressable")[0]!);
    expect(f.text()).toContain("failed");
  });
  it("calc_excluded, producer and consumer flags change the totals", async () => {
    const bars = { type: "bars", bars: [{ preset: "autarky" }] };
    const a = await setup({ center: bars as never, entities: [{ entity: "sensor.solar", preset: "solar" }, { entity: "sensor.home", preset: "home" }] });
    const ex = await setup({ center: bars as never, entities: [{ entity: "sensor.solar", preset: "solar", calc_excluded: true }, { entity: "sensor.home", preset: "home" }] });
    expect(a.text()).toContain("100");
    expect(ex.text()).toContain("0 %");
    const fl = await setup({ center: bars as never, entities: [{ entity: "sensor.pool", preset: "pool", consumer: false }, { entity: "sensor.solar", preset: "solar" }] });
    expect(fl.text()).toContain("0 %");
  });
  it("unavailable, missing, empty config; Hungarian and cleanup", async () => {
    const r = await setup({ entities: [{ entity: "sensor.broken", preset: "solar" }, { entity: "sensor.nope", preset: "home" }] });
    expect(r.text()).toContain("sensor.nope not found");
    expect(r.text()).toContain("–");
    expect((await setup({ entities: [] })).text()).toContain("entities");
    const h = await setup({}, { language: "hu" });
    expect(h.text()).toContain("Nap");
    h.unmount();
    expect(h.subscriptions()).toBe(0);
    expect(h.callbackCount()).toBe(0);
  });
});
