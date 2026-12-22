import { mock } from "@homatic/testing";

const NOW = mock.NOW;
const iso = (ms: number) => new Date(ms).toISOString();
export const ents = (o: { condition?: string } = {}) => ({
  ...mock.entities(
    mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: 18.4, attributes: { apparent_temperature: 16.8, wind_gust_speed: 28, visibility: 24, precipitation: 0.4 } }),
    mock.sensor("sensor.temp", 21.6, { unit: "°C" }), mock.sensor("sensor.feels", 19.2, { unit: "°C" }),
    mock.sensor("sensor.icon", "rainy"), mock.sensor("sensor.summary", "Showers clearing"),
    mock.sensor("sensor.humidity", 67, { unit: "%" }), mock.sensor("sensor.pressure", 1018.26, { unit: "hPa" }),
    mock.sensor("sensor.wind_dir", 202), mock.sensor("sensor.wind", 9, { unit: "km/h" }), mock.sensor("sensor.gust", 13, { unit: "km/h" }), mock.sensor("sensor.wind_kt", 5), mock.sensor("sensor.gust_kt", 7),
    mock.sensor("sensor.vis", 24.1, { unit: "km" }), mock.sensor("sensor.obs_max", 19, { unit: "°C" }), mock.sensor("sensor.obs_min", 4, { unit: "°C" }),
    mock.sensor("sensor.f_max", 21, { unit: "°C" }), mock.sensor("sensor.f_min", 6, { unit: "°C" }), mock.sensor("sensor.next", 20, { unit: "°C" }), mock.sensor("sensor.next_label", "Max"), mock.sensor("sensor.following", 5, { unit: "°C" }), mock.sensor("sensor.following_label", "Overnight Min"),
    mock.sensor("sensor.pop", 40, { unit: "%" }), mock.sensor("sensor.pos", "3 to 6mm"), mock.sensor("sensor.pos_tom", "1 to 3mm"), mock.sensor("sensor.rain", 5, { unit: "mm" }),
    mock.sensor("sensor.uv", "High"), mock.sensor("sensor.fire", "CATASTROPHIC"), mock.sensor("sensor.today_fire", "Fire danger is severe."), mock.sensor("sensor.today_uv", "UV is high."),
    mock.sensor("sensor.extended", "Showers easing during the afternoon."), mock.sensor("sensor.custom", 42, { unit: "ppm" }),
    mock.sensor("sensor.f1_icon", "sunny"), mock.sensor("sensor.f2_icon", "rainy"), mock.sensor("sensor.f3_icon", "cloudy"), mock.sensor("sensor.f1_sum", "Sunny"), mock.sensor("sensor.f2_sum", "Showers"), mock.sensor("sensor.f3_sum", "Cloudy"),
    mock.sensor("sensor.f1_max", 24, { unit: "°C" }), mock.sensor("sensor.f2_max", 18, { unit: "°C" }), mock.sensor("sensor.f3_max", 20, { unit: "°C" }),
    mock.sensor("sensor.f1_min", 12, { unit: "°C" }), mock.sensor("sensor.f2_min", 9, { unit: "°C" }), mock.sensor("sensor.f3_min", 10, { unit: "°C" }),
    mock.sensor("sensor.f1_pop", 5, { unit: "%" }), mock.sensor("sensor.f2_pop", 80, { unit: "%" }), mock.sensor("sensor.f3_pop", 30, { unit: "%" }),
    mock.sensor("sensor.f1_pos", "0mm"), mock.sensor("sensor.f2_pos", "6 to 12mm"), mock.sensor("sensor.f3_pos", "1mm"),
    mock.light("light.k"),
  ),
  "sensor.updated": { state: iso(NOW - 600_000), attributes: { friendly_name: "Updated" } },
  "sensor.fire_c": { state: "Extreme", attributes: { text_color: "#d8001d" } },
  "sun.sun": { state: "above_horizon", attributes: { next_rising: iso(NOW + 15 * 3600_000), next_setting: iso(NOW + 7 * 3600_000), friendly_name: "Sun" } },
});
export const weatherOnly = { type: "custom:platinum-weather-card", entity: "weather.home" };
export const sensors = {
  type: "custom:platinum-weather-card", entity_update_time: "sensor.updated", entity_temperature: "sensor.temp", entity_apparent_temp: "sensor.feels", entity_forecast_icon: "sensor.icon", entity_summary: "sensor.summary",
  entity_humidity: "sensor.humidity", entity_pressure: "sensor.pressure", entity_wind_bearing: "sensor.wind_dir", entity_wind_speed: "sensor.wind", entity_wind_gust: "sensor.gust",
  entity_forecast_max: "sensor.f_max", entity_forecast_min: "sensor.f_min", entity_pop: "sensor.pop", entity_pos: "sensor.pos", entity_uv_alert_summary: "sensor.uv", entity_fire_danger: "sensor.fire", entity_sun: "sun.sun",
};
export const daily = {
  entity_forecast_icon_1: "sensor.f1_icon", entity_forecast_icon_2: "sensor.f2_icon", entity_forecast_icon_3: "sensor.f3_icon", entity_summary_1: "sensor.f1_sum", entity_summary_2: "sensor.f2_sum", entity_summary_3: "sensor.f3_sum",
  entity_forecast_max_1: "sensor.f1_max", entity_forecast_max_2: "sensor.f2_max", entity_forecast_max_3: "sensor.f3_max", entity_forecast_min_1: "sensor.f1_min", entity_forecast_min_2: "sensor.f2_min", entity_forecast_min_3: "sensor.f3_min",
  entity_pop_1: "sensor.f1_pop", entity_pop_2: "sensor.f2_pop", entity_pop_3: "sensor.f3_pop", entity_pos_1: "sensor.f1_pos", entity_pos_2: "sensor.f2_pos", entity_pos_3: "sensor.f3_pos",
  entity_extended_1: "sensor.extended", entity_fire_danger_1: "sensor.fire", entity_fire_danger_2: "sensor.fire_c",
};
