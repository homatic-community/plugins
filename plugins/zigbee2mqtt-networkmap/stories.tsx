// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { bigNetworkmap, config, entities, networkmap, z2m } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const fake = () => ({ z2m_networkmap: z2m() });
const tapKitchen = async (r: Rendered) => {
  const m = r.find("Pressable", (n) => n.props.accessibilityLabel === "Zigbee network map");
  const node = r.findAll("VStack").filter((n) => n.props.borderWidth !== undefined && typeof n.props.offsetX === "number")[2]!;
  const W = m.props.width as number, H = m.props.height as number;
  await r.tapAt(m, ((node.props.offsetX as number) + W / 2) / W, ((node.props.offsetY as number) + H / 2) / H);
};

export default defineStories([
  { name: "Network map", config, entities: entities(), integrations: fake(), locale: en },
  { name: "Network map, Hungarian", config, entities: entities(), integrations: fake(), locale: { language: "hu", uses24h: true } },
  { name: "Device selected", config, entities: entities(), integrations: fake(), locale: en, play: tapKitchen },
  { name: "Refreshed from Zigbee2MQTT", config: { ...config, mqtt_base_topic: "zigbee2mqtt", mqtt_payload: { type: "raw", routes: true } }, entities: entities(), integrations: { z2m_networkmap: z2m({ map: networkmap({ routers: false }) }) }, locale: en,
    play: async (r: Rendered) => { await r.press(r.find("Button", (b) => r.text(b) === "Refresh")); await r.settle(); } },
  { name: "No map in the sensor yet", config, entities: entities({}, "unknown"), integrations: fake(), locale: en },
  { name: "Without entity", config: { type: "custom:zigbee2mqtt-networkmap" }, entities: {}, integrations: fake(), locale: en },
  { name: "Custom sizes and height", config: { ...config, node_size: 24, font_size: 14, link_width: 3, height: 320 }, entities: entities(), integrations: fake(), locale: en },
  { name: "CSS colours", config: { ...config, css: ":host {\n  --zigbee2mqtt-networkmap-node-color: rgba(120, 60, 200, .8);\n  --zigbee2mqtt-networkmap-node-fill-color: #f3e8ff;\n  --zigbee2mqtt-networkmap-link-color: rgba(120, 60, 200, .4);\n  --zigbee2mqtt-networkmap-label-color: #6b21a8;\n  --zigbee2mqtt-networkmap-node-coordinator-color: #dc2626;\n  --zigbee2mqtt-networkmap-node-router-color: #2563eb;\n}" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Big network (120 devices)", config, entities: entities(bigNetworkmap(120)), integrations: fake(), locale: en },
  { name: "Refreshing", config, entities: entities({}), integrations: { z2m_networkmap: z2m({ never: true }) }, locale: en },
  { name: "Request failed", config, entities: entities({}), integrations: { z2m_networkmap: z2m({ fail: true }) }, locale: en },
  { name: "Integration unavailable", config, entities: entities({}), locale: en },
  { name: "Unsupported mqtt_topic", config: { ...config, mqtt_topic: "zigbee2mqtt/bridge/request/other" }, entities: entities(), integrations: fake(), locale: en },
  { name: "Unsupported mqtt_payload", config: { ...config, mqtt_payload: { type: "graphviz" } }, entities: entities(), integrations: fake(), locale: en },
  { name: "Entity not found", config: { ...config, entity: "sensor.none" }, entities: {}, integrations: fake(), locale: en },
  { name: "Entity unavailable", config, entities: { "sensor.zigbee2mqtt_networkmap": "unavailable" }, integrations: fake(), locale: en },
]);
