import type { HistoryPoint } from "@homatic/sdk";

/** Monday 12:00 local time, so the tests don't depend on the machine's time zone. */
export const NOW = new Date(2026, 5, 15, 12, 0).getTime();
const h = (hoursAgo: number) => NOW - hoursAgo * 3_600_000;

export const card = { type: "custom:logbook-card", entity: "light.hall" };
export const multi = { type: "custom:multiple-logbook-card", entities: ["light.hall", { entity: "sensor.door", label: "Front door" }] };

interface Rec { t: number; s: string; attrs?: Record<string, unknown> }
export const recorded: Record<string, Rec[]> = {
  "light.hall": [
    { t: h(100), s: "off", attrs: { brightness: null, color: "warm" } },
    { t: h(30), s: "on", attrs: { brightness: 120, color: "warm" } },
    { t: h(29.5), s: "on", attrs: { brightness: 200, color: "warm" } },
    { t: h(6), s: "off", attrs: { brightness: null, color: "warm" } },
    { t: h(5.9), s: "unknown", attrs: {} },
    { t: h(2), s: "on", attrs: { brightness: 255, color: "cool", since: "2026-06-15T10:00:00" } },
    { t: h(1.9995), s: "off", attrs: {} },
    { t: h(1.5), s: "on", attrs: { brightness: 90, color: "cool" } },
  ],
  "sensor.door": [
    { t: h(50), s: "closed" },
    { t: h(26), s: "open" },
    { t: h(25.5), s: "closed" },
  ],
  "sensor.temp": [{ t: h(10), s: "20.5" }, { t: h(4), s: "21.5" }],
};
export const history = (id: string, q: { start: number; end: number; attribute?: string }): HistoryPoint[] | undefined => {
  const rows = recorded[id];
  if (!rows) return undefined;
  const before = rows.filter((r) => r.t <= q.start).at(-1);
  const inside = rows.filter((r) => r.t > q.start && r.t <= q.end);
  return [...(before ? [{ ...before, t: q.start }] : []), ...inside].map((r) => ({ t: r.t, s: r.s, ...(q.attribute ? { a: (r.attrs?.[q.attribute] ?? null) as never } : {}) }));
};
export const entities = () => ({
  "light.hall": { state: "on", attributes: { friendly_name: "Hall light", icon: "mdi:ceiling-light" } },
  "sensor.door": { state: "closed", attributes: { friendly_name: "Door sensor" } },
  "sensor.temp": { state: "21.5", attributes: { friendly_name: "Temperature", unit_of_measurement: "°C", device_class: "temperature" } },
  "light.desk": { state: "off", attributes: { friendly_name: "Desk" } },
});
