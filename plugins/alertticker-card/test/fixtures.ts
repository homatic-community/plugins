/** Monday 08:00 local time, so the tests don't depend on the machine's time zone. */
export const NOW = new Date(2026, 5, 15, 8, 0).getTime();

export const entities = () => ({
  "binary_sensor.front_door": { state: "on", attributes: { friendly_name: "Front door", device_class: "door" } },
  "binary_sensor.back_door": { state: "off", attributes: { friendly_name: "Back door", device_class: "door" } },
  "binary_sensor.window": { state: "on", attributes: { friendly_name: "Kitchen window", device_class: "window" } },
  "binary_sensor.smoke_kitchen": { state: "on", attributes: { friendly_name: "Kitchen smoke", device_class: "smoke" } },
  "binary_sensor.smoke_hall": { state: "off", attributes: { friendly_name: "Hall smoke", device_class: "smoke" } },
  "sensor.phone_battery": { state: "15", attributes: { friendly_name: "Phone Battery", device_class: "battery", battery_level: 15, icon: "mdi:cellphone" } },
  "sensor.tablet_battery": { state: "80", attributes: { friendly_name: "Tablet Battery", device_class: "battery" } },
  "sensor.co2": { state: "1200", attributes: { friendly_name: "CO2", unit_of_measurement: "ppm", forecast: [{ level: "high" }] } },
  "sensor.updated": { state: new Date(NOW - 1200_000).toISOString(), attributes: { friendly_name: "Last update", device_class: "timestamp" } },
  "sensor.open_zones": { state: "2", attributes: { friendly_name: "Open zones", zone_names: "Garage, Attic" } },
  "timer.tea": { state: "active", attributes: { friendly_name: "Tea timer", finishes_at: new Date(NOW + 185_000).toISOString() } },
  "input_boolean.night": { state: "on", attributes: { friendly_name: "Night mode" } },
  "input_number.threshold": { state: "1000", attributes: { friendly_name: "Threshold" } },
  "lock.front": { state: "unlocked", attributes: { friendly_name: "Front lock" } },
  "weather.home": { state: "sunny", attributes: { friendly_name: "Home", temperature: 21, humidity: 55 } },
  "sensor.outdoor": { state: "19", attributes: { friendly_name: "Outdoor" } },
  "light.desk": { state: "off", attributes: { friendly_name: "Desk" } },
});
export const base = { type: "custom:alert-ticker-card" };
export const door = { entity: "binary_sensor.front_door", state: "on", message: "Front door is open", theme: "door", priority: 2 };
export const smoke = { entity: "binary_sensor.smoke_kitchen", state: "on", message: "Smoke in the kitchen", theme: "fire", priority: 1 };
export const co2 = { entity: "sensor.co2", operator: ">", state: "1000", message: "CO2 level is high: {state} ppm", theme: "warning", priority: 3 };
export const forecast = [0, 1, 2, 3, 4].map((i) => ({ datetime: new Date(2026, 5, 15 + i).toISOString(), condition: ["sunny", "rainy", "cloudy", "partlycloudy", "sunny"][i], temperature: 24 - i, templow: 12, precipitation_probability: i * 10 }));
export const areas = [{ area_id: "kitchen", name: "Kitchen", floor_id: null, icon: null, entities: ["binary_sensor.window", "binary_sensor.smoke_kitchen"] }];
