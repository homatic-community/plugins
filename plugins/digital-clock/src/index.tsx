import { Text, VStack, useConfig, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { DEFAULT_FIRST, DEFAULT_SECOND, format, type Ctx, type FormatSpec } from "./format.ts";
import { strings } from "./strings.ts";

type Cfg = Record<string, JSONValue>;

const isObj = (v: unknown): v is Record<string, JSONValue> => typeof v === "object" && v !== null && !Array.isArray(v);
const spec = (v: unknown): FormatSpec | undefined => (typeof v === "string" && v.trim() !== "" ? v : isObj(v) ? v : undefined);

/** Text size that makes `chars` characters fit `width` points on one line (digits are about 0.58 em wide). */
const fit = (width: number, chars: number, max: number, min: number) => Math.round(Math.max(min, Math.min(max, (width - 8) / (Math.max(chars, 2) * 0.58))));

export default function DigitalClock() {
  const config = useConfig<Cfg>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const { width } = useLayout();

  const own = typeof config.locale === "string" && config.locale.trim() !== "" ? config.locale.trim() : undefined;
  const locale = own ?? language;
  const zone = typeof config.timeZone === "string" && config.timeZone.trim() !== "" ? config.timeZone.trim() : undefined;
  // `timeFormat` / `dateFormat` override the longer names, as in the original.
  const first = spec(config.timeFormat) ?? spec(config.firstLineFormat) ?? DEFAULT_FIRST;
  const second = spec(config.dateFormat) ?? spec(config.secondLineFormat) ?? DEFAULT_SECOND;
  const ctx: Ctx = { locale, timeZone: zone, ...(own ? {} : { hour12: !uses24h }) };

  // Tick every second only when a line shows seconds, else on the minute.
  const probe = (ms: number) => { try { return format(first, ms, ctx) + "|" + format(second, ms, ctx); } catch { return ""; } };
  const ref = Date.UTC(2024, 0, 1, 10, 20, 10, 300);
  const perSecond = probe(ref) !== probe(ref + 1000);
  const now = useNow(perSecond ? 1000 : 60_000);

  let line1: string, line2: string;
  try {
    new Intl.DateTimeFormat(locale);
  } catch {
    return <Text color="error" style="caption">{s.badLocale(locale)}</Text>;
  }
  if (zone) {
    try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { return <Text color="error" style="caption">{s.badZone(zone)}</Text>; }
  }
  try {
    line1 = format(first, now, ctx);
    line2 = format(second, now, ctx);
  } catch {
    return <Text color="error" style="caption">{s.badFormat}</Text>;
  }

  return (
    <VStack spacing={2} align="center" fillWidth>
      <Text size={fit(width, line1.length, 72, 20)} weight="semibold" monospacedDigit lineLimit={1} alignment="center">{line1}</Text>
      <Text size={fit(width, line2.length, 24, 12)} color="secondary" lineLimit={1} alignment="center">{line2}</Text>
    </VStack>
  );
}
