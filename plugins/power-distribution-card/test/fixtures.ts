import { mock } from "@homatic/testing";

export const ents = () => ({
  ...mock.entities(
    mock.sensor("sensor.grid", -1.2, { unit: "kW", device_class: "power", name: "Grid sensor" }),
    mock.sensor("sensor.solar", 3400, { unit: "W", device_class: "power", name: "Solar sensor" }),
    mock.sensor("sensor.battery", 800, { unit: "W", device_class: "power", name: "Battery sensor" }),
    mock.sensor("sensor.home", -3100, { unit: "W", device_class: "power", name: "Home sensor" }),
    mock.sensor("sensor.car", -2200, { unit: "W", device_class: "power", name: "Car sensor" }),
    mock.sensor("sensor.pool", -450, { unit: "W", device_class: "power", name: "Pool sensor" }),
    mock.sensor("sensor.wind", 120, { unit: "W", device_class: "power", name: "Wind sensor" }),
    mock.sensor("sensor.hydro", 60, { unit: "W", device_class: "power", name: "Hydro sensor" }),
    mock.sensor("sensor.heating", -700, { unit: "W", device_class: "power", name: "Heating sensor" }),
    mock.sensor("sensor.lamp", -12.5, { unit: "W", device_class: "power", name: "Lamp sensor" }),
    mock.sensor("sensor.small", 1.5, { unit: "W", name: "Small" }),
    mock.sensor("sensor.battery_pct", 64, { unit: "%", device_class: "battery" }),
    mock.sensor("sensor.grid_buy", 1500, { unit: "kWh" }),
    mock.sensor("sensor.grid_sell", 4200, { unit: "kWh" }),
    mock.sensor("sensor.autarky", 72, { unit: "%", name: "Autarky" }),
    mock.sensor("sensor.broken", "unavailable"),
  ),
  "climate.heating": { state: "heat", attributes: { friendly_name: "Heating", min_temp: 7, current_temperature: 21.5 } },
});
