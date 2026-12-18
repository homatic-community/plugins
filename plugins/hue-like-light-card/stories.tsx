// Storybook scenarios (`npm run storybook`): one per option, the Hue screen and error states.
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:hue-like-light-card", ...c });
const locale = { language: "en", uses24h: true };
const base = { entities, locale };
const open = async (r: import("@homatic/testing").Rendered) => { await r.press(r.find("Pressable")); };
const scenes = ["scene.tv_citron", { entity: "scene.tv_blue", color: "cyan", icon: "mdi:tree-outline" }, { entity: "scene.relax", title: "Chill", color: "white", icon: "mdi:sofa" }];

export default defineStories([
  { name: "One colour light", config: card({ entity: "light.color1" }), ...base },
  { name: "Multiple lights", config: card({ title: "TV colors", entities: ["light.color1", "light.color2", "light.warm"] }), ...base },
  { name: "Lights off", config: card({ entities: ["light.off"], offColor: "#363636" }), ...base },
  { name: "Partly on", config: card({ title: "Kitchen", entities: ["light.color1", "light.off", "light.warm"], icon: "mdi:wall-sconce-flat" }), ...base },
  { name: "Non-RGB light with defaultColor", config: card({ entity: "light.dumb", defaultColor: "rgb(230,230,255)", iconSize: "big" }), ...base },
  { name: "Title and description templates", config: card({ title: "Kitchen - desk ({{ light.color1.brightness }})", description: "Lights on: %s ({{ light.color1.brightness }}, {{ light.color2.brightness }})", entities: ["light.color1", "light.color2"] }), ...base },
  { name: "description: false", config: card({ entity: "light.color1", description: false }), ...base },
  { name: "Icon size", config: card({ entity: "light.color1", icon: "mdi:sofa", iconSize: 0.8 }), ...base },
  { name: "No switch", config: card({ entity: "light.color1", showSwitch: false, offClickAction: "turn-on", onClickAction: "turn-off" }), ...base },
  { name: "switchOnScene", config: card({ entity: "light.off", switchOnScene: "scene.relax" }), ...base },
  { name: "Slider: none", config: card({ entity: "light.color1", slider: "none" }), ...base },
  { name: "Slider: mushroom (drawn as the default slider)", config: card({ entity: "light.color1", slider: "mushroom" }), ...base },
  { name: "allowZero", config: card({ entity: "light.color1", allowZero: true }), ...base },
  { name: "liveUpdate: false, dragged", config: card({ entity: "light.color1", liveUpdate: false }), ...base, play: async (r) => { await r.slide(r.find("Slider"), 20); } },
  { name: "groupEntity", config: card({ entities: ["light.color1", "light.color2"], groupEntity: "light.group", title: "Room" }), ...base },
  { name: "Switch entity", config: card({ entities: ["switch.plug"], icon: "mdi:power-plug" }), ...base },
  { name: "Theme colours", config: card({ entity: "light.off", offColor: "theme-color", hueScreenBgColor: "theme-color", offShadow: false, hueBorders: false, theme: "synthwave" }), ...base },
  { name: "Hue screen", config: card({ title: "Living room", entities: ["light.color1", "light.warm", "light.color2"], scenes }), ...base, play: open },
  { name: "Hue screen: custom background, no scenes", config: card({ entity: "light.color1", hueScreenBgColor: "#2a1a3a", scenes: [] }), ...base, play: open },
  { name: "Hue screen: custom scene activation", config: card({ title: "TV", entity: "light.color1", scenes: [{ entity: "scene.relax", activation: "hue.activate_scene", activationData: { dynamic: true, speed: 40 } }] }), ...base, play: open },
  { name: "Click and hold actions", config: card({ entity: "light.color1", onClickAction: "more-info", onClickData: "media_player.tv", onHoldAction: "scene", onHoldData: { scene: "scene.relax" }, offClickAction: "none" }), ...base },
  { name: "area, floor and label (not supported)", config: card({ area: "living_room", floor: "ground", label: "kitchen" }), ...base },
  { name: "isVisible: false", config: card({ entity: "light.color1", isVisible: false }), ...base },
  { name: "Narrow card", config: card({ title: "A very long group title that wraps", entities: ["light.color1", "light.color2"] }), ...base, layout: { width: 200 } },
  { name: "Hungarian", config: card({ entities: ["light.color1", "light.off"] }), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable", config: card({ entity: "light.gone" }), ...base },
  { name: "Service error", config: card({ entity: "light.color1" }), ...base, serviceError: "EFAILED", play: async (r) => { await r.toggle(r.find("Toggle"), false); } },
  { name: "No entity", config: card({}), ...base },
]);
