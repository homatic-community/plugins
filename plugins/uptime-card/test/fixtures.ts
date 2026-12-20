import { mock } from "@homatic/testing";
import type { HistoryPoint } from "@homatic/sdk";

export const ents = () => ({
  ...mock.entities(
    mock.binarySensor("binary_sensor.router", true, { name: "Router" }),
    mock.binarySensor("binary_sensor.nas", false, { name: "NAS" }),
    mock.sensor("sensor.unavailable_thing", "unavailable"),
  ),
  "sun.sun": { state: "above_horizon", attributes: { friendly_name: "Sun", icon: "mdi:white-balance-sunny" } },
  "sensor.mode": { state: "eco", attributes: { friendly_name: "Mode", level: "high" } },
});

const H = 3_600_000;
/** Router: down for three hours, flaps for ten minutes; sun.sun alternates; sensor.mode cycles states. */
export const history = (id: string, q: { start: number; end: number }): HistoryPoint[] | undefined => {
  const at = (hoursAgo: number) => q.end - hoursAgo * H;
  const pt = (t: number, s: string): HistoryPoint => ({ t: Math.max(t, q.start), s });
  if (id === "binary_sensor.router") return [pt(q.start, "on"), pt(at(15), "off"), pt(at(12), "on"), pt(at(5), "off"), pt(at(5) + 600_000, "on"), pt(at(4.9), "off"), pt(at(4.8), "on")].filter((p) => p.t <= q.end);
  if (id === "binary_sensor.nas") return [pt(q.start, "off"), pt(at(20), "on")];
  if (id === "sun.sun") return [pt(q.start, "below_horizon"), pt(at(18), "above_horizon"), pt(at(6), "below_horizon")];
  if (id === "sensor.mode") return [pt(q.start, "eco"), pt(at(20), "boost"), pt(at(10), "off"), pt(at(3), "eco")].map((p, i) => ({ ...p, a: ["low", "high", "mid", "high"][i] }));
  return [];
};
