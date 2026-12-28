import { mock } from "@homatic/testing";

export const ents = (o: { co2?: number; pm25?: number; co?: number; unavailable?: boolean; outPm25?: number } = {}) => mock.entities(
  mock.sensor("sensor.co2", o.unavailable ? "unavailable" : o.co2 ?? 650, { unit: "ppm", name: "CO2" }),
  mock.sensor("sensor.pm25", o.pm25 ?? 8, { unit: "µg/m³", name: "PM2.5" }),
  mock.sensor("sensor.co", o.co ?? 1, { unit: "ppm", name: "CO" }),
  mock.sensor("sensor.co_ugm3", 12000, { unit: "µg/m³", name: "CO ug" }),
  mock.sensor("sensor.humidity", 45, { unit: "%", name: "Humidity" }),
  mock.sensor("sensor.temp", 21.4, { unit: "°C", name: "Temperature" }),
  mock.sensor("sensor.temp_f", 70.5, { unit: "°F", name: "Temperature F" }),
  mock.sensor("sensor.tvoc_index", 120, { name: "tVOC" }),
  mock.sensor("sensor.radon", 4.5, { unit: "pCi/L", name: "Radon" }),
  mock.sensor("sensor.out_pm25", o.outPm25 ?? 4, { unit: "µg/m³", name: "Outdoor PM2.5" }),
  mock.sensor("sensor.out_co2", 1500, { unit: "ppm", name: "Outdoor CO2" }),
  mock.sensor("sensor.aqi", 2, { name: "Index" }),
  mock.sensor("sensor.o2", 18.5, { unit: "%", name: "O2" }),
  mock.sensor("sensor.noise", 62, { unit: "dB", name: "Noise" }),
  mock.switch("fan.purifier", false),
);
export const minimal = { type: "custom:air-quality-card", co2_entity: "sensor.co2", pm25_entity: "sensor.pm25", humidity_entity: "sensor.humidity", temperature_entity: "sensor.temp" };
