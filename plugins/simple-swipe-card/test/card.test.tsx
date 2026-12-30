import { afterEach, describe, expect, it, vi } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { autoStep, conditionMet, indexFromEntity, perPage, step, writeToEntity } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const cards = [
  { type: "weather-forecast", entity: "weather.home" },
  { type: "entities", entities: ["sensor.temperature"], pagination_icon: "mdi:fire" },
  { type: "media-control", entity: "media_player.living_room" },
];
const base = { type: "custom:simple-swipe-card", cards };
type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, entities: Record<string, unknown> = {}, language = "en") =>
  render(Card, { manifest, config: config as never, entities: entities as never, locale: { language, uses24h: true } });
const pager = (r: R) => r.find("Pager");
const per = (r: R) => (pager(r).props.pagesVisible as number | undefined) ?? 1;
/** The cards on screen: the pager's pages from `index`. */
const shown = (r: R) => { const p = pager(r), i = (p.props.index as number | undefined) ?? 0; return p.children.slice(i, i + per(r)).map((n) => n.props.configPath); };
const dots = (r: R) => r.findAll("Pressable").filter((n) => String(n.props.accessibilityLabel).startsWith("Card "));
/** A finger swipe as the app's pager does it: one page along its axis, wrapping with `loop`, stopping at the ends. */
async function swipe(r: R, d: "left" | "right" | "up" | "down") {
  const p = pager(r);
  const dir = (p.props.axis === "vertical" ? { up: 1, down: -1 } : { left: 1, right: -1 })[d as "up"];
  if (dir === undefined) return;
  const pages = p.children.length - per(r) + 1;
  let k = ((p.props.index as number | undefined) ?? 0) + dir;
  if (k < 0 || k >= pages) { if (p.props.loop !== true) return; k = (k + pages) % pages; }
  await r.page(p, k);
}
const select = (state: string) => ({ "input_select.cards": { state, attributes: { options: ["One", "Two", "Three"] } } });

afterEach(() => { vi.useRealTimers(); });

describe("simple-swipe-card", () => {
  it("shows the first card with a dot per card; the active dot is highlighted", async () => {
    const r = await setup(base);
    expect(shown(r)).toEqual(["cards[0]"]);
    expect(dots(r)).toHaveLength(3);
    const filled = r.findAll("VStack").filter((n) => n.props.width === 8).map((n) => n.props.background);
    expect(filled).toEqual(["accent", "secondary"]); // the middle card has an icon instead
    expect(r.childCard(r.find("ChildCard")).card).toEqual(cards[0]);
  });

  it("draws no card of its own; the dots sit on the cards at the bottom", async () => {
    expect(manifest.cardChrome).toBe("none");
    const r = await setup(base);
    const z = r.find("ZStack");
    expect(z.props.align).toBe("bottom");
    expect(z.children.map((c) => c.type)).toEqual(["Pager", "VStack"]);
  });

  it("every card is a page of a native pager, so it slides under the finger", async () => {
    const r = await setup(base);
    expect(pager(r).children.map((n) => n.props.configPath)).toEqual(["cards[0]", "cards[1]", "cards[2]"]);
    expect(pager(r).props).toMatchObject({ index: 0, axis: "horizontal", pagesVisible: 1, loop: false });
    await r.page(pager(r), 2);
    expect(pager(r).props.index).toBe(2);
    expect(r.findAll("VStack").filter((n) => n.props.width === 8).map((n) => n.props.background)).toEqual(["secondary", "accent"]);
  });

  it("swipes left for the next card and right for the previous one", async () => {
    const r = await setup(base);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[1]"]);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[2]"]);
    await swipe(r, "right");
    expect(shown(r)).toEqual(["cards[1]"]);
  });

  it("tapping a dot goes to that card", async () => {
    const r = await setup(base);
    await r.press(dots(r)[2]!);
    expect(shown(r)).toEqual(["cards[2]"]);
  });

  it("loop_mode none stops at the ends; loopback and infinite wrap", async () => {
    const none = await setup(base);
    await swipe(none, "right");
    expect(shown(none)).toEqual(["cards[0]"]);
    for (const mode of ["loopback", "infinite"]) {
      const r = await setup({ ...base, loop_mode: mode });
      await swipe(r, "right");
      expect(shown(r)).toEqual(["cards[2]"]);
      await swipe(r, "left");
      expect(shown(r)).toEqual(["cards[0]"]);
    }
    expect(step(2, 3, 1, "none")).toBe(2);
  });

  it("swipe_direction vertical swipes up and down, with the dots beside the card", async () => {
    const r = await setup({ ...base, swipe_direction: "vertical" });
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[0]"]);
    await swipe(r, "up");
    expect(shown(r)).toEqual(["cards[1]"]);
    await swipe(r, "down");
    expect(shown(r)).toEqual(["cards[0]"]);
    expect(r.find("ZStack").props.align).toBe("trailing");
    expect(r.find("ZStack").children[0]!.type).toBe("Pager");
    expect(pager(r).props.axis).toBe("vertical");
  });

  it("show_pagination: false hides the dots", async () => {
    expect(dots(await setup({ ...base, show_pagination: false }))).toHaveLength(0);
  });

  it("a single card needs no dots", async () => {
    expect(dots(await setup({ ...base, cards: [cards[0]] }))).toHaveLength(0);
  });

  it("pagination_icon replaces the dot of that slide", async () => {
    const r = await setup(base);
    expect(r.findAll("Icon").map((n) => n.props.name)).toEqual(["mdi:fire"]);
  });

  it("auto_hide_pagination hides the dots after the delay and a swipe brings them back", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, auto_hide_pagination: 3000 });
    expect(dots(r)).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(3500);
    await r.settle();
    expect(dots(r)).toHaveLength(0);
    await swipe(r, "left");
    expect(dots(r)).toHaveLength(3);
  });

  it("enable_auto_swipe moves on every auto_swipe_interval, back and forth with loop_mode none", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_auto_swipe: true, auto_swipe_interval: 1000 });
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { await vi.advanceTimersByTimeAsync(1100); await r.settle(); seen.push(shown(r)[0]!); }
    expect(seen).toEqual(["cards[1]", "cards[2]", "cards[1]", "cards[0]"]);
    expect(autoStep(0, 3, false, "none")).toEqual({ index: 1, forward: true });
    expect(autoStep(2, 3, true, "infinite")).toEqual({ index: 0, forward: true });
  });

  it("auto-swipe waits five seconds after a manual swipe", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_auto_swipe: true, auto_swipe_interval: 1000 });
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[1]"]);
    await vi.advanceTimersByTimeAsync(3000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[1]"]);
    await vi.advanceTimersByTimeAsync(3000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[2]"]);
  });

  it("enable_reset_after starts at reset_target_card and returns to it after the timeout", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_reset_after: true, reset_after_timeout: 6000, reset_target_card: 2 });
    expect(shown(r)).toEqual(["cards[1]"]);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[2]"]);
    await vi.advanceTimersByTimeAsync(5000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[2]"]);
    await vi.advanceTimersByTimeAsync(2000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[1]"]);
  });

  it("reset_after_timeout is at least 5 s", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_reset_after: true, reset_after_timeout: 100 });
    await swipe(r, "left");
    await vi.advanceTimersByTimeAsync(2000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[1]"]);
  });

  it("state_entity: an input_select follows the card and moves it", async () => {
    const r = await setup({ ...base, state_entity: "input_select.cards" }, select("Two"));
    expect(shown(r)).toEqual(["cards[1]"]);
    await swipe(r, "left");
    expect(r.calls).toEqual([{ domain: "input_select", service: "select_option", data: { option: "Three", entity_id: "input_select.cards" }, target: { entity_id: "input_select.cards" } }]);
    await r.setEntity("input_select.cards", { state: "One", attributes: { options: ["One", "Two", "Three"] } });
    expect(shown(r)).toEqual(["cards[0]"]);
  });

  it("state_entity: an input_number is 1-based", async () => {
    const r = await setup({ ...base, state_entity: "input_number.card" }, { "input_number.card": { state: "3", attributes: {} } });
    expect(shown(r)).toEqual(["cards[2]"]);
    await swipe(r, "right");
    expect(r.calls[0]).toMatchObject({ domain: "input_number", service: "set_value", data: { value: 2 } });
  });

  it("state_entity: an unavailable entity is ignored, a failed call doesn't break the card", async () => {
    const r = await setup({ ...base, state_entity: "input_select.cards" }, select("unavailable"));
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[1]"]);
    expect(r.calls).toEqual([]);
    const f = await render(Card, { manifest, config: { ...base, state_entity: "input_select.cards" } as never, entities: select("One") as never, serviceError: "EFAILED" });
    await swipe(f, "left");
    expect(shown(f)).toEqual(["cards[1]"]);
    expect(indexFromEntity({ entity_id: "light.x", state: "on", attributes: {}, last_changed: "", last_updated: "" }, 3)).toBeUndefined();
    expect(writeToEntity({ entity_id: "input_select.x", state: "a", attributes: { options: ["a"] }, last_changed: "", last_updated: "" }, 4)).toBeUndefined();
  });

  it("visibility conditions hide cards and the dots and mapping follow", async () => {
    const config = { ...base, cards: [cards[0], { ...cards[1], visibility: [{ condition: "state", entity: "input_boolean.show", state: "on" }] }, cards[2]] };
    const ents = { "input_boolean.show": "off" };
    const r = await setup(config, ents);
    expect(dots(r)).toHaveLength(2);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[2]"]);
    await r.setEntity("input_boolean.show", "on");
    expect(dots(r)).toHaveLength(3);
  });

  it("conditions: state_not, numeric_state, and / or, screen", () => {
    const e = (state: string) => ({ "sensor.x": { entity_id: "sensor.x", state, attributes: {}, last_changed: "", last_updated: "" } });
    const env = (state?: string, users: Record<string, boolean> = {}) => ({ entities: state === undefined ? {} : e(state), width: 390, height: 844, users });
    expect(conditionMet({ condition: "state", entity: "sensor.x", state_not: "off" }, env("on"))).toBe(true);
    expect(conditionMet({ condition: "state", entity: "sensor.x", state: ["a", "b"] }, env("b"))).toBe(true);
    expect(conditionMet({ condition: "state", entity: "sensor.x", state: "a" }, env())).toBe(false);
    expect(conditionMet({ condition: "numeric_state", entity: "sensor.x", above: 10, below: 20 }, env("15"))).toBe(true);
    expect(conditionMet({ condition: "numeric_state", entity: "sensor.x", above: 10 }, env("5"))).toBe(false);
    expect(conditionMet({ condition: "and", conditions: [{ condition: "state", entity: "sensor.x", state: "1" }, { condition: "screen", media_query: "(max-width: 500px)" }] }, env("1"))).toBe(true);
    expect(conditionMet({ condition: "screen", media_query: "(min-width: 500px)" }, env())).toBe(false);
    expect(conditionMet({ condition: "or", conditions: [{ condition: "state", entity: "sensor.x", state: "2" }, { condition: "state", entity: "sensor.x", state: "1" }] }, env("1"))).toBe(true);
    expect(conditionMet({ condition: "user", users: ["u1"] }, env(), "p")).toBe(false);
    expect(conditionMet({ condition: "user", users: ["u1"] }, env(undefined, { "p.users": true }), "p")).toBe(true);
  });

  it("screen visibility follows the window", async () => {
    const config = { ...base, cards: [cards[0], { ...cards[1], visibility: [{ condition: "screen", media_query: "(min-width: 600px)" }] }, cards[2]] };
    const r = await render(Card, { manifest, config: config as never });
    expect(dots(r)).toHaveLength(2);
    await r.setLayout({ viewportWidth: 800 });
    expect(dots(r)).toHaveLength(3);
  });

  it("user visibility: only the listed users (ids) see the card", async () => {
    const config = { ...base, cards: [cards[0], { ...cards[1], visibility: [{ condition: "user", users: ["u1", "other"] }] }, cards[2]] };
    const ready = async (user?: Record<string, unknown>) => { const r = await render(Card, { manifest, config: config as never, ...(user ? { user } : {}) } as never); await r.settle(); return r; };
    expect(dots(await ready())).toHaveLength(3);
    expect(dots(await ready({ id: "zzz", name: "Eve" }))).toHaveLength(2);
    const nested = { ...base, cards: [cards[0], { ...cards[1], visibility: [{ condition: "or", conditions: [{ condition: "user", users: ["u1"] }] }] }] };
    const r = await render(Card, { manifest, config: nested as never, user: { id: "zzz" } } as never);
    await r.settle();
    expect(dots(r)).toHaveLength(0); // one card left
    expect(shown(r)).toEqual(["cards[0]"]);
  });

  it("view_mode carousel shows as many cards as fit card_min_width", async () => {
    const config = { ...base, view_mode: "carousel", card_min_width: 150, card_spacing: 10 };
    const at = (width: number, extra: Record<string, unknown> = {}) => render(Card, { manifest, config: { ...config, ...extra } as never, layout: { width } });
    expect(shown(await at(358))).toEqual(["cards[0]", "cards[1]"]);
    expect(shown(await at(500))).toEqual(["cards[0]", "cards[1]", "cards[2]"]);
    expect(shown(await at(200))).toEqual(["cards[0]"]);
    const r = await at(358);
    expect(pager(r).props).toMatchObject({ pagesVisible: 2, spacing: 10, loop: false });
    // two per page over three cards: two positions, so two dots; a swipe moves by one card
    expect(dots(r)).toHaveLength(2);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[1]", "cards[2]"]);
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[1]", "cards[2]"]);
    await r.setLayout({ width: 600 });
    expect(shown(r)).toEqual(["cards[0]", "cards[1]", "cards[2]"]);
  });

  it("a carousel takes at most six cards side by side; cards_visible is the legacy count", async () => {
    const many = Array.from({ length: 10 }, (_, k) => ({ type: "markdown", content: String(k) }));
    const wide = await render(Card, { manifest, config: { ...base, cards: many, view_mode: "carousel", card_min_width: 50 } as never, layout: { width: 1000 } });
    expect(pager(wide).props.pagesVisible).toBe(6);
    expect(dots(wide)).toHaveLength(5);
    const legacy = await render(Card, { manifest, config: { ...base, view_mode: "carousel", cards_visible: 2 } as never });
    expect(shown(legacy)).toEqual(["cards[0]", "cards[1]"]);
    expect(perPage({ card_min_width: 20 }, 1000, 10)).toBe(10);
  });

  it("vertical swiping stays single even in carousel mode", async () => {
    const r = await setup({ ...base, view_mode: "carousel", swipe_direction: "vertical" });
    expect(shown(r)).toEqual(["cards[0]"]);
  });

  it("view_mode single ignores card_min_width", async () => {
    expect(shown(await setup({ ...base, card_min_width: 50 }))).toEqual(["cards[0]"]);
  });

  it("all cards hidden says so; a hidden entity (unavailable) hides state-conditioned cards", async () => {
    const config = { ...base, cards: [{ ...cards[0], visibility: [{ condition: "state", entity: "input_boolean.show", state: "on" }] }] };
    expect(await setup(config, { "input_boolean.show": "unavailable" }).then((r) => r.text())).toContain("No card is visible");
  });

  it("the display options without an effect are accepted", async () => {
    const r = await setup({ ...base, swipe_effect: "fade", swipe_behavior: "free", scroll_strategy: "css", auto_height: true, enable_backdrop_filter: true });
    expect(shown(r)).toEqual(["cards[0]"]);
  });

  it("Jinja templates in the timing options are rendered by Home Assistant", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const config = { ...base, enable_reset_after: true, reset_target_card: "{{ states('input_number.target') | int }}", reset_after_timeout: "{{ 7000 }}" };
    const r = await setup(config, { "input_number.target": "2" });
    expect(r.requests.filter((q) => q.kind === "template")).toHaveLength(2);
    await r.settle();
    await swipe(r, "left");
    await swipe(r, "left");
    expect(shown(r)).toEqual(["cards[2]"]);
    await vi.advanceTimersByTimeAsync(6000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[2]"]);
    await vi.advanceTimersByTimeAsync(2000);
    await r.settle();
    expect(shown(r)).toEqual(["cards[1]"]);
  });

  it("a templated auto_swipe_interval sets the pace", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_auto_swipe: true, auto_swipe_interval: "{{ 1000 }}" });
    await r.settle();
    await vi.advanceTimersByTimeAsync(1500);
    await r.settle();
    expect(shown(r)).toEqual(["cards[1]"]);
  });

  it("a template that fails shows a note and uses the default; JavaScript templates are ignored with a note", async () => {
    const a = await setup({ ...base, auto_swipe_interval: "{% for x in y %}1{% endfor %}" });
    await a.settle();
    expect(a.text()).toContain("The `auto_swipe_interval` template couldn't be rendered");
    const b = await setup({ ...base, reset_target_card: "[[[ return 2 ]]]" });
    expect(b.text()).toContain("`reset_target_card` is a JavaScript template");
    expect(shown(b)).toEqual(["cards[0]"]);
  });

  it("missing cards, a card without type", async () => {
    expect(await setup({ type: base.type }).then((r) => r.text())).toContain("`cards`");
    const r = await setup({ ...base, cards: [cards[0], { entities: [] }] });
    expect(r.text()).toContain("Card 2 has no `type`.");
    expect(shown(r)).toEqual(["cards[0]"]);
  });

  it("speaks Hungarian when the app does", async () => {
    expect(await setup({ type: base.type }, {}, "hu").then((r) => r.text())).toContain("kártyalista");
    expect((await setup(base, {}, "hu")).findAll("Pressable")[0]!.props.accessibilityLabel).toBe("1. kártya, összesen 3");
  });

  it("leaves no timers or callbacks behind", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, enable_auto_swipe: true, auto_hide_pagination: 2000, enable_reset_after: true });
    r.unmount();
    expect(vi.getTimerCount()).toBe(0);
    expect(r.callbackCount()).toBe(0);
    expect(r.subscriptions()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
