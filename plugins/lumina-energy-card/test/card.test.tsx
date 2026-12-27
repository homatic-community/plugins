import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { flows } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, cfg, home } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });
const e = (state: string, unit = "W") => ({ entity_id: "sensor.x", state, attributes: { unit_of_measurement: unit }, last_changed: "", last_updated: "" });

describe("model", () => {
  it("sums strings, signs battery and grid, balances the home", () => {
    const m: Record<string, ReturnType<typeof e>> = { sensor_pv1: e("1000"), sensor_pv2: e("1.5", "kW"), sensor_battery_charge: e("400"), sensor_grid_import: e("0"), sensor_grid_export: e("900") };
    const f = flows({ battery_power_mode: "charge_discharge" }, (k) => m[k]);
    expect(f.pv).toBe(2500);
    expect(f.battery).toBe(400);
    expect(f.grid).toBe(-900);
    expect(f.home).toBe(1200);
    expect(flows({ invert_grid: true, invert_battery: true }, (k) => ({ sensor_grid_power: e("300"), sensor_battery_flow: e("200") } as Record<string, ReturnType<typeof e>>)[k]).grid).toBe(-300);
  });
});

describe("lumina-energy-card", () => {
  it("draws flows with values: solar, battery charging, export, home", async () => {
    const r = await setup(cfg, home());
    const t = r.text();
    expect(t).toContain("3.2 kW");
    expect(t).toContain("Today 14.6 kWh");
    expect(t).toContain("64% · 900 W");
    expect(t).toContain("Export");
    expect(t).toContain("1.65 kW");
    const moving = r.findAll("Path").filter((p) => p.props.flowSpeed);
    expect(moving.length).toBe(3);
    expect(moving.find((p) => p.props.stroke === "#22c55e")!.props.flowSpeed).toBeLessThan(0);
  });
  it("import and discharge colours, display_unit W, animation style, Hungarian", async () => {
    const r = await setup({ ...cfg, display_unit: "W", animation_style: "dots" }, home({ pv: 0, bat: -1200, grid: 2100 }), "hu");
    expect(r.text()).toContain("Vételezés");
    expect(r.text()).toContain("2100 W");
    expect(r.findAll("Path").some((p) => p.props.stroke === "#ef4444" && p.props.flowSpeed! > 0)).toBe(true);
    expect(r.findAll("Path").some((p) => p.props.stroke === "#f59e0b")).toBe(true);
    expect(r.findAll("Path").find((p) => p.props.flowSpeed)!.props.dash).toEqual([0.5, 7]);
  });
  it("car, temperature, day totals, title", async () => {
    const r = await setup({ ...cfg, card_title: "Energy", sensor_car_power: "sensor.car_power", sensor_car_soc: "sensor.car_soc", sensor_house_temperature: "sensor.house_temperature", sensor_grid_import_daily: "sensor.grid_import_today", sensor_grid_export_daily: "sensor.grid_export_today" }, home());
    const t = r.text();
    expect(t).toContain("Energy");
    expect(t).toContain("7.2 kW · 48%");
    expect(t).toContain("21.3°C");
    expect(t).toContain("3.2 kWh");
    expect(t).toContain("6.8 kWh");
  });
  it("missing sensors explain", async () => {
    expect((await setup({}, {})).text()).toContain("sensor_pv1");
  });
});
