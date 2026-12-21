import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const cards = [
  { type: "glance", entities: ["sensor.temperature_sensor"] },
  { type: "entities", entities: ["switch.livingroom_tv"] },
  { type: "markdown", content: "hi" },
];
const base = { type: "custom:vertical-stack-in-card", cards };
const setup = (config: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: config as never, locale: { language, uses24h: true } });
const paths = (r: Awaited<ReturnType<typeof render>>) => r.findAll("ChildCard").map((n) => n.props.configPath);

describe("vertical-stack-in-card", () => {
  it("stacks the cards vertically by default", async () => {
    const r = await setup(base);
    expect(paths(r)).toEqual(["cards[0]", "cards[1]", "cards[2]"]);
    expect(r.findAll("HStack")).toHaveLength(0);
    expect(r.childCard(r.findAll("ChildCard")[1]!).card).toEqual(cards[1]);
  });

  it("horizontal: true puts them side by side", async () => {
    const r = await setup({ ...base, horizontal: true });
    expect(r.findAll("HStack")).toHaveLength(1);
    expect(r.findAll("ChildCard").every((n) => n.props.fillWidth === true)).toBe(true);
  });

  it("horizontal: false (or anything but true) stays vertical", async () => {
    expect((await setup({ ...base, horizontal: false })).findAll("HStack")).toHaveLength(0);
  });

  it("shows the title", async () => {
    expect(await setup({ ...base, title: "My Card" }).then((r) => r.text())).toContain("My Card");
    expect(await setup(base).then((r) => r.text())).toBe("");
  });

  it("ignores styles (CSS has no meaning in the app)", async () => {
    const r = await setup({ ...base, styles: { "box-shadow": "none" } });
    expect(paths(r)).toHaveLength(3);
  });

  it("reports missing or invalid cards like the original does", async () => {
    expect(await setup({ type: base.type }).then((r) => r.text())).toContain("`cards`");
    expect(await setup({ ...base, cards: { a: 1 } }).then((r) => r.text())).toContain("`cards`");
  });

  it("skips a card without a type and says which", async () => {
    const r = await setup({ ...base, cards: [cards[0], { entities: [] }] });
    expect(paths(r)).toEqual(["cards[0]"]);
    expect(r.text()).toContain("Card 2 has no `type`.");
  });

  it("cuts very long stacks", async () => {
    const r = await setup({ ...base, cards: Array.from({ length: 105 }, () => cards[2]) });
    expect(r.findAll("ChildCard")).toHaveLength(100);
    expect(r.text()).toContain("+5 more cards not shown");
  });

  it("speaks Hungarian when the app does", async () => {
    expect(await setup({ type: base.type }, "hu").then((r) => r.text())).toContain("kártyalista");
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
