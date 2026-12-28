// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { ents, minimal, rooms } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents()) => ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en });
const still = { auto_slide: false };

export default defineStories([
  s("One sensor", still),
  s("One room", { entity: undefined, rooms: [rooms[0]], ...still }),
  s("Rooms only (average)", { entity: undefined, rooms, ...still }),
  s("Sensor and rooms", { rooms, ...still }),
  s("Extremes view", { rooms, views: ["extremes"], ...still }),
  s("Daily range", { rooms, range_entity: "sensor.range", views: ["range"], ...still }),
  s("Range scale", { rooms, range_entity: "sensor.range", views: ["range_scale"], trend_entity: "sensor.rate", ...still }),
  s("Humidity", { entity: "sensor.humidity", ...still }),
  s("CO₂ with elevated level", { entity: "sensor.co2", ...still }),
  s("Fahrenheit sensor", { entity: "sensor.house_f", ...still }),
  s("Outdoor profile, vivid palette", { classification: "outdoor", palette: "vivid", ...still }),
  s("Fridge profile", { classification: "fridge", ...still }),
  s("Title, subtitle, caption, icon", { title: "House", subtitle: "Ground floor", entity_label: "Average", icon: "mdi:home-thermometer", ...still }),
  s("Compact: value only", { show: { icon: false, pill: false, rooms: false }, ...still }),
  s("Room chips: names, by name", { rooms, room_label: "name", room_sort: "name", room_columns: 2, ...still }),
  s("Accent line at the bottom, large size", { accent_line: "bottom", size: "large", rooms, ...still }),
  s("Unavailable room", { rooms, ...still }, ents({ unavailableKitchen: true })),
  s("No usable value", { entity: "sensor.nope", ...still }, {}),
  s("No sources", { entity: undefined, ...still }),
]);
