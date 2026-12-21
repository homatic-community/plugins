import { useState } from "react";
import { Chart, HStack, Icon, Image, Picker, Pressable, ScrollView, Spacer, Text, VStack, useAction, useConfig, useEntities, useEntity, useForecast, useLayout, useLocale, useNow, type HassEntity, type HomaticError } from "@homatic/sdk";
import { fieldsOf, format, type Ctx } from "./format.ts";
import { ATTRS, ATTR_ICONS, attrItems, groupSlots, nameOf, precision, slotOf, tempColour, uvColour, windText, type Slot } from "./model.ts";
import { strings, type Strings } from "./strings.ts";
import { clamp, compassPoint, conditionColor, conditionIcon, conditionLabel, convertSpeed, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const LOCAL_ICON_DIR = /^\/local\/[A-Za-z0-9._~/-]+$/;
type FcType = "daily" | "hourly";
type Row = Obj & { t: number };

const useRows = (id: string | undefined, type: FcType): { rows: Row[]; error: boolean; loading: boolean } => {
  const f = useForecast(id, type);
  const rows = (f.forecast ?? []).map((x) => ({ ...(x as unknown as Obj), t: Date.parse(x.datetime) })).filter((x) => Number.isFinite(x.t)) as Row[];
  return { rows, error: !!f.error, loading: f.loading };
};

function isNightAt(sun: HassEntity, t: number): boolean {
  const r = Date.parse(String(sun.attributes.next_rising ?? "")), s = Date.parse(String(sun.attributes.next_setting ?? ""));
  if (!Number.isFinite(r) || !Number.isFinite(s)) return false;
  const nightNow = r < s;
  if (t < Math.min(r, s)) return nightNow;
  if (t < Math.max(r, s)) return !nightNow;
  return nightNow;
}

interface Cx { s: Strings; locale: string; language: string; ctx: Ctx; weather: HassEntity; sun: HassEntity; iconsPath: string | undefined; width: number; tempUnit: string; byId: Map<string, HassEntity> }

function ConditionIcon({ cond, night, size, c }: { cond: string | undefined; night: boolean; size: number; c: Cx }) {
  if (c.iconsPath) {
    const name = cond === "clear-night" || (cond === "sunny" && night) ? "clear-night" : cond === "partlycloudy" && night ? "partlycloudy-night" : cond && /^[a-z-]+$/.test(cond) ? cond : "exceptional";
    return <Image path={`${c.iconsPath}/${name}.svg`} width={size} height={size} contentMode="fit" accessibilityLabel={conditionLabel(cond, c.language)} />;
  }
  return <Icon name={conditionIcon(cond, night)} size={clamp(size, 8, 64)} color={conditionColor(cond, night) as never} />;
}

const hhmm = (ms: number, c: Cx) => format(c.ctx.hour12 === false ? "HH:mm" : "t", ms, c.ctx);

function attrValue(item: { name?: string; entity?: string }, c: Cx): { text: string; label: string; icon: string } | undefined {
  const { s, locale, weather } = c;
  const e = item.entity ? c.byId.get(item.entity) : undefined;
  if (item.entity && !e) return undefined;
  if (!item.name && e) {
    if (isGone(e.state)) return undefined;
    const n = numOf(e.state);
    const unit = str(e.attributes.unit_of_measurement);
    return { text: n !== undefined ? `${fmtNumber(n, locale, 2)}${unit ? ` ${unit}` : ""}` : e.state, label: str(e.attributes.friendly_name) ?? item.entity!, icon: str(e.attributes.icon) ?? "mdi:eye" };
  }
  const name = item.name!;
  const w = weather.attributes;
  const raw = e ? (name === "temperature" ? e.state : e.state) : w[name];
  const n = numOf(raw);
  if (raw === undefined || raw === null || (e && isGone(e.state))) return undefined;
  const label = s.attr[name] ?? name;
  const icon = ATTR_ICONS[name] ?? "mdi:information-outline";
  if (n === undefined) return { text: String(raw), label, icon };
  const unit = e ? str(e.attributes.unit_of_measurement) : name === "dew_point" || name === "apparent_temperature" ? c.tempUnit : name === "pressure" ? str(w.pressure_unit) : name === "wind_speed" || name === "wind_gust_speed" ? str(w.wind_speed_unit) : name === "visibility" ? str(w.visibility_unit) : name === "humidity" || name === "cloud_coverage" ? "%" : name === "ozone" ? "µg/m³" : undefined;
  let v = n;
  if ((name === "dew_point" || name === "apparent_temperature") && !e) v = convertTemp(n, str(w.temperature_unit), c.tempUnit);
  let text = `${fmtNumber(v, locale, name === "pressure" || name === "uv_index" ? 1 : 1)}${unit ? (/^%/.test(unit) ? unit : ` ${unit}`) : ""}`;
  if (name === "wind_speed" && !e) text = windText(v, numOf(w.wind_bearing), unit, locale, c.language) ?? text;
  return { text, label, icon };
}

function Current({ cfg, c, cur, name, narrow }: { cfg: Obj; c: Cx; cur: Obj; name: string; narrow: boolean }) {
  const w = c.weather;
  const night = c.sun.state === "below_horizon";
  const tEnt = c.byId.get(str(cur.temperature_entity) ?? str(cfg.temperature_entity) ?? "");
  const prec = precision(cur.temperature_precision, 0);
  const tempRaw = tEnt && !isGone(tEnt.state) && numOf(tEnt.state) !== undefined ? convertTemp(numOf(tEnt.state)!, str(tEnt.attributes.unit_of_measurement), c.tempUnit) : numOf(w.attributes.temperature) !== undefined ? convertTemp(numOf(w.attributes.temperature)!, str(w.attributes.temperature_unit), c.tempUnit) : undefined;
  const temp = tempRaw === undefined ? "–" : `${fmtNumber(tempRaw, c.locale, prec, prec)}${c.tempUnit}`;
  const items = attrItems(cur.show_attributes, (n) => w.attributes[n] !== undefined && w.attributes[n] !== null);
  const rows = items.map((it) => ({ it, v: attrValue(it, c) })).filter((x): x is { it: typeof x.it; v: NonNullable<typeof x.v> } => !!x.v);
  const sec = cur.secondary_info_attribute;
  const secItem = typeof sec === "string" ? { name: sec } : isObj(sec) ? { name: str(sec.name), entity: str(sec.entity), icon: str(sec.icon) } : undefined;
  const secV = secItem && (secItem.name || secItem.entity) ? attrValue(secItem, c) : undefined;
  const secondary = secV ? { ...secV, icon: (isObj(sec) ? str(sec.icon) : undefined) ?? secV.icon } : undefined;
  const compact = cur.attributes_layout === "compact";
  return (
    <VStack spacing={6} align="leading" fillWidth>
      <HStack spacing={10} align="center" fillWidth>
        <ConditionIcon cond={w.state} night={night} size={56} c={c} />
        <VStack spacing={0} align="leading">
          <Text style="title" weight="semibold" lineLimit={1}>{temp}</Text>
          {secondary ? <HStack spacing={3} align="center"><Icon name={secondary.icon} size={14} color="secondary" /><Text size={13} color="secondary" lineLimit={1}>{secondary.text}</Text></HStack> : null}
        </VStack>
        {narrow ? null : <Spacer />}
        {narrow ? null : (
          <VStack spacing={0} align="trailing">
            <Text style="subheadline" weight="semibold" lineLimit={1}>{name}</Text>
            <Text size={13} color="secondary" lineLimit={1}>{conditionLabel(w.state, c.language)}</Text>
          </VStack>
        )}
      </HStack>
      {/* A narrow card (a 2-column phone grid) can't fit the temperature and the name side by side: the name goes below. */}
      {narrow ? (
        <VStack spacing={0} align="leading">
          <Text style="subheadline" weight="semibold" lineLimit={1}>{name}</Text>
          <Text size={13} color="secondary" lineLimit={1}>{conditionLabel(w.state, c.language)}</Text>
        </VStack>
      ) : null}
      {rows.length === 0 ? null : compact ? (
        <VStack spacing={4} fillWidth>
          {Array.from({ length: Math.ceil(rows.length / 2) }, (_, i) => (
            <HStack key={i} spacing={8} fillWidth>
              {[rows[i * 2], rows[i * 2 + 1]].map((r, j) => r ? (
                <HStack key={j} spacing={5} align="center" fillWidth>
                  <Icon name={r.it.icon ?? r.v.icon} size={16} color="secondary" />
                  <Text size={13} lineLimit={1}>{r.v.text}</Text>
                  <Spacer />
                </HStack>
              ) : <Spacer key={j} />)}
            </HStack>
          ))}
        </VStack>
      ) : (
        <VStack spacing={4} fillWidth>
          {rows.map((r, i) => (
            <HStack key={i} spacing={8} align="center" fillWidth>
              <Icon name={r.it.icon ?? r.v.icon} size={16} color="secondary" />
              <Text size={14} lineLimit={1}>{r.it.label ?? r.v.label}</Text>
              <Spacer />
              <Text size={14} weight="semibold" lineLimit={1}>{r.v.text}</Text>
            </HStack>
          ))}
        </VStack>
      )}
    </VStack>
  );
}

interface FcCfg { extra: string | undefined; groupSize: number; hourlySlots: number | undefined; dailySlots: number | undefined; chart: boolean; sunTimes: boolean; prec: number; thresholds: boolean }

function Simple({ slots, type, f, c, sunCols }: { slots: Slot[]; type: FcType; f: FcCfg; c: Cx; sunCols: { t: number; rising: boolean }[] }) {
  const extraKey = f.extra;
  const wu = str(c.weather.attributes.wind_speed_unit);
  const pu = str(c.weather.attributes.precipitation_unit) ?? "mm";
  interface Col { key: string; badge?: string; label: string; icon?: string; cond?: string; night?: boolean; hi?: string; lo?: string; rain?: string; extra?: string; sun?: boolean }
  const merged: ({ t: number; slot?: Slot; rising?: boolean })[] = slots.map((slot) => ({ t: slot.t, slot }));
  if (type === "hourly" && f.sunTimes && slots.length) {
    const end = slots[slots.length - 1]!.t;
    for (const s of sunCols) if (s.t > slots[0]!.t && s.t < end) merged.push({ t: s.t, rising: s.rising });
    merged.sort((a, b) => a.t - b.t);
  }
  let lastDay = -1;
  const cols: Col[] = merged.map((m) => {
    const dk = fieldsOf(m.t, c.ctx.timeZone).d;
    const badge = type === "hourly" && dk !== lastDay ? format("EEE", m.t, c.ctx) : undefined;
    lastDay = dk;
    if (!m.slot) return { key: `sun${m.t}`, badge, label: hhmm(m.t, c), icon: m.rising ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down", sun: true };
    const sl = m.slot;
    const night = type === "hourly" ? isNightAt(c.sun, sl.t) : false;
    const tv = (v: number | undefined) => (v === undefined ? undefined : `${Math.round(convertTemp(v, str(c.weather.attributes.temperature_unit), c.tempUnit))}°`);
    let extra: string | undefined;
    if (extraKey === "precipitation_probability" && sl.precipitation_probability !== undefined) extra = `${Math.round(sl.precipitation_probability)}%`;
    else if (extraKey === "wind_direction" && sl.wind_bearing !== undefined) extra = compassPoint(sl.wind_bearing, c.language);
    else if (extraKey === "wind_bearing" && sl.wind_bearing !== undefined) extra = `${Math.round(sl.wind_bearing)}°`;
    else if (extraKey === "uv_index" && sl.uv_index !== undefined) extra = fmtNumber(Math.round(sl.uv_index), c.locale, 0);
    return {
      key: String(sl.t), badge, label: type === "daily" ? format("EEE", sl.t, c.ctx) : hhmm(sl.t, c), cond: sl.condition, night, hi: tv(sl.temperature), lo: type === "daily" ? tv(sl.templow) : undefined,
      rain: sl.precipitation !== undefined && sl.precipitation > 0 ? `${fmtNumber(sl.precipitation, c.locale, 1)} ${pu}` : undefined, extra,
    };
  });
  void wu; void convertSpeed;
  const colW = 54;
  const body = (
    <HStack spacing={4} align="top">
      {cols.map((col) => (
        <VStack key={col.key} spacing={3} align="center" width={colW}>
          {type === "hourly" ? <Text size={10} weight="semibold" color="accent" lineLimit={1} alignment="center">{col.badge ?? " "}</Text> : null}
          <Text size={12} color="secondary" lineLimit={1} alignment="center">{col.label}</Text>
          {col.sun ? <Icon name={col.icon!} size={26} color={col.icon!.endsWith("up") ? "warning" : "accent"} /> : <ConditionIcon cond={col.cond} night={!!col.night} size={28} c={c} />}
          <Text size={15} weight="semibold" lineLimit={1}>{col.hi ?? " "}</Text>
          {type === "daily" ? <Text size={12} color="secondary" lineLimit={1}>{col.lo ?? " "}</Text> : null}
          <Text size={11} color="accent" lineLimit={1}>{col.rain ?? " "}</Text>
          {extraKey ? <Text size={11} color="secondary" lineLimit={1}>{col.extra ?? " "}</Text> : null}
        </VStack>
      ))}
    </HStack>
  );
  return cols.length * (colW + 4) > c.width ? <ScrollView axis="horizontal">{body}</ScrollView> : body;
}

function ChartView({ slots, type, f, c, attr }: { slots: Slot[]; type: FcType; f: FcCfg; c: Cx; attr: string }) {
  const srcUnit = str(c.weather.attributes.temperature_unit);
  const x = slots.map((s) => s.t);
  const tc = (v: number | undefined) => (v === undefined ? null : Math.round(convertTemp(v, srcUnit, c.tempUnit) * 10 ** f.prec) / 10 ** f.prec);
  const w = c.width;
  const label = <Text size={11} color="secondary">{`${c.s.chartAttr[attr] ?? attr}`}</Text>;
  if (attr === "temperature_and_precipitation") {
    const hi = slots.map((s) => tc(s.temperature)), lo = slots.map((s) => (type === "daily" ? tc(s.templow) : null));
    const maxC = Math.max(...slots.map((s) => convertTemp(s.temperature ?? -99, srcUnit, "°C")));
    const minC = Math.min(...slots.map((s) => convertTemp((type === "daily" ? s.templow : s.temperature) ?? 99, srcUnit, "°C")));
    const series = [{ name: "temperature", color: f.thresholds ? tempColour(maxC) : "#ff9800", x, y: hi }, ...(lo.some((v) => v !== null) ? [{ name: "templow", color: f.thresholds ? tempColour(minC) : "#2196f3", x, y: lo }] : [])];
    const rain = slots.map((s) => s.precipitation ?? 0);
    return (
      <VStack spacing={2} fillWidth>
        <Chart kind="line" xKind="time" smooth lineWidth={2} axes="both" width={w} height={130} series={series} accessibilityLabel={label.props.children as string} />
        {rain.some((v) => v > 0) ? <Chart kind="bar" xKind="time" axes="y" width={w} height={56} series={[{ name: "precipitation", color: "#4a90d9", x, y: rain }]} /> : null}
      </VStack>
    );
  }
  const pick = (s: Slot): number | undefined => (attr === "humidity" ? s.humidity : attr === "uv_index" ? (s.uv_index === undefined ? undefined : Math.round(s.uv_index)) : numOf(s.raw[attr]));
  const ys = slots.map((s) => pick(s) ?? null);
  const peak = Math.max(...ys.map((v) => v ?? 0));
  const color = attr === "uv_index" ? uvColour(peak) : attr === "humidity" ? "#2196f3" : attr === "pressure" ? "#00bcd4" : "#ff9800";
  return <Chart kind={attr === "uv_index" ? "bar" : "line"} xKind="time" smooth={attr !== "uv_index"} lineWidth={2} axes="both" width={w} height={150} series={[{ name: attr, color, x, y: ys }]} />;
}

export default function WeatherForecastCard() {
  const cfg = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const run = useAction();
  const id = str(cfg.entity);
  const weather = useEntity(id);
  const sun = useEntity("sun.sun");
  const all = useEntities();
  const cur = isObj(cfg.current) ? cfg.current : {};
  const fc = isObj(cfg.forecast) ? cfg.forecast : {};
  const fa = isObj(cfg.forecast_action) ? cfg.forecast_action : {};
  const types = cfg.forecast_types === "daily" || cfg.forecast_types === "hourly" ? cfg.forecast_types : "both";
  const initial: FcType = cfg.default_forecast === "hourly" ? "hourly" : "daily";
  const [chosen, setChosen] = useState<FcType>(initial);
  const view: FcType = types === "both" ? chosen : types;
  const daily = useRows(types !== "hourly" ? id : undefined, "daily");
  const hourly = useRows(types !== "daily" ? id : undefined, "hourly");
  const [attr, setAttr] = useState(str(fc.default_chart_attribute) ?? "temperature_and_precipitation");
  const [selector, setSelector] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const now = useNow(300_000);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (Object.keys(weather.attributes).length === 0) return <Text color="error">{s.notAvailable(id)}</Text>;

  const tempUnit = (cfg.temperature_unit === "fahrenheit" ? "°F" : cfg.temperature_unit === "celsius" ? "°C" : str(weather.attributes.temperature_unit)) ?? "°C";
  const ctx: Ctx = { locale: language, timeZone: undefined, hour12: !uses24h };
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const iconsPath = typeof cfg.icons_path === "string" && LOCAL_ICON_DIR.test(cfg.icons_path.replace(/\/$/, "")) ? cfg.icons_path.replace(/\/$/, "") : undefined;
  const width = Math.max(120, layout.width);
  const c: Cx = { s, locale: language, language, ctx, weather, sun, iconsPath, width, tempUnit, byId };
  const friendly = str(weather.attributes.friendly_name) ?? id;
  const name = nameOf(cfg.name, friendly);

  const act = (cfgAction: unknown, fallback: Obj, forecastArea: boolean) => () => {
    setFailed(null);
    const a = isObj(cfgAction) ? cfgAction : fallback;
    const kind = a.action;
    if (kind === "none") return;
    if (kind === "toggle-forecast") { if (types === "both") setChosen(view === "daily" ? "hourly" : "daily"); return; }
    if (kind === "select-forecast-attribute") { setSelector((v) => !v); return; }
    if (kind === "url") { setFailed(s.noLink); return; }
      void run(a as never, id).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const has = (a: unknown, def: string) => (isObj(a) ? a.action : def) !== "none" && (isObj(a) || def !== "none");

  const f: FcCfg = {
    extra: str(fc.extra_attribute), groupSize: clamp(Math.round(numOf(fc.hourly_group_size) ?? 1), 1, 24), hourlySlots: numOf(fc.hourly_slots) && numOf(fc.hourly_slots)! > 0 ? Math.round(numOf(fc.hourly_slots)!) : undefined,
    dailySlots: numOf(fc.daily_slots) && numOf(fc.daily_slots)! > 0 ? Math.round(numOf(fc.daily_slots)!) : undefined, chart: fc.mode === "chart", sunTimes: fc.show_sun_times !== false,
    prec: precision(fc.temperature_precision, 0), thresholds: fc.use_color_thresholds !== false,
  };
  const src = view === "daily" ? daily : hourly;
  let slots: Slot[] = [];
  if (view === "daily") slots = daily.rows.map(slotOf).slice(0, f.dailySlots ?? 14);
  else {
    const start = hourly.rows.filter((x) => x.t > now - 3600_000);
    slots = groupSlots(start, f.groupSize).slice(0, f.hourlySlots ?? 48);
  }
  const sunCols: { t: number; rising: boolean }[] = [];
  const r = Date.parse(String(sun.attributes.next_rising ?? "")), st = Date.parse(String(sun.attributes.next_setting ?? ""));
  if (Number.isFinite(r)) sunCols.push({ t: r, rising: true });
  if (Number.isFinite(st)) sunCols.push({ t: st, rising: false });

  const chartAttrs = ["temperature_and_precipitation", "apparent_temperature", "humidity", "pressure", "uv_index"].filter((a) => a === "temperature_and_precipitation" || slots.some((x) => (a === "humidity" ? x.humidity : a === "uv_index" ? x.uv_index : numOf(x.raw[a])) !== undefined));
  const chartAttr = chartAttrs.includes(attr) ? attr : "temperature_and_precipitation";

  let forecastBody;
  if (src.error || (!src.loading && slots.length === 0)) forecastBody = <Text size={12} color="secondary">{s.noForecast}</Text>;
  else if (src.loading && slots.length === 0) forecastBody = <Text size={12} color="secondary">{s.loading}</Text>;
  else forecastBody = f.chart ? <ChartView slots={slots} type={view} f={f} c={c} attr={chartAttr} /> : <Simple slots={slots} type={view} f={f} c={c} sunCols={sunCols} />;
  const showSel = f.chart && (fc.show_attribute_selector === true || selector) && chartAttrs.length > 1;

  const forecastNode = cfg.show_forecast === false ? null : (
    <Pressable
      onPress={has(fa.tap_action, "toggle-forecast") ? act(fa.tap_action, { action: "toggle-forecast" }, true) : undefined}
      onLongPress={has(fa.hold_action, "select-forecast-attribute") ? act(fa.hold_action, { action: "select-forecast-attribute" }, true) : undefined}
      onDoubleTap={isObj(fa.double_tap_action) && fa.double_tap_action.action !== "none" ? act(fa.double_tap_action, { action: "none" }, true) : undefined}
      accessibilityLabel={view}
    >
      <VStack spacing={4} fillWidth>
        {showSel ? <Picker value={chartAttr} style="menu" accessibilityLabel={s.selector} options={chartAttrs.map((a) => ({ value: a, label: s.chartAttr[a] ?? a }))} onChange={(e: { value: string }) => setAttr(e.value)} /> : null}
        {forecastBody}
      </VStack>
    </Pressable>
  );
  const holdCfg = cfg.hold_action, dblCfg = cfg.double_tap_action;
  return (
    <Pressable
      onPress={act(cfg.tap_action, { action: "more-info" }, false)}
      onLongPress={isObj(holdCfg) && holdCfg.action !== "none" ? act(holdCfg, { action: "none" }, false) : undefined}
      onDoubleTap={isObj(dblCfg) && dblCfg.action !== "none" ? act(dblCfg, { action: "none" }, false) : undefined}
      disabled={isObj(cfg.tap_action) && cfg.tap_action.action === "none" && !holdCfg && !dblCfg}
    >
      <VStack spacing={10} align="leading" fillWidth>
        {cfg.show_current === false ? null : <Current cfg={cfg} c={c} cur={cur} name={name} narrow={layout.width < 260} />}
        {forecastNode}
        {failed ? <Text size={12} color="error">{failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
export { ATTRS };
