import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { inRanges } from "../src/linky.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { aquarium, aquariumCfg, linky, linkyCfg, solar, solarCfg } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: config as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });

describe("appliance-aquarium-card", () => {
  it("power, energy, temperature, cost from the price, day lamp", async () => {
    const r = await setup(aquariumCfg, aquarium());
    const t = r.text();
    expect(t).toContain("Aquarium");
    expect(t).toContain("Day");
    expect(t).toContain("38 W");
    expect(t).toContain("0.62 kWh");
    expect(t).toContain("25.4 °C");
    expect(t).toContain("0.16");
    expect(r.findAll("Path").some((p) => p.props.fill === "#14b8a6")).toBe(true);
  });
  it("too hot / too cold, night, thresholds, hidden tiles, Hungarian", async () => {
    const hot = await setup(aquariumCfg, aquarium("28.1"));
    expect(hot.text()).toContain("Too hot");
    expect(hot.findAll("Path").some((p) => p.props.fill === "#f97316")).toBe(true);
    expect((await setup({ ...aquariumCfg, temp_min: 26 }, aquarium("25.4"))).text()).toContain("Too cold");
    const n = await setup({ ...aquariumCfg, show_cost: false, show_energy: false }, aquarium("25", "off"), "hu");
    expect(n.text()).toContain("Éjszaka");
    expect(n.text()).not.toContain("kWh");
  });
});

describe("appliance-solar-card", () => {
  it("producing: power, today, savings, % of peak", async () => {
    const r = await setup(solarCfg, solar());
    expect(r.text()).toContain("Producing");
    expect(r.text()).toContain("2.4 kW");
    expect(r.text()).toContain("8.7 kWh");
    expect(r.text()).toContain("1.94 €");
    expect(r.text()).toContain("80%");
    expect(r.findAll("Path").some((p) => p.props.flowSpeed)).toBe(true);
  });
  it("night: grey sun, no animation", async () => {
    const r = await setup(solarCfg, solar("0"));
    expect(r.text()).toContain("NIGHT");
    expect(r.text()).toContain("Not producing");
    expect(r.findAll("Path").some((p) => p.props.flowSpeed)).toBe(false);
  });
});

describe("appliance-linky-card", () => {
  it("LCD page, gauge against the subscription, indexes in kWh, tariff and cost", async () => {
    const r = await setup(linkyCfg, linky());
    const t = r.text();
    expect(t).toContain("Consuming");
    expect(t).toContain("57%");
    expect(t).toContain("18,343 kWh");
    expect(t).toContain("Off-peak");
    expect(t).toContain("2.31 €");
    expect(t).toContain("Subscribed: 6 kVA");
    const pages = new Set<string>();
    for (let i = 0; i < 7; i++) { pages.add(r.findAll("Text").map((x) => r.text(x)).join("|")); await r.advance(3000); }
    expect(pages.size).toBeGreaterThan(3);
  });
  it("overload, three phases, export, custom indexes", async () => {
    expect((await setup(linkyCfg, linky("5900"))).text()).toContain("Overload");
    const three = await setup({ ...linkyCfg, entity_power_l1: "sensor.linky_sinsts1", entity_power_l2: "sensor.linky_sinsts2", entity_power_l3: "sensor.linky_sinsts3", subscribed_power: 9, entity_injection: "sensor.linky_eait", entity_power_injection: "sensor.linky_sinsti", indexes: [{ entity: "sensor.linky_east_hc", name: "Bleu HC" }] }, linky());
    expect(three.text()).toContain("L2");
    expect(three.text()).toContain("98%");
    expect(three.text()).toContain("Overload");
    expect(three.text()).toContain("850 VA");
    expect(three.text()).toContain("Bleu HC");
    expect(three.text()).not.toContain("Peak index");
  });
  it("hc_ranges", () => {
    const at = (h: number, m = 0) => new Date(mock.NOW).setHours(h, m, 0, 0);
    expect(inRanges("01:00-07:00,12:30-14:30", at(3))).toBe(true);
    expect(inRanges("01:00-07:00,12:30-14:30", at(13))).toBe(true);
    expect(inRanges("22:00-06:00", at(23))).toBe(true);
    expect(inRanges("01:00-07:00", at(9))).toBe(false);
  });
});
