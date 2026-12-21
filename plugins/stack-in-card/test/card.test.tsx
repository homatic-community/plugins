import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { layout } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const cards = [
  { type: "button", entity: "sun.sun" },
  { type: "entities", entities: ["sun.sun"] },
  { type: "markdown", content: "hi" },
];
const base = { type: "custom:stack-in-card", cards };
const setup = (config: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: config as never, locale: { language, uses24h: true }, childCards: { "cards[0]": "Button", "cards[1]": "Entities" } });
const paths = (r: Awaited<ReturnType<typeof render>>) => r.findAll("ChildCard").map((n) => n.props.configPath);

describe("stack-in-card", () => {
  it("stacks the cards vertically by default", async () => {
    const r = await setup(base);
    expect(paths(r)).toEqual(["cards[0]", "cards[1]", "cards[2]"]);
    expect(r.findAll("VStack").length).toBeGreaterThan(0);
    expect(r.findAll("HStack")).toHaveLength(0);
    expect(r.childCard(r.findAll("ChildCard")[0]!).card).toEqual(cards[0]);
  });

  it("mode: horizontal puts them side by side", async () => {
    const r = await setup({ ...base, mode: "horizontal" });
    expect(r.findAll("HStack")).toHaveLength(1);
    expect(r.findAll("ChildCard").every((n) => n.props.fillWidth === true)).toBe(true);
  });

  it("title is shown above the cards", async () => {
    const r = await setup({ ...base, title: "My Stack" });
    expect(r.text()).toContain("My Stack");
    expect(await setup(base).then((x) => x.text())).not.toContain("My Stack");
  });

  it("keep.margin keeps the gap and an outer padding; outer_padding: false drops the padding", () => {
    expect(layout({ ...base } as never)).toEqual({ horizontal: false, spacing: 0, padding: 0 });
    expect(layout({ ...base, keep: { margin: true } } as never)).toEqual({ horizontal: false, spacing: 8, padding: 8 });
    expect(layout({ ...base, mode: "horizontal", keep: { margin: true, outer_padding: false } } as never)).toEqual({ horizontal: true, spacing: 8, padding: 0 });
    expect(layout({ ...base, keep: { outer_padding: true } } as never).padding).toBe(0); // only with margin
  });

  it("keep.margin reaches the stack", async () => {
    const r = await setup({ ...base, keep: { margin: true } });
    const stack = r.findAll("VStack").find((n) => n.props.spacing === 8 && n.props.padding === 8);
    expect(stack).toBeDefined();
  });

  it("asks for cards when they are missing or not a list", async () => {
    expect(await setup({ type: "custom:stack-in-card" }).then((r) => r.text())).toContain("`cards`");
    expect(await setup({ ...base, cards: "light.x" }).then((r) => r.text())).toContain("`cards`");
  });

  it("skips a card without a type and says which", async () => {
    const r = await setup({ ...base, cards: [cards[0], { entity: "x" }, "nope"] });
    expect(paths(r)).toEqual(["cards[0]"]);
    expect(r.text()).toContain("Card 2 has no `type`.");
  });

  it("cuts very long stacks", async () => {
    const many = Array.from({ length: 120 }, () => ({ type: "markdown", content: "x" }));
    const r = await setup({ ...base, cards: many });
    expect(r.findAll("ChildCard")).toHaveLength(100);
    expect(r.text()).toContain("+20 more cards not shown");
  });

  it("speaks Hungarian when the app does", async () => {
    const r = await setup({ type: "custom:stack-in-card" }, "hu");
    expect(r.text()).toContain("kártyalista");
  });

  it("has no entities, services or listeners of its own", async () => {
    const r = await setup(base);
    expect(r.calls).toEqual([]);
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
