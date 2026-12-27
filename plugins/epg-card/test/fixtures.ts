import { mock } from "@homatic/testing";

export const card = { type: "custom:epg-card" };
const t = (h: number, m = 0) => { const d = new Date(mock.NOW); d.setHours(h, m, 0, 0); return d; };
const hm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
/** A schedule around mock.NOW: one that ended, the one on air, then two more. */
const nowH = new Date(mock.NOW).getHours();
export const epg = () => ({
  "sensor.epg_m1": {
    state: "on", attributes: {
      friendly_name: "EPG M1", channel_display_name: "M1",
      today: {
        [hm(t(nowH - 2))]: { title: "Híradó", desc: "Hírek", end: hm(t(nowH - 1)) },
        [hm(t(nowH - 1))]: { title: "Ma reggel", desc: "Magazin", sub_title: "Élő" },
        [hm(t(nowH, 30))]: { title: "Sport", desc: "Sporthírek" },
        [hm(t(nowH + 1, 15))]: { title: "Időjárás", desc: "" },
      },
    },
  },
  "sensor.epg_duna": { state: "on", attributes: { friendly_name: "EPG Duna", channel_display_name: "Duna", today: { [hm(t(nowH))]: { title: "Szerencsekerék", desc: "Vetélkedő", end: hm(t(nowH + 1)) } } } },
  "sensor.epg_rtl": { state: "unavailable", attributes: {} },
});

const prog = (title: string, startH: number, endH: number, extra: Record<string, unknown> = {}) => ({ state: title, attributes: { title, start: t(startH).toISOString(), end: t(endH).toISOString(), ...extra } });
export const xmltv = () => ({
  "sensor.tf1_fr_program_current": prog("Journal de 13h", nowH, nowH + 1, { category: ["News"], description: "L'actualité du jour." }),
  "sensor.tf1_fr_program_upcoming": prog("Les feux de l'amour", nowH + 1, nowH + 2, { subtitle: "Épisode 1204" }),
  "sensor.tf1_fr_program_primetime": prog("Le film du soir", 21, 23),
  "image.tf1_fr_icon": { state: "2026-12-27T08:00:00", attributes: { entity_picture: "/api/image_proxy/image.tf1_fr_icon" } },
  "image.tf1_fr_program_image_current": { state: "2026-12-27T08:00:00", attributes: { entity_picture: "/api/image_proxy/image.tf1_fr_program_image_current" } },
  "sensor.france_2_fr_program_current": prog("Tout le monde veut prendre sa place", nowH, nowH + 1),
  "sensor.france_2_fr_program_upcoming": prog("Météo", nowH + 1, nowH + 1),
  "sensor.france_2_fr_program_primetime": { state: "unavailable", attributes: {} },
});
export const xmltvCfg = { title: "Programme TV", channels: [{ channel: "tf1_fr", number: 1, name: "TF1" }, { channel: "france_2_fr", name: "France 2", number: 2 }] };
