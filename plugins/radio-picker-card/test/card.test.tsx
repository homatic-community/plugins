import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import manifest from "../manifest.json" with { type: "json" };

const ents = {
  "media_player.kitchen": { state: "idle", attributes: { friendly_name: "Kitchen", volume_level: 0.4, is_volume_muted: false } },
  "media_player.living": { state: "playing", attributes: { friendly_name: "Living room", volume_level: 0.2, media_content_id: "http://a/jazz" } },
  "media_player.patio": { state: "off", attributes: { friendly_name: "Patio" } },
};
const links = [{ name: "Jazz", url: "http://a/jazz" }, { name: "Rock", url: "http://a/rock", media_content_type: "audio/mpeg" }];
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = ents, extra: Record<string, unknown> = {}) =>
  render(Card, { manifest, config: { type: "custom:radio-picker-card", entities: ["media_player.kitchen", "media_player.living"], links, ...config } as Record<string, JSONValue>, entities: entities as never, locale: { language: "en", uses24h: true }, ...extra });
const by = (r: Awaited<ReturnType<typeof render>>, label: string) => r.find("Pressable", (p) => p.props.accessibilityLabel === label);

describe("radio-picker-card", () => {
  it("selects the playing speaker and highlights its station", async () => {
    const r = await setup({ title: "Radio" });
    expect(r.text()).toContain("Radio");
    expect(r.find("Slider").props.value).toBe(20);
    expect(r.findAll("Icon").some((i) => i.props.name === "mdi:volume-high" && i.props.color === "accent")).toBe(true);
  });
  it("plays a station with the default and the per-station content type", async () => {
    const r = await setup({});
    await r.press(by(r, "Jazz"));
    await r.press(by(r, "Rock"));
    expect(r.calls[0]).toMatchObject({ service: "play_media", data: { media_content_id: "http://a/jazz", media_content_type: "audio/mp4" }, target: { entity_id: "media_player.living" } });
    expect(r.calls[1]!.data.media_content_type).toBe("audio/mpeg");
    const c = await setup({ media_content_type: "music" });
    await c.press(by(c, "Jazz"));
    expect(c.calls[0]!.data.media_content_type).toBe("music");
  });
  it("switching speaker, volume, mute and stop", async () => {
    const r = await setup({ entities: [{ entity: "media_player.kitchen", name: "Cook" }, "media_player.living"] });
    await r.press(by(r, "Cook"));
    expect(r.find("Slider").props.value).toBe(40);
    await r.slide(r.find("Slider"), 70);
    await r.press(by(r, "Mute"));
    expect(r.calls.map((c) => c.service)).toEqual(["volume_set", "volume_mute"]);
    expect(r.calls[0]!.data.volume_level).toBe(0.7);
    expect(r.calls[0]!.target).toEqual({ entity_id: "media_player.kitchen" });
    await r.press(by(r, "Living room"));
    await r.press(by(r, "Stop"));
    expect(r.calls.at(-1)!.service).toBe("media_stop");
  });
  it("show_volume, show_mute, show_stop and the stations alias", async () => {
    const r = await setup({ show_volume: false, show_mute: false, show_stop: false, links: undefined, stations: links });
    expect(r.findAll("Slider")).toHaveLength(0);
    expect(by(r, "Jazz")).toBeTruthy();
    expect(r.findAll("Pressable").some((p) => ["Mute", "Stop"].includes(String(p.props.accessibilityLabel)))).toBe(false);
  });
  it("hides speakers without volume controls, unknown speakers; errors", async () => {
    const r = await setup({ entities: ["media_player.patio", "media_player.ghost"] });
    expect(r.findAll("Slider")).toHaveLength(0);
    expect(r.text()).toContain("1 speaker(s) not found");
    expect((await setup({ links: [] })).text()).toContain("Set entities");
    expect((await setup({}, {})).text()).toContain("None of the speakers");
    const f = await setup({}, ents, { serviceError: "EFAILED" });
    await f.press(by(f, "Jazz"));
    expect(f.text()).toContain("did not accept");
  });
});
