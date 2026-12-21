export const entities = () => ({
  "light.lamp": { state: "on", attributes: { friendly_name: "Lamp" } },
  "switch.fireplace": { state: "off", attributes: { friendly_name: "Fireplace" } },
  "fan.ceiling": { state: "on", attributes: { friendly_name: "Ceiling fan" } },
  "media_player.tv": { state: "playing", attributes: { friendly_name: "TV" } },
  "sensor.temp": { state: "21.456", attributes: { friendly_name: "Temp", unit_of_measurement: "°C", state_class: "measurement" } },
  "sensor.hum": { state: "45", attributes: { friendly_name: "Humidity", unit_of_measurement: "%", state_class: "measurement", step: 1 } },
  "sensor.mode": { state: "eco", attributes: { friendly_name: "Mode", level: 3 } },
  "binary_sensor.door": { state: "on", attributes: { friendly_name: "Door", device_class: "door" } },
  "light.gone": { state: "unavailable", attributes: { friendly_name: "Gone" } },
});
export const areas = [{ area_id: "living_room", name: "Living Room", floor_id: null, icon: null, entities: ["light.lamp", "switch.fireplace", "sensor.temp", "binary_sensor.door", "media_player.tv"] }];
export const card = { type: "custom:minimalistic-area-card", title: "Living Room", entities: ["light.lamp", "switch.fireplace", "media_player.tv", "sensor.temp", "sensor.hum", "binary_sensor.door"] };
