import { describe, expect, it } from "vitest";
import { render } from "@homatic/testing";
import Card from "../src/index.tsx";
import { fromSwipeCard } from "../src/model.ts";
import manifest from "../manifest.json" with { type: "json" };

const cards = [{ type: "weather-forecast", entity: "weather.home" }, { type: "entities", entities: ["sensor.temperature"] }, { type: "media-control", entity: "media_player.x" }];
const setup = (config: Record<string, unknown>) => render(Card, { manifest, config: config as never, entities: {}, locale: { language: "en", uses24h: true } });
const dots = (r: Awaited<ReturnType<typeof render>>) => r.findAll("Pressable").filter((n) => String(n.props.accessibilityLabel).startsWith("Card "));

describe("custom:swipe-card alias", () => {
  it("is a card type of the plugin", () => {
    expect(manifest.cardTypes).toContain("custom:swipe-card");
  });
  it("shows the cards without dots by default, dots with parameters.pagination", async () => {
    const plain = await setup({ type: "custom:swipe-card", cards });
    expect(plain.find("Pager").props.index).toBe(0);
    expect(dots(plain)).toHaveLength(0);
    const withDots = await setup({ type: "custom:swipe-card", cards, parameters: { pagination: { clickable: true } } });
    expect(dots(withDots)).toHaveLength(3);
  });
  it("maps parameters and reset_after onto the plugin's options", () => {
    const c = fromSwipeCard({ type: "custom:swipe-card", cards, start_card: 2, reset_after: 20, parameters: { direction: "vertical", loop: true, autoplay: { delay: 1500 }, pagination: {} } } as never) as Record<string, unknown>;
    expect(c).toMatchObject({ swipe_direction: "vertical", loop_mode: "loopback", enable_auto_swipe: true, auto_swipe_interval: 1500, show_pagination: true, enable_reset_after: true, reset_after_timeout: 20000, reset_target_card: 3 });
    const m = fromSwipeCard({ type: "custom:swipe-card", cards, parameters: { slidesPerView: 2, spaceBetween: 8, autoplay: true } } as never) as Record<string, unknown>;
    expect(m).toMatchObject({ view_mode: "carousel", cards_visible: 2, card_spacing: 8, auto_swipe_interval: 3000 });
    const own = { type: "custom:simple-swipe-card", cards };
    expect(fromSwipeCard(own as never)).toBe(own);
  });
  it("swipes and loops like the plugin", async () => {
    const r = await setup({ type: "custom:swipe-card", cards, parameters: { loop: true } });
    expect(r.find("Pager").props.loop).toBe(true);
    await r.page(r.find("Pager"), 2);
    expect(r.find("Pager").props.index).toBe(2);
  });
});
