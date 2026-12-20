import { describe, expect, it } from "vitest";
import { render, mock } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { computeFlows, flowDuration, formatPower, toWh } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { ents } from "./fixtures.ts";

const full = { grid: { entity: { consumption: "sensor.mock_grid_import", production: "sensor.mock_grid_export" } }, solar: { entity: "sensor.mock_solar" }, battery: { entity: { consumption: "sensor.battery_in", production: "sensor.battery_out" }, state_of_charge: "sensor.battery_soc" } };
type O = { statistics?: unknown; language?: string; serviceError?: "EFAILED"; templates?: Record<string, string>; width?: number };
const setup = (entities: Record<string, JSONValue>, extra: Record<string, JSONValue> = {}, o: O = {}) =>
  render(Card, { manifest, config: { type: "custom:energy-flow-card-plus", entities, ...extra } as never, entities: ents() as never, statistics: (o.statistics ?? mock.statistics) as never, locale: { language: o.language ?? "en", uses24h: true }, serviceError: o.serviceError, templates: o.templates, ...(o.width ? { layout: { width: o.width } } : {}) });
const stat = (r: Awaited<ReturnType<typeof setup>>) => r.requests.filter((q) => q.kind === "statistics");
const dots = (r: Awaited<ReturnType<typeof setup>>) => r.findAll("Path").filter((p) => p.props.flowSpeed !== undefined);

describe("model", () => {
  const f = { kiloThreshold: 0, baseDecimals: 1, kiloDecimals: 1, megaDecimals: 1, trailing: false };
  it("energy units", () => {
    expect(toWh(2, "kWh")).toBe(2000);
    expect(toWh(2, "MWh")).toBe(2e6);
    expect(toWh(7, "m³")).toBe(7);
    expect(formatPower(1500, f, "en")).toBe("1.5 kWh");
    expect(formatPower(300, f, "en")).toBe("300 Wh");
    expect(formatPower(2e6, f, "en")).toBe("2 MWh");
    expect(formatPower(1500, f, "en", { unit: "Wh" })).toBe("1,500 Wh");
    expect(formatPower(1500, { ...f, trailing: true }, "en", { unit: "kWh", space: false })).toBe("1.5kWh");
  });
  it("period totals balance with separate in and out", () => {
    const x = computeFlows({ gridIn: 1000, gridOut: 300, solar: 2000, batIn: 400, batOut: 200 }, "standard");
    expect(x.solarToGrid + x.batteryToGrid).toBeCloseTo(300);
    expect(x.gridToHome + x.gridToBattery).toBeCloseTo(1000);
    expect(x.solarToHome + x.batteryToHome + x.gridToHome).toBeCloseTo(x.home);
    expect(computeFlows({ gridIn: 5, gridOut: 0, solar: 0, batIn: 0, batOut: 0 }, "standard", 99).home).toBe(99);
    expect(computeFlows({ gridIn: 100, gridOut: 0, solar: 50, batIn: 0, batOut: 0 }, "battery_hub").solarToHome).toBe(0);
  });
  it("relative flow formula", () => {
    const r = { min: 0.75, max: 6 };
    expect(flowDuration(500, r, 1000)).toBeCloseTo(3.375, 2);
    expect(flowDuration(0, r, 1000)).toBe(6);
    expect(flowDuration(1000, r, 1000)).toBe(0.75);
  });
});

describe("energy-flow-card-plus", () => {
  it("shows period totals for every node", async () => {
    const r = await setup(full, { title: "Energy" });
    for (const t of ["Grid", "Solar", "Battery", "Home", "kWh", "Energy", "Today", "64 %"]) expect(r.text()).toContain(t);
    expect(stat(r)).toHaveLength(1);
    expect(JSON.stringify(stat(r)[0])).toContain("sensor.mock_solar");
    expect(dots(r).length).toBeGreaterThan(0);
  });
  it("asks the period of the card: today live, yesterday closed, week, month, 7d, 30d", async () => {
    const q = async (period: string) => JSON.stringify(stat(await setup(full, { period }))[0]);
    expect(await q("today")).toContain("hour");
    expect(await q("yesterday")).toContain("end");
    expect(await q("week")).toContain("day");
    expect(await q("month")).toContain("day");
    expect(await q("7d")).toContain("168");
    expect(await q("30d")).toContain("720");
    expect(await q("nonsense")).toContain("hour");
  });
  it("period buttons switch the period and refetch", async () => {
    const r = await setup(full);
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Week")!);
    expect(stat(r).length).toBeGreaterThan(1);
    expect(JSON.stringify(stat(r).at(-1))).toContain("day");
    expect((await setup(full, { period_picker: false })).findAll("Pressable").every((p) => !["Today", "Week"].includes(String(p.props.accessibilityLabel)))).toBe(true);
    expect((await setup(full, { period_picker: false })).text()).not.toContain("Yesterday");
  });
  it("a longer period gives bigger totals", async () => {
    const t = (r: Awaited<ReturnType<typeof setup>>) => r.text();
    expect(t(await setup(full, { period: "30d" }))).not.toBe(t(await setup(full, { period: "today" })));
  });
  it("single signed grid entity and split ones", async () => {
    const r = await setup({ grid: { entity: "sensor.mock_grid_import" }, solar: full.solar });
    expect(r.text()).toContain("Grid");
    expect((await setup({ grid: full.grid })).text()).toContain("Home");
  });
  it("needs grid, solar or battery", async () => {
    expect((await setup({})).text()).toContain("entities.grid");
  });
  it("units and decimals options", async () => {
    const r = await setup({ ...full, grid: { ...full.grid, unit_of_measurement: "Wh", decimals: 0 } });
    expect(r.text()).toMatch(/\d,?\d{3} Wh|\d+ Wh/);
    expect((await setup(full, { kilo_decimals: 3, keep_trailing_zeros: true })).text()).toMatch(/\d\.\d{3} kWh/);
  });
  it("individual devices, low-carbon, auxiliary, home", async () => {
    const r = await setup({ ...full, individual: [{ entity: "sensor.wallbox_energy", name: "Car" }, { entity: "sensor.heat_pump_energy", name: "Pump" }], fossil_fuel_percentage: { entity: "sensor.low_carbon_energy" }, auxiliary: { entity: "sensor.wind_energy", name: "Wind" }, home: { entity: "sensor.home_energy", override_state: true, name: "House" } });
    for (const n of ["Car", "Pump", "Low-carbon", "Wind", "House"]) expect(r.text()).toContain(n);
    expect(JSON.stringify(stat(r)[0])).toContain("sensor.wind_energy");
    const pct = await setup({ ...full, fossil_fuel_percentage: { entity: "sensor.fossil_percent", state_type: "percentage" } });
    expect(pct.text()).toContain("Low-carbon");
    expect(JSON.stringify(stat(pct)[0])).not.toContain("fossil_percent");
  });
  it("more than 16 ids are cut to 16 in one request", async () => {
    const individual = Array.from({ length: 20 }, (_, i) => ({ entity: i % 2 ? "sensor.pool_energy" : "sensor.dryer_energy" }));
    const r = await setup({ ...full, individual });
    expect(stat(r)).toHaveLength(1);
  });
  it("secondary info with a template and with an entity", async () => {
    const t = await setup({ ...full, solar: { entity: "sensor.mock_solar", secondary_info: { template: "{{ 1 + 1 }} peak" } } }, {}, { templates: { "{{ 1 + 1 }} peak": "2 peak" } });
    expect(t.text()).toContain("2 peak");
    const e = await setup({ ...full, grid: { ...full.grid, secondary_info: { entity: "sensor.fossil_percent", unit_of_measurement: "%" } } });
    expect(e.text()).toContain("35 %");
  });
  it("power outage shows the alert", async () => {
    const r = await setup({ ...full, grid: { ...full.grid, power_outage: { entity: "binary_sensor.grid_down", state_alert: "off", label_alert: "Outage", icon_alert: "mdi:flash-off" } } });
    expect(r.text()).toContain("Outage");
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:flash-off")).toBe(true);
  });
  it("display_zero_lines and topology", async () => {
    const none = { statistics: () => [] };
    const show = await setup(full, {}, none), hide = await setup(full, { display_zero_lines: { mode: "hide" } }, none);
    expect(show.findAll("Path").length).toBeGreaterThan(hide.findAll("Path").length);
    const hub = await setup(full, { topology: "battery_hub" });
    expect(dots(hub).length).toBeGreaterThan(0);
  });
  it("flow rate: the energy card is always relative, min and max apply", async () => {
    const a = (await setup(full)).findAll("Path").filter((p) => p.props.flowSpeed !== undefined).map((p) => p.props.flowSpeed);
    const b = (await setup(full, { min_flow_rate: 2, max_flow_rate: 20 })).findAll("Path").filter((p) => p.props.flowSpeed !== undefined).map((p) => p.props.flowSpeed);
    expect(a).not.toEqual(b);
  });
  it("buttons and actions", async () => {
    const r = await setup(full, { dashboard_link: "/energy", buttons: [{ name: "Force", entity: "switch.battery_force", tap_action: { action: "toggle" } }] });
    await r.press(r.findAll("Pressable").find((p) => r.text(p) === "Force")!);
    expect(r.calls[0]).toMatchObject({ service: "toggle" });
    expect(r.text()).toContain("Go to the energy dashboard");
    const f = await setup({ ...full, grid: { ...full.grid, tap_action: { action: "call-service", service: "light.turn_on", target: { entity_id: "sensor.mock_solar" } } } }, {}, { serviceError: "EFAILED" });
    await f.press(f.findAll("Pressable")[6]!);
    expect(f.text()).toContain("failed");
  });
  it("statistics denied or empty", async () => {
    const d = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, history: false } }, config: { type: "custom:energy-flow-card-plus", entities: full } as never, entities: ents() as never });
    expect(d.text()).toContain("statistics aren't available");
    const e = await setup(full, {}, { statistics: () => [] });
    expect(e.text()).toContain("0 Wh");
  });
  it("unavailable entities, Hungarian, cleanup", async () => {
    expect((await setup({ grid: { entity: "sensor.broken" } })).text()).toContain("0 Wh");
    const r = await setup(full, {}, { language: "hu" });
    expect(r.text()).toContain("Hálózat");
    expect(r.text()).toContain("Ma");
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });
});
