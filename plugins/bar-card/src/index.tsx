import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { barColour, barConfigs, lengthOf, numOf, percentOf, range, sectionFor, sectionsOf, str, isObj, type Obj } from "./model.ts";

const T = {
  en: { gone: "Entity not available", failed: "The tap action failed." },
  hu: { gone: "Az entitás nem elérhető", failed: "A koppintási művelet nem sikerült." },
};

const place = (cfg: Obj, key: string, fallback: string) => {
  const p = isObj(cfg.positions) ? cfg.positions[key] : undefined;
  return p === "inside" || p === "outside" || p === "off" ? p : fallback;
};

/** min/max given as a number, a numeric string or an entity id. */
function useLimit(v: unknown): number {
  const direct = numOf(v);
  const e = useEntity(direct === undefined ? str(v) : undefined);
  if (direct !== undefined) return direct;
  const n = Number(e.state);
  return Number.isFinite(n) && e.state.trim() !== "" ? n : 0;
}

function Bar({ cfg, cell, language, onError }: { cfg: Obj; cell: number; language: string; onError: (m: string | undefined) => void }) {
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const id = str(cfg.entity);
  const e = useEntity(id);
  const run = useAction();
  const rawMin = useLimit(cfg.min);
  const rawMax = useLimit(cfg.max);
  const target = numOf(cfg.target);
  const attr = str(cfg.attribute);
  const raw = attr ? e.attributes[attr] : e.state;
  let value = raw === undefined || raw === null ? "unavailable" : String(raw);
  const prev = useRef<number | undefined>(undefined);
  const [arrow, setArrow] = useState<"up" | "down" | undefined>();
  const n0 = Number(value);
  useEffect(() => {
    if (!Number.isFinite(n0) || value.trim() === "") return;
    const p = prev.current;
    prev.current = n0;
    if (p === undefined || p === n0) return;
    setArrow(n0 > p ? "up" : "down");
    const timer = setTimeout(() => setArrow(undefined), 2000);
    return () => clearTimeout(timer);
  }, [n0]);
  if (!id) return null;
  if (!Object.keys(e.attributes).length && e.state === "unavailable" && !attr) return <Text color="warning" style="subheadline">{`${t.gone}: ${id}`}</Text>;

  const sections = sectionsOf(cfg.severity);
  const section = sections.length ? sectionFor(sections, value) : undefined;
  if (section?.hide) return null;
  const [min, max] = range(rawMin, rawMax);
  let n = Number(value);
  if (cfg.limit_value === true && Number.isFinite(n) && value.trim() !== "") { n = Math.max(min, Math.min(max, n)); value = String(n); }
  const dec = numOf(cfg.decimal);
  const numeric = Number.isFinite(Number(value)) && value.trim() !== "";
  const shown = numeric ? (cfg.complementary === true ? max - Number(value) : Number(value)) : undefined;
  const text = shown !== undefined ? (dec !== undefined ? shown.toFixed(dec) : String(Math.round(shown * 1e6) / 1e6)) : value;
  const unit = numeric ? str(cfg.unit_of_measurement) ?? str(e.attributes.unit_of_measurement) ?? "" : "";
  const pct = percentOf(value, min, max);
  const colour = barColour(cfg, value, section);
  const name = str(cfg.name) ?? str(e.attributes.friendly_name) ?? id;
  const icon = section?.icon ?? str(cfg.icon) ?? str(e.attributes.icon) ?? entityIcon(e);
  const up = cfg.direction === "up";
  const H = lengthOf(cfg.height, 1000, up ? 200 : 40);
  const pIcon = place(cfg, "icon", "outside"), pInd = place(cfg, "indicator", "outside"), pName = place(cfg, "name", "inside"), pMm = place(cfg, "minmax", "off"), pVal = place(cfg, "value", "inside");
  const fmt = (v: number) => `${Math.round(v * 100) / 100}${unit ? ` ${unit}` : ""}`;
  const tapAction = isObj(cfg.tap_action) ? cfg.tap_action : undefined;
  const tap = tapAction ? () => { onError(undefined); run(tapAction, id).catch(() => onError(t.failed)); } : undefined;

  const iconEl = <Icon name={icon} size={22} color={colour === "off" ? "secondary" : "primary"} />;
  const indEl = arrow ? <Icon name={arrow === "up" ? "mdi:menu-up" : "mdi:menu-down"} size={20} color={colour} /> : <Spacer minLength={0} />;
  const nameEl = <Text style="subheadline" weight="medium" lineLimit={1}>{name}</Text>;
  const valueEl = <Text style="subheadline" weight="semibold" monospacedDigit lineLimit={1}>{unit ? `${text} ${unit}` : text}</Text>;
  const minEl = <Text style="caption" color="secondary">{fmt(min)}</Text>;
  const maxEl = <Text style="caption" color="secondary">{fmt(max)}</Text>;

  const outsideW = (pIcon === "outside" ? 30 : 0) + (pInd === "outside" ? 20 : 0) + (pName === "outside" ? 104 : 0) + (pMm === "outside" ? 70 : 0) + (pVal === "outside" ? 70 : 0);
  const gaps = [pIcon, pInd, pName, pMm, pVal].filter((p) => p === "outside").length * 6;
  const widthOpt = lengthOf(cfg.width, cell - outsideW - gaps, cell - outsideW - gaps);
  const bw = Math.max(40, Math.min(widthOpt, cell - outsideW - gaps));
  const track = (w: number, h: number) => <HStack width={w} height={h} background="off" backgroundOpacity={0.22} cornerRadius={Math.min(10, h / 2)} />;
  const markerPct = target !== undefined ? Math.max(0, Math.min(100, ((target - min) / (max - min)) * 100)) : undefined;

  if (up) {
    const inside = [pIcon === "inside" ? iconEl : null, pInd === "inside" ? indEl : null, pName === "inside" ? nameEl : null, pMm === "inside" ? maxEl : null, pVal === "inside" ? valueEl : null].filter(Boolean);
    return (
      <VStack spacing={6} align="center">
        {pIcon === "outside" ? iconEl : null}
        {pName === "outside" ? nameEl : null}
        {pVal === "outside" ? valueEl : null}
        <ZStack align="bottom" width={cell} height={H}>
          {track(cell, H)}
          <HStack width={cell} height={Math.max(0, (H * pct) / 100)} background={colour} backgroundOpacity={0.85} cornerRadius={Math.min(10, H / 2)} />
          {markerPct !== undefined ? <HStack width={cell} height={2} background="primary" backgroundOpacity={0.9} offsetY={-((H * markerPct) / 100)} /> : null}
          <VStack spacing={2} align="center" padding={6}>{inside.map((x, i) => <HStack key={i}>{x}</HStack>)}</VStack>
        </ZStack>
        {pMm === "outside" ? <HStack spacing={4}>{minEl}<Text style="caption" color="secondary">/</Text>{maxEl}</HStack> : null}
      </VStack>
    );
  }

  const fillW = Math.max(0, (bw * pct) / 100);
  const row = (
    <HStack spacing={6}>
      {pIcon === "outside" ? iconEl : null}
      {pInd === "outside" ? indEl : null}
      {pName === "outside" ? <HStack width={104}>{nameEl}</HStack> : null}
      <ZStack align="leading" width={bw} height={H}>
        {track(bw, H)}
        <HStack width={fillW} height={H} background={colour} backgroundOpacity={0.85} cornerRadius={Math.min(10, H / 2)} />
        {markerPct !== undefined ? <HStack width={Math.abs(((markerPct - pct) * bw) / 100)} height={H} background={colour} backgroundOpacity={0.35} offsetX={(Math.min(markerPct, pct) * bw) / 100} /> : null}
        {markerPct !== undefined ? <HStack width={2} height={H} background="primary" backgroundOpacity={0.9} offsetX={(bw * markerPct) / 100 - 1} /> : null}
        <HStack spacing={6} width={bw} height={H} padding={8} align="center">
          {pIcon === "inside" ? iconEl : null}
          {pInd === "inside" ? indEl : null}
          {pName === "inside" ? nameEl : null}
          {pMm === "inside" ? minEl : null}
          <Spacer />
          {pMm === "inside" ? maxEl : null}
          {pVal === "inside" ? valueEl : null}
        </HStack>
      </ZStack>
      {pMm === "outside" ? <HStack spacing={2}>{minEl}<Text style="caption" color="secondary">–</Text>{maxEl}</HStack> : null}
      {pVal === "outside" ? valueEl : null}
    </HStack>
  );
  return tap ? <Pressable onPress={tap} accessibilityLabel={name}>{row}</Pressable> : row;
}

export default function Card() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const [error, setError] = useState<string | undefined>();
  const bars = barConfigs(config);
  const stack = config.stack === "horizontal";
  const columns = Math.max(1, stack ? bars.length : numOf(config.columns) ?? 1);
  const gap = 8;
  const cell = Math.floor((width - gap * (columns - 1)) / columns);
  const rows: Obj[][] = [];
  for (let i = 0; i < bars.length; i += columns) rows.push(bars.slice(i, i + columns));
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  if (!bars.length || !bars.some((b) => str(b.entity))) return <Text color="error">{language.toLowerCase().startsWith("hu") ? "Add meg az `entity` vagy `entities` értékét." : "Set `entity` or `entities`."}</Text>;
  void t;
  return (
    <VStack spacing={10} align="leading">
      {str(config.title) ? <Text style="headline">{str(config.title)}</Text> : null}
      {rows.map((r, i) => (
        <HStack key={i} spacing={gap} align="top">
          {r.map((b, j) => <Bar key={`${i}-${j}`} cfg={b} cell={cell} language={language} onError={setError} />)}
        </HStack>
      ))}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
