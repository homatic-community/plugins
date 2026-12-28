import { mock } from "@homatic/testing";

export const sun = (o: { elevation?: number; azimuth?: number } = {}) => {
  const elevation = o.elevation ?? 42;
  return {
    "sun.sun": {
      state: elevation < 0 ? "below_horizon" : "above_horizon",
      attributes: { elevation, azimuth: o.azimuth ?? 190, next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", next_dawn: "2026-06-16T02:40:00+00:00", next_dusk: "2026-06-15T19:50:00+00:00", next_noon: "2026-06-16T11:15:00+00:00", next_midnight: "2026-06-15T23:15:00+00:00", friendly_name: "Sun" },
    },
  };
};
export const ents = (o: { elevation?: number; azimuth?: number; moon?: string } = {}) => ({
  ...sun(o),
  ...mock.entities(
    mock.weather("weather.home", { condition: "partlycloudy", temperature: 21.37 }),
    mock.sensor("sensor.moon", o.moon ?? "waxing_gibbous"),
    mock.sensor("sensor.solar", 1834.26, { unit: "W" }),
    mock.sensor("sensor.temp", 19.84, { unit: "°C" }),
  ),
});
export const minimal = { type: "custom:sun-position-card", entity: "sun.sun" };
