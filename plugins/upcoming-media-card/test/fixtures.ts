import { mock } from "@homatic/testing";

export const defaults = { title_default: "$title", line1_default: "$episode", line2_default: "$release", line3_default: "$rating - $runtime", line4_default: "$studio", icon: "mdi:arrow-down-bold" };
export const data = [
  defaults,
  { airdate: "2026-12-21T20:00:00", title: "Night Harbour", episode: "The Tide", number: "S02E05", release: "$day, $date $time", rating: "★ 8.3", runtime: "62", studio: "HBO", poster: "/local/posters/night.jpg", fanart: "/local/fanart/night.jpg", flag: true, summary: "A harbour town wakes up to a storm.", genres: ["Drama", "Crime"] },
  { airdate: "2026-12-23T18:30:00", title: "Orbit", episode: "Launch Day", number: "S01E01", release: "$date", rating: "★ 7.1", runtime: "45", studio: "Apple TV+", poster: "https://example.test/orbit.jpg", flag: false },
  { airdate: "2026-12-30T21:00:00", title: "Green Valley", episode: "Pilot", number: "S01E01", release: "Premiere $year", rating: "★ 6.0", studio: "BBC", flag: true },
  { airdate: "2027-01-05T21:00:00", title: "Zebra", episode: "Stripes", number: "S03E10", release: "$date", runtime: "30", studio: "ABC", flag: false },
];
export const sensor = (items: unknown[] = data, o: { unavailable?: boolean; asString?: boolean } = {}) =>
  mock.entities(mock.sensor("sensor.recently_added_tv", items.length - 1, {
    name: "Upcoming TV", unavailable: o.unavailable,
    attributes: { data: (o.asString ? JSON.stringify(items) : items) as never },
  }));
export const config = { type: "custom:upcoming-media-card", entity: "sensor.recently_added_tv", title: "TV" };
