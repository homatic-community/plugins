// Storybook scenarios (`npm run storybook`). CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";

const config = { type: "custom:homatic-hello-card", name: "Homatic", sensor: "sensor.temp", light: "light.desk" };
const sensor = { state: "21.5", attributes: { friendly_name: "Living room", unit_of_measurement: "°C" } };
const lamp = (state: string) => ({ state, attributes: { friendly_name: "Desk lamp" } });

let waves = 0;
const homatic_hello = {
  ws: () => ({ text: "Hello from Homatic", count: waves }),
  rest: (_method: string, path: string) => { if (path === "homatic_hello/wave") waves++; return { count: waves }; },
};

export default defineStories([
  { name: "Lamp on", config, entities: { "sensor.temp": sensor, "light.desk": lamp("on") }, integrations: { homatic_hello }, storage: { taps: 3 } },
  { name: "Lamp off", config, entities: { "sensor.temp": sensor, "light.desk": lamp("off") }, integrations: { homatic_hello } },
  { name: "Unavailable", config, entities: { "sensor.temp": "unavailable", "light.desk": "unavailable" }, integrations: { homatic_hello } },
  {
    name: "Service error",
    config, entities: { "sensor.temp": sensor, "light.desk": lamp("off") }, integrations: { homatic_hello },
    serviceError: "EFAILED",
    play: async (r) => { await r.toggle(r.find("Toggle"), true); },
  },
  { name: "No name, no integration", config: { ...config, name: undefined as never }, entities: { "sensor.temp": sensor, "light.desk": lamp("off") } },
]);
