import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { discover } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { account, portfolio } from "./fixtures.ts";

const setup = (type: string, config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { type: `custom:${type}`, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });

describe("model", () => {
  it("tells positions from pies and leaves account sensors out", () => {
    const es = Object.entries(portfolio()).map(([entity_id, v]) => ({ entity_id, ...(v as object), last_changed: "", last_updated: "" })) as never;
    const d = discover("sensor.trading212_", es);
    expect(d.positions.map((p) => p.id).sort()).toEqual(["asts", "ba", "nvda", "tsla", "vusa"]);
    expect(d.pies.map((p) => p.name)).toEqual(["Thematic"]);
    expect(d.positions.find((p) => p.id === "nvda")!.name).toBe("NVIDIA");
  });
});

describe("trading212 cards", () => {
  it("health: value, all-time and today, movers, footer — zero config", async () => {
    const r = await setup("investment-health-card", {}, account());
    const t = r.text();
    expect(t).toContain("£24,863.12");
    expect(t).toContain("+£3,863.12 · +18.40% all time");
    expect(t).toContain("−£142.50");
    expect(t).toContain("NVDA");
    expect(t).toContain("−4.05%");
    expect(t).toContain("£284.90");
  });
  it("overview stat grid", async () => {
    const r = await setup("investment-overview-card", {}, account(), "hu");
    expect(r.text()).toContain("Nem realizált eredmény");
    expect(r.text()).toContain("Legjobb");
  });
  it("positions need a prefix; then list sorted by value and expand", async () => {
    expect((await setup("investment-positions-card", {}, account())).text()).toContain("prefix");
    const r = await setup("investment-positions-card", { prefix: "sensor.trading212_" }, portfolio());
    const t = r.text();
    expect(t.indexOf("NVIDIA")).toBeLessThan(t.indexOf("Tesla"));
    expect(t).toContain("−£650.00 · −23.60%");
    await r.press(r.findAll("Pressable").find((p) => r.text(p).includes("Tesla"))!);
    expect(r.text()).toContain("Quantity");
  });
  it("pies with progress, portfolio, allocation treemap and pie filter", async () => {
    const pies = await setup("investment-pies-card", { prefix: "sensor.trading212_" }, portfolio());
    expect(pies.text()).toContain("Thematic");
    expect(pies.findAll("Progress")).toHaveLength(1);
    const pf = await setup("investment-portfolio-card", { prefix: "sensor.trading212_", show_pies: false }, portfolio());
    expect(pf.text()).toContain("Total value");
    expect(pf.text()).not.toContain("Pies");
    const a = await setup("investment-allocation-card", { prefix: "sensor.trading212_" }, portfolio());
    expect(a.text()).toContain("NVDA");
    const f = await setup("investment-allocation-card", { prefix: "sensor.trading212_", pie: "thematic", label: "name" }, portfolio());
    expect(f.text()).toContain("AST SpaceMobile");
    expect(f.text()).not.toContain("Tesla");
  });
  it("configured positions list", async () => {
    const r = await setup("investment-positions-card", { positions: [{ name: "Tesla", value: "sensor.trading212_tsla_value", pnl: "sensor.trading212_tsla_pnl", pnl_percent: "sensor.trading212_tsla_pnl_percent" }] }, portfolio());
    expect(r.text()).toContain("Tesla");
    expect(r.text()).not.toContain("NVIDIA");
  });
});
