import { describe, expect, it } from "vitest";
import { mock, render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { color, dateFormat, hoursText, monthGrid, relativeText, titleReplace, isoWeek } from "../src/model.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, both, calendars, card, entities } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
type Opts = { cals?: unknown; ents?: Record<string, unknown>; language?: string; now?: number; width?: number; m?: unknown; h24?: boolean; serviceError?: "EFAILED" };
const setup = async (c: Cfg, o: Opts = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, calendars: (o.cals ?? calendars()) as never, now: o.now ?? NOW, layout: { width: o.width ?? 358 } as never,
    serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: o.h24 ?? true } });
  await r.settle();
  return r;
};
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };
const t = async (c: Cfg, o: Opts = {}) => (await setup(c, o)).text();

describe("atomic-calendar-revive event mode", () => {
  it("lists the next 7 days with date, title, hours and relative time", async () => {
    const x = await t(card);
    for (const w of ["Breakfast", "09:00 - 10:00", "(in an hour)", "Dentist", "Anna's birthday", "All day", "Cafe Central", "Mon", "Tue"]) expect(x).toContain(w);
    expect(x).toContain("Night shift");
  });

  it("window options: maxDaysToShow, startDaysAhead, showPastDaysOfWeek, per-entity maxDaysToShow, maxDaysToShow 0", async () => {
    expect(await t({ ...card, maxDaysToShow: 1 })).not.toContain("Dentist");
    const ahead = await t({ ...card, startDaysAhead: 1, maxDaysToShow: 1 });
    expect(ahead).toContain("Dentist");
    expect(ahead).not.toContain("Breakfast");
    expect(await t({ ...card, showPastDaysOfWeek: true, startDaysAhead: 2, maxDaysToShow: 1 }, {})).toContain("Breakfast");
    expect(await t({ ...card, entities: [{ entity: "calendar.family", maxDaysToShow: 1 }] })).not.toContain("Dentist");
    const only = await t({ ...card, maxDaysToShow: 0 });
    expect(only).toContain("Gym");
    expect(only).not.toContain("Breakfast");
  });

  it("maxEventCount, softLimit and the hidden-events text", async () => {
    const x = await t({ ...card, maxEventCount: 2 });
    expect(x).toContain("more events");
    expect(x).not.toContain("Dentist");
    expect(await t({ ...card, maxEventCount: 2, showHiddenText: false })).not.toContain("more events");
    expect(await t({ ...card, maxEventCount: 2, hiddenEventText: "hidden" })).toContain("hidden");
    expect(await t({ ...card, maxEventCount: 6, softLimit: 3 })).toContain("Night shift");
  });

  it("empty states: showNoEventDays, showNoEventsForToday, noEventText, texts, hideCardIfNoEvents", async () => {
    const none = { cals: { "calendar.family": [] } };
    expect(await t({ ...card, maxDaysToShow: 3 }, none)).toContain("No events in the next days");
    expect(await t({ ...card, maxDaysToShow: 3, noEventsForNextDaysText: "Nothing soon" }, none)).toContain("Nothing soon");
    expect(await t({ ...card, maxDaysToShow: 1 }, none)).toContain("No events");
    expect((await t({ ...card, showNoEventDays: true, maxDaysToShow: 2, noEventText: "Free" }, none)).match(/Free/g)).toHaveLength(2);
    expect(await t({ ...card, showNoEventsForToday: true, noEventText: "Free today" }, { cals: { "calendar.family": [calendars()["calendar.family"][4]] } })).toContain("Free today");
    expect((await setup({ ...card, hideCardIfNoEvents: true }, none)).findAll("Text")).toHaveLength(0);
  });

  it("sorting and visibility: sortBy, allDayBottom, showAllDayEvents, hideFinishedEvents, dimFinishedEvents", async () => {
    const x = await t({ ...card, maxDaysToShow: 2, allDayBottom: true });
    expect(x.indexOf("Dentist")).toBeLessThan(x.indexOf("Anna's birthday"));
    expect(await t({ ...card, showAllDayEvents: false })).not.toContain("Anna's birthday");
    expect(await t(card)).toContain("Standup");
    expect(await t({ ...card, hideFinishedEvents: true })).not.toContain("Standup");
    const dim = await setup(card);
    expect(dim.findAll("VStack").some((n) => n.props.opacity === 0.6)).toBe(true);
    const nodim = await setup({ ...card, dimFinishedEvents: false, finishedEventOpacity: 0.3 });
    expect(nodim.findAll("VStack").some((n) => n.props.opacity === 0.3)).toBe(false);
    const op = await setup({ ...card, finishedEventOpacity: 0.3 });
    expect(op.findAll("VStack").some((n) => n.props.opacity === 0.3)).toBe(true);
    expect(await t({ ...card, sortBy: "none" })).toContain("Breakfast");
  });

  it("hours: showHours, showEndTime, showRelativeTime, showTimeRemaining, hoursOnSameLine, showAllDayHours, entity showHours", async () => {
    expect(await t({ ...card, showHours: false })).not.toContain("09:00");
    expect(await t({ ...card, showEndTime: false })).not.toContain("09:00 - 10:00");
    expect(await t({ ...card, showRelativeTime: false })).not.toContain("(in");
    expect(await t({ ...card, showTimeRemaining: true })).toContain("30 minutes");
    expect(await t({ ...card, hoursOnSameLine: true })).toContain("09:00 - 10:00");
    expect(await t({ ...card, showAllDayHours: false })).not.toContain("All day,");
    expect(await t({ ...card, entities: [{ entity: "calendar.family", showHours: false }] })).not.toContain("09:00");
    expect(await t({ ...card, fullDayEventText: "Whole day", untilText: "To" })).toContain("Whole day, to June 19");
  });

  it("date column: eventDateFormat, showTodayTomorrow, showDatePerEvent, showEventDate, showMonth, showWeekNumber", async () => {
    expect(await t({ ...card, eventDateFormat: "dddd D" })).toContain("Monday");
    const tt = await t({ ...card, showTodayTomorrow: true });
    expect(tt).toContain("Today");
    expect(tt).toContain("Tomorrow");
    expect((await t({ ...card, showDatePerEvent: true, maxDaysToShow: 1 })).match(/Mon/g)?.length).toBeGreaterThan(1);
    expect(await t({ ...card, showEventDate: false })).not.toContain("Mon");
    expect(await t({ ...card, showMonth: true })).toContain("Jun");
    expect(await t({ ...card, showWeekNumber: true })).toContain("Week 25");
    expect(isoWeek(NOW)).toBe(25);
  });

  it("text: showLocation, showDescription, descLength, titleLength, descSize, eventTitle", async () => {
    expect(await t({ ...card, showLocation: false })).not.toContain("Cafe Central");
    expect(await t({ ...card, showDescription: true })).toContain("Table for two");
    expect(await t({ ...card, showDescription: true, descLength: 5 })).toContain("Table...");
    expect(await t({ ...card, titleLength: 4 })).toContain("Brea...");
    expect(await t({ ...card, entities: [{ entity: "calendar.family", showDescription: true }], showDescription: false })).toContain("Table for two");
    const blank = { cals: { "calendar.family": [{ calendar: "calendar.family", summary: "", start: calendars()["calendar.family"][2].start, end: calendars()["calendar.family"][2].end, allDay: false }] } };
    expect(await t({ ...card, eventTitle: "Untitled" }, blank)).toContain("Untitled");
    expect(await t({ ...card, entities: [{ entity: "calendar.family", eventTitle: "Per entity" }] }, blank)).toContain("Per entity");
  });

  it("multi-day: showMultiDay (global and per entity), parts, hideDuplicates", async () => {
    expect((await t({ ...card, showMultiDay: true })).match(/Holiday trip/g)).toHaveLength(3);
    expect((await t({ ...card, showMultiDay: true, showMultiDayEventParts: true })).match(/\(2\/3\)/g)).toHaveLength(1);
    expect((await t({ ...card, entities: [{ entity: "calendar.family", showMultiDay: true }] })).match(/Holiday trip/g)).toHaveLength(3);
    const c = { ...card, entities: ["calendar.family", "calendar.shared"] };
    expect((await t(c)).match(/Breakfast/g)).toHaveLength(2);
    expect((await t({ ...c, hideDuplicates: true })).match(/Breakfast/g)).toHaveLength(1);
  });

  it("entity options: allowlist/blocklist (+Location), titleReplace, name, color, startTimeFilter, icon, fontSize, fontWeight", async () => {
    const e = (extra: Record<string, JSONValue>) => ({ ...card, entities: [{ entity: "calendar.family", ...extra }] });
    expect(await t(e({ allowlist: "birth|dentist" }))).not.toContain("Breakfast");
    expect(await t(e({ blocklist: "^Break" }))).not.toContain("Breakfast");
    expect(await t(e({ allowlistLocation: "central" }))).not.toContain("Dentist");
    expect(await t(e({ blocklistLocation: "central" }))).not.toContain("Breakfast");
    expect(await t(e({ titleReplace: [{ from: "^Break", to: "Brunch-" }, { from: "(", to: "x" }] }))).toContain("Brunch-fast");
    expect(await t(e({ startTimeFilter: "12:00", endTimeFilter: "18:00" }))).not.toContain("Breakfast");
    expect(await t(e({ startTimeFilter: "12:00", endTimeFilter: "18:00" }))).toContain("Dentist");
    const r = await setup({ ...e({ color: "#ff6347", fontSize: 20, fontWeight: "bold", icon: "mdi:heart" }), showEventIcon: true, showCalendarName: true });
    expect(r.findAll("Text").some((n) => n.props.color === "#ff6347" && n.props.size === 20 && n.props.weight === "bold")).toBe(true);
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:heart");
    const named = await t({ ...card, showCalendarName: true, entities: [{ entity: "calendar.family", name: [{ type: "text", text: "Fam" }, { type: "entity" }] }] });
    expect(named).toContain("Fam Family");
    expect(titleReplace("a-b", [{ from: "-", to: "+" }])).toBe("a+b");
    expect(await t({ ...card, showEventIcon: true })).toBeTruthy();
  });

  it("progress bar, current event line, compact mode, card height", async () => {
    const p = await setup(card);
    expect(p.find("Progress").props.value).toBeCloseTo(0.5);
    expect((await setup({ ...card, showProgressBar: false })).findAll("Progress")).toHaveLength(0);
    expect((await setup({ ...card, showProgressBar: true, progressBarColor: "#00ff00" })).find("Progress").props.color).toBe("#00ff00");
    const holiday = await setup({ ...card, showFullDayProgress: true, showMultiDay: true, maxDaysToShow: 7 }, { now: new Date(2026, 5, 17, 12).getTime() });
    expect(holiday.findAll("Progress").length).toBeGreaterThan(0);
    const line = await setup({ ...card, showCurrentEventLine: true, showProgressBar: false, eventBarColor: "#abcdef" });
    expect(line.findAll("VStack").some((n) => n.props.height === 2 && n.props.background === "#abcdef")).toBe(true);
    const compact = await setup({ ...card, compactMode: true });
    expect(compact.findAll("Text").some((n) => n.props.lineLimit === 1)).toBe(true);
    expect((await setup({ ...card, cardHeight: "300px" })).find("ScrollView").props.maxHeight).toBe(300);
  });

  it("header: name, showDate, dateFormat, offsetHeaderDate, nameColor, mode change", async () => {
    const r = await setup({ ...card, name: "Agenda", showDate: true, dateFormat: "D.M.YYYY", nameColor: "#112233", enableModeChange: true });
    expect(r.text()).toContain("Agenda");
    expect(r.text()).toContain("15.6.2026");
    expect(r.findAll("Text").some((n) => n.props.color === "#112233")).toBe(true);
    await press(r, "Agenda");
    expect(r.text()).toContain("June 2026");
    await press(r, "Agenda");
    expect(r.text()).toContain("Breakfast");
    expect(await t({ ...card, name: "A", showDate: true, startDaysAhead: 2, offsetHeaderDate: true, dateFormat: "D" })).toContain("17");
    expect(dateFormat(NOW, "LL", "en")).toBe("June 15, 2026");
  });

  it("actions: tap (default more-info), hold, double tap, per-entity, failed call", async () => {
    const r = await setup({ ...card, hold_action: { action: "navigate", navigation_path: "/x" }, double_tap_action: { action: "more-info" } });
    const row = () => r.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast");
    await r.press(row()); await r.settle();
    expect(r.actions[0]).toMatchObject({ action: { action: "more-info" }, entity: "calendar.family" });
    await r.longPress(row()); await r.settle();
    expect(r.actions[1].action.action).toBe("navigate");
    await r.doubleTap(row()); await r.settle();
    expect(r.actions).toHaveLength(3);
    const none = await setup({ ...card, tap_action: { action: "none" } });
    await none.press(none.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    expect(none.actions).toHaveLength(0);
    const fail = await setup({ ...card, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED" });
    await fail.press(fail.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await fail.settle();
    expect(fail.text()).toContain("!");
    const ent = await setup({ ...card, entities: [{ entity: "calendar.family", tap_action: { action: "navigate", navigation_path: "/y" } }] });
    await ent.press(ent.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await ent.settle();
    expect(ent.actions[0].action.navigation_path).toBe("/y");
  });

  it("refreshInterval, language, errors", async () => {
    const r = await setup({ ...card, refreshInterval: 60 });
    const n = r.requests.filter((q) => q.kind === "calendar").length;
    r.advance(61_000);
    await r.settle();
    expect(r.requests.filter((q) => q.kind === "calendar").length).toBeGreaterThan(n);
    expect(await t(card, { language: "hu" })).toContain("Egész nap");
    expect(await t({ type: "custom:atomic-calendar-revive" })).toContain("No calendars configured");
    const m = { ...manifest, permissions: { ...manifest.permissions, entities: { ...manifest.permissions.entities, sensitiveDomains: [] } } };
    expect(await t(card, { m })).toContain("isn't readable");
    expect(await t({ ...card, showLoader: false }, { ents: {} })).toBeTruthy();
  });

  it("helpers", () => {
    expect(color("rgba(86, 100, 86, .35)")).toBe("#56645659");
    expect(color("var(--primary-text-color)")).toBe("primary");
    expect(color("nonsense")).toBeUndefined();
    expect(monthGrid(NOW, 1, false).weeks).toBe(5);
    expect(monthGrid(NOW, 1, true).weeks).toBe(6);
    const f = { locale: "en", h24: true, s: strings("en") };
    expect(relativeText(NOW + 3 * 86_400_000, NOW, f)).toBe("in 3 days");
    expect(relativeText(NOW + 20 * 60_000, NOW, f)).toBe("in 20 minutes");
    expect(hoursText({ ev: { allDay: true, start: NOW, end: NOW + 1, calendar: "c", summary: "" }, start: NOW, end: NOW + 1, day: NOW } as never, NOW, f, true, true)).toBe("All day");
  });
});

describe("atomic-calendar-revive other modes", () => {
  it("calendar mode: month grid, navigation, day summary, options", async () => {
    const r = await setup({ ...card, defaultMode: "Calendar", showWeekNumber: true });
    expect(r.text()).toContain("June 2026");
    expect(r.text()).toContain("Breakfast");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:home");
    await press(r, "Tuesday, June 16, 2026");
    expect(r.text()).toContain("Dentist");
    await press(r, "Next month");
    expect(r.text()).toContain("July 2026");
    await press(r, "Previous month");
    await press(r, "Previous month");
    expect(r.text()).toContain("May 2026");
    const opts = await setup({ ...card, defaultMode: "Calendar", calEventTime: false, showLocation: true, calShowDescription: true, showLastCalendarWeek: true, firstDayOfWeek: 0, calEventBackgroundColor: "rgba(10,20,30,.5)", calActiveEventBackgroundColor: "#00ff00", calGridColor: "#222222", calDayColor: "#aaaaaa", calWeekDayColor: "#bbbbbb", calDateColor: "#cccccc" });
    expect(opts.text()).toContain("Table for two");
    expect(opts.findAll("Text").some((n) => n.props.color === "#cccccc")).toBe(true);
    expect((await t({ ...card, defaultMode: "Calendar", showHours: false })).includes("09:00")).toBe(false);
  });

  it("inline mode shows titles in the cells", async () => {
    const r = await setup({ ...card, defaultMode: "Inline" }, { width: 600 });
    expect(r.text()).toContain("Breakfast");
    expect(r.text()).toContain("June 2026");
  });

  it("planner mode: a column per calendar, a row per day", async () => {
    const r = await setup({ ...both, defaultMode: "Planner", plannerDaysToShow: 5, plannerRollingWeek: true }, { width: 600 });
    expect(r.text()).toContain("Family");
    expect(r.text()).toContain("Office");
    expect(r.text()).toContain("Sprint planning");
    expect(r.text()).toContain("Wed");
    expect(r.find("ScrollView").props.axis).toBe("horizontal");
    const week = await setup({ ...both, defaultMode: "Planner" }, { now: new Date(2026, 5, 17, 8).getTime() });
    expect(week.text()).toContain("Breakfast");
  });

  it("works with the mock calendar generator", async () => {
    const r = await render(Card, { manifest, config: card, entities: entities() as never, calendars: mock.calendar.events, now: mock.NOW, locale: { language: "en", uses24h: true } });
    await r.settle();
    expect(r.text()).toContain("Workout");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, tap_action: { action: "toggle", entity: "light.desk" } });
    await press(r, "Breakfast");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
