// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { NOW, OBJECTS, ams, ams3h, amsCard, controlCard, printer, statusCard } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type Dev = ReturnType<typeof printer>;
const s = (name: string, config: Record<string, unknown>, devs: Dev[], extra: Record<string, unknown> = {}) =>
  ({ name, config, entities: Object.assign({}, ...devs.map((d) => d.entities)) as never, devices: devs.map((d) => d.device), now: NOW, locale: en, ...extra });

export default defineStories([
  s("Status: printing", { ...statusCard, show_end_time: true }, [printer()]),
  s("Status: simple with controls", { ...statusCard, style: "simple" }, [printer({ objects: OBJECTS })]),
  s("Status: paused, filament runout", statusCard, [printer({ status: "pause", stage: "paused_filament_runout", light: "off", door: "on" })]),
  s("Status: heating bed", statusCard, [printer({ stage: "heatbed_preheating", progress: 0, layer: 0 })]),
  s("Status: idle, no cover", statusCard, [printer({ status: "idle", cover: false, nozzleTarget: 0, bedTarget: 0 })]),
  s("Status: finished, Hungarian", statusCard, [printer({ status: "finish", progress: 100 })], { locale: { language: "hu", uses24h: true } }),
  s("Status: cover progress", { ...statusCard, cover_progress: true }, [printer({ progress: 35 })]),
  s("Status: minimal", { ...statusCard, style: "minimal", show_percentage: true, show_end_time: true }, [printer()]),
  s("Status: minimal, cover right, no name", { ...statusCard, style: "minimal", cover_position: "right", show_printer_name: false }, [printer()]),
  s("Status: narrow", statusCard, [printer()], { layout: { width: 240 } }),
  s("Status: no printer selected", { type: statusCard.type }, [printer()]),
  s("AMS: four spools", amsCard, [ams()]),
  s("AMS: humidity index, type labels, drying", { ...amsCard, show_humidity_percentage: false, filament_label: "type", subtitle: "Left AMS" }, [ams(undefined, { drying: 95, index: 4 })]),
  s("AMS: no info bar, no type", { ...amsCard, show_info_bar: false, show_type: false }, [ams()]),
  s("AMS: AMS 3H nine spools", amsCard, [ams3h()]),
  s("AMS: AMS HT single spool", amsCard, [ams([{ name: "Bambu PAHT-CF", type: "PAHT-CF", color: "#333333FF", remain: 60, active: true }], { model: "AMS HT", name: "AMS HT" })]),
  s("AMS: Hungarian", amsCard, [ams()], { locale: { language: "hu", uses24h: true } }),
  s("Control: printing", controlCard, [printer({ objects: OBJECTS })]),
  s("Control: paused", controlCard, [printer({ status: "pause", speed: "silent" })]),
  s("Control: idle", controlCard, [printer({ status: "idle" })]),
  s("Control: skip dialog", controlCard, [printer({ objects: OBJECTS, skipped: [409] })], {
    play: async (r: { press(n: unknown): Promise<void>; findAll(t: string): { props: Record<string, unknown> }[] }) => { await r.press(r.findAll("Pressable").find((p) => p.props.accessibilityLabel === "Skip objects")); },
  }),
]);
