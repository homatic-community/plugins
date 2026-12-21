import { describe, expect, it } from "vitest";
import { activeModifications, cssColor, cssPercent, cssPoints, formatTime as f, parseDuration, parseTimestamp } from "../src/model.ts";

describe("formatTime", () => {
  it("presets round up and drop leading zero units", () => {
    expect([f(10, "hms"), f(100, "hms"), f(10000, "hms")]).toEqual(["10", "1:40", "2:46:40"]);
    expect([f(10, "hm"), f(100, "hm"), f(10000, "hm"), f(59 + 59 * 60 + 3600, "hm")]).toEqual(["1", "2", "2:47", "2:00"]);
    expect([f(10000, "d"), f(10000, "h"), f(10000, "m"), f(10000, "s")]).toEqual(["1", "3", "167", "10000"]);
  });
  it("negative times", () => {
    expect([f(-30, "hms"), f(-60, "hms"), f(-100, "hms"), f(-10000, "hms")]).toEqual(["-30", "-1:00", "-1:40", "-2:46:40"]);
    expect([f(-100, "hm"), f(-10000, "hm"), f(-10000, "h"), f(-10000, "m"), f(-100, "d")]).toEqual(["-1", "-2:46", "-2", "-166", "0"]);
  });
  it("tokens", () => {
    expect(f(10000, "the time is %D:%H:%M:%S")).toBe("the time is 0:2:46:40");
    expect(f(10000, "%D:%HH:%MM:%SS")).toBe("0:02:46:40");
    expect(f(-10000, "%D:%HH:%MM:%SS")).toBe("-0:02:46:40");
    expect(f(-10000, "%H:%MM:%SS")).toBe("-2:46:40");
    expect(f(10000, "%m minutes")).toBe("167 minutes");
    expect(f(0, "the time is hms!")).toBe("the time is hms!");
    expect(f(0, "this %% hat m%akes sense")).toBe("this %% hat m%akes sense");
  });
  it("duration, elapsed and percent tokens", () => {
    const duration = 300;
    expect(f(200, "%MM:%SS / %dur:MM:%dur:SS", { duration })).toBe("03:20 / 05:00");
    expect(f(200, "%hms / %dur:hms", { duration })).toBe("3:20 / 5:00");
    expect(f(200, "%ela:hms elapsed", { duration })).toBe("1:40 elapsed");
    expect([f(200, "%perc%", { duration }), f(0, "%perc%", { duration }), f(-10, "%perc%", { duration }), f(-10, "%ela:s s", { duration })]).toEqual(["33%", "100%", "100%", "310 s"]);
    expect(f(200, "%perc%")).toBe("%perc%");
  });
});

describe("parsers", () => {
  it("durations and timestamps", () => {
    expect(parseDuration("0:10:00")).toBe(600);
    expect(parseDuration("10", "minutes")).toBe(600);
    expect(parseDuration(2, "hours")).toBe(7200);
    expect(parseDuration("x")).toBeUndefined();
    expect(parseTimestamp("2021-09-07T20:24:13+00:00")).toBe(Date.parse("2021-09-07T20:24:13+00:00"));
    expect(parseTimestamp(1631046253)).toBe(1631046253000);
    expect(parseTimestamp("nope")).toBeUndefined();
  });
  it("css values", () => {
    expect(cssColor("orange")).toBe("#ffa500");
    expect(cssColor("#abc")).toBe("#aabbcc");
    expect(cssColor("linear-gradient(red, blue)")).toBeUndefined();
    expect([cssPoints("8px"), cssPoints("1em"), cssPoints("0px"), cssPoints("calc(70% - 7em)")]).toEqual([8, 14, 0, undefined]);
    expect(cssPercent("35%")).toBe(35);
  });
  it("modifications by elapsed and remaining", () => {
    const mods = [{ elapsed: "40%", a: 1 }, { elapsed: "70%", a: 2 }, { remaining: "0:00:10", a: 3 }];
    expect(activeModifications(mods, { elapsed: 30, remaining: 70, duration: 100 }).map((m) => m.a)).toEqual([]);
    expect(activeModifications(mods, { elapsed: 50, remaining: 50, duration: 100 }).map((m) => m.a)).toEqual([1]);
    expect(activeModifications(mods, { elapsed: 95, remaining: 5, duration: 100 }).map((m) => m.a)).toEqual([1, 2, 3]);
  });
});
