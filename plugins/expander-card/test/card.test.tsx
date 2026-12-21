import { afterEach, describe, expect, it, vi } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { cssColor, cssLength, rotates } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const cards = [{ type: "entities", entities: ["light.bed_light"] }, { type: "markdown", content: "hi" }];
const base = { type: "custom:expander-card", title: "Lights", cards };
type R = Awaited<ReturnType<typeof render>>;
const setup = (config: Record<string, unknown>, opts: { language?: string; storage?: Record<string, never> } = {}) =>
  render(Card, { manifest, config: config as never, locale: { language: opts.language ?? "en", uses24h: true }, ...(opts.storage ? { storage: opts.storage } : {}) });
const paths = (r: R) => r.findAll("ChildCard").map((n) => n.props.configPath);
const ready = async (p: Promise<R>) => { const r = await p; await r.settle(); return r; };
const button = (r: R) => r.findAll("Pressable").find((n) => ["Expand", "Collapse", "Kinyitás", "Összecsukás"].includes(n.props.accessibilityLabel))!;

afterEach(() => { vi.useRealTimers(); });

describe("expander-card", () => {
  it("shows the title and no cards until expanded", async () => {
    const r = await setup(base);
    expect(r.text()).toContain("Lights");
    expect(paths(r)).toEqual([]);
    await r.press(button(r));
    expect(paths(r)).toEqual(["cards[0]", "cards[1]"]);
    expect(button(r).props.accessibilityLabel).toBe("Collapse");
    await r.press(button(r));
    expect(paths(r)).toEqual([]);
  });

  it("expanded: true starts open", async () => {
    expect(paths(await setup({ ...base, expanded: true }))).toHaveLength(2);
  });

  it("icon replaces the chevron; the default one turns over when open (icon-rotate-degree)", async () => {
    const r = await setup({ ...base, icon: "mdi:menu" });
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:menu");
    const d = await setup(base);
    expect(d.findAll("Icon")[0]!.props.name).toBe("mdi:chevron-down");
    await d.press(button(d));
    expect(d.findAll("Icon")[0]!.props.name).toBe("mdi:chevron-up");
    const none = await setup({ ...base, "icon-rotate-degree": "0deg", expanded: true });
    expect(none.findAll("Icon")[0]!.props.name).toBe("mdi:chevron-down");
    expect(rotates({ "icon-rotate-degree": "90deg" })).toBe(false);
  });

  it("arrow-color, header-color, button-background", async () => {
    const r = await setup({ ...base, "arrow-color": "#ff0000", "header-color": "rgb(0, 128, 0)", "button-background": "#00000080" });
    expect(r.findAll("Icon")[0]!.props.color).toBe("#ff0000");
    expect(r.find("Text").props.color).toBe("#008000");
    expect(button(r).props).toMatchObject({ background: "#00000080", backgroundOpacity: 1 });
  });

  it("expander-card-background and its expanded variant", async () => {
    const r = await setup({ ...base, "expander-card-background": "#112233", "expander-card-background-expanded": "#445566" });
    const root = () => r.tree.root.children[0]!;
    expect(root().props.background).toBe("#112233");
    await r.press(button(r));
    expect(root().props.background).toBe("#445566");
  });

  it("padding, expanded-gap, child-padding in CSS lengths", async () => {
    const r = await setup({ ...base, expanded: true, padding: "0.5em", "expanded-gap": "4px", "child-padding": "1em" });
    expect(r.tree.root.children[0]!.props.padding).toBe(8);
    const inner = r.findAll("VStack").find((n) => n.props.spacing === 4);
    expect(inner!.props.padding).toBe(16);
    expect(cssLength("1em", 32)).toBe(16);
    expect(cssLength("40px", 32)).toBe(32);
    expect(cssLength("auto", 32)).toBeUndefined();
    expect(cssColor("var(--x)")).toBeUndefined();
  });

  it("title-card replaces the title", async () => {
    const r = await setup({ ...base, "title-card": { type: "button", entity: "light.bed_light" } });
    expect(r.text()).not.toContain("Lights");
    expect(r.findAll("ChildCard").map((n) => n.props.configPath)).toEqual(['["title-card"]']);
    expect(r.childCard(r.find("ChildCard")).card.type).toBe("button");
    await r.press(button(r));
    expect(paths(r)).toEqual(['["title-card"]', "cards[0]", "cards[1]"]);
  });

  it("title-card-clickable: the whole header folds", async () => {
    const r = await setup({ ...base, "title-card": { type: "markdown", content: "x" }, "title-card-clickable": true });
    await r.press(r.findAll("Pressable")[0]!);
    expect(paths(r)).toContain("cards[0]");
    const t = await setup({ ...base, "title-card-clickable": true });
    await t.press(t.findAll("Pressable")[0]!);
    expect(paths(t)).toContain("cards[0]");
  });

  it("title-card-button-overlay puts the button over the title card; overlay-margin and title-card-padding", async () => {
    const r = await setup({ ...base, "title-card": { type: "markdown", content: "x" }, "title-card-button-overlay": true, "overlay-margin": "8px", "title-card-padding": "4px" });
    expect(r.findAll("ZStack")).toHaveLength(1);
    expect(r.findAll("VStack").some((n) => n.props.offsetX === -8)).toBe(true);
    expect(r.findAll("VStack").some((n) => n.props.padding === 4)).toBe(true);
    const c = await setup({ ...base, "title-card": { type: "markdown", content: "x" }, "title-card-button-overlay": true, "title-card-clickable": true });
    await c.press(c.findAll("Pressable")[0]!);
    expect(paths(c)).toContain("cards[0]");
  });

  it("show-button-users: only the listed users get the button", async () => {
    const cfg = { ...base, "show-button-users": ["Anna"] };
    expect((await ready(render(Card, { manifest, config: cfg as never }))).findAll("Icon")).toHaveLength(1);
    expect((await ready(render(Card, { manifest, config: cfg as never, user: { name: "Bob" } }))).findAll("Icon")).toHaveLength(0);
    expect((await ready(render(Card, { manifest, config: { ...cfg, "show-button-users": ["u1"] } as never }))).findAll("Icon")).toHaveLength(1);
    expect((await setup(base)).findAll("Icon")).toHaveLength(1);
  });

  it("start-expanded-users: listed users start expanded, over storage and expanded: false", async () => {
    const cfg = { ...base, "start-expanded-users": ["Anna"], expanded: false };
    expect(paths(await ready(render(Card, { manifest, config: cfg as never })))).toHaveLength(2);
    expect(paths(await ready(render(Card, { manifest, config: cfg as never, user: { name: "Bob" } })))).toEqual([]);
    expect(paths(await ready(render(Card, { manifest, config: { ...cfg, "storage-id": "x" } as never, storage: { expanded: { x: false } } as never })))).toHaveLength(2);
  });

  it("min-width-expanded and max-width-expanded decide expanded by the window width", async () => {
    const at = (width: number, extra: Record<string, unknown>) => render(Card, { manifest, config: { ...base, ...extra } as never, layout: { viewportWidth: width } });
    expect(paths(await at(800, { "min-width-expanded": 600 }))).toHaveLength(2);
    expect(paths(await at(390, { "min-width-expanded": 600 }))).toEqual([]);
    expect(paths(await at(390, { "max-width-expanded": 500 }))).toHaveLength(2);
    expect(paths(await at(800, { "max-width-expanded": 500 }))).toEqual([]);
    expect(paths(await at(700, { "min-width-expanded": 600, "max-width-expanded": 900 }))).toHaveLength(2);
    expect(paths(await at(1000, { "min-width-expanded": 600, "max-width-expanded": 900, expanded: true }))).toEqual([]);
    // later size changes don't fold or unfold it
    const r = await at(800, { "min-width-expanded": 600 });
    await r.setLayout({ viewportWidth: 300 });
    expect(paths(r)).toHaveLength(2);
  });

  it("auto-close closes an open card after the delay", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, expanded: true, "auto-close": 10 });
    expect(paths(r)).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(9000);
    await r.settle();
    expect(paths(r)).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2000);
    await r.settle();
    expect(paths(r)).toEqual([]);
  });

  it("auto-close 0 never closes; the timer is gone after unmount", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const r = await setup({ ...base, expanded: true, "auto-close": 0 });
    await vi.advanceTimersByTimeAsync(60_000);
    await r.settle();
    expect(paths(r)).toHaveLength(2);
    r.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("storage-id remembers the state; the remembered state beats expanded", async () => {
    const r = await setup({ ...base, "storage-id": "lights" });
    await r.press(button(r));
    expect(r.storage.data).toEqual({ expanded: { lights: true } });
    const again = await setup({ ...base, "storage-id": "lights", expanded: false }, { storage: { expanded: { lights: true } } as never });
    expect(paths(again)).toHaveLength(2);
    const other = await setup({ ...base, "storage-id": "other", expanded: true }, { storage: { expanded: { lights: false } } as never });
    expect(paths(other)).toHaveLength(2);
  });

  it("without storage-id nothing is stored", async () => {
    const r = await setup(base);
    await r.press(button(r));
    expect(r.storage.data).toEqual({});
  });

  it("JavaScript templates are not available: says so and falls back; Jinja-looking text shows as written", async () => {
    const r = await setup({ ...base, title: "[[[ return 'x' ]]]", expanded: "[[[ return true ]]]", icon: "[[[ return 'mdi:menu' ]]]" });
    expect(r.text()).toContain("`title` is a JavaScript template");
    expect(r.text()).toContain("`expanded` is a JavaScript template");
    expect(r.findAll("Icon")[0]!.props.name).toBe("mdi:chevron-down");
    expect(paths(r)).toEqual([]);
  });

  it("tolerates no cards, bad cards and a card without type", async () => {
    expect(await setup({ type: base.type, title: "Empty", expanded: true }).then((r) => paths(r))).toEqual([]);
    expect(await setup({ ...base, cards: "x", expanded: true }).then((r) => r.text())).toContain("`cards` must be a list");
    const r = await setup({ ...base, expanded: true, cards: [cards[0], { entities: [] }] });
    expect(paths(r)).toEqual(["cards[0]"]);
    expect(r.text()).toContain("Card 2 has no `type`.");
  });

  it("speaks Hungarian when the app does", async () => {
    const r = await setup(base, { language: "hu" });
    expect(button(r).props.accessibilityLabel).toBe("Kinyitás");
  });

  it("leaves nothing behind", async () => {
    const r = await setup({ ...base, expanded: true });
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
    expect(r.calls).toEqual([]);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
