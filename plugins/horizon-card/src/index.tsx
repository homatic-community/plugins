import { HStack, Icon, Path, Spacer, Text, VStack, ZStack, polylinePath, useConfig, useEntity, useLayout, useLocale, useNow } from "@homatic/sdk";
import { elongation, moonEvents, moonSky, phaseIndex, solarNoon, sunDay, sunSky, norm360 } from "./astro.ts";
import { format, type Ctx } from "./format.ts";
import { strings } from "./strings.ts";
import { clamp, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

const DAY = 86_400_000;
const FIELD_KEYS = ["sunrise", "sunset", "dawn", "noon", "dusk", "azimuth", "sun_azimuth", "moon_azimuth", "elevation", "sun_elevation", "moon_elevation", "moonrise", "moonset", "moon_phase"] as const;

/** The visible fields: `false` hides all; an object overrides the defaults, with `azimuth` / `elevation` as the fallback of their sun and moon variants. */
export function visibleFields(raw: unknown): Record<(typeof FIELD_KEYS)[number], boolean> {
  const d = { sunrise: true, sunset: true, dawn: true, noon: true, dusk: true, azimuth: false, elevation: false, moonrise: false, moonset: false, moon_phase: false } as Record<string, boolean>;
  if (raw === false) return Object.fromEntries(FIELD_KEYS.map((k) => [k, false])) as never;
  const o = isObj(raw) ? raw : {};
  const b = (k: string, fallback: boolean) => (typeof o[k] === "boolean" ? (o[k] as boolean) : fallback);
  const az = b("azimuth", d.azimuth!), el = b("elevation", d.elevation!);
  return {
    sunrise: b("sunrise", true), sunset: b("sunset", true), dawn: b("dawn", true), noon: b("noon", true), dusk: b("dusk", true), azimuth: az, elevation: el,
    sun_azimuth: b("sun_azimuth", az), moon_azimuth: b("moon_azimuth", az), sun_elevation: b("sun_elevation", el), moon_elevation: b("moon_elevation", el),
    moonrise: b("moonrise", false), moonset: b("moonset", false), moon_phase: b("moon_phase", false),
  };
}

/** The lit part of the moon disc as a polygon, rotated by `rotation` degrees, in a box of `size` with the disc centred. */
export function moonDisc(elong: number, size: number, rotation: number): string {
  const r = size / 2 - 0.5, c = size / 2;
  const waxing = elong < 180;
  const k = Math.cos((elong * Math.PI) / 180);
  const rot = (rotation * Math.PI) / 180;
  const pt = (x: number, y: number): [number, number] => {
    const sx = waxing ? x : -x;
    return [c + sx * Math.cos(rot) - y * Math.sin(rot), c + sx * Math.sin(rot) + y * Math.cos(rot)];
  };
  const pts: [number, number][] = [];
  const N = 20;
  for (let i = 0; i <= N; i++) { const th = (i / N) * Math.PI; pts.push(pt(r * Math.sin(th), -r * Math.cos(th))); }
  for (let i = N; i >= 0; i--) { const th = (i / N) * Math.PI; pts.push(pt(r * k * Math.sin(th), -r * Math.cos(th))); }
  return polylinePath(pts.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as [number, number]), { close: true });
}
const circleD = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`;

function MoonIcon({ elong, size, rotation }: { elong: number; size: number; rotation: number }) {
  return (
    <ZStack width={size} height={size}>
      <Path d={circleD(size / 2, size / 2, size / 2 - 0.5)} viewBox={`0 0 ${size} ${size}`} fill="secondary" width={size} height={size} opacity={0.35} />
      <Path d={moonDisc(elong, size, rotation)} viewBox={`0 0 ${size} ${size}`} fill="#e8e4d0" width={size} height={size} />
    </ZStack>
  );
}

export default function HorizonCard() {
  const cfg = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const layout = useLayout();
  const lang = str(cfg.language) ?? language;
  const s = strings(lang);
  const refresh = numOf(cfg.refresh_period) ?? 20;
  const live = useNow(Math.max(1, refresh) * 1000);
  const forced = typeof cfg.now === "string" || typeof cfg.now === "number" ? Date.parse(String(cfg.now)) : NaN;
  const now = Number.isFinite(forced) ? forced : refresh === 0 ? Math.floor(live / 60_000) * 60_000 : live;
  const home = useEntity("zone.home");

  const lat = numOf(cfg.latitude) ?? numOf(home.attributes.latitude);
  const lon = numOf(cfg.longitude) ?? numOf(home.attributes.longitude);
  if (lat === undefined || lon === undefined) return <Text color="error">{s.noLocation}</Text>;
  const zone = str(cfg.time_zone);
  if (zone) { try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { return <Text color="error">{s.badZone(zone)}</Text>; } }
  const h24 = cfg.time_format === "12" ? false : cfg.time_format === "24" ? true : uses24h;
  const ctx: Ctx = { locale: lang, timeZone: zone, hour12: !h24 };
  const numLocale = cfg.number_format === "comma_decimal" ? "en" : cfg.number_format === "decimal_comma" ? "de" : lang;
  const time = (t: number | undefined) => (t === undefined ? s.none : format(h24 ? "HH:mm" : "h:mm a", t, ctx));
  const deg = (v: number) => `${fmtNumber(v, numLocale, 1, 1)}°`;

  const flip = typeof cfg.southern_flip === "boolean" ? cfg.southern_flip && lat < 0 : lat < 0;
  const noon = solarNoon(now, lat, lon);
  const start = noon - DAY / 2;
  const day = sunDay(noon, lat, lon);
  const moonDay = moonEvents(start, start + DAY, lat, lon);
  const sunNow = sunSky(now, lat, lon), moonNow = moonSky(now, lat, lon);
  const elong = elongation(now);
  const rotation = numOf(cfg.moon_phase_rotation) ?? Math.round((lat >= 0 ? -1 : 1) * (90 - Math.abs(lat)));
  const fields = visibleFields(cfg.fields);
  const showSun = cfg.sun !== false, showMoon = cfg.moon !== false, showGraph = cfg.graph !== false, showLines = cfg.sunrise_sunset_lines !== false;

  // --- graph ---
  const W = Math.max(120, Math.round(layout.width)), H = 116;
  const fx = (x: number) => (flip ? W - x : x);
  const xOf = (t: number) => fx(((t - start) / DAY) * W);
  const N = 96;
  const track = Array.from({ length: N + 1 }, (_, i) => { const t = start + (i / N) * DAY; return { t, alt: sunSky(t, lat, lon).alt }; });
  const maxE = Math.max(5, ...track.map((p) => p.alt));
  const y0 = Math.round(H * 0.62);
  const scale = (y0 - 12) / maxE;
  const yOf = (alt: number) => clamp(y0 - alt * scale, 3, H - 3);
  const above: ([number, number] | null)[] = [], below: ([number, number] | null)[] = [];
  track.forEach((p, i) => {
    const pt: [number, number] = [Math.round(xOf(p.t) * 10) / 10, Math.round(yOf(p.alt) * 10) / 10];
    const near = (j: number) => (track[j] ? track[j]!.alt >= 0 : false);
    above.push(p.alt >= 0 || near(i - 1) || near(i + 1) ? pt : null);
    below.push(p.alt < 0 || (track[i - 1] && track[i - 1]!.alt < 0) || (track[i + 1] && track[i + 1]!.alt < 0) ? pt : null);
  });
  const vb = `0 0 ${W} ${H}`;
  const common = { viewBox: vb, width: W, height: H } as const;
  const moonY = (alt: number) => clamp(y0 - Math.sign(alt) * (Math.log10(1 + Math.abs(alt) / 3) / Math.log10(1 + 90 / 3)) * (y0 - 12), 8, H - 8);
  const sunX = clamp(xOf(now), 8, W - 8);
  const moonX = clamp(fx((0.5 + moonNow.ha / 360) * W), 8, W - 8);

  const graph = !showGraph ? null : (
    <ZStack align="topLeading" width={W} height={H}>
      <Path d={`M0 ${y0}H${W}V${H}H0Z`} fill="secondary" opacity={0.12} {...common} />
      {showLines && day.sunrise !== undefined ? <Path d={`M${Math.round(xOf(day.sunrise))} 0V${y0}`} stroke="secondary" strokeWidth={1} dash={[3, 3]} {...common} /> : null}
      {showLines && day.sunset !== undefined ? <Path d={`M${Math.round(xOf(day.sunset))} 0V${y0}`} stroke="secondary" strokeWidth={1} dash={[3, 3]} {...common} /> : null}
      <Path d={polylinePath(below, { smooth: true })} stroke="secondary" strokeWidth={1.5} dash={[2, 3]} {...common} />
      <Path d={polylinePath(above, { smooth: true })} stroke="#f5a623" strokeWidth={2.5} lineCap="round" {...common} />
      <Path d={`M0 ${y0}H${W}`} stroke="secondary" strokeWidth={1} {...common} />
      {showSun ? <Icon name="mdi:white-balance-sunny" size={20} color={sunNow.alt >= 0 ? "#f5a623" : "secondary"} offsetX={sunX - 10 - 0} offsetY={yOf(sunNow.alt) - 10} /> : null}
      {showMoon ? <VStack offsetX={moonX - 9} offsetY={moonY(moonNow.alt) - 9}><MoonIcon elong={elong} size={18} rotation={rotation} /></VStack> : null}
    </ZStack>
  );

  // --- fields ---
  interface Cell { key: string; label: string; value: string; icon: string }
  const times: Cell[] = [
    ...(fields.dawn ? [{ key: "dawn", label: s.dawn, value: time(day.dawn), icon: "mdi:weather-sunset-up" }] : []),
    ...(fields.sunrise ? [{ key: "sunrise", label: s.sunrise, value: time(day.sunrise), icon: "mdi:weather-sunset-up" }] : []),
    ...(fields.noon ? [{ key: "noon", label: s.noon, value: time(day.noon), icon: "mdi:white-balance-sunny" }] : []),
    ...(fields.sunset ? [{ key: "sunset", label: s.sunset, value: time(day.sunset), icon: "mdi:weather-sunset-down" }] : []),
    ...(fields.dusk ? [{ key: "dusk", label: s.dusk, value: time(day.dusk), icon: "mdi:weather-sunset-down" }] : []),
  ];
  if (flip) times.reverse();
  const extra: Cell[] = [
    ...(fields.sun_azimuth ? [{ key: "saz", label: `${s.sun} ${s.azimuth}`, value: deg(sunNow.az), icon: "mdi:compass-outline" }] : []),
    ...(fields.sun_elevation ? [{ key: "sel", label: `${s.sun} ${s.elevation}`, value: deg(sunNow.alt), icon: "mdi:angle-acute" }] : []),
    ...(fields.moon_azimuth ? [{ key: "maz", label: `${s.moon} ${s.azimuth}`, value: deg(moonNow.az), icon: "mdi:compass-outline" }] : []),
    ...(fields.moon_elevation ? [{ key: "mel", label: `${s.moon} ${s.elevation}`, value: deg(moonNow.alt), icon: "mdi:angle-acute" }] : []),
    ...(fields.moonrise ? [{ key: "mr", label: s.moonrise, value: time(moonDay.rise), icon: "mdi:moon-waxing-crescent" }] : []),
    ...(fields.moonset ? [{ key: "ms", label: s.moonset, value: time(moonDay.set), icon: "mdi:moon-waning-crescent" }] : []),
  ];
  const phaseName = s.phases[phaseIndex(elong)]!;
  const rows: Cell[][] = [];
  // Two fields a row only when both fit with their values (about 150 pt each); a narrow card stacks them.
  const perRow = W >= 300 ? 2 : 1;
  for (let i = 0; i < extra.length; i += perRow) rows.push(extra.slice(i, i + perRow));

  const cellW = Math.floor((W - 4 * Math.max(0, times.length - 1)) / Math.max(1, times.length));
  // Sized for the longest value ("10:44 AM" with a 12-hour clock) and label.
  const longest = (k: "value" | "label", min: number) => Math.max(min, ...times.map((t) => t[k].length));
  const valSize = clamp(Math.floor(cellW / (longest("value", 5) * 0.6)), 8, 14), labSize = clamp(Math.floor(cellW / (longest("label", 7) * 0.55)), 8, 11);
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {str(cfg.title) || str(cfg.icon) ? (
        <HStack spacing={8} align="center">
          {str(cfg.icon) ? <Icon name={str(cfg.icon)!} size={22} color="secondary" /> : null}
          {str(cfg.title) ? <Text style="headline" lineLimit={1}>{str(cfg.title)}</Text> : null}
        </HStack>
      ) : null}
      {graph}
      {times.length > 0 ? (
        <HStack spacing={4} align="top">
          {times.map((c) => (
            <VStack key={c.key} spacing={2} align="center" width={cellW}>
              <Text size={labSize} color="secondary" lineLimit={1} alignment="center" width={cellW}>{c.label}</Text>
              <Text size={valSize} weight="semibold" lineLimit={1} alignment="center" width={cellW}>{c.value}</Text>
            </VStack>
          ))}
        </HStack>
      ) : null}
      {rows.map((r, i) => (
        <HStack key={i} spacing={8} fillWidth>
          {r.map((c) => (
            <HStack key={c.key} spacing={4} align="center" fillWidth>
              <Icon name={c.icon} size={16} color="secondary" />
              <Text size={12} color="secondary" lineLimit={1}>{c.label}</Text>
              <Spacer />
              <Text size={13} weight="semibold" lineLimit={1}>{c.value}</Text>
            </HStack>
          ))}
          {r.length < perRow ? <Spacer /> : null}
        </HStack>
      ))}
      {fields.moon_phase ? (
        <HStack spacing={8} align="center">
          <MoonIcon elong={elong} size={24} rotation={rotation} />
          <Text size={13} lineLimit={1}>{phaseName}</Text>
          <Spacer />
          <Text size={12} color="secondary" lineLimit={1}>{`${Math.round(((1 - Math.cos((norm360(elong) * Math.PI) / 180)) / 2) * 100)}%`}</Text>
        </HStack>
      ) : null}
    </VStack>
  );
}
