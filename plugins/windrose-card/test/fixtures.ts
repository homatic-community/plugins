import { mock } from "@homatic/testing";
import type { HistoryPoint, StatisticsRow } from "@homatic/sdk";

export const ents = () => ({
  ...mock.entities(
    mock.sensor("sensor.wind_dir", 225, { unit: "°" }),
    mock.sensor("sensor.wind_speed", 6.2, { unit: "m/s" }),
    mock.sensor("sensor.wind_gust", 31, { unit: "km/h" }),
    mock.sensor("sensor.compass", 40, { unit: "°" }),
    mock.sensor("sensor.temp", 18.2, { unit: "°C" }),
    mock.light("light.k"),
  ),
  "sensor.wind_letters": { state: "SW", attributes: { friendly_name: "Wind letters" } },
  "sensor.wind_attr": { state: "x", attributes: { bearing: 100, speed: 12, unit_of_measurement: "x" } },
});

const rnd = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };
/** Directions cluster around SW and W, speeds follow a daily wave: the same pseudo data for every run. */
export const history = (id: string, q: { start: number; end: number }): HistoryPoint[] | undefined => {
  const step = 10 * 60_000;
  const out: HistoryPoint[] = [];
  for (let t = Math.ceil(q.start / step) * step; t <= q.end; t += step) {
    const i = t / step;
    if (id === "sensor.wind_dir") {
      const dir = (((225 + (rnd(i) - 0.5) * 120 + (rnd(i + 7) > 0.8 ? 100 : 0)) % 360) + 360) % 360;
      out.push({ t, s: String(Math.round(dir)), v: Math.round(dir) });
    } else if (id === "sensor.wind_speed") { const v = Math.max(0, 5 + 4 * Math.sin(i / 20) + (rnd(i + 3) - 0.5) * 6); out.push({ t, s: v.toFixed(1), v: Math.round(v * 10) / 10 }); }
    else if (id === "sensor.wind_gust") { const v = Math.max(0, 30 + 20 * Math.sin(i / 20) + (rnd(i + 5) - 0.5) * 20); out.push({ t, s: v.toFixed(0), v: Math.round(v) }); }
    else if (id === "sensor.wind_letters") { const p = ["SW", "WSW", "W", "S", "SSW"][Math.floor(rnd(i) * 5)]!; out.push({ t, s: p }); }
    else if (id === "sensor.wind_attr") { out.push({ t, s: "x", a: Math.round(rnd(i) * 360), v: undefined }); }
  }
  return out;
};
export const statistics = (id: string, q: { start: number; end: number; period: string }): StatisticsRow[] | undefined => {
  const step = q.period === "hour" ? 3_600_000 : 5 * 60_000;
  const rows: StatisticsRow[] = [];
  for (let t = Math.ceil(q.start / step) * step; t < q.end; t += step) {
    const i = t / step;
    rows.push({ start: t, end: t + step, mean: id === "sensor.wind_dir" ? Math.round((((200 + rnd(i) * 80) % 360) + 360) % 360) : Math.round((3 + 3 * rnd(i + 2)) * 10) / 10, min: 1, max: 9 } as StatisticsRow);
  }
  return rows;
};
export const minimal = {
  type: "custom:windrose-card",
  wind_direction_entity: { entity: "sensor.wind_dir" },
  windspeed_entities: [{ entity: "sensor.wind_speed" }],
  data_period: { period_back: "-24h" },
};
