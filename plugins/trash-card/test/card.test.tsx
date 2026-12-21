import { describe, expect, it } from "vitest";
import { render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card, { chipRows } from "../src/index.tsx";
import { activeEvents, dropSeconds, resolveColor, toItems, whenText, patterns } from "../src/model.ts";
import { toEv } from "../src/dates.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, calendars, card, entities, events, pattern } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
const setup = async (c: Cfg = { ...card, pattern }, o: { cals?: never; ents?: Record<string, unknown>; serviceError?: "EDENIED"; language?: string; now?: number } = {}) => {
  const r = await render(Card, { manifest, config: c, entities: (o.ents ?? entities()) as never, calendars: (o.cals ?? calendars()) as never, now: o.now ?? NOW, locale: { language: o.language ?? "en", uses24h: true } });
  await r.settle();
  return r;
};
const base = { type: "custom:trash-card", entities: ["calendar.waste"], pattern };

describe("trash-card", () => {
  it("shows the next collection per pattern with label, icon and day text", async () => {
    const r = await setup({ ...base, next_days: 10 } as Cfg);
    const t = r.text();
    expect(t).toContain("Organic");
    expect(t).toContain("Tomorrow");
    expect(t).toContain("Paper");
    expect(t).toContain("Recycling");
    expect(t).not.toContain("2nd");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:flower");
  });

  it("event_grouping false lists every event", async () => {
    const r = await setup({ ...base, event_grouping: false } as Cfg);
    expect(r.findAll("Text").filter((n) => n.props.weight === "semibold" && r.text(n) === "Organic").length).toBe(2);
  });

  it("matches unknown events to the others pattern and uses_summary", async () => {
    const r = await setup(base as Cfg);
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:dump-truck");
    expect(r.text()).toContain("Sperrmüll");
    const s = await setup({ ...base, use_summary: true } as Cfg);
    expect(s.text()).toContain("Biomüll braun");
    expect(s.text()).not.toContain("Organic");
  });

  it("drop_todayevents_from hides today's all-day events after that time", () => {
    const ev = [toEv({ calendar: "c", summary: "x", start: "2026-06-15", end: "2026-06-16", allDay: true })];
    const o = { now: NOW, nextDays: 2, onlyAllDay: false, filterEvents: false, dropFrom: dropSeconds("10:00:00"), useSummary: false, grouping: true, patterns: [] };
    expect(activeEvents(ev, o)).toHaveLength(1);
    expect(activeEvents(ev, { ...o, now: NOW + 3 * 3_600_000 })).toHaveLength(0);
    expect(activeEvents(ev, { ...o, dropFrom: dropSeconds("07:30") })).toHaveLength(0);
    expect(dropSeconds("garbage")).toBe(36000);
  });

  it("next_days limits the horizon", async () => {
    const r = await setup({ ...base, next_days: 1 } as Cfg);
    expect(r.text()).toContain("Organic");
    expect(r.text()).not.toContain("Recycling");
    const far = await setup({ ...base, next_days: 10 } as Cfg);
    expect(far.text()).toContain("Recycling");
  });

  it("filter_events keeps only events that match a pattern; location and only_all_day_events filter too", async () => {
    const f = await setup({ ...base, filter_events: true } as Cfg);
    expect(f.text()).not.toContain("Sperrmüll");
    const loc = await setup({ ...base, location: "depot" } as Cfg);
    expect(loc.text()).toContain("Sperrmüll");
    expect(loc.text()).not.toContain("Paper");
    const ad = await setup({ ...base, only_all_day_events: true } as Cfg);
    expect(ad.text()).not.toContain("Electric");
    expect((await setup(base as Cfg)).text()).toContain("Electric");
  });

  it("pattern_exact needs the whole summary", () => {
    const pats = patterns([{ type: "custom", pattern: "papier", pattern_exact: true, label: "P" }]);
    const ev = events().map(toEv);
    const o = { now: NOW, nextDays: 9, onlyAllDay: false, filterEvents: false, dropFrom: 0, useSummary: false, grouping: false, patterns: pats };
    expect(toItems(ev, o).filter((i) => i.label === "P")).toHaveLength(0);
    expect(toItems(ev, { ...o, patterns: patterns([{ type: "custom", pattern: "papier", label: "P" }]) }).filter((i) => i.label === "P")).toHaveLength(1);
  });

  it("day_style: counter, weekday, custom", async () => {
    const t = (en: string) => en;
    const c = await setup({ ...base, day_style: "counter" } as Cfg);
    expect(c.text()).toContain("in 3 days");
    expect(t(c.text())).toContain("Tomorrow");
    const w = await setup({ ...base, day_style: "weekday" } as Cfg);
    expect(w.text()).toContain("Thursday");
    const cu = await setup({ ...base, day_style: "custom", day_style_format: "dd.MM.yyyy" } as Cfg);
    expect(cu.text()).toContain("18.06.2026");
    const d = await setup(base as Cfg);
    expect(d.text()).toContain("Thursday, June 18, 2026");
  });

  it("timed events show the time range; hide_time_range removes it", async () => {
    const r = await setup(base as Cfg);
    expect(r.text()).toContain("from 20:00 to 21:00");
    const h = await setup({ ...base, hide_time_range: true } as Cfg);
    expect(h.text()).not.toContain("20:00");
  });

  it("with_label false shows the date as the title", async () => {
    const r = await setup({ ...base, with_label: false } as Cfg);
    expect(r.text()).not.toContain("Organic");
    expect(r.text()).toContain("Tomorrow");
  });

  it("color_mode: background paints the card, icon colours the icon", async () => {
    const bg = await setup(base as Cfg);
    expect(bg.findAll("HStack").some((n) => n.props.background === resolveColor("light-green"))).toBe(true);
    const ic = await setup({ ...base, color_mode: "icon" } as Cfg);
    expect(ic.findAll("Icon").some((n) => n.props.color === resolveColor("light-green"))).toBe(true);
    expect(ic.findAll("HStack").some((n) => n.props.background === resolveColor("light-green"))).toBe(false);
  });

  it("layout vertical and items_per_row", async () => {
    const v = await setup({ ...base, layout: "vertical", items_per_row: 2 } as Cfg);
    expect(v.findAll("VStack").some((n) => n.props.align === "center" && n.props.cornerRadius === 12)).toBe(true);
    expect(v.findAll("HStack").some((n) => n.props.align === "top" && v.findAll("Icon").length > 2)).toBe(true);
  });

  it("card_style chip with alignment, and icon with icon_size and day badges", async () => {
    for (const a of ["left", "center", "right", "space"]) {
      const r = await setup({ ...base, card_style: "chip", alignment_style: a } as Cfg);
      expect(r.text()).toContain("Organic");
      expect(r.findAll("Spacer").length).toBeGreaterThan(0);
    }
    const i = await setup({ ...base, card_style: "icon", icon_size: 48 } as Cfg);
    expect(i.findAll("Icon")[0].props.size).toBe(48);
    expect(i.text()).toContain("1");
    expect(chipRows([100, 100, 100], 250)).toEqual([[0, 1], [2]]);
  });

  it("picture uses an Image for /local paths, the icon otherwise; full_size and name", async () => {
    const r = await setup({ ...base, name: "Bins", full_size: true, pattern: [{ type: "organic", pattern: "braun", picture: "/local/bin.png", icon: "mdi:flower" }, { type: "paper", pattern: "blau", picture: "https://x/y.png", icon: "mdi:newspaper" }] } as Cfg);
    expect(r.find("Image").props.path).toBe("/local/bin.png");
    expect(r.findAll("Icon").map((n) => n.props.name)).toContain("mdi:newspaper");
    expect(r.text()).toContain("Bins");
  });

  it("debug shows a log", async () => {
    expect((await setup({ ...base, debug: true } as Cfg)).text()).toContain("Debug");
  });

  it("refresh_rate re-requests the calendar", async () => {
    const r = await setup({ ...base, refresh_rate: 5 } as Cfg);
    const n = r.requests.filter((q) => q.kind === "calendar").length;
    r.advance(5 * 60_000);
    await r.settle();
    expect(r.requests.filter((q) => q.kind === "calendar").length).toBeGreaterThan(n);
  });

  it("errors: no calendar, denied, unreadable, empty", async () => {
    expect((await setup({ type: "custom:trash-card" })).text()).toContain("No calendar entities defined");
    const denied = await render(Card, { manifest: { ...manifest, permissions: { ...manifest.permissions, entities: { ...manifest.permissions.entities, sensitiveDomains: [] } } } as never, config: base as Cfg, entities: entities() as never, calendars: calendars() as never, now: NOW });
    await denied.settle();
    expect(denied.text()).toContain("isn't readable");
    const hu = await setup(base as Cfg, { language: "hu" });
    expect(hu.text()).toContain("Holnap");
    const empty = await setup(base as Cfg, { cals: { "calendar.waste": [] } as never });
    expect(empty.text()).toContain(strings("en").empty);
  });

  it("whenText for a running multi-day event counts down to its end", () => {
    const [it] = toItems([toEv({ calendar: "c", summary: "Fair", start: "2026-06-13", end: "2026-06-18", allDay: true })], { now: NOW, nextDays: 5, onlyAllDay: false, filterEvents: false, dropFrom: 0, useSummary: false, grouping: false, patterns: [] });
    expect(whenText(it, { hideTime: false, dayStyle: "counter", locale: "en", h24: true, now: NOW, s: strings("en") })).toBe("ends in 3 days");
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
