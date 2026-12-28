import { useState } from "react";
import { Chart, HStack, Icon, Pressable, Spacer, Text, VStack, useAction, useConfig, useEntity, useHistory, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { conditionColor, conditionIcon, conditionLabel, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

const T = {
  en: { noEntities: "Set `production_entity` and `current_consumption_entity`.", production: "Production", consumption: "Consumption", today: "Today", yieldToday: "Yield today", gridToday: "Grid today", totals: "Totals", forecast: "Solar forecast", grid: "Grid", failed: "The action failed.", unavailable: "Unavailable" },
  hu: { noEntities: "Add meg a `production_entity` és a `current_consumption_entity` értékét.", production: "Termelés", consumption: "Fogyasztás", today: "Ma", yieldToday: "Mai termelés", gridToday: "Mai hálózati fogyasztás", totals: "Összesen", forecast: "Napelem előrejelzés", grid: "Hálózat", failed: "A művelet nem sikerült.", unavailable: "Nem elérhető" },
};

/** Watts shown as W below 1000 and kW above; kW sensors stay kW. */
export function power(e: HassEntity | undefined, language: string): { text: string; unit: string; watts: number } | undefined {
  const n = e && !["unavailable", "unknown"].includes(e.state) ? numOf(e.state) : undefined;
  if (n === undefined || !e) return undefined;
  const u = str(e.attributes.unit_of_measurement) ?? "W";
  const w = u === "kW" ? n * 1000 : u === "MW" ? n * 1e6 : n;
  return Math.abs(w) >= 1000 ? { text: fmtNumber(w / 1000, language, 2), unit: "kW", watts: w } : { text: fmtNumber(w, language, 0), unit: "W", watts: w };
}
/** Value since midnight of a cumulative total: the total now minus the first recorded value of today. */
export const todayFrom = (current: number | undefined, first: number | undefined) => (current === undefined || first === undefined ? undefined : Math.max(0, current - first));
const startOfDay = (now: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

function Tile({ icon, label, value, unit }: { icon?: string; label: string; value: string; unit?: string }) {
  return (
    <VStack spacing={2} align="leading" padding={8} background="off" backgroundOpacity={0.14} cornerRadius={10} fillWidth>
      <HStack spacing={4}>{icon ? <Icon name={icon} size={16} color="secondary" /> : null}<Text size={11} color="secondary" lineLimit={1}>{label}</Text></HStack>
      <HStack spacing={3}><Text size={18} weight="semibold" monospacedDigit lineLimit={1}>{value}</Text>{unit ? <Text size={12} color="secondary">{unit}</Text> : null}</HStack>
    </VStack>
  );
}

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const now = useNow(60_000);
  const run = useAction();
  const prod = useEntity(str(c.production_entity));
  const cons = useEntity(str(c.current_consumption_entity));
  const feed = useEntity(str(c.grid_feed_entity));
  const feedCharging = useEntity(str(c.grid_feed_charging_entity));
  const yieldE = useEntity(str(c.total_yield_entity));
  const gridE = useEntity(str(c.total_grid_consumption_entity));
  const weather = useEntity(str(c.weather_entity));
  const forecastE = useEntity(str(c.solar_forecast_today_entity));
  const metrics = (Array.isArray(c.totals_metrics) ? c.totals_metrics.filter(isObj) : []).slice(0, 8);
  const showToday = c.show_today_metrics !== false;
  const trendIds = c.show_trend_graphs === true ? (Array.isArray(c.trend_graph_entities) ? c.trend_graph_entities.filter((x): x is string => typeof x === "string") : []).slice(0, 6) : [];
  const todayIds = showToday ? [str(c.total_yield_entity), str(c.total_grid_consumption_entity)].filter((x): x is string => !!x) : [];
  const [error, setError] = useState(false);
  const midnight = startOfDay(now);
  const todayHist = useHistory(todayIds.length ? todayIds : undefined, { start: midnight, end: now, maxPoints: 4 });
  const trendHist = useHistory(trendIds.length ? trendIds : undefined, { hours: Math.max(1, Math.min(168, numOf(c.trend_graph_hours_to_show) ?? 24)), maxPoints: 120 });
  // Metric entities are read through one hook per slot (up to 8).
  const m = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => str(metrics[i]?.entity));
  const me = [useEntity(m[0]), useEntity(m[1]), useEntity(m[2]), useEntity(m[3]), useEntity(m[4]), useEntity(m[5]), useEntity(m[6]), useEntity(m[7])];
  const metricEntities = new Map<string, HassEntity>();
  m.forEach((id, i) => { if (id) metricEntities.set(id, me[i]!); });
  const trendEntity = (id: string) => (id === str(c.production_entity) ? prod : id === str(c.current_consumption_entity) ? cons : id === str(c.total_yield_entity) ? yieldE : id === str(c.total_grid_consumption_entity) ? gridE : metricEntities.get(id));

  if (!str(c.production_entity) || !str(c.current_consumption_entity)) return <Text color="error">{t.noEntities}</Text>;

  const p = power(prod, language), k = power(cons, language), f = str(c.grid_feed_entity) ? power(feed, language) : undefined;
  const fcText = (() => { const n = str(c.solar_forecast_today_entity) ? numOf(forecastE.state) : undefined; return n === undefined ? undefined : `${fmtNumber(n, language, 1)} ${str(forecastE.attributes.unit_of_measurement) ?? "kWh"}`; })();
  const first = (id: string | undefined) => (id ? todayHist.data?.[id]?.find((x) => x.v !== undefined)?.v : undefined);
  const yToday = todayFrom(numOf(yieldE.state), first(str(c.total_yield_entity)));
  const gToday = todayFrom(numOf(gridE.state), first(str(c.total_grid_consumption_entity)));
  const unitOf = (e: HassEntity) => str(e.attributes.unit_of_measurement);
  const showForecast = c.show_solar_forecast === true && (str(c.weather_entity) || str(c.solar_forecast_today_entity));
  const wTemp = numOf(weather.attributes.temperature);
  const cond = weather.state === "unavailable" ? undefined : weather.state;
  const tap = (id: string | undefined) => { setError(false); run({ action: "more-info" }, id).catch(() => setError(true)); };
  const W = Math.floor(width);

  return (
    <VStack spacing={10} align="leading">
      <HStack spacing={12}>
        <Pressable onPress={() => tap(str(c.production_entity))} accessibilityLabel={t.production}>
          <VStack spacing={2} align="leading">
            <HStack spacing={4}><Icon name="mdi:solar-power" size={20} color="#ffc107" /><Text size={12} color="secondary">{t.production}</Text></HStack>
            <HStack spacing={3}><Text size={30} weight="semibold" monospacedDigit>{p ? p.text : "–"}</Text><Text size={14} color="secondary">{p?.unit ?? ""}</Text></HStack>
          </VStack>
        </Pressable>
        <Spacer />
        <Pressable onPress={() => tap(str(c.current_consumption_entity))} accessibilityLabel={t.consumption}>
          <VStack spacing={2} align="trailing">
            <HStack spacing={4}><Icon name="mdi:home-lightning-bolt" size={20} color="#9b7de0" /><Text size={12} color="secondary">{t.consumption}</Text></HStack>
            <HStack spacing={3}><Text size={30} weight="semibold" monospacedDigit>{k ? k.text : "–"}</Text><Text size={14} color="secondary">{k?.unit ?? ""}</Text></HStack>
          </VStack>
        </Pressable>
      </HStack>
      {f ? (
        <HStack spacing={6} padding={6} background={feedCharging.state === "on" ? "success" : "off"} backgroundOpacity={0.2} cornerRadius={10}>
          <Icon name="mdi:transmission-tower" size={18} color="secondary" /><Text size={12} color="secondary">{t.grid}</Text><Spacer /><Text size={14} weight="semibold" monospacedDigit>{`${f.text} ${f.unit}`}</Text>
        </HStack>
      ) : null}
      {showToday && (str(c.total_yield_entity) || str(c.total_grid_consumption_entity)) ? (
        <HStack spacing={8}>
          {str(c.total_yield_entity) ? <Tile icon="mdi:solar-power-variant" label={t.yieldToday} value={yToday === undefined ? "—" : fmtNumber(yToday, language, 2)} unit={unitOf(yieldE)} /> : null}
          {str(c.total_grid_consumption_entity) ? <Tile icon="mdi:transmission-tower-import" label={t.gridToday} value={gToday === undefined ? "—" : fmtNumber(gToday, language, 2)} unit={unitOf(gridE)} /> : null}
        </HStack>
      ) : null}
      {metrics.length ? (
        <VStack spacing={8} align="leading">
          {Array.from({ length: Math.ceil(metrics.length / 2) }, (_, r) => (
            <HStack key={r} spacing={8}>
              {metrics.slice(r * 2, r * 2 + 2).map((mt, j) => {
                const id = str(mt.entity);
                const e = id ? metricEntities.get(id) : undefined;
                const n = e ? numOf(e.state) : undefined;
                const label = str(mt.label) ?? (e ? str(e.attributes.friendly_name) : undefined) ?? id?.split(".")[1]?.replace(/_/g, " ") ?? t.totals;
                const value = !e || ["unavailable", "unknown"].includes(e.state) ? "—" : n !== undefined ? fmtNumber(n, language, 2) : e.state;
                const icon = mt.use_entity_icon !== false && e ? str(e.attributes.icon) : str(mt.icon);
                return <Tile key={j} icon={icon ?? str(mt.icon)} label={label} value={value} unit={str(mt.unit) ?? (e ? unitOf(e) : undefined)} />;
              })}
            </HStack>
          ))}
        </VStack>
      ) : null}
      {showForecast ? (
        <HStack spacing={10} padding={8} background="off" backgroundOpacity={0.12} cornerRadius={10}>
          {cond ? <Icon name={conditionIcon(cond)} size={30} color={conditionColor(cond)} /> : null}
          <VStack spacing={0} align="leading">
            {cond ? <Text size={13}>{`${conditionLabel(cond, language)}${wTemp !== undefined ? ` · ${fmtNumber(wTemp, language, 0)}°` : ""}`}</Text> : null}
            {fcText ? <Text size={12} color="secondary">{`${t.forecast}: ${fcText}`}</Text> : null}
          </VStack>
        </HStack>
      ) : null}
      {trendIds.map((id) => {
        const pts = trendHist.data?.[id] ?? [];
        const e = trendEntity(id);
        if (pts.length < 2) return null;
        return (
          <VStack key={id} spacing={2} align="leading">
            <Text size={11} color="secondary" lineLimit={1}>{(e ? str(e.attributes.friendly_name) : undefined) ?? id}</Text>
            <Chart kind="area" smooth axes="none" height={48} width={W} lineWidth={1.5} xKind="time" series={[{ name: id, color: "accent", x: pts.map((x) => x.t), y: pts.map((x) => x.v ?? null) }]} accessibilityLabel={id} />
          </VStack>
        );
      })}
      {error ? <Text style="caption" color="error">{t.failed}</Text> : null}
    </VStack>
  );
}
