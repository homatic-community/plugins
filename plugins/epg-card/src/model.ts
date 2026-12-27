import type { HassEntity } from "@homatic/sdk";

export interface Program { title: string; sub?: string; desc?: string; category?: string; start: number; end: number }
export type Mode = "current" | "upcoming" | "primetime";
export const MODES: Mode[] = ["current", "upcoming", "primetime"];

const BAD = new Set(["unavailable", "unknown", "none", ""]);
const hm = (s: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(s); return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; };

/** Midnight of `now`'s day, local time. */
export function dayStart(now: number): number { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); }

/**
 * Programs of a HomeAssistant-EPG sensor (`today` / `tomorrow`: `{ "HH:MM": { title, desc, end?, sub_title? } }`),
 * as absolute times, those already over dropped. A program without `end` runs until the next one starts;
 * an end before the start runs past midnight.
 */
export function epgPrograms(e: HassEntity, now: number): Program[] {
  const out: Program[] = [];
  const base = dayStart(now);
  for (const [day, attr] of [[0, e.attributes.today], [1, e.attributes.tomorrow]] as const) {
    if (!attr || typeof attr !== "object") continue;
    const sched = attr as Record<string, Record<string, unknown>>;
    const starts = Object.keys(sched).filter((k) => hm(k) !== undefined).sort((a, b) => hm(a)! - hm(b)!);
    starts.forEach((k, i) => {
      const p = sched[k] ?? {};
      const s = hm(k)!;
      let en = typeof p.end === "string" ? hm(p.end) : undefined;
      if (en === undefined) en = i + 1 < starts.length ? hm(starts[i + 1]!)! : s + 60;
      if (en <= s) en += 1440;
      const start = base + (day * 1440 + s) * 60_000;
      const end = base + (day * 1440 + en) * 60_000;
      if (end <= now) return;
      out.push({ title: String(p.title ?? ""), desc: typeof p.desc === "string" && p.desc ? p.desc : undefined, sub: typeof p.sub_title === "string" && p.sub_title ? p.sub_title : undefined, start, end });
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** `sensor.6ter_fr_program_current` or `6ter_fr` → `6ter_fr`. */
export function channelPrefix(input: string): string {
  return input.trim().toLowerCase().replace(/^(sensor|image)\./, "").replace(/_(icon|program_(current|upcoming|primetime)|program_image_(current|upcoming|primetime))$/, "");
}

/** One program of an XMLTV EPG sensor (`sensor.<prefix>_program_<mode>`), or undefined. */
export function xmltvProgram(e: HassEntity): (Program & { duration?: string }) | undefined {
  if (BAD.has(String(e.state ?? "").toLowerCase())) return undefined;
  const a = e.attributes;
  const start = Date.parse(String(a.start ?? ""));
  const end = Date.parse(String(a.end ?? ""));
  const sub = [a.subtitle, a.episode].filter((v) => typeof v === "string" && v).join(" · ");
  const cat = Array.isArray(a.category) ? a.category[0] : a.category;
  return {
    title: (typeof a.title === "string" && a.title) || String(e.state), sub: sub || undefined,
    desc: typeof a.description === "string" && a.description ? a.description : undefined,
    category: typeof cat === "string" && cat ? cat : undefined, start: Number.isFinite(start) ? start : NaN, end: Number.isFinite(end) ? end : NaN,
  };
}

export function hhmm(t: number, uses24h: boolean): string {
  const d = new Date(t);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return uses24h ? `${String(h).padStart(2, "0")}:${m}` : `${h % 12 || 12}:${m}${h < 12 ? "am" : "pm"}`;
}
