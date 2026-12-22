import { describe, expect, it } from "vitest";
import { mock, render, renderStory } from "@homatic/testing";
import type { JSONValue } from "@homatic/sdk";
import Card from "../src/index.tsx";
import { parseStart, countdown, timeText, dedupe, rowsOf, entries, makeOpt, px, colour, isoWeek, removeCountry, stripHtml, parseStart as ps } from "../src/model.ts";
import { toEv } from "../src/dates.ts";
import { strings } from "../src/strings.ts";
import stories from "../stories.tsx";
import manifest from "../manifest.json" with { type: "json" };
import { NOW, both, calendars, card, entities, family } from "./fixtures.ts";

type Cfg = Record<string, JSONValue>;
type Opts = { cals?: unknown; ents?: Record<string, unknown>; language?: string; now?: number; width?: number; m?: unknown; h24?: boolean; serviceError?: "EFAILED"; forecasts?: unknown; templates?: unknown };
const setup = async (c: Cfg, o: Opts = {}) => {
  const r = await render(Card, { manifest: (o.m ?? manifest) as never, config: c, entities: (o.ents ?? entities()) as never, calendars: (o.cals ?? calendars()) as never, now: o.now ?? NOW, layout: { width: o.width ?? 358 } as never,
    forecasts: o.forecasts as never, serviceError: o.serviceError, locale: { language: o.language ?? "en", uses24h: o.h24 ?? true } });
  await r.settle();
  return r;
};
const press = async (r: Awaited<ReturnType<typeof setup>>, label: string) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); await r.settle(); };

describe("calendar-card-pro list view", () => {
  it("shows 3 days of events with date columns, times, locations; past events are hidden", async () => {
    const t = (await setup(card)).text();
    expect(t).toContain("Breakfast");
    expect(t).toContain("09:00 - 10:00");
    expect(t).toContain("Cafe Central");
    expect(t).toContain("Anna's birthday");
    expect(t).toContain("All day");
    expect(t).not.toContain("Standup");
    expect(t).toContain("Holiday trip");
    expect(t).toContain("Night shift");
    expect((await setup({ ...card, days_to_show: 2 })).text()).not.toContain("Night shift");
  });

  it("show_past_events, days_to_show, start_date, event_order, skip_first_events", async () => {
    expect((await setup({ ...card, show_past_events: true })).text()).toContain("Standup");
    expect((await setup({ ...card, days_to_show: 4 })).text()).toContain("Night shift");
    const s = await setup({ ...card, start_date: "today+1", days_to_show: 1 });
    expect(s.text()).toContain("Dentist");
    expect(s.text()).not.toContain("Breakfast");
    const latest = (await setup({ ...card, event_order: "latest_first" })).text();
    expect(latest.indexOf("Holiday trip")).toBeLessThan(latest.indexOf("Breakfast"));
    const skip = (await setup({ ...card, skip_first_events: 2 })).text();
    expect(skip).not.toContain("Breakfast");
    expect(skip).not.toContain("Gym");
    expect(skip).toContain("Anna's birthday");
  });

  it("parses start_date anchors and offsets", () => {
    const d = (n: number) => new Date(2026, 5, 15 + n).getTime();
    expect(parseStart(undefined, NOW, 1)).toBe(d(0));
    expect(parseStart("2026-07-01", NOW, 1)).toBe(new Date(2026, 6, 1).getTime());
    expect(parseStart("today+7", NOW, 1)).toBe(d(7));
    expect(parseStart("-2", NOW, 1)).toBe(d(-2));
    expect(parseStart("+1w", NOW, 1)).toBe(d(7));
    expect(parseStart("start_of_week", NOW, 1)).toBe(d(0));
    expect(parseStart("start_of_week", NOW, 0)).toBe(d(-1));
    expect(parseStart("saturday", NOW, 1)).toBe(d(5));
    expect(parseStart("today+sat+7", NOW, 1)).toBe(d(12));
    expect(parseStart("junk", NOW, 1)).toBe(d(0));
  });

  it("empty days: show_empty_days, show_empty_today, empty_day_text, hide_when_empty", async () => {
    const none = { "calendar.family": [] };
    expect((await setup(card, { cals: none })).text()).toContain("No events");
    const e = await setup({ ...card, show_empty_days: true, empty_day_text: "Nothing" }, { cals: none });
    expect(e.text().match(/Nothing/g)).toHaveLength(3);
    const t = await setup({ ...card, show_empty_today: true }, { cals: { "calendar.family": [family()[4]] } });
    expect(t.text()).toContain("No events");
    expect((await setup({ ...card, hide_when_empty: true }, { cals: none })).findAll("Text")).toHaveLength(0);
  });

  it("per-calendar options: name, label, accent_color, text_scale, location_icon, show_* overrides", async () => {
    const r = await setup({ ...card, entities: [{ entity: "calendar.family", label: ["mdi:heart", "FAM"], accent_color: "#ff6347", text_scale: 2, location_icon: "mdi:coffee", show_time: false, show_location: true }] });
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:heart");
    expect(r.findAll("Icon").map((i) => i.props.name)).toContain("mdi:coffee");
    expect(r.text()).toContain("FAM");
    expect(r.text()).not.toContain("09:00");
    expect(r.findAll("VStack").some((n) => n.props.background === "#ff6347")).toBe(true);
    expect(r.findAll("Text").some((n) => Number(n.props.size) >= 28 && r.text(n) === "Breakfast")).toBe(true);
  });

  it("allowlist, blocklist, filter_field, event_type, starts_after/before, days_of_week", async () => {
    const f = (extra: Record<string, JSONValue>, days = 4) => setup({ ...card, days_to_show: days, entities: [{ entity: "calendar.family", ...extra }] });
    expect((await f({ allowlist: "birth|dentist" })).text()).not.toContain("Breakfast");
    expect((await f({ blocklist: "Breakfast|Gym" })).text()).not.toContain("Breakfast");
    expect((await f({ filter_field: "location", allowlist: "central" })).text()).toContain("Breakfast");
    expect((await f({ filter_field: "location", allowlist: "central" })).text()).not.toContain("Dentist");
    expect((await f({ event_type: "all_day" })).text()).not.toContain("Dentist");
    expect((await f({ event_type: "timed" })).text()).not.toContain("birthday");
    expect((await f({ starts_after: "12:00" })).text()).not.toContain("Breakfast");
    expect((await f({ starts_after: "12:00" })).text()).toContain("Dentist");
    expect((await f({ starts_after: "20:00", starts_before: "06:00" })).text()).toContain("Night shift");
    expect((await f({ days_of_week: "weekends" })).text()).not.toContain("Breakfast");
    expect((await f({ blocklist: "(" })).text()).toContain("Breakfast");
  });

  it("replace_pattern / replace_with, replace_field, private", async () => {
    const t = (await setup({ ...card, entities: [{ entity: "calendar.family", replace_pattern: "Break", replace_with: "Brunch-" }] })).text();
    expect(t).toContain("Brunch-fast");
    expect((await setup({ ...card, entities: [{ entity: "calendar.family", replace_field: "location", replace_pattern: "Central", replace_with: "Nord" }] })).text()).toContain("Cafe Nord");
    expect((await setup({ ...card, entities: [{ entity: "calendar.family", replace_with: "Busy" }] })).text()).toContain("Busy");
    const p = (await setup({ ...card, entities: [{ entity: "calendar.family", private: true }] })).text();
    expect(p).toContain("Private");
    expect(p).not.toContain("Breakfast");
    expect(p).not.toContain("Cafe Central");
    expect(p).toContain("09:00");
  });

  it("filter_duplicates keeps one row for the same event in two calendars", async () => {
    const c = { ...card, entities: ["calendar.family", "calendar.shared"] };
    expect((await setup(c)).text().match(/Breakfast/g)).toHaveLength(2);
    expect((await setup({ ...c, filter_duplicates: true })).text().match(/Breakfast/g)).toHaveLength(1);
    const o = makeOpt({}, "list");
    const rows = entries(c).flatMap((e) => rowsOf([...family(), ...calendars()["calendar.shared"]].map(toEv).map((x, i) => ({ ...x, calendar: i < 7 ? "calendar.family" : "calendar.shared" })), e, o, "accent"));
    expect(dedupe(rows, "merge_locations").filter((r) => r.title === "Breakfast")).toHaveLength(1);
    expect(dedupe(rows, "ignore_location").filter((r) => r.title === "Breakfast")).toHaveLength(1);
  });

  it("split_multiday_events shows the event on each day, with a day counter", async () => {
    const plain = await setup({ ...card, days_to_show: 5 });
    expect(plain.text().match(/Holiday trip/g)).toHaveLength(1);
    expect(plain.text()).toContain("until Jun 19");
    const split = await setup({ ...card, days_to_show: 5, split_multiday_events: true, show_progress_bar: true });
    expect(split.text().match(/Holiday trip/g)).toHaveLength(3);
    expect(split.text()).toContain("Day 2 of 3");
    const off = await setup({ ...card, days_to_show: 5, show_multiday_allday_time: false });
    expect(off.text()).not.toContain("until Jun 19");
  });

  it("time options: end time, duration, 12h, two-digit hours, all-day badge, time_position title", async () => {
    expect((await setup({ ...card, show_end_time: false })).text()).not.toContain("09:00 - 10:00");
    expect((await setup({ ...card, show_duration: true })).text()).toContain("(1 hr)");
    expect((await setup({ ...card, time_24h: false })).text()).toMatch(/9:00\s?AM/);
    expect((await setup({ ...card, time_24h: false, time_two_digit_hours: true })).text()).toMatch(/09:00\s?AM/);
    expect((await setup({ ...card, time_position: "title" })).text()).toContain("09:00 - 10:00");
    expect((await setup({ ...card, allday_badge: "title" })).findAll("Text").some((t) => t.props.cornerRadius === 6)).toBe(true);
    expect((await setup({ ...card, show_single_allday_time: false, show_multiday_allday_time: false })).text()).not.toContain("All day");
  });

  it("location and description options", async () => {
    expect((await setup({ ...card, show_location: false })).text()).not.toContain("Cafe Central");
    expect((await setup({ ...card, show_description: true })).text()).toContain("Table for two");
    expect((await setup({ ...card, show_description: true, show_description_allday: false, days_to_show: 4 })).text()).not.toContain("Pack the bags");
    expect((await setup({ ...card, show_past_events: true, remove_location_country: true })).text()).toContain("Fit Club, Vienna");
    expect((await setup({ ...card, show_past_events: true, remove_location_country: true })).text()).not.toContain("Austria");
    expect(removeCountry("Wien, Austria", "Austria|Germany")).toBe("Wien");
    expect((await setup({ ...card, show_location_allday: false, entities: [{ entity: "calendar.work", show_location: true }] }, {})).text()).toContain("Conference");
  });

  it("countdown, time left, progress, now indicator", async () => {
    const r = await setup({ ...card, show_countdown: true, days_to_show: 3 });
    expect(r.text()).toContain("in 1 hr");
    expect(r.text()).toContain("Tomorrow");
    expect((await setup({ ...card, show_countdown: true, countdown_max_days: 0 })).text()).not.toContain("Tomorrow ·");
    const left = await setup({ ...card, show_time_left: true, show_progress_bar: true });
    expect(left.text()).toContain("30 min left");
    expect(left.text()).toContain("Now ·");
    expect(left.find("Progress").props.value).toBeCloseTo(0.5);
    expect((await setup({ ...card, show_now_indicator: false })).text()).not.toContain("Now ·");
    expect((await setup({ ...card, show_countdown: true, countdown_exact_days: true })).text()).toContain("in 1 day");
    const strs = strings("en");
    const it = { row: { ev: toEv({ calendar: "c", summary: "x", start: "2026-06-10", end: "2026-06-11", allDay: true }) } } as never;
    expect(countdown(it, NOW, { locale: "en", h24: true, twoDigit: false, s: strs }, { show: true, allday: true, exact: false, timeLeft: false })).toBe("5 days ago");
  });

  it("compact mode expands and collapses", async () => {
    const r = await setup({ ...card, days_to_show: 4, list: { compact_events_to_show: 2 } });
    expect(r.text()).toContain("Show more");
    expect(r.text()).not.toContain("Dentist");
    await press(r, "Show more");
    expect(r.text()).toContain("Dentist");
    await press(r, "Show less");
    expect(r.text()).not.toContain("Dentist");
    const days = await setup({ ...card, days_to_show: 4, compact_days_to_show: 1 });
    expect(days.text()).not.toContain("Dentist");
    const per = await setup({ ...card, days_to_show: 4, compact_events_to_show: 9, entities: [{ entity: "calendar.family", compact_events_to_show: 1 }] });
    expect(per.text()).not.toContain("Dentist");
  });

  it("date column, separators, week numbers, month labels, today indicator", async () => {
    const r = await setup({ ...card, show_week_numbers: "iso", day_separator_width: "1px", month_separator_label: true, today_indicator: "dot", show_month: false, weekday_color: "#ff0000", today_date_scale: 1.2, today_date_font_weight: "bold", days_to_show: 3 });
    expect(r.text()).toContain("W25");
    expect(isoWeek(NOW)).toBe(25);
    expect(r.findAll("VStack").some((n) => n.props.width === 6 && n.props.cornerRadius === 3)).toBe(true);
    expect(r.text()).not.toContain("15Jun");
    const tile = await setup(card);
    expect(tile.findAll("VStack").some((n) => n.props.cornerRadius === 8 && n.props.backgroundOpacity === 0.18)).toBe(true);
  });

  it("layout options: accent_color, vertical_line_width, event_gap, event_spacing, card heights, additional spacing, colours", async () => {
    const r = await setup({ ...card, accent_color: "#00ff00", vertical_line_width: "thick", event_gap: "6px", event_spacing: "8px", card_max_height: "300px", additional_card_spacing: "6px", event_color: "#ff0000", time_color: "accent", today_indicator_size: "10px", today_indicator: "dot" });
    expect(r.findAll("VStack").some((n) => n.props.background === "#00ff00" && n.props.width === 5)).toBe(true);
    expect(r.find("ScrollView").props.maxHeight).toBe(300);
    expect(r.findAll("HStack").some((n) => n.props.padding === 4 && n.props.cornerRadius === 8)).toBe(true);
    expect(r.findAll("Text").some((n) => n.props.color === "#ff0000")).toBe(true);
    expect(r.findAll("VStack").some((n) => n.props.width === 10 && n.props.height === 10)).toBe(true);
    const none = await setup({ ...card, vertical_line_width: "none" });
    expect(none.findAll("VStack").some((n) => n.props.fillHeight === true)).toBe(false);
  });

  it("title, template title, weather in the date column", async () => {
    const r = await setup({ ...card, title: "Family" });
    expect(r.text()).toContain("Family");
    const t = await render(Card, { manifest, config: { ...card, title: "{{ states('light.desk') }}" } as never, entities: entities() as never, calendars: calendars() as never, now: NOW, locale: { language: "en", uses24h: true } });
    await t.settle();
    expect(t.text()).toContain("off");
    const w = await setup({ ...card, weather_entity: "weather.home" }, { forecasts: { "weather.home": { daily: [{ datetime: new Date(2026, 5, 15).toISOString(), condition: "sunny", temperature: 24 }] } } });
    expect(w.text()).toContain("24°");
  });

  it("taps: event details modal, event_tap_action, tap_action, day_tap_action", async () => {
    const r = await setup({ ...card, show_description: false });
    await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await r.settle();
    expect(r.find("Modal").props.presented).toBe(true);
    expect(r.text()).toContain("Table for two");
    await r.dismiss(r.find("Modal"));
    await r.settle();
    expect(r.find("Modal").props.presented).toBe(false);
    const m = await setup({ ...card, event_tap_action: { action: "more-info" } });
    await m.press(m.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await m.settle();
    expect(m.actions[0].entity).toBe("calendar.family");
    const none = await setup({ ...card, event_tap_action: { action: "none" } });
    await none.press(none.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    expect(none.find("Modal").props.presented).toBe(false);
    const svc = await setup({ ...card, hold_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } }, event_hold_action: { action: "more-info" } });
    await svc.longPress(svc.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await svc.settle();
    expect(svc.actions.length).toBe(1);
    const day = await setup({ ...card, day_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } });
    await day.press(day.findAll("Pressable").find((p) => /Monday/.test(String(p.props.accessibilityLabel)))!);
    await day.settle();
    expect(day.actions[0].action.action).toBe("navigate");
    const fail = await setup({ ...card, event_tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED" });
    await fail.press(fail.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast"));
    await fail.settle();
    expect(fail.text()).toContain("!");
  });

  it("errors: no calendars, not readable, empty", async () => {
    expect((await setup({ type: "custom:calendar-card-pro" })).text()).toContain("No calendars configured");
    expect((await setup({ ...card, entities: ["light.desk"] })).text()).toContain("No calendars configured");
    const m = { ...manifest, permissions: { ...manifest.permissions, entities: { ...manifest.permissions.entities, sensitiveDomains: [] } } };
    expect((await setup(card, { m })).text()).toContain("isn't readable");
    expect((await setup(card, { language: "hu" })).text()).toContain("Reggeli".length ? "Breakfast" : "");
    expect((await setup({ ...card, show_empty_days: true }, { cals: { "calendar.family": [] }, language: "hu" })).text()).toContain("Nincs esemény");
  });

  it("units", () => {
    expect(px("14px", 1)).toBe(14);
    expect(px("var(--x)", 7)).toBe(7);
    expect(colour("tomato")).toBeUndefined();
    expect(colour("#abc")).toBe("#aabbcc");
    expect(stripHtml("<p>a&nbsp;b</p>")).toBe("a b");
    expect(ps("today", NOW, 1)).toBe(new Date(2026, 5, 15).getTime());
    expect(timeText({ row: { ev: toEv({ calendar: "c", summary: "x", start: "2026-06-15", end: "2026-06-16", allDay: true }) } } as never, { locale: "en", h24: true, twoDigit: false, s: strings("en") }, { showEnd: true, showDuration: false, singleAllDay: true, multiAllDay: true, split: false })).toBe("All day");
  });
});

describe("calendar-card-pro other layouts and toolbar", () => {
  it("column view shows days side by side and sheds columns on a narrow card", async () => {
    const r = await setup({ ...card, view: "column", days_to_show: 3 }, { width: 600 });
    expect(r.text()).toContain("Breakfast");
    expect(r.findAll("HStack").some((n) => n.props.align === "top" && n.props.fillWidth)).toBe(true);
    const narrow = await setup({ ...card, view: "column", days_to_show: 3 }, { width: 358 });
    expect(narrow.text()).toContain("Breakfast");
    const fallback = await setup({ ...card, view: "column", days_to_show: 3, column: { min_day_width: 300, min_days_to_show: 2 } }, { width: 358 });
    expect(fallback.text()).toContain("Dentist");
    const cramp = await setup({ ...card, view: "column", days_to_show: 3, column: { min_day_width: 300, min_days_to_show: 2, min_days_fallback: "cramp" } }, { width: 358 });
    expect(cramp.find("ScrollView").props.axis).toBe("horizontal");
  });

  it("grid falls back to columns with a note", async () => {
    expect((await setup({ ...card, view: "grid" }, { width: 600 })).text()).toContain("Grid view isn't available");
  });

  it("month view draws weeks, picks a day and lists its events", async () => {
    const r = await setup({ ...card, view: "month" });
    expect(r.findAll("Pressable").length).toBeGreaterThanOrEqual(42);
    await press(r, "Tuesday, June 16, 2026");
    expect(r.text()).toContain("Anna's birthday");
    const wide = await setup({ ...card, view: "month", month: { start: "week", weeks: 2 } }, { width: 700 });
    expect(wide.findAll("Pressable").length).toBe(14);
    expect(wide.text()).toContain("Standup");
  });

  it("toolbar: paging, home, view switcher, refresh, legend filter, custom buttons", async () => {
    const c = { ...both, toolbar: { show: true, buttons: [{ icon: "mdi:lightbulb", name: "Lamp", entity: "light.desk", tap_action: { action: "more-info" } }] }, days_to_show: 3 };
    const r = await setup(c as Cfg);
    expect(r.text()).toContain("June 2026");
    await press(r, "Next");
    expect(r.text()).not.toContain("Breakfast");
    expect(r.text()).toContain("Night shift");
    await press(r, "Today");
    expect(r.text()).toContain("Breakfast");
    await press(r, "Month");
    expect(r.findAll("Pressable").length).toBeGreaterThan(42);
    await press(r, "List");
    const before = r.requests.filter((q) => q.kind === "calendar").length;
    await press(r, "Refresh");
    expect(r.requests.filter((q) => q.kind === "calendar").length).toBeGreaterThan(before);
    await press(r, "Calendar");
    await press(r, "Office");
    expect(r.text()).not.toContain("Sprint planning");
    await press(r, "Lamp");
    expect(r.actions.length).toBe(1);
    const off = await setup({ ...c, toolbar: { show: true, navigation: false, view_switcher: false, refresh: false, legend: false } } as Cfg);
    expect(off.findAll("Pressable").some((p) => p.props.accessibilityLabel === "Next")).toBe(false);
    const hidden = await setup({ ...both, toolbar: { show: true }, entities: ["calendar.family", { entity: "calendar.work", hidden_by_default: true }] } as Cfg);
    expect(hidden.text()).not.toContain("Sprint planning");
  });

  it("refresh_interval reloads the calendars", async () => {
    const r = await setup({ ...card, refresh_interval: 5 });
    const n = r.requests.filter((q) => q.kind === "calendar").length;
    r.advance(5 * 60_000);
    await r.settle();
    expect(r.requests.filter((q) => q.kind === "calendar").length).toBeGreaterThan(n);
  });

  it("works with the mock calendar generator", async () => {
    const r = await render(Card, { manifest, config: card, entities: entities() as never, calendars: mock.calendar.events, now: mock.NOW, locale: { language: "en", uses24h: true } });
    await r.settle();
    expect(r.text()).toContain("Workout");
  });

  it("a toggle action toggles any readable entity through homeassistant.toggle", async () => {
    const r = await setup({ ...card, event_tap_action: { action: "toggle", entity: "light.desk" } });
    await press(r, "Breakfast");
    expect(manifest.permissions.services).toContain("homeassistant.toggle");
    expect(r.calls[0]).toMatchObject({ service: "toggle", target: { entity_id: "light.desk" } });
  });

  for (const s of stories) it(`story: ${s.name}`, async () => { await renderStory(Card, s, { manifest }); });
});
