import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { env } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = env()) =>
  render(Card, { manifest, config: { type: "custom:dot-matrix-departure-card", entity: "sensor.templom_ter", ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "hu", uses24h: true } });

describe("dot-matrix-departure-card", () => {
  it("shows the title, routes, destinations in capitals and minutes", async () => {
    const t = (await setup({})).text();
    expect(t).toContain("TEMPLOM TÉR → DÉL FELÉ");
    expect(t).toContain("MÁRIAREMETE");
    expect(t).toContain("ÖRS VEZÉR TERE");
    expect(t).toContain("•0'");
    expect(t).toContain("4'");
    expect(t).toContain("25'");
  });
  it("rows, title, show_title and empty_text", async () => {
    const r = await setup({ rows: 2, title: "Buszom haza" });
    expect(r.text()).toContain("BUSZOM HAZA");
    expect(r.text()).not.toContain("HŰVÖSVÖLGY");
    expect((await setup({ show_title: false })).text()).not.toContain("TEMPLOM");
    const e = await setup({ empty_text: "NINCS" }, env([]));
    expect(e.text()).toContain("NINCS");
  });
  it("color, route_colors, background", async () => {
    const r = await setup({ color: "#3dff6e", route_colors: true });
    const routes = r.findAll("Text").filter((n) => ["57", "M2", "61"].includes(r.text(n)));
    expect(routes.map((n) => n.props.color)).toEqual(["#009EE3", "#E41F18", "#FFD500"]);
    expect(r.findAll("Text").find((n) => r.text(n) === "956")!.props.color).toBe("#3dff6e");
    const plain = await setup({ color: "red" });
    expect(plain.findAll("Text").every((n) => n.props.color !== "red")).toBe(true);
    const clear = await setup({ background: false });
    expect(clear.findAll("VStack").some((n) => n.props.background === "#000000")).toBe(false);
  });
  it("traffic alert bar and show_alerts", async () => {
    const e = env(undefined, { alert: "Terelés a Fehérvári úton" });
    expect((await setup({}, e)).text()).toContain("TERELÉS A FEHÉRVÁRI ÚTON");
    expect((await setup({ show_alerts: false }, e)).text()).not.toContain("TERELÉS");
  });
  it("missing entity, unavailable sensor", async () => {
    expect((await setup({ entity: undefined })).text()).toContain("VÁLASSZ MEGÁLLÓT");
    expect((await setup({}, { "sensor.templom_ter": "unavailable" })).text()).toContain("NINCS ADAT");
  });
});
