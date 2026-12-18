import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import Card from "../src/index.tsx";
import { cssColor, cssSize, startIndex } from "../src/model.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };

const tabs = [
  { card: { type: "button", entity: "light.bed_light" }, attributes: { label: "Button" } },
  { card: { type: "entities", entities: ["sensor.co2"] }, attributes: { label: "Sensors" } },
  { card: { type: "markdown", content: "x" }, attributes: { label: "Notes", icon: "mdi:note" } },
];
const base = { type: "custom:tabbed-card", tabs };
const setup = (config: Record<string, unknown>, language = "en") =>
  render(Card, { manifest, config: config as never, locale: { language, uses24h: true } });
type R = Awaited<ReturnType<typeof render>>;
const shown = (r: R) => r.findAll("ChildCard").map((n) => n.props.configPath);
const tab = (r: R, label: string) => r.find("Pressable", (n) => n.props.accessibilityLabel === label);

describe("tabbed-card", () => {
  it("shows the first tab's card, with a tab per entry", async () => {
    const r = await setup(base);
    expect(shown(r)).toEqual(["tabs[0].card"]);
    expect(r.findAll("Pressable").map((n) => n.props.accessibilityLabel)).toEqual(["Button", "Sensors", "Notes"]);
    expect(r.childCard(r.findAll("ChildCard")[0]!).card).toEqual(tabs[0]!.card);
  });

  it("switches the card when a tab is tapped", async () => {
    const r = await setup(base);
    await r.press(tab(r, "Sensors"));
    expect(shown(r)).toEqual(["tabs[1].card"]);
    await r.press(tab(r, "Button"));
    expect(shown(r)).toEqual(["tabs[0].card"]);
  });

  it("options.defaultTabIndex picks the first tab; out of range falls back to 0", async () => {
    expect(shown(await setup({ ...base, options: { defaultTabIndex: 2 } }))).toEqual(["tabs[2].card"]);
    expect(shown(await setup({ ...base, options: { defaultTabIndex: 7 } }))).toEqual(["tabs[0].card"]);
    expect(startIndex({ options: { defaultTabIndex: -1 } }, 3)).toBe(0);
    expect(startIndex({ options: { defaultTabIndex: 1.5 } }, 3)).toBe(0);
  });

  it("attributes.label and attributes.icon, per tab and global; the tab wins", async () => {
    const r = await setup({ ...base, attributes: { icon: "mdi:fire", label: "All" } });
    expect(r.findAll("Icon").map((n) => n.props.name)).toEqual(["mdi:fire", "mdi:fire", "mdi:note"]);
    expect(r.findAll("Pressable").map((n) => n.props.accessibilityLabel)).toEqual(["Button", "Sensors", "Notes"]);
    const g = await setup({ type: base.type, attributes: { label: "All" }, tabs: [{ card: tabs[0]!.card }, { card: tabs[1]!.card, attributes: { label: "Two" } }] });
    expect(g.findAll("Pressable").map((n) => n.props.accessibilityLabel)).toEqual(["All", "Two"]);
  });

  it("a tab with neither label nor icon is still tappable (numbered)", async () => {
    const r = await setup({ ...base, tabs: [{ card: tabs[0]!.card }, { card: tabs[1]!.card }] });
    expect(r.text()).toContain("Tab 1");
    expect((await setup({ ...base, tabs: [{ card: tabs[0]!.card }] }, "hu")).text()).toContain("1. fül");
  });

  it("stacked puts the icon above the label", async () => {
    const side = await setup({ ...base, attributes: { icon: "mdi:fire" } });
    const stacked = await setup({ ...base, attributes: { icon: "mdi:fire", stacked: true } });
    const count = (r: R, t: string) => r.findAll(t).filter((n) => n.children.some((c) => c.type === "Icon")).length;
    expect(count(side, "HStack")).toBe(3);
    expect(count(stacked, "VStack")).toBe(3);
  });

  it("minWidth makes the tabs as narrow as their content", async () => {
    const wide = await setup(base);
    const narrow = await setup({ ...base, attributes: { minWidth: true } });
    expect(wide.findAll("Pressable").every((n) => n.props.fillWidth === true)).toBe(true);
    expect(narrow.findAll("Pressable").every((n) => !n.props.fillWidth)).toBe(true);
  });

  it("isMinWidthIndicator wraps the indicator around the content only", async () => {
    const full = await setup(base);
    const min = await setup({ ...base, attributes: { isMinWidthIndicator: true } });
    const depth = (r: R) => r.findAll("VStack").filter((n) => n.props.height === 2).length;
    expect(depth(full)).toBe(3);
    expect(depth(min)).toBe(3);
    const inner = (r: R) => r.find("Pressable").children[0]!.children.length;
    expect(inner(full)).toBe(2); // content + indicator
    expect(inner(min)).toBe(1); // a column holding both
  });

  it("the indicator marks only the active tab", async () => {
    const r = await setup(base);
    const bars = r.findAll("VStack").filter((n) => n.props.height === 2).map((n) => n.props.background);
    expect(bars).toEqual(["primary", "none", "none"]);
  });

  it("styles: --mdc-theme-primary, tab label colour and font size (global and per tab)", async () => {
    const r = await setup({
      ...base,
      styles: { "--mdc-theme-primary": "#ffcc00", "--mdc-tab-text-label-color-default": "rgba(255, 128, 0, 0.5)", "--mdc-typography-button-font-size": "18px" },
      tabs: [tabs[0], { ...tabs[1], styles: { "--mdc-tab-text-label-color-default": "#00ff00" } }],
    });
    const texts = r.findAll("Text");
    expect(texts[0]!.props).toMatchObject({ color: "#ffcc00", size: 18 });
    expect(texts[1]!.props.color).toBe("#00ff00");
    expect(r.findAll("VStack").find((n) => n.props.height === 2)!.props.background).toBe("#ffcc00");
  });

  it("converts the CSS values it understands and drops the rest", () => {
    expect(cssColor("#fc0")).toBe("#ffcc00");
    expect(cssColor("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(cssColor("rgba(225,225,225,0.8)")).toBe("#e1e1e1cc");
    expect(cssColor("orange")).toBeUndefined();
    expect(cssColor("var(--x)")).toBeUndefined();
    expect(cssSize("14px")).toBe(14);
    expect(cssSize("1rem")).toBeUndefined();
    expect(cssSize(120)).toBeUndefined();
  });

  it("isFadingIndicator has no effect (no animation) but doesn't break", async () => {
    expect(shown(await setup({ ...base, attributes: { isFadingIndicator: true } }))).toEqual(["tabs[0].card"]);
  });

  it("asks for tabs when they are missing or empty", async () => {
    expect(await setup({ type: base.type }).then((r) => r.text())).toContain("`tabs`");
    expect(await setup({ ...base, tabs: [] }).then((r) => r.text())).toContain("`tabs`");
    expect(await setup({ ...base, tabs: "x" }).then((r) => r.text())).toContain("`tabs`");
  });

  it("says which tab has no card", async () => {
    const r = await setup({ ...base, tabs: [{ attributes: { label: "Empty" } }, tabs[1]] });
    expect(shown(r)).toEqual([]);
    expect(r.text()).toContain("Tab 1 has no `card`");
    await r.press(tab(r, "Sensors"));
    expect(shown(r)).toEqual(["tabs[1].card"]);
  });

  it("speaks Hungarian when the app does", async () => {
    expect(await setup({ type: base.type }, "hu").then((r) => r.text())).toContain("fülek");
  });

  it("has no entities, services or leaks", async () => {
    const r = await setup(base);
    await r.press(tab(r, "Notes"));
    expect(r.calls).toEqual([]);
    r.unmount();
    expect(r.subscriptions()).toBe(0);
    expect(r.callbackCount()).toBe(0);
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
  it("tabs share the width when they fit, and scroll on a narrow card", async () => {
    const wide = await setup(base);
    expect(wide.findAll("ScrollView")).toHaveLength(0);
    expect(wide.findAll("Pressable").every((p) => p.props.fillWidth === true)).toBe(true);
    const narrow = await render(Card, { manifest, config: base as never, layout: { width: 150 } });
    expect(narrow.findAll("ScrollView")).toHaveLength(1);
    expect(narrow.findAll("Pressable").some((p) => p.props.fillWidth === true)).toBe(false);
  });
});
