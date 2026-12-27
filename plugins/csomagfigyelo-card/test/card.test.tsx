import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { env, parcels } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "hu") =>
  render(Card, { manifest, config: { type: "custom:csomagfigyelo-card", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });

describe("csomagfigyelo-card", () => {
  it("finds the sensor, orders today / pick-up / on the way, hides delivered, timeline", async () => {
    const r = await setup({ title: "Csomagjaim" }, env());
    const t = r.text();
    expect(t).toContain("4 db");
    expect(t.indexOf("GLS · eMAG")).toBeLessThan(t.indexOf("FoxPost · Alza"));
    expect(t).toContain("13:22–15:22");
    expect(t).toContain("késik, kb. 16:56");
    expect(t).toContain("átvehető 2026.12.30 12:13-ig");
    expect(t).toMatch(/utánvét 12\s990 Ft/);
    expect(t).not.toContain("OLD1");
    expect(t).not.toContain("Kesztyű");
    expect(r.findAll("ZStack")).toHaveLength(1);
  });
  it("sent section, mailboxes filter, max, theme design, no timeline", async () => {
    const r = await setup({ sent: true, mailboxes: ["par@pelda.hu"], timeline: false, design: "tema" }, env());
    expect(r.text()).toContain("FoxPost");
    expect(r.text()).not.toContain("GLS · eMAG");
    expect(r.findAll("ZStack")).toHaveLength(0);
    const s = await setup({ sent: true, max: 1 }, env());
    expect(s.text()).toContain("Kesztyű");
    expect(s.text()).not.toContain("FoxPost");
  });
  it("sent-only card, empty, hide_empty, missing integration, English", async () => {
    const f = await render(Card, { manifest, config: { type: "custom:csomagfigyelo-feladott-card" } as never, entities: env() as never, locale: { language: "hu", uses24h: true } });
    expect(f.text()).toContain("Feladott csomagok");
    expect(f.text()).toContain("várható 12.29");
    expect((await setup({}, env([parcels()[4]!]))).text()).toContain("Nincs úton lévő csomag");
    expect((await setup({ hide_empty: true }, env([], []))).toString().trim()).toBe("");
    expect((await setup({}, {}, "en")).text()).toContain("weren't found");
  });
});
