import { useState } from "react";
import { HStack, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { colourOf } from "./colors.ts";

type Obj = Record<string, JSONValue>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

/** `50px`, `3rem` or a number, in points. */
export const scaleOf = (v: unknown): number => {
  if (typeof v === "number" && v > 0) return v;
  const m = typeof v === "string" ? /^\s*([0-9]*\.?[0-9]+)\s*(px|rem|em)?\s*$/.exec(v) : null;
  if (!m) return 50;
  return Number(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1);
};

/** The first severity whose `value` is at least the number (the list is ascending). */
export function severityFor(list: unknown, n: number | undefined): Obj | undefined {
  if (n === undefined || !Array.isArray(list)) return undefined;
  return list.filter(isObj).find((s) => numOf(s.value) !== undefined && n <= numOf(s.value)!);
}

/** The share of the card the bar fills (0–100), like the original's `100 - …` translation. */
export const fillPercent = (v: number, min: number, max: number) => (max === min ? 0 : Math.min(100, Math.max(0, (100 * (v - min)) / (max - min))));

const T = {
  en: { noEntity: "Please define an entity.", gone: (id: string) => `Entity not available: ${id}`, failed: "The tap action failed." },
  hu: { noEntity: "Add meg az entitást.", gone: (id: string) => `Az entitás nem elérhető: ${id}`, failed: "A koppintási művelet nem sikerült." },
};

export default function Card() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const id = str(config.entity);
  const e = useEntity(id);
  const run = useAction();
  const [error, setError] = useState(false);
  if (!id) return <Text color="error">{t.noEntity}</Text>;
  if (e.state === "unavailable" && !Object.keys(e.attributes).length) return <Text color="error">{t.gone(id)}</Text>;

  const attr = str(config.attribute);
  const raw = attr ? e.attributes[attr] : e.state;
  const unit = str(e.attributes.unit_of_measurement) ?? "";
  const n = numOf(raw);
  const sev = severityFor(config.severity, n);
  const fontColour = colourOf(sev?.color) ?? colourOf(config.color) ?? "primary";
  const fillColour = colourOf(sev?.bnStyle) ?? colourOf(config.bnStyle) ?? "accent";
  const round = numOf(config.round);
  const hasNone = !!(str(config.noneString) || str(config.noneCardClass) || str(config.noneValueClass));
  let value = raw === undefined || raw === null ? "" : String(raw);
  if (round !== undefined && n !== undefined) value = n.toFixed(Math.max(0, Math.min(10, round)));
  else if (round !== undefined && raw !== undefined && raw !== null) value = Number.isNaN(parseFloat(String(raw))) ? "NaN" : parseFloat(String(raw)).toFixed(round);
  const isNone = hasNone && Number.isNaN(Number(value));
  if (isNone && str(config.noneString)) value = str(config.noneString)!;
  const showUnit = config.hideunit !== true && !(isNone && str(config.noneString)) && unit !== "";

  const base = scaleOf(config.scale);
  const min = numOf(config.min), max = numOf(config.max);
  const pct = min !== undefined && max !== undefined && n !== undefined ? fillPercent(n, min, max) : undefined;
  const from = str(config.from) ?? "left";
  const vertical = from === "top" || from === "bottom";
  const H = Math.round(base * 0.6 * 2 + base * 1.3 + base * 0.5);
  const W = Math.floor(width);
  const fillW = pct === undefined ? 0 : vertical ? W : (W * pct) / 100;
  const fillH = pct === undefined ? 0 : vertical ? (H * pct) / 100 : H;
  const align = from === "right" ? "trailing" : from === "bottom" ? "bottom" : from === "top" ? "top" : "leading";
  const opacity = numOf(config.opacity) ?? 0.5;
  const size = Math.max(8, Math.min(96, Math.round(base * 1.3)));
  const tap = () => { setError(false); run({ action: "more-info" }, id).catch(() => setError(true)); };

  return (
    <Pressable onPress={tap} accessibilityLabel={`${str(config.title) ?? str(e.attributes.friendly_name) ?? id}: ${value}${showUnit ? ` ${unit}` : ""}`}>
      <ZStack align={align} width={W} height={H} cornerRadius={12}>
        <HStack width={W} height={H} background="off" backgroundOpacity={0.12} cornerRadius={12} />
        {pct !== undefined && pct > 0 ? <HStack width={fillW} height={fillH} background={fillColour} backgroundOpacity={0.6} cornerRadius={12} /> : null}
        <VStack spacing={2} align="center" width={W} padding={Math.min(32, Math.round(base * 0.3))}>
          <HStack spacing={2}>
            <Text size={size} weight="medium" color={fontColour as never} lineLimit={1} monospacedDigit>{value}</Text>
            {showUnit ? <Text size={Math.max(8, Math.round(size * 0.4))} color={fontColour as never} opacity={opacity}>{unit}</Text> : null}
          </HStack>
          {str(config.title) ? <Text size={Math.max(8, Math.min(96, Math.round(base * 0.5)))} color={fontColour as never} lineLimit={1}>{str(config.title)}</Text> : null}
        </VStack>
        {error ? <Text size={10} color="error">{t.failed}</Text> : null}
      </ZStack>
    </Pressable>
  );
}
