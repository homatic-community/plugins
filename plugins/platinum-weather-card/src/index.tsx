import { useState } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, useAction, useConfig, useEntities, useForecast, useLayout, useLocale, useNow, type ForecastItem, type HassEntity, type HomaticError } from "@homatic/sdk";
import { format, fieldsOf, type Ctx } from "./format.ts";
import { strings, type Strings } from "./strings.ts";
import { clamp, compassPoint, conditionIcon, conditionLabel, convertSpeed, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const SECTIONS = ["overview", "extended", "slots", "daily_forecast"] as const;
type Section = (typeof SECTIONS)[number];
const SLOT_KEYS = ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8", "r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"] as const;
const DEFAULT_SLOTS: Record<string, string> = { l1: "forecast_max", l2: "forecast_min", l3: "wind", l4: "pressure", l5: "sun_next", r1: "popforecast", r2: "humidity", r3: "uv_summary", r4: "fire_danger", r5: "sun_following" };
const BEAUFORT = [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
export const beaufort = (ms: number) => { const i = BEAUFORT.findIndex((x) => ms < x); return i === -1 ? 12 : i; };

interface Val { raw: string | number | undefined; unit?: string; entity?: HassEntity }
interface Cx { s: Strings; cfg: Obj; locale: string; ctx: Ctx; now: number; byId: Map<string, HassEntity>; wx: HassEntity | undefined; fc: ForecastItem[]; beaufort: boolean }

const isWeather = (e: HassEntity | undefined) => !!e && e.entity_id.startsWith("weather.");

/** The value behind a config field: a sensor's state (or attribute), or the matching attribute / forecast value of a weather entity. */
function read(c: Cx, field: string, role: string, opts: { attr?: string; day?: number } = {}): Val {
  const id = str(c.cfg[field]);
  let e = id ? c.byId.get(id) : undefined;
  if (id && !e) return { raw: undefined };
  if (!e) { if (!c.wx || field.startsWith("entity_extended") || field.startsWith("entity_fire") || field.startsWith("entity_todays") || field.startsWith("entity_uv") || field.startsWith("entity_update") || field.startsWith("entity_sun") || field.startsWith("entity_temp_") || role === "observed") return { raw: undefined }; e = c.wx; }
  if (isWeather(e)) {
    const a = e.attributes;
    const f = (d: number) => (c.fc[d] ?? undefined) as unknown as Obj | undefined;
    const day = opts.day ?? 0;
    switch (role) {
      case "temperature": return { raw: numOf(a.temperature), unit: str(a.temperature_unit), entity: e };
      case "apparent": return { raw: numOf(a.apparent_temperature), unit: str(a.temperature_unit), entity: e };
      case "icon": return { raw: e.state, entity: e };
      case "summary": return { raw: e.state, entity: e };
      case "humidity": return { raw: numOf(a.humidity), unit: "%", entity: e };
      case "pressure": return { raw: numOf(a.pressure), unit: str(a.pressure_unit), entity: e };
      case "wind_bearing": return { raw: numOf(a.wind_bearing), entity: e };
      case "wind_speed": return { raw: numOf(a.wind_speed), unit: str(a.wind_speed_unit), entity: e };
      case "wind_gust": return { raw: numOf(a.wind_gust_speed), unit: str(a.wind_speed_unit), entity: e };
      case "visibility": return { raw: numOf(a.visibility), unit: str(a.visibility_unit), entity: e };
      case "rainfall": return { raw: numOf(a.precipitation), unit: str(a.precipitation_unit), entity: e };
      case "fc_icon": return { raw: str(f(day)?.condition), entity: e };
      case "fc_summary": return { raw: str(f(day)?.condition), entity: e };
      case "fc_max": return { raw: numOf(f(day)?.temperature), unit: str(a.temperature_unit), entity: e };
      case "fc_min": return { raw: numOf(f(day)?.templow), unit: str(a.temperature_unit), entity: e };
      case "pop": return { raw: numOf(f(day)?.precipitation_probability), unit: "%", entity: e };
      case "pos": return { raw: numOf(f(day)?.precipitation), unit: str(a.precipitation_unit), entity: e };
      case "pos_tomorrow": return { raw: numOf(f(1)?.precipitation), unit: str(a.precipitation_unit), entity: e };
      default: return { raw: undefined };
    }
  }
  if (isGone(e.state) && !opts.attr) return { raw: undefined, entity: e };
  const raw = opts.attr ? (e.attributes[opts.attr] as string | number | undefined) : e.state;
  return { raw: raw === undefined || raw === null ? undefined : (raw as string | number), unit: str(e.attributes.unit_of_measurement), entity: e };
}

const num = (v: Val) => numOf(v.raw);
const withUnit = (v: Val, locale: string, digits: number, unit?: string): string | undefined => {
  const n = num(v);
  if (n === undefined) return v.raw === undefined || isGone(v.raw as string) ? undefined : String(v.raw);
  const u = unit ?? v.unit ?? "";
  return `${fmtNumber(n, locale, digits, digits)}${/^[°%]/.test(u) || u === "" ? u : ` ${u}`}`.trim();
};

function sunEvents(e: HassEntity | undefined): { t: number; rising: boolean }[] {
  if (!e) return [];
  const out: { t: number; rising: boolean }[] = [];
  const r = Date.parse(String(e.attributes.next_rising ?? "")), s = Date.parse(String(e.attributes.next_setting ?? ""));
  if (Number.isFinite(r)) out.push({ t: r, rising: true });
  if (Number.isFinite(s)) out.push({ t: s, rising: false });
  return out.sort((a, b) => a.t - b.t);
}

interface Slot { icon: string; text: string; color?: string }
function slotOf(c: Cx, kind: string): Slot | undefined {
  const { s, locale, cfg } = c;
  const tDigits = cfg.option_today_temperature_decimals === true ? 1 : 0;
  const rDigits = cfg.option_today_rainfall_decimals === true ? 1 : 0;
  const pDigits = clamp(Math.round(numOf(cfg.option_pressure_decimals) ?? 0), 0, 3);
  const t = (v: Val) => withUnit(v, locale, tDigits, v.unit ?? "°C");
  const pop = read(c, "entity_pop", "pop"), pos = read(c, "entity_pos", "pos");
  switch (kind) {
    case "pop": { const x = withUnit(pop, locale, 0, "%"); return x ? { icon: "mdi:weather-rainy", text: x } : undefined; }
    case "popforecast": { const p = withUnit(pop, locale, 0, "%"), q = withUnit(pos, locale, rDigits); const parts = [p, q].filter(Boolean); return parts.length ? { icon: "mdi:weather-rainy", text: parts.join(" - ") } : undefined; }
    case "possible_today": { const q = withUnit(pos, locale, rDigits); return q ? { icon: "mdi:weather-pouring", text: `${s.forecast} ${q}` } : undefined; }
    case "possible_tomorrow": { const q = withUnit(read(c, "entity_possible_tomorrow", "pos_tomorrow"), locale, rDigits); return q ? { icon: "mdi:weather-pouring", text: `${s.foreTom} ${q}` } : undefined; }
    case "rainfall": { const q = withUnit(read(c, "entity_rainfall", "rainfall"), locale, rDigits); return q ? { icon: "mdi:water", text: q } : undefined; }
    case "humidity": { const x = withUnit(read(c, "entity_humidity", "humidity"), locale, 0, "%"); return x ? { icon: "mdi:water-percent", text: x } : undefined; }
    case "pressure": { const v = read(c, "entity_pressure", "pressure"); const x = withUnit(v, locale, pDigits); return x ? { icon: "mdi:gauge", text: x } : undefined; }
    case "observed_max": { const x = t(read(c, "entity_observed_max", "observed")); return x ? { icon: "mdi:thermometer-chevron-up", text: `${s.observedMax} ${x}` } : undefined; }
    case "observed_min": { const x = t(read(c, "entity_observed_min", "observed")); return x ? { icon: "mdi:thermometer-chevron-down", text: `${s.observedMin} ${x}` } : undefined; }
    case "forecast_max": { const x = t(read(c, "entity_forecast_max", "fc_max")); return x ? { icon: "mdi:thermometer-chevron-up", text: `${s.forecastMax} ${x}` } : undefined; }
    case "forecast_min": { const x = t(read(c, "entity_forecast_min", "fc_min")); return x ? { icon: "mdi:thermometer-chevron-down", text: `${s.forecastMin} ${x}` } : undefined; }
    case "temp_next": case "temp_following": {
      const f = kind === "temp_next" ? "entity_temp_next" : "entity_temp_following";
      const x = t(read(c, f, "observed")); const label = str(read(c, `${f}_label`, "observed").raw);
      return x ? { icon: "mdi:thermometer", text: `${label ? `${label} ` : ""}${x}` } : undefined;
    }
    case "temp_maximums": case "temp_minimums": {
      const max = kind === "temp_maximums";
      const o = t(read(c, max ? "entity_observed_max" : "entity_observed_min", "observed")), f = t(read(c, max ? "entity_forecast_max" : "entity_forecast_min", max ? "fc_max" : "fc_min"));
      if (!o && !f) return undefined;
      return { icon: max ? "mdi:thermometer-chevron-up" : "mdi:thermometer-chevron-down", text: [o ? `${max ? s.obsMax : s.obsMin} ${o}` : undefined, f ? (o ? `(${s.fore} ${f})` : `${s.forecast} ${f}`) : undefined].filter(Boolean).join(" ") };
    }
    case "uv_summary": { const x = str(read(c, "entity_uv_alert_summary", "uv").raw); return x ? { icon: "mdi:weather-sunny-alert", text: `${s.uv} ${x}` } : undefined; }
    case "fire_danger": {
      const v = read(c, "entity_fire_danger", "fire"); const x = str(v.raw); if (!x) return undefined;
      return { icon: "mdi:fire", text: x, color: cfg.option_color_fire_danger === false ? undefined : fireColour(v.entity) };
    }
    case "wind": case "wind_kt": {
      const kt = kind === "wind_kt";
      const bearing = num(read(c, "entity_wind_bearing", "wind_bearing"));
      const sp = read(c, kt ? "entity_wind_speed_kt" : "entity_wind_speed", "wind_speed"), gu = read(c, kt ? "entity_wind_gust_kt" : "entity_wind_gust", "wind_gust");
      const speedText = (v: Val) => {
        const n = num(v); if (n === undefined) return undefined;
        if (c.beaufort) return `${beaufort(convertSpeed(n, v.unit ?? (kt ? "kn" : "km/h"), "m/s"))} Bft`;
        const u = kt ? "Kt" : v.unit ?? "km/h";
        return `${fmtNumber(n, locale, 0)}${kt ? "" : " "}${u}`;
      };
      const a = speedText(sp), g = speedText(gu);
      const parts = [bearing !== undefined ? compassPoint(bearing, c.locale) : undefined, a, g ? `(${s.gust} ${g})` : undefined].filter(Boolean);
      return parts.length ? { icon: "mdi:weather-windy", text: parts.join(" ") } : undefined;
    }
    case "visibility": { const x = withUnit(read(c, "entity_visibility", "visibility"), locale, 1); return x ? { icon: "mdi:eye", text: x } : undefined; }
    case "sun_next": case "sun_following": {
      const id = str(cfg.entity_sun); const ev = sunEvents(id ? c.byId.get(id) : undefined)[kind === "sun_next" ? 0 : 1];
      if (!ev) return undefined;
      const same = fieldsOf(ev.t, c.ctx.timeZone).d === fieldsOf(c.now, c.ctx.timeZone).d;
      return { icon: ev.rising ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down", text: format(`${same ? "" : "EEE "}${c.ctx.hour12 === false ? "HH:mm" : "h:mma"}`, ev.t, c.ctx).replace(/\s+$/, "") };
    }
    case "custom1": case "custom2": case "custom3": case "custom4": {
      const v = read(c, `${kind}_value`, "custom"); const u = str(cfg[`${kind}_units`]) ?? v.unit ?? "";
      const n = num(v); const x = n !== undefined ? `${fmtNumber(n, locale, 2)}${u ? ` ${u}` : ""}` : str(v.raw) ? `${str(v.raw)}${u ? ` ${u}` : ""}` : undefined;
      if (!x) return undefined;
      return { icon: str(cfg[`${kind}_icon`]) ?? "mdi:eye", text: x };
    }
    default: return undefined;
  }
}

function fireColour(e: HassEntity | undefined): string | undefined {
  const col = e && (str(e.attributes.text_color) ?? str(e.attributes.color) ?? str(e.attributes.colour));
  return col && /^#[0-9a-fA-F]{6}$/.test(col) ? col : undefined;
}

export default function PlatinumWeatherCard() {
  const cfg = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const run = useAction();
  const all = useEntities();
  const [failed, setFailed] = useState<string | null>(null);
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const wxId = [str(cfg.entity), ...Object.keys(cfg).filter((k) => k.startsWith("entity_")).map((k) => str(cfg[k]))].find((x) => x?.startsWith("weather."));
  const wx = wxId ? byId.get(wxId) : undefined;
  const fcq = useForecast(wxId, "daily");
  const fc = fcq.forecast ?? [];
  const now = useNow(60_000);

  const own = str(cfg.option_locale);
  const timeFmt = cfg.option_time_format === "12hour" ? false : cfg.option_time_format === "24hour" ? true : uses24h;
  const locale = own ?? language;
  const ctx: Ctx = { locale, timeZone: undefined, hour12: !timeFmt };
  const c: Cx = { s, cfg, locale, ctx, now, byId, wx, fc, beaufort: cfg.option_show_beaufort === true };

  const order = (Array.isArray(cfg.section_order) ? cfg.section_order : [...SECTIONS]).filter((x): x is Section => (SECTIONS as readonly string[]).includes(x as string));
  const sections = [...new Set([...order, ...SECTIONS.filter((x) => !order.includes(x))])].filter((x) => cfg[`show_section_${x}`] !== false);
  const hasAnyEntity = Object.keys(cfg).some((k) => (k === "entity" || k.startsWith("entity_") || k.endsWith("_value")) && str(cfg[k]));
  if (!hasAnyEntity) return <Text color="error">{s.empty}</Text>;

  const width = Math.max(140, layout.width);
  const act = (a: unknown) => () => {
    setFailed(null);
    const x = isObj(a) ? a : undefined;
    if (!x || x.action === "none") return;
    if (x.action === "url") { setFailed(s.noLink); return; }
    void run(x as never, str(cfg.entity) ?? wxId).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const hasAct = (a: unknown) => isObj(a) && a.action !== "none";

  const parts = sections.map((sec) => {
    switch (sec) {
      case "overview": return <Overview key={sec} c={c} />;
      case "extended": return <Extended key={sec} c={c} />;
      case "slots": return <Slots key={sec} c={c} />;
      default: return <Daily key={sec} c={c} width={width} />;
    }
  });
  const body = (
    <VStack spacing={10} align="leading" fillWidth>
      {parts}
      {failed ? <Text size={12} color="error">{failed}</Text> : null}
    </VStack>
  );
  return hasAct(cfg.tap_action) || hasAct(cfg.hold_action) ? <Pressable onPress={hasAct(cfg.tap_action) ? act(cfg.tap_action) : undefined} onLongPress={hasAct(cfg.hold_action) ? act(cfg.hold_action) : undefined}>{body}</Pressable> : body;
}

function Overview({ c }: { c: Cx }) {
  const { cfg, s, locale } = c;
  const layoutKind = cfg.overview_layout === "observations" || cfg.overview_layout === "forecast" || cfg.overview_layout === "title only" ? cfg.overview_layout : "complete";
  const dec = cfg.option_show_overview_decimals === true ? 1 : 0;
  const temp = read(c, "entity_temperature", "temperature"), app = read(c, "entity_apparent_temp", "apparent");
  const unitOf = (v: Val) => v.unit ?? "°C";
  const tText = (v: Val) => { const n = num(v); return n === undefined ? undefined : `${fmtNumber(n, locale, dec, dec)}${unitOf(v)}`; };
  const iconV = read(c, "entity_forecast_icon", "icon");
  const cond = str(iconV.raw);
  const summaryV = read(c, "entity_summary", "summary");
  const summaryRaw = str(summaryV.raw);
  const summary = summaryRaw ? (isWeather(summaryV.entity) || /^[a-z-]+$/.test(summaryRaw) && conditionIcon(summaryRaw) !== "mdi:help-circle-outline" ? conditionLabel(summaryRaw, locale) : summaryRaw) : undefined;
  const uid = str(cfg.entity_update_time); const ue = uid ? c.byId.get(uid) : undefined;
  const rawTime = ue ? (cfg.update_time_use_attr === true ? ue.attributes[str(cfg.update_time_name_attr) ?? ""] : ue.state) : undefined;
  const ms = typeof rawTime === "string" ? Date.parse(rawTime) : NaN;
  const updated = Number.isFinite(ms) ? `${str(cfg.text_update_time_prefix) ?? ""}${str(cfg.text_update_time_prefix) ? " " : ""}${format(fieldsOf(ms, undefined).d === fieldsOf(c.now, undefined).d ? (c.ctx.hour12 === false ? "HH:mm" : "h:mm a") : (c.ctx.hour12 === false ? "EEE HH:mm" : "EEE h:mm a"), ms, c.ctx)}` : undefined;
  const iconName = cond ? conditionIcon(cond) : undefined;
  const showObs = layoutKind === "complete" || layoutKind === "observations";
  const showFc = layoutKind === "complete" || layoutKind === "forecast";
  const t = tText(temp), a = tText(app);
  const titles = (
    <VStack spacing={1} align="trailing">
      {str(cfg.text_card_title) ? <Text style="headline" lineLimit={1}>{str(cfg.text_card_title)}</Text> : null}
      {str(cfg.text_card_title_2) ? <Text size={13} color="secondary" lineLimit={1}>{str(cfg.text_card_title_2)}</Text> : null}
      {updated ? <Text size={11} color="secondary" lineLimit={1}>{updated}</Text> : null}
    </VStack>
  );
  return (
    <VStack spacing={6} fillWidth>
      <HStack spacing={10} align="center" fillWidth>
        {layoutKind === "title only" ? <Spacer /> : (
          <>
            {iconName && (showObs || showFc) ? <Icon name={iconName} size={48} color="accent" /> : null}
            {showObs && t ? (
              <VStack spacing={0} align="leading">
                <Text size={34} weight="semibold" lineLimit={1}>{t}</Text>
                {a ? <Text size={12} color="secondary" lineLimit={1}>{`${s.feelsLike} ${a}`}</Text> : null}
              </VStack>
            ) : null}
            {!showObs && showFc && summary ? <Text style="headline" lineLimit={2}>{summary}</Text> : null}
            <Spacer />
          </>
        )}
        {titles}
      </HStack>
      {layoutKind === "complete" && summary ? <Text size={14} color="secondary" lineLimit={2}>{summary}</Text> : null}
      {cfg.option_show_overview_separator === true ? <VStack height={1} fillWidth background="secondary" backgroundOpacity={0.3} /> : null}
    </VStack>
  );
}

function Extended({ c }: { c: Cx }) {
  const { cfg } = c;
  const v = read(c, "entity_extended", "extended", { attr: cfg.extended_use_attr === true ? str(cfg.extended_name_attr) : undefined });
  const parts = [str(v.raw), str(read(c, "entity_todays_uv_forecast", "uv").raw), str(read(c, "entity_todays_fire_danger", "fire").raw)].filter((x): x is string => !!x);
  if (parts.length === 0) return null;
  return <Text size={14} lineLimit={10}>{parts.join(" ")}</Text>;
}

function Slots({ c }: { c: Cx }) {
  const slotFor = (key: string) => {
    const kind = str(c.cfg[`slot_${key}`]) ?? DEFAULT_SLOTS[key] ?? "remove";
    if (kind === "remove") return undefined;
    if (kind === "empty") return { icon: "", text: "" };
    return slotOf(c, kind) ?? { icon: "", text: "", hidden: true };
  };
  const rows = Array.from({ length: 8 }, (_, i) => ({ l: slotFor(`l${i + 1}`), r: slotFor(`r${i + 1}`) })).filter((r) => (r.l && !(r.l as { hidden?: boolean }).hidden) || (r.r && !(r.r as { hidden?: boolean }).hidden));
  if (rows.length === 0) return null;
  const cell = (sl: Slot | undefined, key: string) => (
    <HStack key={key} spacing={5} align="center" fillWidth>
      {sl && sl.icon ? <Icon name={sl.icon} size={16} color="secondary" /> : null}
      <Text size={13} color={sl?.color as never} lineLimit={2}>{sl?.text ?? " "}</Text>
      <Spacer />
    </HStack>
  );
  return (
    <VStack spacing={5} fillWidth>
      {rows.map((r, i) => (
        <HStack key={i} spacing={8} align="center" fillWidth>
          {cell(r.l as Slot | undefined, "l")}
          {cell(r.r as Slot | undefined, "r")}
        </HStack>
      ))}
    </VStack>
  );
}

function Daily({ c, width }: { c: Cx; width: number }) {
  const { cfg, s, locale } = c;
  const vertical = cfg.daily_forecast_layout === "vertical";
  const days = clamp(Math.round(numOf(cfg.daily_forecast_days) ?? 5), 1, vertical ? 7 : 5);
  const extDays = clamp(Math.round(numOf(cfg.daily_extended_forecast_days) ?? 7), 0, 7);
  const dec = cfg.option_today_temperature_decimals === true ? 1 : 0;
  const colorFire = cfg.option_daily_color_fire_danger !== false;
  const list = Array.from({ length: days }, (_, i) => {
    const n = i + 1, idx = i;
    const iconV = read(c, `entity_forecast_icon_${n}`, "fc_icon", { day: idx });
    const cond = str(iconV.raw);
    const sumV = read(c, `entity_summary_${n}`, "fc_summary", { day: idx });
    const sumRaw = str(sumV.raw);
    const sum = sumRaw ? (isWeather(sumV.entity) || conditionIcon(sumRaw) !== "mdi:help-circle-outline" ? conditionLabel(sumRaw, locale) : sumRaw) : undefined;
    const mx = read(c, `entity_forecast_max_${n}`, "fc_max", { day: idx }), mn = read(c, `entity_forecast_min_${n}`, "fc_min", { day: idx });
    const pop = read(c, `entity_pop_${n}`, "pop", { day: idx }), pos = read(c, `entity_pos_${n}`, "pos", { day: idx });
    const ext = read(c, `entity_extended_${n}`, "extended", { attr: cfg.daily_extended_use_attr === true ? str(cfg.daily_extended_name_attr) : undefined });
    const fire = read(c, `entity_fire_danger_${n}`, "fire");
    const item = c.fc[idx];
    const when = item ? Date.parse(item.datetime) : Date.parse(new Date(c.now + idx * 86400000).toISOString());
    const label = i === 0 && item ? s.today : format("EEE", when, c.ctx);
    const T = (v: Val) => { const x = num(v); return x === undefined ? undefined : `${fmtNumber(x, locale, dec, dec)}°`; };
    return { n, i, cond, sum, max: T(mx), min: T(mn), pop: withUnit(pop, locale, 0, "%"), pos: withUnit(pos, locale, 0), ext: str(ext.raw), fire: str(fire.raw), fireColor: colorFire ? fireColour(fire.entity) : undefined, label };
  }).filter((d) => d.cond || d.sum || d.max || d.min || d.pop);
  if (list.length === 0) return <Text size={12} color="secondary">{s.noForecast}</Text>;
  if (!vertical) {
    const colW = Math.floor((width - (list.length - 1) * 4) / list.length);
    return (
      <HStack spacing={4} align="top" fillWidth>
        {list.map((d) => (
          <VStack key={d.n} spacing={3} align="center" width={colW}>
            <Text size={Math.max(9, Math.min(13, Math.floor(colW / (0.62 * Math.max(3, d.label.length)))))} weight="semibold" lineLimit={1}>{d.label}</Text>
            <Icon name={d.cond ? conditionIcon(d.cond) : "mdi:help-circle-outline"} size={32} color="accent" />
            {/* Always two lines tall, so the temperatures below line up across the days. */}
            {d.sum ? <Text size={10} color="secondary" lineLimit={2} alignment="center" width={colW} height={26}>{d.sum}</Text> : null}
            <Text size={14} weight="semibold" lineLimit={1}>{d.max ?? " "}</Text>
            <Text size={12} color="secondary" lineLimit={1}>{d.min ?? " "}</Text>
            {d.pop ? <Text size={11} color="accent" lineLimit={1}>{d.pop}</Text> : null}
            {d.pos ? <Text size={10} color="accent" lineLimit={1}>{d.pos}</Text> : null}
          </VStack>
        ))}
      </HStack>
    );
  }
  return (
    <VStack spacing={6} fillWidth>
      {list.map((d) => (
        <VStack key={d.n} spacing={2} align="leading" fillWidth>
          <HStack spacing={8} align="center" fillWidth>
            <Text size={14} weight="semibold" width={44} lineLimit={1}>{d.label}</Text>
            <Icon name={d.cond ? conditionIcon(d.cond) : "mdi:help-circle-outline"} size={28} color="accent" />
            <Text size={13} color="secondary" lineLimit={1}>{d.sum ?? " "}</Text>
            <Spacer />
            {d.pop ? <Text size={12} color="accent" lineLimit={1}>{d.pop}</Text> : null}
            <Text size={14} weight="semibold" lineLimit={1}>{d.max ?? " "}</Text>
            <Text size={13} color="secondary" lineLimit={1}>{d.min ?? " "}</Text>
          </HStack>
          {d.i < extDays && d.ext ? <Text size={12} color="secondary" lineLimit={4}>{d.ext}</Text> : null}
          {d.i < extDays && d.fire ? <Text size={12} color={d.fireColor as never} lineLimit={2}>{d.fire}</Text> : null}
        </VStack>
      ))}
    </VStack>
  );
}
