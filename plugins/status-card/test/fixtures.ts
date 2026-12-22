export const entities = () => ({
  "light.kitchen": { state: "on", attributes: { friendly_name: "Kitchen light" } },
  "light.hall": { state: "on", attributes: { friendly_name: "Hall light" } },
  "light.bed": { state: "off", attributes: { friendly_name: "Bed light" } },
  "switch.pump": { state: "on", attributes: { friendly_name: "Pump" } },
  "binary_sensor.motion_hall": { state: "on", attributes: { friendly_name: "Hall motion", device_class: "motion" } },
  "binary_sensor.motion_garden": { state: "off", attributes: { friendly_name: "Garden motion", device_class: "motion" } },
  "binary_sensor.door": { state: "on", attributes: { friendly_name: "Front door", device_class: "door" } },
  "climate.living": { state: "heat", attributes: { friendly_name: "Living", hvac_action: "heating" } },
  "climate.bed": { state: "heat", attributes: { friendly_name: "Bedroom", hvac_action: "idle" } },
  "media_player.tv": { state: "playing", attributes: { friendly_name: "TV" } },
  "lock.front": { state: "unlocked", attributes: { friendly_name: "Front lock" } },
});
export const areas = [
  { area_id: "kitchen", name: "Kitchen", floor_id: "ground", icon: null, entities: ["light.kitchen", "switch.pump"] },
  { area_id: "hall", name: "Hall", floor_id: "ground", icon: null, entities: ["light.hall", "binary_sensor.motion_hall", "binary_sensor.door"] },
  { area_id: "bedroom", name: "Bedroom", floor_id: "up", icon: null, entities: ["light.bed", "climate.bed"] },
];
export const floors = [{ floor_id: "ground", name: "Ground", level: 0, icon: null }, { floor_id: "up", name: "Upstairs", level: 1, icon: null }];
export const card = { type: "custom:status-card", content: ["light", "switch", "binary_sensor - motion", "binary_sensor - door", "climate", "media_player"] };
