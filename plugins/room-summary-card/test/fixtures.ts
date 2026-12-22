export const entities = () => ({
  "light.living_room_light": { state: "on", attributes: { friendly_name: "Living room light", brightness: 128 } },
  "light.living_room_lamp": { state: "off", attributes: { friendly_name: "Lamp" } },
  "switch.living_room_fan": { state: "on", attributes: { friendly_name: "Fan" } },
  "sensor.living_temp": { state: "22", attributes: { friendly_name: "Temp", device_class: "temperature", unit_of_measurement: "°C" } },
  "sensor.living_temp2": { state: "24", attributes: { friendly_name: "Temp 2", device_class: "temperature", unit_of_measurement: "°C" } },
  "sensor.living_hum": { state: "45", attributes: { friendly_name: "Humidity", device_class: "humidity", unit_of_measurement: "%" } },
  "sensor.living_power": { state: "120", attributes: { friendly_name: "Power", device_class: "power", unit_of_measurement: "W" } },
  "binary_sensor.living_leak": { state: "on", attributes: { friendly_name: "Leak", device_class: "problem" } },
  "binary_sensor.living_smoke": { state: "off", attributes: { friendly_name: "Smoke", device_class: "smoke" } },
  "binary_sensor.living_door": { state: "on", attributes: { friendly_name: "Balcony door", device_class: "door" } },
  "media_player.tv": { state: "playing", attributes: { friendly_name: "TV", entity_picture: "/api/media/x" } },
  "light.kitchen": { state: "on", attributes: { friendly_name: "Kitchen" } },
  "image.room": { state: "2026-01-01T00:00:00", attributes: { friendly_name: "Room", entity_picture: "/api/image/room" } },
  "input_number.limit": { state: "20", attributes: {} },
});
export const areas = [
  { area_id: "living_room", name: "Living room", floor_id: null, icon: "mdi:sofa", entities: ["light.living_room_light", "light.living_room_lamp", "switch.living_room_fan", "sensor.living_temp", "sensor.living_temp2", "sensor.living_hum", "sensor.living_power", "binary_sensor.living_leak", "binary_sensor.living_smoke", "binary_sensor.living_door"] },
  { area_id: "kitchen", name: "Kitchen", floor_id: null, icon: null, entities: ["light.kitchen"] },
];
export const card = { type: "custom:room-summary-card", area: "living_room" };
