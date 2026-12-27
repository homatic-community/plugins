import { describe, expect, it } from "vitest";
import { mock, render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { channelPrefix, epgPrograms } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };
import { card, epg, xmltv, xmltvCfg } from "./fixtures.ts";

const setup = (config: Record<string, unknown>, entities: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: { ...card, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language, uses24h: true } });

describe("model", () => {
  it("builds absolute programmes, drops ended ones, fills missing ends, runs past midnight", () => {
    const e = { entity_id: "sensor.x", state: "on", attributes: { today: { "00:00": { title: "A", end: "00:01" }, "23:00": { title: "Late", end: "01:00" } } }, last_changed: "", last_updated: "" };
    const ps = epgPrograms(e, new Date(mock.NOW).setHours(23, 30, 0, 0));
    expect(ps.map((p) => p.title)).toEqual(["Late"]);
    expect(ps[0]!.end - ps[0]!.start).toBe(2 * 3600_000);
    expect(channelPrefix("sensor.6ter_fr_program_current")).toBe("6ter_fr");
    expect(channelPrefix("image.tf1_fr_icon")).toBe("tf1_fr");
  });
});

describe("epg-card", () => {
  it("HomeAssistant-EPG: on air with progress, next ones, unavailable channel", async () => {
    const r = await setup({ title: "TV", entities: ["sensor.epg_m1", "sensor.epg_duna", "sensor.epg_rtl"] }, epg());
    const t = r.text();
    expect(t).toContain("TV");
    expect(t).toContain("M1");
    expect(t).toContain("Ma reggel");
    expect(t).not.toContain("Híradó");
    expect(t).toContain("Sport");
    expect(t).toContain("Szerencsekerék");
    expect(t).toContain("Unavailable");
    expect(r.findAll("Progress").length).toBeGreaterThanOrEqual(1);
  });
  it("XMLTV EPG: tabs, logos, pictures, description and Hungarian", async () => {
    const r = await setup({ ...xmltvCfg, show_description: true }, xmltv(), "hu");
    expect(r.text()).toContain("Journal de 13h");
    expect(r.text()).toContain("News");
    expect(r.text()).toContain("L'actualité du jour.");
    expect(r.findAll("Image").map((i) => i.props.entity)).toEqual(["image.tf1_fr_icon", "image.tf1_fr_program_image_current"]);
    await r.pick(r.find("Picker"), "primetime");
    expect(r.text()).toContain("Le film du soir");
    expect(r.text()).toContain("Nincs műsorinformáció");
    const up = await setup({ ...xmltvCfg, default_tab: "upcoming" }, xmltv());
    expect(up.text()).toContain("Épisode 1204");
    expect(up.findAll("Progress")).toHaveLength(0);
  });
  it("taps open the sensor, missing config explains", async () => {
    const r = await setup({ entities: ["sensor.epg_m1"] }, epg());
    await r.press(r.findAll("Pressable")[0]!);
    expect(r.actions[0]).toEqual({ action: { action: "more-info" }, entity: "sensor.epg_m1" });
    expect((await setup({}, {})).text()).toContain("entities");
  });
});
