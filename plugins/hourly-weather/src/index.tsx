import { useState } from "react";
import { HStack, Icon, Path, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntity, useForecast, useLayout, useLocale, useNow, useTemplate, type HomaticError } from "@homatic/sdk";
import { fieldsOf, format, type Ctx } from "./format.ts";
import { barbPath, combinedProbability, dayNight, iconOf, knotsOf, lookOf, spansOf, type Seg } from "./model.ts";
import { strings } from "./strings.ts";
import { clamp, compassPoint, conditionLabel, convertTemp, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
type FcType = "hourly" | "daily" | "twice_daily";

/** A numeric option that may be a template (rendered by Home Assistant). */
function useOption(cfg: Obj, key: string, fallback: number): number | undefined {
  const raw = cfg[key];
  const t = useTemplate(isTemplate(raw) ? key : undefined);
  if (isTemplate(raw)) { const n = numOf(t.result?.trim()); return n === undefined ? (t.loading ? undefined : fallback) : n; }
  return numOf(raw) ?? fallback;
}

export default function HourlyWeather() {
  const cfg = useConfig<Obj>();
  const { language: appLang, uses24h } = useLocale();
  const language = str(cfg.language) ?? appLang;
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const now = useNow(60_000);
  const [failed, setFailed] = useState<string | null>(null);
  const id = str(cfg.entity);
  const weather = useEntity(id);
  const home = useEntity("zone.home");

  const nameRaw = cfg.name;
  const nameTpl = useTemplate(isTemplate(nameRaw) ? "name" : undefined);
  const segCount = useOption(cfg, "num_segments", numOf(cfg.num_hours) ?? 12);
  const offsetN = useOption(cfg, "offset", 0);
  const spacingN = useOption(cfg, "label_spacing", 2);

  // The forecast type: the option, else the finest one the entity supports.
  const features = numOf(weather.attributes.supported_features) ?? 0;
  const wanted: FcType | undefined = cfg.forecast_type === "hourly" ? "hourly" : cfg.forecast_type === "daily" ? "daily" : cfg.forecast_type === "twice-daily" || cfg.forecast_type === "twice_daily" ? "twice_daily" : undefined;
  const type: FcType = wanted ?? (features & 2 ? "hourly" : features & 4 ? "twice_daily" : features & 1 ? "daily" : "hourly");
  const fc = useForecast(id, type);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (Object.keys(weather.attributes).length === 0) return <Text color="error">{s.notAvailable(id)}</Text>;

  const ctx: Ctx = { locale: language, timeZone: undefined, hour12: !uses24h };
  const lat = numOf(home.attributes.latitude), lon = numOf(home.attributes.longitude);
  const loc = lat !== undefined && lon !== undefined ? { lat, lon } : undefined;
  const tempUnit = str(weather.attributes.temperature_unit) ?? "°C";
  const windUnit = str(weather.attributes.wind_speed_unit) ?? "km/h";
  const precUnit = str(weather.attributes.precipitation_unit) ?? "mm";
  const round = cfg.round_temperatures === true;

  const name = nameRaw === null ? "" : isTemplate(nameRaw) ? nameTpl.result?.trim() ?? "" : typeof nameRaw === "string" ? nameRaw : s.name;
  const nSeg = clamp(Math.round(segCount ?? 12), 1, 48);
  const offset = clamp(Math.round(offsetN ?? 0), 0, 400);
  const spacing = clamp(Math.round(spacingN ?? 2), 1, 24);

  // Segments: the forecast from the current interval on, optionally led by the current weather.
  const items = (fc.forecast ?? []).map((x) => ({ ...(x as unknown as Obj), t: Date.parse(x.datetime) })).filter((x) => Number.isFinite(x.t)) as (Obj & { t: number })[];
  const stepMs = items.length > 1 ? items[1]!.t - items[0]!.t : 3600_000;
  const started = [...items].reverse().find((x) => x.t <= now);
  const future = items.filter((x) => x.t + stepMs > now && (cfg.show_current === true ? x.t > now : true));
  const segOf = (x: Obj & { t: number }): Seg => ({
    t: x.t, condition: dayNight(str(x.condition), loc, x.t + stepMs / 2), temperature: numOf(x.temperature), precipitation: numOf(x.precipitation), probability: numOf(x.precipitation_probability), wind_speed: numOf(x.wind_speed), wind_bearing: numOf(x.wind_bearing),
  });
  let segs: Seg[] = future.map(segOf);
  const curTemp = numOf(weather.attributes.temperature);
  if (cfg.show_current === true && !isGone(weather.state) && curTemp !== undefined) {
    segs = [{
      t: now, condition: dayNight(weather.state, loc, now), temperature: curTemp, now: true,
      precipitation: numOf(weather.attributes.precipitation) ?? (started ? numOf(started.precipitation) : undefined), probability: numOf(weather.attributes.precipitation_probability) ?? (started ? numOf(started.precipitation_probability) : undefined),
      wind_speed: numOf(weather.attributes.wind_speed), wind_bearing: numOf(weather.attributes.wind_bearing),
    }, ...segs];
  }
  segs = segs.slice(offset, offset + nSeg);
  if (fc.error || (!fc.loading && segs.length === 0)) return <Text size={12} color="secondary">{s.noForecast}</Text>;
  if (segs.length === 0) return <Text size={12} color="secondary">{s.loading}</Text>;

  const W = Math.max(100, width - 16);
  const n = segs.length;
  const segW = W / n;
  const MIN_LABEL = 40;
  const sp = cfg.auto_label_spacing === true ? Math.max(spacing, Math.ceil(MIN_LABEL / segW)) : spacing;
  const cells = Array.from({ length: Math.ceil(n / sp) }, (_, i) => segs.slice(i * sp, Math.min(n, (i + 1) * sp)));
  const cellW = (c: Seg[]) => (c.length * W) / n;

  const spans = spansOf(segs);
  const fill = cfg.icon_fill === "full" ? 1 : numOf(cfg.icon_fill) !== undefined && numOf(cfg.icon_fill)! >= 1 ? Math.round(numOf(cfg.icon_fill)!) : 0; // 0 = single
  const useIcons = cfg.icons === true;
  const barH = 30;

  const bar = cfg.hide_bar === true ? null : (
    <HStack spacing={0}>
      {spans.map((sp2, i) => {
        const look = lookOf(sp2.condition, cfg.colors);
        const w = ((sp2.to - sp2.from) * W) / n;
        const icon = iconOf(sp2.condition, cfg.icon_map);
        const icons: number[] = [];
        if (useIcons) {
          if (fill === 0) icons.push(sp2.from + Math.floor((sp2.to - sp2.from - 1) / 2));
          else for (let k = sp2.from; k < sp2.to; k += fill) icons.push(k);
          if (fill === 0 || icons.length === 0) { /* one per span */ }
        }
        const label = conditionLabel(sp2.condition === "night-partly-cloudy" ? "partlycloudy" : sp2.condition === "clear-night" ? "clear-night" : sp2.condition, language);
        const first = i === 0, last = i === spans.length - 1;
        const needIcon = segW >= 22;
        return (
          <HStack key={i} spacing={0} align="center" width={Math.round(w * 100) / 100} height={barH} background={look.background as never} backgroundOpacity={1} cornerRadius={first || last ? 6 : 0}>
            {useIcons ? (
              needIcon || fill === 0 ? (
                Array.from({ length: sp2.to - sp2.from }, (_, k) => (
                  <ZStack key={k} align="center" width={Math.round(segW * 100) / 100} height={barH}>
                    {icons.includes(sp2.from + k) ? <Icon name={icon} size={clamp(Math.round(Math.min(segW - 6, 20)), 8, 24)} color={look.foreground as never} /> : <Text size={8}>{" "}</Text>}
                  </ZStack>
                ))
              ) : null
            ) : w > label.length * 5.5 + 6 ? <Text size={11} color={look.foreground as never} lineLimit={1} alignment="center" width={Math.round(w)}>{label}</Text> : null}
          </HStack>
        );
      })}
    </HStack>
  );

  // Label rows.
  const hourText = (t: number) => {
    const p = cfg.hide_minutes === true ? (ctx.hour12 === false ? "HH" : "h a") : ctx.hour12 === false ? "HH:mm" : "h:mm a";
    return format(p, t, ctx);
  };
  const fit = (w: number, text: string, max = 12) => clamp(Math.floor(w / (Math.max(text.length, 1) * 0.58)), 8, max);
  const row = (key: string, texts: (string | undefined)[], color: string = "primary") => {
    if (texts.every((t) => t === undefined)) return null;
    return (
      <HStack key={key} spacing={0}>
        {cells.map((c, i) => <Text key={i} size={fit(cellW(c), texts[i] ?? "", 12)} color={color as never} lineLimit={1} alignment="center" width={Math.round(cellW(c))}>{texts[i] ?? " "}</Text>)}
      </HStack>
    );
  };
  const tmp = (v: number | undefined) => (v === undefined ? undefined : `${fmtNumber(round ? Math.round(convertTemp(v, tempUnit, tempUnit)) : v, language, round ? 0 : 1)}°`);
  const showWind = cfg.show_wind;
  const barb = typeof showWind === "string" && showWind.startsWith("barb");
  const wantSpeed = showWind === true || showWind === "speed" || showWind === "barb-and-speed" || showWind === "barb-speed-and-direction";
  const wantDir = showWind === true || showWind === "direction" || showWind === "barb-and-direction" || showWind === "barb-speed-and-direction";
  const showDate = cfg.show_date === "all" || cfg.show_date === "boundary" ? cfg.show_date : false;
  let lastDay = fieldsOf(segs[0]!.t, ctx.timeZone).d;
  const dates = cells.map((c, i) => {
    const dayNow = c.map((x) => fieldsOf(x.t, ctx.timeZone).d);
    const newDay = dayNow.findIndex((d) => d !== lastDay);
    const boundary = i === 0 || newDay >= 0;
    const shown = newDay >= 0 && i > 0 ? c[newDay]! : c[0]!;
    lastDay = dayNow[dayNow.length - 1]!;
    return showDate === "all" || (showDate === "boundary" && boundary) ? format("d MMM", shown.t, ctx) : undefined;
  });
  const rows = [
    showDate ? row("date", dates, "secondary") : null,
    cfg.hide_hours === true ? null : row("hours", cells.map((c) => (c[0]!.now ? s.now : hourText(c[0]!.t))), "secondary"),
    cfg.hide_temperatures === true ? null : row("temps", cells.map((c) => tmp(c[0]!.temperature))),
    barb ? (
      <HStack key="barb" spacing={0}>
        {cells.map((c, i) => {
          const sp3 = c[0]!.wind_speed, br = c[0]!.wind_bearing;
          return <VStack key={i} width={Math.round(cellW(c))} align="center">{sp3 !== undefined && br !== undefined ? <Path d={barbPath(br, knotsOf(sp3, windUnit))} viewBox="0 0 24 24" stroke="primary" strokeWidth={1.4} lineCap="round" lineJoin="round" width={22} height={22} /> : <Text size={10}>{" "}</Text>}</VStack>;
        })}
      </HStack>
    ) : null,
    wantSpeed ? row("speed", cells.map((c) => (c[0]!.wind_speed === undefined ? undefined : `${fmtNumber(c[0]!.wind_speed, language, 0)} ${windUnit}`)), "secondary") : null,
    wantDir ? row("dir", cells.map((c) => (c[0]!.wind_bearing === undefined ? undefined : compassPoint(c[0]!.wind_bearing, language))), "secondary") : null,
    cfg.show_precipitation_amounts === true ? row("amount", cells.map((c) => { const v = c.map((x) => x.precipitation).filter((x): x is number => x !== undefined); return v.length ? `${fmtNumber(v.reduce((a, b) => a + b, 0), language, 1)} ${precUnit}` : undefined; }), "accent") : null,
    cfg.show_precipitation_probability === true ? row("prob", cells.map((c) => { const p = combinedProbability(c.map((x) => x.probability)); return p === undefined ? undefined : `${p}%`; }), "accent") : null,
  ];

  const act = (a: unknown) => () => {
    setFailed(null);
    const cfgA = isObj(a) ? a : { action: "more-info" };
    if (cfgA.action === "none") return;
    if (cfgA.action === "url") { setFailed(s.noLink); return; }
    void run(cfgA as never, id).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const act2 = (a: unknown) => (isObj(a) && a.action !== "none" ? act(a) : undefined);
  const tap = isObj(cfg.tap_action) ? cfg.tap_action : { action: "more-info" };

  return (
    <Pressable onPress={tap.action === "none" ? undefined : act(tap)} onLongPress={act2(cfg.hold_action)} onDoubleTap={act2(cfg.double_tap_action)}>
      <VStack spacing={6} align="leading" fillWidth>
        {name ? <Text style="headline" lineLimit={1}>{name}</Text> : null}
        {bar}
        {rows}
        {failed ? <Text size={12} color="error">{failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}

