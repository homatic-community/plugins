/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// clock: digital clock with date (12/24 h, seconds, AM/PM, time zone).
import { VStack, useNow } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { num, str, weightOf, type Obj } from "../model.ts";
import { T, type ModuleProps } from "./common.tsx";

/** Time and date parts in a time zone (falls back to the device's zone when Intl can't use it). */
export function clockText(now: number, m: Obj, language: string, uses24h: boolean): { time: string; ampm: string; date: string } {
  const tz = str(m.timezone);
  const h12 = m.time_format === "12" ? true : m.time_format === "24" ? false : !uses24h;
  const opts: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: h12, ...(m.show_seconds === true ? { second: "2-digit" } : {}) };
  const style = str(m.date_style) ?? "long";
  const dateOpts: Intl.DateTimeFormatOptions = style === "numeric" ? { year: "numeric", month: "2-digit", day: "2-digit" }
    : style === "short" ? { weekday: "short", month: "short", day: "numeric" } : { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  const fmt = (o: Intl.DateTimeFormatOptions) => {
    try { return new Intl.DateTimeFormat(language, tz ? { ...o, timeZone: tz } : o); } catch { return new Intl.DateTimeFormat(language, o); }
  };
  const parts = fmt(opts).formatToParts(new Date(now));
  const ampm = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  const time = parts.filter((p) => p.type !== "dayPeriod").map((p) => p.value).join("").trim();
  return { time, ampm: h12 ? ampm : "", date: fmt(dateOpts).format(new Date(now)) };
}

export function ClockModule({ m }: ModuleProps) {
  const env = useEnv();
  const now = useNow(m.show_seconds === true ? 1000 : 60_000);
  const c = clockText(now, m, env.language, env.uses24h);
  const a = str(m.alignment) ?? "center";
  const align = a === "left" ? "leading" : a === "right" ? "trailing" : "center";
  const time = m.show_ampm === false || !c.ampm ? c.time : `${c.time} ${c.ampm}`;
  return (
    <VStack spacing={2} align={align} fillWidth={env.fill}>
      <T size={num(m.time_size) ?? 40} weight={weightOf(m.time_weight === "normal" ? 400 : m.time_weight === "medium" ? 500 : 700)} color={fg(m.time_color)} mono align={align}>{time}</T>
      {m.show_date !== false ? <T size={num(m.date_size) ?? 14} color={fg(m.date_color) ?? "secondary"} align={align}>{c.date}</T> : null}
    </VStack>
  );
}
