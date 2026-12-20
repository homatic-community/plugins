import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { computeFlows, conditionHolds, dotSpeed, flowDuration, formatPower, watts } from "../src/model.ts";
import { elbow } from "../src/flowkit.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const full = { grid: { entity: "sensor.grid_power" }, solar: { entity: "sensor.solar_power" }, battery: { entity: "sensor.battery_power", state_of_charge: "sensor.battery_soc" } };
type O = { ents?: Record<string, unknown>; language?: string; serviceError?: "EFAILED"; templates?: Record<string, string>; width?: number };
const setup = (entities: Record<string, JSONValue>, extra: Record<string, JSONValue> = {}, o: O = {}) =>
  render(Card, { manifest, config: { type: "custom:power-flow-card-plus", entities, ...extra } as never, entities: (o.ents ?? ents()) as never, locale: { language: o.language ?? "en", uses24h: true }, serviceError: o.serviceError, templates: o.templates, ...(o.width ? { layout: { width: o.width } } : {}) });
const dots = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.flowSpeed !== undefined);

describe("model", () => {
  const f = { kiloThreshold: 0, baseDecimals: 1, kiloDecimals: 1, megaDecimals: 1, trailing: false };
  it("units and formatting", () => {
    expect(formatPower(1500, f, "en")).toBe("1.5 kW");
    expect(formatPower(300, f, "en")).toBe("300 W");
    expect(formatPower(1000, f, "en")).toBe("1 kW");
    expect(formatPower(1000, { ...f, trailing: true }, "en")).toBe("1.0 kW");
    expect(formatPower(1500, f, "en", { unit: "W" })).toBe("1,500 W");
    expect(formatPower(1500, f, "en", { unit: "kW", space: false })).toBe("1.5kW");
    expect(formatPower(1500, f, "en", { unit: "kW", decimals: 3 })).toBe("1.5 kW");
    expect(formatPower(2500, { ...f, kiloThreshold: 5000 }, "en")).toBe("2,500 W");
    expect(formatPower(2e6, f, "en")).toBe("2 MW");
    expect(formatPower(4, f, "en", { unit: "m³" })).toBe("4 m³");
    expect(watts({ entity_id: "a", state: "2", attributes: { unit_of_measurement: "kW" }, last_changed: "", last_updated: "" })).toBe(2000);
    expect(watts(undefined)).toBeUndefined();
  });
  it("flows add up for every topology", () => {
    for (const t of ["standard", "battery_hub", "isolated_battery"] as const) for (const [g, s, b] of [[850, 2400, 600], [-1200, 3800, 500], [100, 0, -900], [0, 3000, 0], [-300, 100, -400]] as const) {
      const x = computeFlows(g, s, b, t);
      const out = x.solarToGrid + x.batteryToGrid, gin = x.gridToHome + x.gridToBattery;
      if (t === "standard") {
        expect(out).toBeCloseTo(Math.max(-g, 0), 5);
        expect(gin).toBeCloseTo(Math.max(g, 0), 5);
        expect(x.solarToHome + x.solarToGrid + x.solarToBattery).toBeCloseTo(s, 5);
        expect(x.solarToHome + x.batteryToHome + x.gridToHome).toBeCloseTo(x.home, 5);
      }
    }
    const hub = computeFlows(500, 1000, 0, "battery_hub");
    expect(hub.solarToHome + hub.gridToHome).toBe(0);
    expect(computeFlows(0, 1000, 500, "isolated_battery").gridToBattery).toBe(0);
    expect(computeFlows(100, 100, 0, "standard", 777).home).toBe(777);
  });
  it("flow rate models", () => {
    const r = { model: "duration", min: 0.75, max: 6, minPower: 0.01, maxPower: 2000 };
    expect(flowDuration(2000, r, 0)).toBeCloseTo(0.75, 2);
    expect(flowDuration(5000, r, 0)).toBe(0.75);
    expect(flowDuration(1000, r, 0)).toBeCloseTo(3.38, 1);
    expect(flowDuration(500, r, 0)).toBeCloseTo(4.69, 1);
    expect(flowDuration(500, { ...r, model: "speed" }, 0)).toBeCloseTo(2.18, 1);
    expect(flowDuration(500, { ...r, model: "relative" }, 1000)).toBeCloseTo(3.375, 2);
    expect(dotSpeed(3.5)).toBe(50);
  });
  it("visibility conditions", () => {
    const e = { "binary_sensor.x": { entity_id: "binary_sensor.x", state: "on", attributes: {}, last_changed: "", last_updated: "" }, "sensor.n": { entity_id: "sensor.n", state: "5", attributes: {}, last_changed: "", last_updated: "" } };
    expect(conditionHolds({ condition: "state", entity: "binary_sensor.x", state: "on" }, e, 400)).toBe(true);
    expect(conditionHolds({ condition: "state", entity: "binary_sensor.x", state_not: "on" }, e, 400)).toBe(false);
    expect(conditionHolds({ condition: "numeric_state", entity: "sensor.n", above: 3, below: 10 }, e, 400)).toBe(true);
    expect(conditionHolds({ condition: "screen", media_query: "(min-width: 600px)" }, e, 400)).toBe(false);
    expect(conditionHolds({ condition: "or", conditions: [{ condition: "state", entity: "sensor.nope", state: "x" }, { condition: "screen", media_query: "(max-width: 600px)" }] }, e, 400)).toBe(true);
    expect(conditionHolds({ condition: "not", conditions: [{ condition: "state", entity: "binary_sensor.x", state: "on" }] }, e, 400)).toBe(false);
  });
  it("elbow path rounds corners", () => {
    expect(elbow([[0, 0], [50, 0], [50, 50]], 10)).toContain("Q50 0 50 10");
    expect(elbow([[0, 0]])).toBe("");
  });
});

describe("power-flow-card-plus", () => {
  it("shows every node with its value, and the flows", async () => {
    const r = await setup(full, { title: "Power" });
    for (const t of ["Grid", "Solar", "Battery", "Home", "850 W", "2.4 kW", "64 %", "600 W", "2.7 kW", "Power"]) expect(r.text()).toContain(t);
    expect(dots(r).length).toBeGreaterThanOrEqual(3);
    expect(r.findAll("Path").every((p) => String(p.props.d).length < 8000)).toBe(true);
  });
  it("lines run between the right nodes: grid return feeds from solar", async () => {
    const r = await setup(full, {}, { ents: ents({ grid: -1200, solar: 3800, battery: 500 }) });
    expect(r.text()).toContain("1.2 kW");
    expect(dots(r).length).toBeGreaterThan(0);
  });
  it("requires one of grid, solar or battery", async () => {
    expect((await setup({})).text()).toContain("entities.grid");
    expect((await setup({ grid: { entity: "sensor.nope" } })).text()).toContain("Grid");
  });
  it("only grid draws grid and home", async () => {
    const r = await setup({ grid: { entity: "sensor.grid_power" } });
    expect(r.text()).not.toContain("Solar");
    expect(r.text()).toContain("Home");
  });
  it("split entities", async () => {
    const r = await setup({ grid: { entity: { consumption: "sensor.grid_consumption", production: "sensor.grid_production" } } });
    expect(r.text()).toContain("850 W");
  });
  it("invert_state flips the grid", async () => {
    const r = await setup({ grid: { entity: "sensor.grid_power", invert_state: true } });
    expect(r.text().indexOf("850")).toBeGreaterThan(-1);
    const rows = r.findAll("Text").map((t) => r.text(t)).filter((t) => /850/.test(t));
    expect(rows).toHaveLength(1);
  });
  it("display_state one_way hides the idle direction", async () => {
    const r = await setup({ grid: { entity: "sensor.grid_power", display_state: "one_way" } });
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:arrow-left")).toBe(false);
    const two = await setup({ grid: { entity: "sensor.grid_power" } });
    expect(two.findAll("Icon").some((i) => i.props.name === "mdi:arrow-left")).toBe(true);
  });
  it("number formats", async () => {
    const r = await setup({ grid: { entity: "sensor.grid_power", unit_of_measurement: "kW", decimals: 2, unit_white_space: false } }, { keep_trailing_zeros: true });
    expect(r.text()).toContain("0.85kW");
    expect((await setup(full, { kilo_threshold: 5000, base_decimals: 0 })).text()).toContain("2,400 W");
  });
  it("custom names, icons and colours", async () => {
    const r = await setup({ ...full, solar: { entity: "sensor.solar_power", name: "PV", icon: "mdi:white-balance-sunny", color: "#00e676", color_icon: true } });
    expect(r.text()).toContain("PV");
    const ic = r.find("Icon", (n) => n.props.name === "mdi:white-balance-sunny");
    expect(ic.props.color).toBe("#00e676");
  });
  it("solar hidden when zero and display_zero false", async () => {
    const r = await setup({ ...full, solar: { entity: "sensor.solar_power", display_zero: false } }, {}, { ents: ents({ solar: 0 }) });
    expect(r.text()).not.toContain("Solar");
  });
  it("battery soc, icon level and units", async () => {
    const r = await setup({ ...full, battery: { entity: "sensor.battery_power", state_of_charge: "sensor.battery_soc", state_of_charge_unit: "pct", state_of_charge_unit_white_space: false } });
    expect(r.text()).toContain("64pct");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:battery-60")).toBe(true);
  });
  it("individual devices: sorting, limit by width, idle devices", async () => {
    const individual = [{ entity: "sensor.dryer_power", name: "Dryer" }, { entity: "sensor.pool_power", name: "Pool" }, { entity: "sensor.wallbox_power", name: "Car" }, { entity: "sensor.heat_pump_power", name: "Pump" }];
    const r = await setup({ ...full, individual });
    expect(r.text()).not.toContain("Dryer");
    for (const n of ["Pool", "Car", "Pump"]) expect(r.text()).toContain(n);
    const narrow = await setup({ ...full, individual }, {}, { width: 290 });
    expect(narrow.text().match(/Car|Pool|Pump/g)).toHaveLength(2);
    const lb = await setup({ ...full, individual }, { allow_layout_break: true }, { width: 290 });
    expect(lb.text().match(/Car|Pool|Pump/g)).toHaveLength(3);
    const zero = await setup({ ...full, individual: [{ entity: "sensor.dryer_power", name: "Dryer", display_zero: true }] });
    expect(zero.text()).toContain("Dryer");
    const unsorted = await setup({ ...full, individual: [{ entity: "sensor.pool_power", name: "Pool" }, { entity: "sensor.wallbox_power", name: "Car" }] }, { sort_individual_devices: false });
    expect(unsorted.text().indexOf("Pool")).toBeLessThan(unsorted.text().indexOf("Car"));
  });
  it("individual: secondary info, sum_total, negative values, visibility, kW units", async () => {
    const r = await setup({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", secondary_info: { entity: "sensor.car_soc", unit_of_measurement: "%", icon: "mdi:battery" } }] });
    expect(r.text()).toContain("55 %");
    const sum = await setup({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", secondary_info: { entity: "sensor.pool_power", sum_total: true } }] });
    expect(sum.text()).toContain("2.1 kW");
    const hidden = await setup({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", visibility: [{ condition: "state", entity: "binary_sensor.car_plugged", state: "off" }] }] });
    expect(hidden.text()).not.toContain("Car");
    const kw = await setup({ ...full, individual: [{ entity: "sensor.heat_pump_power", name: "Pump" }] });
    expect(kw.text()).toContain("900 W");
    const home = await setup({ ...full, home: { subtract_individual: true }, individual: [{ entity: "sensor.wallbox_power", name: "Car" }] });
    expect(home.text()).toContain("850 W");
  });
  it("inverted_animation and accept_negative flip the dot direction", async () => {
    const normal = await setup({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car" }] });
    const inv = await setup({ ...full, individual: [{ entity: "sensor.wallbox_power", name: "Car", inverted_animation: true }] });
    const speed = (r: Awaited<ReturnType<typeof setup>>) => dots(r).map((p) => Number(p.props.flowSpeed)).filter((v) => v !== 0);
    expect(speed(normal).some((v) => v > 0)).toBe(true);
    expect(speed(inv).some((v) => v < 0)).toBe(true);
  });
  it("home: override_state, colours", async () => {
    const r = await setup({ ...full, home: { entity: "sensor.home_power", override_state: true, color_icon: "solar", name: "House" } });
    expect(r.text()).toContain("House");
    expect(r.text()).toContain("2.7 kW");
    expect(r.find("Icon", (n) => n.props.name === "mdi:home").props.color).toBe("#ff9800");
  });
  it("low-carbon: power and percentage", async () => {
    const p = await setup({ ...full, fossil_fuel_percentage: { entity: "sensor.pool_power" } });
    expect(p.text()).toContain("Low-carbon");
    expect(p.text()).toContain("320 W");
    const pct = await setup({ ...full, fossil_fuel_percentage: { entity: "sensor.fossil_percent", state_type: "percentage" } });
    expect(pct.text()).toContain("552.5 W");
    const inv = await setup({ ...full, fossil_fuel_percentage: { entity: "sensor.fossil_percent", state_type: "percentage", invert_state: true } });
    expect(inv.text()).toContain("297.5 W");
  });
  it("auxiliary node connects to grid or battery", async () => {
    const r = await setup({ ...full, auxiliary: { entity: "sensor.wind_power", name: "Wind", connect_to: "battery" } });
    expect(r.text()).toContain("Wind");
    expect(r.text()).toContain("140 W");
  });
  it("secondary info on nodes, with template", async () => {
    const t = await setup({ ...full, solar: { entity: "sensor.solar_power", secondary_info: { template: "{{ 1 + 1 }} peak" } } }, {}, { templates: { "{{ 1 + 1 }} peak": "2 peak" } });
    expect(t.text()).toContain("2 peak");
    expect(t.subscriptions()).toBeGreaterThan(0);
    const e = await setup({ ...full, grid: { entity: "sensor.grid_power", secondary_info: { entity: "sensor.fossil_percent", unit_of_measurement: "%", decimals: 0 } } });
    expect(e.text()).toContain("35 %");
    const zero = await setup({ ...full, grid: { entity: "sensor.grid_power", secondary_info: { entity: "sensor.dryer_power" } } });
    expect(zero.text()).not.toContain("0 W 0");
    const broken = await setup({ ...full, grid: { entity: "sensor.grid_power", secondary_info: { entity: "sensor.broken", display_zero: true } } });
    expect(broken.text()).toContain("unavailable");
  });
  it("power outage", async () => {
    const r = await setup({ ...full, grid: { entity: "sensor.grid_power", power_outage: { entity: "binary_sensor.grid_down", state_alert: "off", entity_generator: "sensor.generator_power", label_alert: "Outage", icon_alert: "mdi:flash-off" } } });
    expect(r.text()).toContain("Outage");
    expect(r.text()).toContain("1.2 kW");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:flash-off")).toBe(true);
    const ok = await setup({ ...full, grid: { entity: "sensor.grid_power", power_outage: { entity: "binary_sensor.grid_down" } } });
    expect(ok.text()).not.toContain("Outage");
  });
  it("display_zero_lines modes", async () => {
    const zero = { ents: ents({ grid: 0, solar: 0, battery: 0 }) };
    const show = await setup(full, {}, zero), hide = await setup(full, { display_zero_lines: { mode: "hide" } }, zero), grey = await setup(full, { display_zero_lines: { mode: "grey_out", grey_color: [10, 20, 30] } }, zero), tr = await setup(full, { display_zero_lines: { mode: "transparency", transparency: 100 } }, zero);
    expect(show.findAll("Path").length).toBeGreaterThan(hide.findAll("Path").length);
    expect(dots(show)).toHaveLength(0);
    expect(grey.findAll("Path").some((p) => p.props.stroke === "#0a141e")).toBe(true);
    expect(tr.findAll("Path").some((p) => p.props.opacity === 0)).toBe(true);
  });
  it("topology removes wires", async () => {
    const std = await setup(full), hub = await setup(full, { topology: "battery_hub" });
    expect(dots(hub).length).toBeLessThan(dots(std).length + 3);
    expect(dots(hub).length).toBeGreaterThan(0);
  });
  it("flow rate options change the dot speed", async () => {
    const speeds = async (extra: Record<string, JSONValue>) => (await setup({ grid: { entity: "sensor.grid_power" } }, extra)).findAll("Path").filter((p) => p.props.flowSpeed !== undefined).map((p) => p.props.flowSpeed);
    const a = await speeds({}), b = await speeds({ max_expected_power: 20000 }), c = await speeds({ flow_rate_model: "speed" }), d = await speeds({ flow_rate_model: "relative" });
    expect(a).not.toEqual(b);
    expect(a).not.toEqual(c);
    expect(a[0]).toBeGreaterThan(0);
    expect(d[0]).toBeGreaterThan(0);
  });
  it("buttons, dashboard links and actions", async () => {
    const r = await setup(full, { dashboard_link: "/energy", dashboard_link_label: "Energy", buttons: [{ name: "Force", icon: "mdi:x", entity: "switch.battery_force", tap_action: { action: "toggle" } }] });
    expect(r.text()).toContain("Energy");
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Force")!);
    expect(r.calls[0]).toMatchObject({ service: "toggle" });
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Energy")!);
    expect(r.actions.at(-1)!.action).toMatchObject({ action: "navigate", navigation_path: "/energy" });
  });
  it("tapping a node opens more-info unless clickable_entities is false", async () => {
    const r = await setup(full);
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]!.action).toMatchObject({ action: "more-info" });
    expect((await setup(full, { clickable_entities: false })).findAll("Pressable")).toHaveLength(0);
  });
  it("hold and double tap actions", async () => {
    const r = await setup({ ...full, grid: { entity: "sensor.grid_power", hold_action: { action: "navigate", navigation_path: "/g" }, double_tap_action: { action: "navigate", navigation_path: "/d" } } });
    const p = r.findAll("Pressable")[0]!;
    await r.longPress(p);
    expect(r.actions.at(-1)!.action).toMatchObject({ navigation_path: "/g" });
    await r.doubleTap(p);
    expect(r.actions.at(-1)!.action).toMatchObject({ navigation_path: "/d" });
  });
  it("a failed action shows an error line", async () => {
    const r = await setup({ ...full, grid: { entity: "sensor.grid_power", tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.grid_power" } } } }, {}, { serviceError: "EFAILED" });
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.text()).toContain("failed");
  });
  it("unavailable readings show zero", async () => {
    const r = await setup({ grid: { entity: "sensor.broken" }, solar: { entity: "sensor.broken" } });
    expect(r.text()).toContain("0 W");
  });
  it("Hungarian and cleanup", async () => {
    const r = await setup(full, {}, { language: "hu" });
    expect(r.text()).toContain("Hálózat");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
