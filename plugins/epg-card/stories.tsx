// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, epg, xmltv, xmltvCfg } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });

export default defineStories([
  s("HomeAssistant-EPG channels", { title: "TV guide", entities: ["sensor.epg_m1", "sensor.epg_duna", "sensor.epg_rtl"] }, epg()),
  s("HomeAssistant-EPG, Hungarian, no title", { entities: ["sensor.epg_m1", "sensor.epg_duna"] }, epg(), { locale: { language: "hu", uses24h: true } }),
  s("XMLTV EPG: now", xmltvCfg, xmltv()),
  s("XMLTV EPG: upcoming tab, descriptions", { ...xmltvCfg, default_tab: "upcoming", show_description: true }, xmltv()),
  s("XMLTV EPG: tonight, no progress", { ...xmltvCfg, default_tab: "primetime", show_progress: false }, xmltv()),
  s("Missing config", {}, {}),
]);
