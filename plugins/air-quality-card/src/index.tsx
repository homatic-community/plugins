import { useState } from "react";
import { Chart, HStack, Icon, Pressable, Spacer, Text, VStack, useAction, useConfig, useEntities, useHistory, useLocale } from "@homatic/sdk";
import type { HassEntity, HistoryPoint } from "@homatic/sdk";
import { strings } from "./strings.ts";
import {
  DEFAULT_UNIT, ICON, LIFE_SAFETY, ORDER, PRIORITY, REC_ICON, REC_SEVERITY, SEVERITY, SEV_COLOR, SHORT, defKey, defOf, entityKey, isObj, numOf, recommendation, str, thresholdsOf, tierOf, unitFactor, overrideOf,
  type Obj, type Reading,
} from "./model.ts";

interface Row { metric: string; entity: HassEntity | undefined; outdoor: HassEntity | undefined; id: string | undefined; outId: string | undefined }

const fmtNum = (v: number, language: string, max: number) => { try { return new Intl.NumberFormat(language, { maximumFractionDigits: max }).format(v); } catch { return String(v); } };
const digits = (v: number, metric: string, tempDec: boolean) => (metric === "temperature" ? (tempDec ? 1 : 0) : Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);

/** Reading of one entity in the metric's threshold unit, or undefined when unavailable. */
function read(metric: string, e: HassEntity | undefined, c: Obj): { value: number; unit: string; raw: number; key: string; factor: number; offset: number } | undefined {
  if (!e) return undefined;
  const raw = numOf(e.state);
  if (raw === undefined || e.state === "unavailable" || e.state === "unknown") return undefined;
  const sensorUnit = str(e.attributes.unit_of_measurement);
  let value = raw, unit = sensorUnit ?? DEFAULT_UNIT[metric] ?? "", factor = 1, offset = 0;
  const hasOverride = !!overrideOf(c[`${metric}_thresholds`]);
  if (metric === "temperature") {
    const want = str(c.temperature_unit)?.toUpperCase();
    const isF = (sensorUnit ?? "").toUpperCase().includes("F");
    if (want === "F" && !isF) { value = raw * 1.8 + 32; unit = "°F"; factor = 1.8; offset = 32; }
    else if (want === "C" && isF) { value = (raw - 32) / 1.8; unit = "°C"; factor = 1 / 1.8; offset = -32 / 1.8; }
  } else if (metric === "radon") {
    const want = str(c.radon_unit);
    const factorToBq = unitFactor("radon", sensorUnit);
    const bq = raw * factorToBq;
    if (want === "pCi/L") { unit = "pCi/L"; return { value: bq, unit, raw: bq / 37, key: "radon", factor: factorToBq, offset: 0 }; }
    if (want === "Bq/m³") unit = "Bq/m³";
    else unit = sensorUnit ?? "Bq/m³";
    return { value: bq, unit, raw: want === "Bq/m³" ? bq : raw, key: "radon", factor: factorToBq, offset: 0 };
  } else if (!hasOverride && ["co", "hcho", "no2", "o3"].includes(metric)) {
    factor = unitFactor(metric, sensorUnit);
    value = raw * factor;
    unit = DEFAULT_UNIT[metric]!;
  }
  const key = defKey(metric, c, { tvoc: sensorUnit, nox: sensorUnit, temperature: unit });
  return { value, unit, raw: value, key, factor, offset };
}

const tierColor = (key: string, tier: number) => defOf(key).colors[tier]!;

function Badge({ text, color }: { text: string; color: string }) {
  return <Text size={12} weight="semibold" color={color as never} background={color as never} backgroundOpacity={0.18} cornerRadius={8} padding={4} lineLimit={1}>{text}</Text>;
}

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const run = useAction();
  const all = useEntities();
  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | undefined>();

  // Rows: the configured metrics in order. With only outdoor sensors the outdoor ones are promoted.
  const order = [...(Array.isArray(c.order) ? c.order.map(String).filter((m) => ORDER.includes(m)) : []), ...ORDER].filter((m, i, a) => a.indexOf(m) === i);
  const hasIndoor = ORDER.some((m) => str(c[entityKey(m)]));
  const hasOutdoor = ORDER.some((m) => str(c[entityKey(m, true)]));
  const outdoorOnly = !hasIndoor && hasOutdoor;
  const rows: Row[] = order.flatMap((metric) => {
    const id = str(c[entityKey(metric, outdoorOnly)]);
    const outId = outdoorOnly ? undefined : str(c[entityKey(metric, true)]);
    if (!id) return [];
    return [{ metric, id, outId, entity: byId.get(id), outdoor: outId ? byId.get(outId) : undefined }];
  });
  const display = c.display === "compact" || c.display === "expandable" ? c.display : "full";
  const showFull = display === "full" || (display === "expandable" && expanded);
  const hours = Math.max(1, Math.min(168, numOf(c.hours_to_show) ?? 24));
  const histIds = showFull ? [...rows.map((r) => r.id!), ...rows.filter((r) => r.outId).map((r) => r.outId!)].slice(0, 16) : [];
  const history = useHistory(histIds.length ? histIds : undefined, { hours, maxPoints: 120 });

  if (!rows.length) return <Text color="error">{s.noSensor}</Text>;

  // Readings.
  const readings: Record<string, Reading | undefined> = {};
  const detail: Record<string, ReturnType<typeof read>> = {};
  for (const r of rows) {
    const rd = read(r.metric, r.entity, c);
    detail[r.metric] = rd;
    if (!rd) continue;
    const thresholds = thresholdsOf(r.metric, rd.key, c);
    const tier = tierOf(rd.value, thresholds);
    const def = defOf(rd.key);
    readings[r.metric] = { metric: r.metric, key: rd.key, value: rd.value, unit: rd.unit, tier, color: def.colors[tier]!, label: def.labels[tier]!, thresholds, severity: (SEVERITY[def.colors[tier]!] ?? 0) + (PRIORITY[r.metric] ?? 0) };
  }
  const worse = (m: string) => {
    const r = rows.find((x) => x.metric === m);
    const a = readings[m]?.value;
    const o = r ? read(m, r.outdoor, c)?.value : undefined;
    return a !== undefined && o !== undefined && o > a;
  };
  const recKey = outdoorOnly ? undefined : recommendation(readings, { pm25: worse("pm25"), co2: worse("co2") });
  const present = Object.values(readings).filter((x): x is Reading => !!x);
  const worst = [...present].sort((a, b) => b.severity - a.severity)[0];
  const lifeSafety = present.filter((x) => LIFE_SAFETY.includes(x.metric) && SEVERITY[x.color]! >= 2).sort((a, b) => b.severity - a.severity)[0];
  const sevAll = (x: Reading | undefined) => (x ? SEVERITY[x.color] ?? 0 : 0);
  const airEntity = byId.get(str(c.air_quality_entity) ?? "");
  const airTh = overrideOf(c.air_quality_thresholds);
  let badgeText: string, badgeColor: string;
  if (lifeSafety && sevAll(lifeSafety) >= 3) { badgeText = s.danger; badgeColor = "#f44336"; }
  else if (airEntity && airEntity.state !== "unavailable") {
    const n = numOf(airEntity.state);
    if (n !== undefined && airTh) { const t = tierOf(n, airTh); badgeText = s.overall(t); badgeColor = tierColor("co2", t); }
    else { badgeText = airEntity.state.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()); badgeColor = { good: "#4caf50", moderate: "#ffc107", fair: "#ffc107", poor: "#ff9800", very_poor: "#f44336", extremely_poor: "#f44336" }[airEntity.state] ?? "#8bc34a"; }
  } else if (worst) { badgeText = s.overall(sevAll(worst)); badgeColor = worst.color; }
  else { badgeText = s.unavailable; badgeColor = "#9e9e9e"; }

  // Alerts: out-of-range sensors, most severe first.
  const alerts = present.filter((x) => (SEVERITY[x.color] ?? 0) >= 2).sort((a, b) => b.severity - a.severity);

  const act = (a: unknown) => { setError(undefined); if (isObj(a)) run(a, undefined).catch(() => setError(s.failed)); };
  const onTap = () => { if (display === "expandable") setExpanded(!expanded); else act(c.tap_action); };
  const name = str(c.name) ?? s.title;

  const header = (
    <Pressable onPress={onTap} onLongPress={isObj(c.hold_action) ? () => act(c.hold_action) : undefined} onDoubleTap={isObj(c.double_tap_action) ? () => act(c.double_tap_action) : undefined} accessibilityLabel={name}>
      <HStack spacing={8}>
        <Text style="headline" lineLimit={1}>{name}</Text>
        <Spacer />
        {display !== "full" && c.compact_alerts !== false ? alerts.slice(0, 4).map((a) => <Badge key={a.metric} text={SHORT[a.metric]!} color={a.color} />) : null}
        {display !== "full" && c.compact_alerts !== false && alerts.length > 4 ? <Text size={12} color="secondary">{s.more(alerts.length - 4)}</Text> : null}
        <Badge text={badgeText} color={badgeColor} />
        {display === "expandable" ? <Icon name={expanded ? "mdi:chevron-up" : "mdi:chevron-down"} size={20} color="secondary" /> : null}
      </HStack>
    </Pressable>
  );
  if (!showFull) return <VStack spacing={6} align="leading">{header}{error ? <Text style="caption" color="error">{error}</Text> : null}</VStack>;

  const recSev = recKey ? REC_SEVERITY[recKey] ?? "moderate" : undefined;
  const radon = readings.radon;
  const radonLevel = radon ? (radon.tier >= 4 ? 3 : radon.tier === 3 ? 2 : radon.tier === 2 ? 1 : 0) : 0;
  const chartOf = (r: Row) => {
    const pts = history.data?.[r.id!];
    const rd = detail[r.metric];
    if (!pts || pts.length < 2 || !rd) return undefined;
    const conv = (p: HistoryPoint) => (p.v === undefined ? null : p.v * rd.factor + rd.offset);
    const series: { name: string; color: string; x: number[]; y: (number | null)[] }[] = [{ name: SHORT[r.metric]!, color: readings[r.metric]?.color ?? "#2196f3", x: pts.map((p) => p.t), y: pts.map(conv) }];
    const op = r.outId ? history.data?.[r.outId] : undefined;
    if (op && op.length > 1) series.push({ name: s.outdoor, color: "#9e9e9e", x: op.map((p) => p.t), y: op.map(conv) });
    const th = readings[r.metric]?.thresholds ?? [];
    const fixed = c.y_scale !== "auto";
    const span = th.length === 4 ? th[3]! - th[0]! : 0;
    // With an auto y range, thresholds outside the data would be drawn outside the chart.
    const ys = series.flatMap((x) => x.y).filter((v): v is number => v !== null);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    const inRange = (v: number) => fixed || (v >= lo && v <= hi);
    return { series, th, inRange, yMin: fixed && th.length === 4 ? (r.metric === "temperature" || r.metric === "pressure" || r.metric === "humidity" || r.metric === "o2" ? th[0]! - span * 0.5 : 0) : undefined, yMax: fixed && th.length === 4 ? th[3]! + span * 0.4 : undefined };
  };

  return (
    <VStack spacing={10} align="leading">
      {header}
      {recKey && c.show_status_banner !== false ? (
        <HStack spacing={8} background={SEV_COLOR[recSev!] as never} backgroundOpacity={0.16} cornerRadius={10} padding={8}>
          <Icon name={REC_ICON[recKey] ?? "mdi:information"} size={22} color={SEV_COLOR[recSev!] as never} />
          <Text style="subheadline" weight="medium">{s.rec(recKey)}</Text>
          <Spacer />
          {isObj(c.recommendation_action) && recKey !== "all_good" ? <Pressable onPress={() => act(c.recommendation_action)} accessibilityLabel={s.recButton} padding={6} background="accent" backgroundOpacity={0.2} cornerRadius={8}><Text size={12} weight="semibold" color="accent">{s.recButton}</Text></Pressable> : null}
        </HStack>
      ) : null}
      {radonLevel > 0 ? <Text style="caption" color={radonLevel > 1 ? "error" : "warning"}>{s.radonAdvice(radonLevel)}</Text> : null}
      {rows.map((r) => {
        const rd = readings[r.metric];
        const d = detail[r.metric];
        const od = read(r.metric, r.outdoor, c);
        const tempDec = c.temperature_decimals === true;
        const shown = d ? fmtNum(d.raw, language, digits(d.raw, r.metric, tempDec)) : undefined;
        const ch = chartOf(r);
        const longTerm = r.metric === "radon" ? read("radon", byId.get(str(c.radon_longterm_entity) ?? ""), c) : undefined;
        return (
          <VStack key={r.metric} spacing={4} align="leading">
            <HStack spacing={8}>
              <Icon name={ICON[r.metric]!} size={18} color={(rd?.color ?? "#9e9e9e") as never} />
              <Text style="subheadline" weight="medium">{SHORT[r.metric]}</Text>
              <Spacer />
              {od ? <Text style="caption" color="secondary">{`${s.outdoor} ${fmtNum(od.raw, language, digits(od.raw, r.metric, tempDec))} ${od.unit}`}</Text> : null}
              {longTerm ? <Text style="caption" color="secondary">{`Ø ${fmtNum(longTerm.raw, language, digits(longTerm.raw, r.metric, tempDec))} ${longTerm.unit}`}</Text> : null}
              <Text style="subheadline" weight="semibold" monospacedDigit color={(rd?.color ?? "secondary") as never}>{shown ? `${shown} ${d!.unit}` : s.unavailable}</Text>
              {rd ? <Badge text={s.status(rd.label)} color={rd.color} /> : null}
            </HStack>
            {ch ? (
              <Chart kind="line" smooth axes="none" height={56} fillWidth lineWidth={2} xKind="time" yMin={ch.yMin} yMax={ch.yMax}
                series={ch.series.map((x) => ({ name: x.name, color: x.color as never, x: x.x, y: x.y }))}
                thresholds={ch.th.map((value, i) => ({ value, color: tierColor(rd!.key, i + 1) as never })).filter((t) => ch.inRange(t.value))}
                accessibilityLabel={`${SHORT[r.metric]}`} />
            ) : null}
          </VStack>
        );
      })}
      {history.error && showFull ? <Text style="caption" color="secondary">{s.noHistory}</Text> : null}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
