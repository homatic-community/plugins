import { useState, type ReactNode } from "react";
import { HStack, Icon, Pressable, ScrollView, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useForecast, useLayout, useLocale, useNow, useTemplate, type ForecastItem, type HassEntity, type HomaticError } from "@homatic/sdk";
import { fieldsOf, format, type Ctx } from "./format.ts";
import { bandColour, colourOf, dayKey, DEFAULT_GRADIENT, gradientAt, isTempAttr, lengthOf, stopsOf, textOn, tempText, tempUnitOf, weatherUnit, convertAttr, type Len, type Stop } from "./model.ts";
import { strings, type Strings } from "./strings.ts";
/** The localised short time token follows the app's clock format unless the card has its own locale. */
const pat = (p: string, c: Ctx) => (c.hour12 === false ? (p === "t" ? "HH:mm" : p === "tt" ? "HH:mm:ss" : p) : p);
import { clamp, compassPoint, conditionColor, conditionIcon, conditionLabel, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const MAX_ROWS = 6;
const MAX_SEGMENTS = 10;
type IconStyle = "fill" | "flat" | "line" | "monochrome";
const iconStyle = (v: unknown, fallback: IconStyle): IconStyle => (v === "fill" || v === "flat" || v === "line" || v === "monochrome" ? v : fallback);

interface Cx {
  s: Strings; locale: string; ctx: Ctx; now: number; len: Len; cfg: Obj; tempUnit: string; round: boolean;
  weather: HassEntity; sun: HassEntity; entityOf: (id: string | undefined) => HassEntity | undefined; night: boolean;
  extraTemp: number | undefined; extraUnit: string | undefined;
}

const isNight = (sun: HassEntity) => sun.state === "below_horizon";

function weatherSegment(seg: Obj, c: Cx): string {
  const w = c.weather;
  if (isGone(w.state)) return "?";
  const attr = str(seg.attribute);
  if (!attr) return conditionLabel(w.state, c.locale);
  const showUnit = seg.show_unit !== false;
  let raw: unknown = w.attributes[attr];
  if (attr === "temperature" && c.extraTemp !== undefined) raw = c.extraTemp;
  const n = numOf(raw);
  if (raw === undefined || raw === null) return "–";
  if (n === undefined) return String(raw);
  const customUnitAttr = str(seg.unit_attribute);
  let unitRaw = typeof seg.unit === "string" ? seg.unit : customUnitAttr ? str(w.attributes[customUnitAttr]) : weatherUnit(attr, w.attributes, c.tempUnit);
  let shown = n;
  const srcUnit = attr === "temperature" && c.extraTemp !== undefined ? c.extraUnit : str(w.attributes.temperature_unit);
  if (isTempAttr(attr) && typeof seg.unit !== "string" && !customUnitAttr) shown = convertTemp(n, srcUnit, c.tempUnit);
  else if (customUnitAttr && typeof unitRaw === "string" && /°[CF]/.test(unitRaw)) { shown = convertTemp(n, unitRaw, c.tempUnit); unitRaw = c.tempUnit; }
  const sec = isObj(c.cfg.sections) && isObj(c.cfg.sections.header) ? c.cfg.sections.header : {};
  const round = typeof sec.round_temperatures === "boolean" ? sec.round_temperatures : c.round;
  const text = isTempAttr(attr) || (unitRaw && /°[CF]/.test(unitRaw)) ? fmtNumber(round ? Math.round(shown) : shown, c.locale, round ? 0 : 1) : fmtNumber(shown, c.locale, 2);
  const unit = showUnit && unitRaw ? (typeof seg.unit === "string" ? unitRaw : ` ${unitRaw}`.replace(/^ ([°%])/, "$1")) : "";
  return `${text}${unit}`;
}

function entityText(seg: Obj, e: HassEntity, c: Cx): string {
  if (isGone(e.state) && !str(seg.attribute)) return e.state === "unknown" ? "?" : "?";
  const attr = str(seg.attribute);
  const raw = attr ? e.attributes[attr] : e.state;
  if (raw === undefined || raw === null) return "–";
  const unitAttr = str(seg.unit_attribute) ?? "unit_of_measurement";
  let unit = typeof seg.unit === "string" ? seg.unit : str(e.attributes[unitAttr]) ?? "";
  const n = numOf(raw);
  if (n === undefined) return String(raw);
  let v = n;
  if (typeof seg.unit !== "string" && /^°[CF]$/.test(unit)) { v = convertTemp(n, unit, c.tempUnit); unit = c.tempUnit; }
  const num = fmtNumber(v, c.locale, 2);
  if (seg.show_unit === false || !unit) return num;
  return /^[°%]/.test(unit) || typeof seg.unit === "string" ? `${num}${unit}` : `${num} ${unit}`;
}

type Item =
  | { k: "text"; text: string; weight?: "bold" | "regular"; color?: string }
  | { k: "icon"; name: string; color?: string }
  | { k: "badge"; text: string; bg: string; fg: string }
  | { k: "tpl"; path: string }
  | { k: "spacer" };

function describe(seg: Obj, path: string, c: Cx): Item | undefined {
  switch (seg.type) {
    case "time": return { k: "text", text: format(pat(str(seg.time_pattern) ?? "t", c.ctx), c.now, c.ctx), weight: "bold" };
    case "date": return { k: "text", text: format(str(seg.date_pattern) ?? "DDD", c.now, c.ctx) };
    case "weather": return { k: "text", text: weatherSegment(seg, c) };
    case "entity": case "badge": {
      const e = c.entityOf(str(seg.entity_id));
      if (!e) return { k: "text", text: "?" };
      const text = entityText(seg, e, c);
      if (seg.type === "entity") return { k: "text", text };
      const attr = str(seg.attribute);
      const bg = bandColour(seg.background_color, numOf(attr ? e.attributes[attr] : e.state));
      if (!bg) return { k: "text", text };
      return { k: "badge", text, bg, fg: colourOf(seg.text_color) ?? textOn(bg) };
    }
    case "icon": {
      if (str(seg.icon) && !str(seg.entity_id)) return { k: "icon", name: str(seg.icon)! };
      const e = c.entityOf(str(seg.entity_id));
      return e ? { k: "icon", name: entityIcon(e) } : { k: "icon", name: str(seg.icon) ?? "mdi:help-circle-outline" };
    }
    case "weather_icon": {
      const e = c.entityOf(str(seg.entity_id)) ?? c.weather;
      return { k: "icon", name: conditionIcon(e.state, c.night), color: conditionColor(e.state, c.night) };
    }
    case "text": return { k: "text", text: str(seg.text) ?? "" };
    case "template": return str(seg.template) ? { k: "tpl", path } : { k: "text", text: "" };
    case "spacer": return { k: "spacer" };
    default: return undefined;
  }
}

const DEFAULT_ROWS: Obj[] = [
  { segments: [{ type: "icon", icon: "mdi:thermometer" }, { type: "weather", attribute: "temperature" }, { type: "spacer" }, { type: "weather" }] },
  { font_size: "4rem", alignment: "center", segments: [{ type: "time" }] },
  { alignment: "center", segments: [{ type: "icon", icon: "mdi:calendar" }, { type: "date" }] },
];

function TemplateText({ path, size }: { path: string; size: number }) {
  const t = useTemplate(path);
  return <Text size={size} lineLimit={2}>{t.error ? "?" : t.result ?? ""}</Text>;
}

const widthOf = (it: Item, size: number): number => {
  if (it.k === "text") return it.text.length * size * 0.62; // bold digits run wider than average text
  if (it.k === "badge") return it.text.length * size * 0.62 + 14;
  if (it.k === "icon") return size * 1.2;
  if (it.k === "tpl") return size * 8;
  return 0;
};

function Row({ row, rowPath, c, avail }: { row: Obj; rowPath: string; c: Cx; avail: number }) {
  const segs = (Array.isArray(row.segments) ? row.segments : []).filter(isObj).slice(0, MAX_SEGMENTS);
  const items = segs.map((s, i) => describe(s, `${rowPath}.segments[${i}].template`, c)).filter((x): x is Item => !!x);
  if (items.length === 0) return null;
  let size = clamp(lengthOf(row.font_size, 16, c.len), 8, 96);
  const hasSpacer = items.some((i) => i.k === "spacer");
  const align = row.alignment === "center" ? "center" : row.alignment === "right" ? "right" : "left";
  // Every spacer (the row's own, or the pair that aligns it) takes at least 8 pt plus the 6 pt gap beside it.
  const spacers = hasSpacer ? items.filter((i) => i.k === "spacer").length : (align === "center" ? 2 : 1);
  const fixed = (items.length - 1) * 6 + spacers * 14;
  const need = items.reduce((a, it) => a + widthOf(it, size), 0);
  if (need + fixed > avail) size = Math.max(8, Math.floor((size * Math.max(1, avail - fixed)) / need));
  const nodes = items.map((it, i): ReactNode => {
    switch (it.k) {
      case "text": return <Text key={i} size={size} weight={it.weight} lineLimit={1} color={it.color as never}>{it.text}</Text>;
      case "icon": return <Icon key={i} name={it.name} size={clamp(Math.round(size * 1.15), 8, 64)} color={(it.color ?? "secondary") as never} />;
      case "badge": return <Text key={i} size={size} weight="semibold" lineLimit={1} color={it.fg as never} background={it.bg as never} backgroundOpacity={1} padding={Math.round(size * 0.2)} cornerRadius={Math.min(24, Math.round(size * 0.4))}>{it.text}</Text>;
      case "tpl": return <TemplateText key={i} path={it.path} size={size} />;
      default: return <Spacer key={i} />;
    }
  });
  return (
    <HStack spacing={6} align="center" fillWidth>
      {!hasSpacer && align !== "left" ? <Spacer /> : null}
      {nodes}
      {!hasSpacer && align !== "right" ? <Spacer /> : null}
    </HStack>
  );
}

function Header({ sec, c, width }: { sec: Obj; c: Cx; width: number }) {
  const rows = (Array.isArray(sec.rows) && sec.rows.length ? sec.rows : DEFAULT_ROWS).filter(isObj).slice(0, MAX_ROWS);
  const customRows = Array.isArray(sec.rows) && sec.rows.length > 0;
  const style = iconStyle(sec.weather_icon_type, iconStyle(c.cfg.weather_icon_type, "line"));
  const maxIcon = Math.round(width * 0.35);
  const iconSize = clamp(Math.round(lengthOf(sec.weather_icon_size, Math.min(maxIcon, 96), c.len)), 16, 160);
  const cond = c.weather.state;
  const iconNode = <Icon name={conditionIcon(cond, c.night)} size={clamp(iconSize, 8, 64)} color={(style === "monochrome" ? "primary" : conditionColor(cond, c.night)) as never} padding={Math.max(0, Math.round((iconSize - 64) / 2))} />;
  const avail = width - clamp(iconSize, 16, 160) - 10;
  return (
    <HStack spacing={10} align="center" fillWidth>
      {iconNode}
      <VStack spacing={2} align="leading" fillWidth>
        {rows.map((r, i) => <Row key={i} row={r} rowPath={`sections.header.rows[${i}]`} c={c} avail={avail} />)}
      </VStack>
      {customRows ? null : null}
    </HStack>
  );
}

// --- forecast ---

interface FcOpts { id: string | undefined; type: "hourly" | "daily"; count: number }
const attrValue = (it: Obj, a: string) => numOf(it[a]);

function sunTimes(sun: HassEntity): { t: number; rising: boolean }[] {
  const out: { t: number; rising: boolean }[] = [];
  const r = Date.parse(String(sun.attributes.next_rising ?? "")), s = Date.parse(String(sun.attributes.next_setting ?? ""));
  if (Number.isFinite(r)) out.push({ t: r, rising: true });
  if (Number.isFinite(s)) out.push({ t: s, rising: false });
  return out;
}

function useForecastItems(id: string | undefined, type: "hourly" | "daily", c: Cx) {
  const f = useForecast(id, type);
  const items = (f.forecast ?? []).map((x) => ({ ...(x as unknown as Obj), t: Date.parse(x.datetime) })).filter((x) => Number.isFinite(x.t)) as (Obj & { t: number })[];
  const today = dayKey(fieldsOf(c.now, c.ctx.timeZone));
  const rows = type === "hourly"
    ? items.filter((x) => x.t > c.now - 3600_000)
    : items.filter((x) => dayKey(fieldsOf(x.t, c.ctx.timeZone)) >= today);
  return { ...f, rows, today };
}

function fcMessage(c: Cx, err: HomaticError | undefined, loading: boolean, empty: boolean): string | undefined {
  if (err) return c.s.noForecast;
  if (loading) return c.s.loading;
  return empty ? c.s.noForecast : undefined;
}

function Strip({ sec, c, id, width }: { sec: Obj; c: Cx; id: string; width: number }) {
  const type = sec.forecast_type === "daily" ? "daily" : "hourly";
  const wid = str(sec.weather_entity) ?? id;
  const w = c.entityOf(wid) ?? c.weather;
  const fc = useForecastItems(wid, type, c);
  const count = clamp(Math.round(numOf(sec.count) ?? 24), 1, 48);
  const scale = clamp(lengthOf(sec.font_size, 16, c.len) / 16, 0.6, 2.5);
  const round = typeof sec.round_temperatures === "boolean" ? sec.round_temperatures : c.round;
  const f = { locale: c.locale, round };
  const style = iconStyle(sec.weather_icon_type, iconStyle(c.cfg.weather_icon_type, "line"));
  const msg = fcMessage(c, fc.error, fc.loading, fc.rows.length === 0);
  if (msg) return <Text size={12} color="secondary">{msg}</Text>;
  const hideAttr = sec.hide_attribute === true;
  const attrCfg = str(sec.attribute);
  const attr = attrCfg ?? "precipitation_probability";
  const isDefault = !attrCfg;
  if (!hideAttr && !isDefault && !fc.rows.some((x) => attrValue(x, attr) !== undefined)) return <Text size={12} color="secondary">{c.s.noAttribute(attr)}</Text>;
  const attrIcon = str(sec.attribute_icon) ?? (isDefault ? "mdi:water" : undefined);
  const attrColor = colourOf(sec.attribute_color) ?? (isDefault ? "#3988EF" : style === "monochrome" ? "primary" : "accent");
  const tempUnit = c.tempUnit, srcUnit = str(w.attributes.temperature_unit);
  const pattern = pat(str(sec.time_pattern) ?? "t", c.ctx);

  interface Column { key: string; label: string; icon: string; iconColor: string; top: string; low?: string; attr?: string; arrow?: boolean }
  const cols: Column[] = [];
  const attrText = (it: Obj): string | undefined => {
    if (hideAttr) return undefined;
    const v = attrValue(it, attr);
    if (v === undefined) return undefined;
    if (isDefault || attr === "precipitation" || attr === "precipitation_probability") {
      if (v === 0 && (attr === "precipitation" || attr === "precipitation_probability")) return undefined;
      const val = attr === "precipitation_probability" ? Math.round(v / 10) * 10 : v;
      const unit = str(sec.attribute_unit) ?? weatherUnit(attr, w.attributes, tempUnit) ?? "";
      return `${fmtNumber(val, c.locale, 2)}${unit}`;
    }
    const unit = typeof sec.attribute_unit === "string" ? sec.attribute_unit : weatherUnit(attr, w.attributes, tempUnit) ?? "";
    return `${fmtNumber(convertAttr(attr, v, w.attributes, tempUnit), c.locale, 2)}${unit}`;
  };
  const colour = (cond: unknown, night: boolean) => (style === "monochrome" ? "primary" : conditionColor(str(cond), night));
  const tempOf = (v: unknown) => { const n = numOf(v); return n === undefined ? "–" : `${tempText(n, srcUnit, tempUnit, f)}°`; };

  if (type === "daily") {
    fc.rows.slice(0, count).forEach((it, i) => {
      const isToday = dayKey(fieldsOf(it.t, c.ctx.timeZone)) === fc.today;
      const label = isToday && i === 0 ? c.s.today : format("EEE", it.t, c.ctx);
      cols.push({ key: String(it.t), label, icon: conditionIcon(str(it.condition)), iconColor: colour(it.condition, false), top: tempOf(it.temperature), low: numOf(it.templow) !== undefined ? tempOf(it.templow) : undefined, attr: attrText(it) });
    });
  } else {
    const first = [...fc.rows].reverse().find((x) => x.t <= c.now) ?? fc.rows[0]!;
    const list = [first, ...fc.rows.filter((x) => x.t > first.t)];
    type E = { t: number; it?: Obj; sun?: boolean; rising?: boolean };
    let merged: E[] = list.map((it) => ({ t: it.t, it }));
    if (sec.hide_sunrise_sunset !== true) {
      const end = list[list.length - 1]!.t;
      merged = [...merged, ...sunTimes(c.sun).filter((s) => s.t > c.now && s.t < end).map((s) => ({ t: s.t, sun: true, rising: s.rising }))].sort((a, b) => a.t - b.t);
    }
    merged.slice(0, count).forEach((e, i) => {
      if (e.sun) { cols.push({ key: `sun${e.t}`, label: format(pattern, e.t, c.ctx), icon: e.rising ? "mdi:weather-sunset-up" : "mdi:weather-sunset-down", iconColor: "#f5a623", top: "", arrow: true }); return; }
      const it = e.it!;
      const night = isNightAt(c, it.t);
      let top = tempOf(it.temperature);
      if (i === 0 && c.extraTemp !== undefined) top = `${tempText(c.extraTemp, c.extraUnit, tempUnit, f)}°`;
      cols.push({ key: String(it.t), label: i === 0 ? c.s.now : format(pattern, it.t, c.ctx), icon: conditionIcon(str(it.condition), night), iconColor: colour(it.condition, night), top, attr: attrText(it) });
    });
  }
  const small = Math.round(12 * scale);
  const attrLen = Math.max(0, ...cols.map((x) => (x.attr ?? "").length));
  const colW = Math.round(clamp(Math.max(52 * scale, attrLen * small * 0.6 + (attrIcon ? small + 4 : 4)), 40, 140));
  const big = Math.round(15 * scale), ic = clamp(Math.round(26 * scale), 8, 64);
  const body = (
    <HStack spacing={4} align="top">
      {cols.map((col) => (
        <VStack key={col.key} spacing={3} align="center" width={colW}>
          <Text size={small} color="secondary" lineLimit={1} alignment="center">{col.label}</Text>
          <Icon name={col.icon} size={ic} color={col.iconColor as never} />
          {col.arrow ? <Text size={big} lineLimit={1}>{" "}</Text> : <Text size={big} weight="semibold" lineLimit={1}>{col.top}</Text>}
          {type === "daily" ? <Text size={small} color="secondary" lineLimit={1}>{col.low ?? " "}</Text> : null}
          {hideAttr ? null : (
            <HStack spacing={1} align="center">
              {attrIcon && col.attr ? <Icon name={attrIcon} size={clamp(Math.round(small), 8, 64)} color={attrColor as never} /> : null}
              <Text size={small} color={attrColor as never} lineLimit={1}>{col.attr ?? " "}</Text>
            </HStack>
          )}
        </VStack>
      ))}
    </HStack>
  );
  const total = cols.length * (colW + 4);
  return total > width ? <ScrollView axis="horizontal">{body}</ScrollView> : body;
}

function isNightAt(c: Cx, t: number): boolean {
  const r = Date.parse(String(c.sun.attributes.next_rising ?? "")), s = Date.parse(String(c.sun.attributes.next_setting ?? ""));
  if (!Number.isFinite(r) || !Number.isFinite(s)) return false;
  // Next rising before next setting: it is night now, and again after each setting.
  const nightNow = r < s;
  if (t < Math.min(r, s)) return nightNow;
  if (t < Math.max(r, s)) return !nightNow;
  return nightNow;
}

function List({ sec, c, id, width }: { sec: Obj; c: Cx; id: string; width: number }) {
  const type = sec.forecast_type === "hourly" ? "hourly" : "daily";
  const wid = str(sec.weather_entity) ?? id;
  const w = c.entityOf(wid) ?? c.weather;
  const fc = useForecastItems(wid, type, c);
  const count = clamp(Math.round(numOf(sec.count) ?? 5), 1, 24);
  const attr = str(sec.attribute) ?? "temperature";
  const isTemp = attr === "temperature";
  const round = typeof sec.round_temperatures === "boolean" ? sec.round_temperatures : c.round;
  const style = iconStyle(sec.weather_icon_type, iconStyle(c.cfg.weather_icon_type, "line"));
  const msg = fcMessage(c, fc.error, fc.loading, fc.rows.length === 0);
  if (msg) return <Text size={12} color="secondary">{msg}</Text>;
  const rowsAll = type === "hourly" ? (() => { const first = [...fc.rows].reverse().find((x) => x.t <= c.now) ?? fc.rows[0]!; return [first, ...fc.rows.filter((x) => x.t > first.t)]; })() : fc.rows;
  const rows = rowsAll.slice(0, count);
  if (!isTemp && !rows.some((x) => attrValue(x, attr) !== undefined)) return <Text size={12} color="secondary">{c.s.noAttribute(attr)}</Text>;
  const scale = clamp(lengthOf(sec.font_size, 16, c.len) / 16, 0.6, 2.5);
  const rowH = clamp(Math.round(lengthOf(sec.row_height, 28, c.len)), 16, 80);
  const iconPx = clamp(Math.max(rowH * 0.8, 20 * scale), 12, 64);
  const th = clamp(Math.round(sec.bar_thickness === undefined ? rowH * 0.6 : typeof sec.bar_thickness === "string" && sec.bar_thickness.trim().endsWith("%") ? (rowH * (numOf(sec.bar_thickness.replace("%", "")) ?? 60)) / 100 : lengthOf(sec.bar_thickness, rowH * 0.6, c.len)), 3, 24);
  const stops: Stop[] = stopsOf(sec.gradient);
  const tempUnit = c.tempUnit, srcUnit = str(w.attributes.temperature_unit);
  // A narrow card (a 2-column phone grid is ~150 pt inside) packs the columns tighter so the high value still fits.
  const narrow = width < 240, gap = narrow ? 4 : 10;
  const fnt = Math.round(14 * scale);
  let labW = Math.round((type === "hourly" ? 46 : 40) * scale);
  let valW = Math.round((narrow ? 26 : 34) * scale);
  const hasUnit = typeof sec.attribute_unit === "string";
  const unitFor = () => (hasUnit ? String(sec.attribute_unit) : isTemp ? tempUnit : weatherUnit(attr, w.attributes, tempUnit) ?? "");
  const dispTemp = (v: number) => convertTemp(v, srcUnit, tempUnit);
  const valText = (v: number) => (isTemp ? `${fmtNumber(round ? Math.round(v) : v, c.locale, round ? 0 : 1)}°` : `${fmtNumber(v, c.locale, 1)}${unitFor()}`);

  interface R { key: string; label: string; icon: string; iconColor: string; lo: number; hi: number; lowText?: string; highText?: string; dot?: number }
  const data: R[] = [];
  let prev: number | undefined = c.extraTemp !== undefined ? dispTempFrom(c.extraTemp, c.extraUnit, tempUnit) : undefined;
  rows.forEach((it, i) => {
    const label = type === "hourly" ? (i === 0 ? c.s.now : format(pat(str(sec.time_pattern) ?? "t", c.ctx), it.t, c.ctx)) : (i === 0 && dayKey(fieldsOf(it.t, c.ctx.timeZone)) === fc.today ? c.s.today : format("EEE", it.t, c.ctx));
    const night = type === "hourly" ? isNightAt(c, it.t) : false;
    const base = { key: String(it.t), label, icon: conditionIcon(str(it.condition), night), iconColor: style === "monochrome" ? "primary" : conditionColor(str(it.condition), night) };
    if (!isTemp) {
      const v = attrValue(it, attr);
      if (v === undefined) { data.push({ ...base, lo: 0, hi: 0, highText: "–" }); return; }
      data.push({ ...base, lo: Math.min(0, v), hi: Math.max(0, v), highText: valText(v) });
      return;
    }
    const t = numOf(it.temperature);
    const hiRaw = t === undefined ? undefined : dispTemp(t);
    if (type === "daily") {
      const lowRaw = numOf(it.templow) !== undefined ? dispTemp(numOf(it.templow)!) : hiRaw;
      if (hiRaw === undefined) { data.push({ ...base, lo: 0, hi: 0, highText: "–", lowText: "–" }); return; }
      const nowT = c.extraTemp !== undefined ? dispTempFrom(c.extraTemp, c.extraUnit, tempUnit) : numOf(w.attributes.temperature) !== undefined ? dispTemp(numOf(w.attributes.temperature)!) : undefined;
      data.push({ ...base, lo: lowRaw ?? hiRaw, hi: hiRaw, lowText: valText(lowRaw ?? hiRaw), highText: valText(hiRaw), dot: i === 0 && sec.hide_current_temp_indicator !== true ? nowT : undefined });
    } else {
      if (hiRaw === undefined) { data.push({ ...base, lo: 0, hi: 0, highText: "–", lowText: "–" }); return; }
      const start = i === 0 ? (c.extraTemp !== undefined ? prev ?? hiRaw : numOf(w.attributes.temperature) !== undefined ? dispTemp(numOf(w.attributes.temperature)!) : hiRaw) : prev ?? hiRaw;
      data.push({ ...base, lo: Math.min(start, hiRaw), hi: Math.max(start, hiRaw), lowText: valText(start), highText: valText(hiRaw), dot: i === 0 && sec.hide_current_temp_indicator !== true ? start : undefined });
      prev = hiRaw;
    }
  });
  if (narrow) labW = Math.min(labW, Math.ceil(Math.max(...data.map((d) => d.label.length)) * fnt * 0.62) + 4);
  valW = Math.max(valW, Math.ceil(Math.max(...data.flatMap((d) => [d.lowText?.length ?? 0, d.highText?.length ?? 0])) * fnt * 0.68) + 6);
  const barW = Math.max(narrow ? 12 : 30, width - labW - iconPx - valW * (isTemp ? 2 : 1) - gap * (isTemp ? 4 : 3) - 4);
  const axisLo = Math.min(...data.map((d) => d.lo), isTemp ? Infinity : 0), axisHi = Math.max(...data.map((d) => d.hi), isTemp ? -Infinity : 0);
  const span = axisHi - axisLo || 1;
  const px = (v: number) => ((v - axisLo) / span) * barW;
  const colourFor = (v: number) => (isTemp ? gradientAt(stops, convertTemp(v, tempUnit, "°C")) : sec.gradient !== undefined ? gradientAt(stopsOf(sec.gradient, DEFAULT_GRADIENT), v) : (style === "monochrome" ? "#9e9e9e" : "#4a90d9"));
  return (
    <VStack spacing={2} fillWidth>
      {data.map((d) => {
        const left = Math.round(px(d.lo)), right = Math.max(left + th, Math.round(px(d.hi)));
        const w2 = Math.min(barW, right) - left;
        const n = clamp(Math.ceil(w2 / 6), 1, 14);
        const bw = Math.max(1, w2 - th);
        const blocks = Array.from({ length: n }, (_, i) => d.lo + ((i + 0.5) / n) * (d.hi - d.lo));
        return (
          <HStack key={d.key} spacing={gap} align="center" fillWidth>
            <Text size={fnt} width={labW} lineLimit={1}>{d.label}</Text>
            <Icon name={d.icon} size={clamp(Math.round(iconPx), 8, 64)} color={d.iconColor as never} />
            {isTemp ? <Text size={fnt} color="secondary" width={valW} alignment="trailing" lineLimit={1}>{d.lowText ?? ""}</Text> : null}
            <ZStack align="leading" width={barW} height={th}>
              <VStack width={barW} height={th} cornerRadius={th / 2} background="secondary" backgroundOpacity={0.2} />
              {d.hi > d.lo || isTemp ? (
                <>
                  <VStack width={th} height={th} cornerRadius={th / 2} background={colourFor(d.lo) as never} backgroundOpacity={1} offsetX={left} />
                  <HStack spacing={0} offsetX={left + th / 2}>
                    {blocks.map((v, i) => <VStack key={i} width={bw / n} height={th} background={colourFor(v) as never} backgroundOpacity={1} />)}
                  </HStack>
                  <VStack width={th} height={th} cornerRadius={th / 2} background={colourFor(d.hi) as never} backgroundOpacity={1} offsetX={left + w2 - th} />
                </>
              ) : null}
              {d.dot !== undefined ? <VStack width={Math.max(4, th - 2)} height={Math.max(4, th - 2)} cornerRadius={th} background="primary" backgroundOpacity={1} borderColor="secondary" borderWidth={1} offsetX={clamp(Math.round(px(d.dot)) - th / 2, 0, barW - th)} /> : null}
            </ZStack>
            <Text size={fnt} weight="semibold" width={valW} lineLimit={1}>{d.highText ?? ""}</Text>
          </HStack>
        );
      })}
    </VStack>
  );
}
const dispTempFrom = (v: number, from: string | undefined, to: string) => convertTemp(v, from, to);

export default function ClockWeatherCard() {
  const cfg = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);
  const id = str(cfg.entity);
  const weather = useEntity(id);
  const sunId = str(cfg.sun_entity) ?? "sun.sun";
  const sun = useEntity(sunId);
  const extraId = isObj(cfg.additional_sensors) ? str(cfg.additional_sensors.temperature) : undefined;
  const extra = useEntity(extraId);
  const sections = isObj(cfg.sections) ? cfg.sections : {};
  const header = isObj(sections.header) ? sections.header : {};
  const strip = isObj(sections.forecast_strip) ? sections.forecast_strip : {};
  const list = isObj(sections.forecast_list) ? sections.forecast_list : {};
  // Entities named in segments: read through one hook per id would break the rules of hooks, so look at the ones the card needs.
  const segIds = Array.from(new Set((Array.isArray(header.rows) ? header.rows : []).flatMap((r) => (isObj(r) && Array.isArray(r.segments) ? r.segments : []).map((x) => (isObj(x) ? str(x.entity_id) : undefined)).filter((x): x is string => !!x)))).slice(0, 12);
  const stripId = str(strip.weather_entity), listId = str(list.weather_entity);
  const segEntities = useEntitiesById([...segIds, ...(stripId ? [stripId] : []), ...(listId ? [listId] : [])]);

  const own = str(cfg.locale);
  const locale = own ?? language;
  const zone = str(cfg.time_zone);
  const ctx: Ctx = { locale, timeZone: zone, ...(own ? {} : { hour12: !uses24h }) };
  const sec = (v: unknown) => (isObj(v) ? v : {});
  const hasSeconds = JSON.stringify(header.rows ?? "").match(/"time_pattern":"[^"]*(?<!')s/) !== null;
  const now = useNow(hasSeconds ? 1000 : 60_000);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (isGone(weather.state) && Object.keys(weather.attributes).length === 0) return <Text color="error">{s.notWeather(id)}</Text>;
  try { new Intl.DateTimeFormat(locale, { timeZone: zone }); } catch { return <Text color="error">{s.noEntity}</Text>; }

  const tempUnit = tempUnitOf(cfg.temperature_unit, weather.attributes);
  const extraN = numOf(extra.state);
  const extraUnit = str(extra.attributes.unit_of_measurement);
  const byId = new Map<string, HassEntity>(segEntities.map((e) => [e.entity_id, e]));
  byId.set(id, weather); byId.set(sunId, sun);
  const c: Cx = {
    s, locale, ctx, now, len: { width: layout.width, viewportWidth: layout.viewportWidth, viewportHeight: layout.viewportHeight }, cfg, tempUnit, round: cfg.round_temperatures !== false,
    weather, sun, entityOf: (x) => (x ? byId.get(x) : undefined), night: isNight(sun),
    extraTemp: extraId && extraN !== undefined && /°[CF]/.test(extraUnit ?? "") ? extraN : undefined, extraUnit,
  };
  const width = Math.max(120, layout.width);
  const onTap = () => {
    setFailed(null);
    const a = isObj(cfg.tap_action) ? cfg.tap_action : { action: "more-info" };
    if (a.action === "none") return;
    if (a.action === "url") { setFailed(s.noLink); return; }
    void run(a as never, id).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const clickable = !(isObj(cfg.tap_action) && cfg.tap_action.action === "none");
  const body = (
    <VStack spacing={10} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline">{str(cfg.title)}</Text> : null}
      {header.hide === true ? null : <Header sec={header} c={c} width={width} />}
      {strip.hide === true ? null : <Strip sec={strip} c={c} id={id} width={width} />}
      {list.hide === true ? null : <List sec={list} c={c} id={id} width={width} />}
      {failed ? <Text color="error" size={12}>{failed}</Text> : null}
    </VStack>
  );
  return clickable ? <Pressable onPress={onTap} accessibilityLabel={conditionLabel(weather.state, locale)}>{body}</Pressable> : body;
}

import { useEntities } from "@homatic/sdk";
function useEntitiesById(ids: string[]): HassEntity[] {
  const all = useEntities();
  const want = new Set(ids);
  return all.filter((e) => want.has(e.entity_id));
}
export type { ForecastItem, FcOpts };
