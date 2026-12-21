import { describe, expect, it } from "vitest";
import { elongation, horizontal, illumination, moonAge, moonDay, moonPos, nextPhases, phaseIndex, phaseTime } from "../src/astro.ts";
import { litPath } from "../src/model.ts";

const MIN = 60_000;
describe("astronomy", () => {
  it("phase times match published events within a few minutes", () => {
    expect(Math.abs(phaseTime(Date.UTC(2024, 0, 20), 180) - Date.UTC(2024, 0, 25, 17, 54))).toBeLessThan(10 * MIN); // full moon
    expect(Math.abs(phaseTime(Date.UTC(2024, 3, 1), 0) - Date.UTC(2024, 3, 8, 18, 21))).toBeLessThan(10 * MIN); // new moon
    expect(Math.abs(phaseTime(Date.UTC(2024, 2, 10), 90) - Date.UTC(2024, 2, 17, 4, 11))).toBeLessThan(10 * MIN); // first quarter
    expect(Math.abs(phaseTime(Date.UTC(2024, 5, 1), 270) - Date.UTC(2024, 5, 28, 21, 53))).toBeLessThan(10 * MIN); // last quarter
  });

  it("looks backwards too, and never returns the start itself", () => {
    const full = Date.UTC(2024, 0, 25, 17, 54);
    expect(Math.abs(phaseTime(full + 2 * 86_400_000, 180, -1) - full)).toBeLessThan(10 * MIN);
    const next = phaseTime(full + 3_600_000, 180, 1);
    expect(next - full).toBeGreaterThan(27 * 86_400_000);
  });

  it("age, illumination and distance are in range and consistent", () => {
    const t = Date.UTC(2024, 0, 25, 17, 54);
    expect(illumination(t)).toBeGreaterThan(0.99);
    expect(moonAge(t)).toBeGreaterThan(13.5);
    expect(moonAge(t)).toBeLessThan(16);
    const d = moonPos(t).dist;
    expect(d).toBeGreaterThan(356_000);
    expect(d).toBeLessThan(407_000);
    expect(phaseIndex(elongation(Date.UTC(2024, 0, 25, 18)))).toBe(4);
    expect(phaseIndex(0)).toBe(0);
    expect(phaseIndex(359)).toBe(0);
    expect(phaseIndex(90)).toBe(2);
    expect(phaseIndex(270)).toBe(6);
  });

  it("nextPhases: four, in time order, one of each kind", () => {
    const list = nextPhases(Date.UTC(2026, 5, 15, 12));
    expect(list).toHaveLength(4);
    expect(list.map((p) => p.index)).toEqual([2, 4, 6, 0]);
    for (let i = 1; i < 4; i++) expect(list[i]!.at).toBeGreaterThan(list[i - 1]!.at);
  });

  it("moonrise, moonset and the highest point of a full moon night", () => {
    const day = moonDay(Date.UTC(2024, 0, 25), 47.5, 19.04);
    expect(day.set).toBeDefined();
    expect(day.rise).toBeDefined();
    expect(day.rise! - Date.UTC(2024, 0, 25, 15, 0)).toBeLessThan(40 * MIN); // around sunset
    expect(day.highestAlt).toBeGreaterThan(60);
    expect(day.highestAlt).toBeLessThan(70);
    expect(Math.abs(day.highest! - Date.UTC(2024, 0, 25, 23, 10))).toBeLessThan(40 * MIN);
  });

  it("a day without a moonrise or without a highest point above the horizon", () => {
    const polar = moonDay(Date.UTC(2024, 0, 12), 85, 0);
    expect(polar.rise === undefined || polar.set === undefined).toBe(true);
    const below = moonDay(Date.UTC(2024, 0, 12), 85, 0);
    expect(below.highestAlt).toBeLessThan(90);
  });

  it("azimuth is south at the highest point, north of the equator", () => {
    const day = moonDay(Date.UTC(2024, 0, 25), 47.5, 19.04);
    const p = horizontal(day.highest!, 47.5, 19.04);
    expect(Math.abs(p.az - 180)).toBeLessThan(10);
    expect(p.alt).toBeCloseTo(day.highestAlt, 3);
  });
});

describe("the lit part of the disc", () => {
  it("new moon draws nothing; full moon is the whole disc", () => {
    expect(litPath(50, 50, 48, 0, false)).toBe("");
    const full = litPath(50, 50, 48, 180, false);
    expect(full).toContain("A48 48 0 0 1 50 98");
    expect(full).toContain("A48 48 0 0 1 50 2"); // terminator ellipse is as wide as the disc
  });

  it("waxing lights the right side, waning the left; the southern hemisphere mirrors", () => {
    const right = litPath(50, 50, 48, 90, false);
    const left = litPath(50, 50, 48, 270, false);
    expect(right).toContain("A48 48 0 0 1 50 98");
    expect(left).toContain("A48 48 0 0 0 50 98");
    expect(litPath(50, 50, 48, 45, true)).toBe(litPath(50, 50, 48, 315, false));
    expect(litPath(50, 50, 48, 225, true)).toBe(litPath(50, 50, 48, 135, false));
  });

  it("the terminator narrows towards the quarters and flips between crescent and gibbous", () => {
    const rx = (e: number) => Number(/A([\d.]+) 48 0 0 \d 50 2Z/.exec(litPath(50, 50, 48, e, false))![1]);
    expect(rx(45)).toBeCloseTo(48 * Math.cos(Math.PI / 4), 1);
    expect(rx(90)).toBeLessThan(0.1);
    expect(rx(135)).toBeCloseTo(48 * Math.cos(Math.PI / 4), 1);
    expect(litPath(50, 50, 48, 45, false)).toMatch(/0 0 0 50 2Z$/); // crescent: terminator curves the same way as the limb is opposite
    expect(litPath(50, 50, 48, 135, false)).toMatch(/0 0 1 50 2Z$/);
  });
});
