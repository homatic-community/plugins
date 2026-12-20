import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Path, Pressable, ScrollView, Slider, Spacer, Text, VStack, ZStack, arcPath, polylinePath, useAction, useConfig, useEntities, useLayout, useLocale, useNow, useStatistics, useStorage, type HomaticError, type StatisticsRow } from "@homatic/sdk";
import { fmtEnergy, fmtIrradiance, fmtPower, moonPath, moonPhase, opt, sky, sunPosition, toCelsius } from "./model.ts";
import { strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, mix, numOf, round2, str, type Obj } from "./util.ts";

const H = 3_600_000, DAY = 24 * H;
const PERIODS = ["d", "yesterday", "today", "week", "month"] as const;
const GROUP_COLORS = ["#4dd0e1", "#ffb74d", "#ba68c8", "#81c784"];
const SLOTS: Record<string, { icon: string; color: string }> = {
  irradiance: { icon: "mdi:white-balance-sunny", color: "#ffd54f" }, production: { icon: "mdi:solar-power", color: "#ffa726" }, grid: { icon: "mdi:transmission-tower", color: "#5c9bd6" },
  battery: { icon: "mdi:battery", color: "#4db6ac" }, home: { icon: "mdi:home", color: "#78909c" }, temperature: { icon: "mdi:thermometer", color: "#ef5350" }, humidity: { icon: "mdi:water-percent", color: "#4fc3f7" }, cost: { icon: "mdi:currency-eur", color: "#aed581" },
};

interface Chip { slot: string; label: string; value: string; color: string; icon: string; entity?: string; series?: string }

export default function Helios() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const now = useNow(60_000);
  const idle = useNow(1000);
  const ents = Object.fromEntries(all.map((e) => [e.entity_id, e]));
  const cacheId = str(opt(cfg, "cache-id")) ?? "default";
  const [saved, setSaved] = useStorage<{ period?: string; chip?: string }>(`view:${cacheId}`, {});
  // The saved choice arrives asynchronously: use it until the user picks something.
  const [pickedPeriod, setPeriodState] = useState<string | undefined>(undefined);
  const [pickedChip, setChipSel] = useState<string | null | undefined>(undefined);
  const period = pickedPeriod ?? saved.period ?? "today";
  const chipSel = pickedChip !== undefined ? pickedChip : saved.chip ?? null;
  const [scrub, setScrub] = useState<number | null>(null);
  const [touched, setTouched] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const setPeriod = (p: string) => { setPeriodState(p); setScrub(null); void setSaved({ ...saved, period: p }).catch(() => {}); };
  const selectChip = (c: string | null) => { setChipSel(c); void setSaved({ ...saved, ...(c ? { chip: c } : { chip: undefined }) }).catch(() => {}); };
  const poke = () => setTouched(idle);

  // ---- config ----
  const energy = isObj(cfg.energy) ? cfg.energy : {};
  const src = (k: string): Obj => (isObj(energy[k]) ? (energy[k] as Obj) : {});
  const solarC = src("solar"), gridC = src("grid"), batC = src("battery"), priceC = src("price");
  const devices = (Array.isArray(cfg.devices) ? cfg.devices : []).map((d) => (typeof d === "string" ? { entity: d } : isObj(d) ? d : {})).filter((d) => str(d.entity)) as Obj[];
  const hiddenDevices = new Set((Array.isArray(opt(cfg, "hidden-devices")) ? (opt(cfg, "hidden-devices") as unknown[]) : []).map(String));
  const groupMap = isObj(opt(cfg, "monitoring-groups")) ? (opt(cfg, "monitoring-groups") as Obj) : {};
  const gName = isObj(opt(cfg, "monitoring-group-names")) ? (opt(cfg, "monitoring-group-names") as Obj) : {}, gColor = isObj(opt(cfg, "monitoring-group-colors")) ? (opt(cfg, "monitoring-group-colors") as Obj) : {}, gIcon = isObj(opt(cfg, "monitoring-group-icons")) ? (opt(cfg, "monitoring-group-icons") as Obj) : {}, gHidden = isObj(opt(cfg, "monitoring-group-hidden")) ? (opt(cfg, "monitoring-group-hidden") as Obj) : {};
  const powerUnit = ["W", "kW", "adaptive"].includes(String(opt(cfg, "power-unit"))) ? String(opt(cfg, "power-unit")) : "kW";
  const energyUnit = ["auto", "Wh", "kWh", "adaptive"].includes(String(opt(cfg, "energy-unit"))) ? String(opt(cfg, "energy-unit")) : "auto";
  const irrUnit = ["W/m²", "kW/m²", "W/ft²"].includes(String(opt(cfg, "irradiance-unit"))) ? String(opt(cfg, "irradiance-unit")) : "W/m²";
  const dec = clamp(Math.round(numOf(opt(cfg, "value-decimals")) ?? 1), 0, 3);
  const maxPower = clamp(numOf(opt(cfg, "max-expected-power")) ?? 5000, 500, 30000);
  const batSign = str(opt(cfg, "battery-sign")) ?? "default";
  const lat = numOf(opt(cfg, "home-latitude")), lon = numOf(opt(cfg, "home-longitude"));
  const hasLoc = lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const zoom = [1, 1.5, 2].includes(Number(opt(cfg, "scene-zoom"))) ? Number(opt(cfg, "scene-zoom")) : 1;
  const readP = (id: unknown): number | undefined => { const e = ents[String(id ?? "")]; const n = numOf(e?.state); if (n === undefined) return undefined; const u = String(e?.attributes.unit_of_measurement ?? "W"); return u === "kW" ? n * 1000 : u === "MW" ? n * 1e6 : n; };
  const readS = (id: unknown): number | undefined => numOf(ents[String(id ?? "")]?.state);

  // ---- time window and statistics ----
  const day0 = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const t0 = day0(now);
  const win = period === "yesterday" ? { start: t0 - DAY, end: t0, rolling: false } : period === "week" ? { start: (() => { const d = new Date(t0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })(), end: now, rolling: false } : period === "month" ? { start: Math.max((() => { const d = new Date(t0); d.setDate(1); return d.getTime(); })(), now - 31 * DAY + H), end: now, rolling: false } : { start: t0, end: period === "d" ? t0 + 3 * DAY : t0 + DAY, rolling: false };
  const freq = clamp(Math.round(numOf(opt(cfg, "display-update-frequency-per-hour")) ?? 4), 1, 6);
  const fine = period === "today" || period === "yesterday" || period === "d";
  const bucketMs = fine ? (60 / freq) * 60_000 : DAY;
  const ids: Record<string, string | undefined> = { solar: str(solarC.energy), gimp: str(gridC.import_energy ?? gridC.energy), gexp: str(gridC.export_energy), bin: str(batC.charge_energy), bout: str(batC.discharge_energy) };
  const devIds = devices.filter((d) => !hiddenDevices.has(String(d.entity)) && str(d.energy)).map((d) => String(d.energy));
  const statIds = [...new Set([...Object.values(ids).filter((x): x is string => !!x && !!ents[x]), ...devIds.filter((x) => !!ents[x])])].slice(0, 16);
  const stats = useStatistics(statIds, { start: win.start, end: Math.min(win.end, now), period: fine && freq > 1 ? "5minute" : fine ? "hour" : "day", types: ["change"] });
  const bucketsOf = (id: string | undefined): { t: number; v: number }[] => {
    const rows: StatisticsRow[] = (id && stats.data?.[id]) || [];
    const out = new Map<number, number>();
    const unit = String(ents[id ?? ""]?.attributes.unit_of_measurement ?? "kWh");
    const f = unit === "Wh" ? 1 : unit === "MWh" ? 1e6 : 1000;
    for (const r of rows) { const k = Math.floor((r.start - win.start) / bucketMs) * bucketMs + win.start; out.set(k, (out.get(k) ?? 0) + (r.change ?? 0) * f); }
    return [...out].map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t);
  };
  const series = { solar: bucketsOf(ids.solar), gimp: bucketsOf(ids.gimp), gexp: bucketsOf(ids.gexp), bin: bucketsOf(ids.bin), bout: bucketsOf(ids.bout) };
  const times = [...new Set(Object.values(series).flatMap((a) => a.map((x) => x.t)))].sort((a, b) => a - b);
  const at = (k: keyof typeof series, t: number) => series[k].find((x) => x.t === t)?.v ?? 0;
  const homeAt = (t: number) => Math.max(0, at("solar", t) + at("gimp", t) - at("gexp", t) - at("bin", t) + at("bout", t));
  const hasStats = times.length > 0;
  const scrubIdx = scrub !== null && hasStats ? clamp(scrub, 0, times.length - 1) : null;
  const sceneT = scrubIdx !== null ? times[scrubIdx]! + bucketMs / 2 : now;

  // ---- sun, moon, sky ----
  const sunE = ents["sun.sun"];
  const rise = Date.parse(String(sunE?.attributes.next_rising ?? "")), set = Date.parse(String(sunE?.attributes.next_setting ?? ""));
  const posAt = (t: number): { az: number; el: number } => {
    if (hasLoc) return sunPosition(lat!, lon!, t);
    // No location: place the sun by the day's sunrise and sunset.
    const up = sunE?.state === "above_horizon";
    const r = Number.isFinite(rise) ? (up ? rise - DAY : rise) : t0 + 6 * H, st = Number.isFinite(set) ? (up ? set : set - DAY * (rise < set ? 1 : 0)) : t0 + 18 * H;
    const rr = r + Math.round((t - now) / DAY) * DAY, ss = st + Math.round((t - now) / DAY) * DAY;
    const f = (t - rr) / (ss - rr);
    const maxEl = clamp(numOf(sunE?.attributes.elevation) !== undefined && f > 0.05 && f < 0.95 ? numOf(sunE?.attributes.elevation)! / Math.max(Math.sin(Math.PI * clamp((now - rr) / (ss - rr), 0.05, 0.95)), 0.2) : 45, 15, 75);
    return { az: 90 + 180 * f, el: f >= 0 && f <= 1 ? maxEl * Math.sin(Math.PI * f) : -20 };
  };
  const live = scrubIdx === null && sunE && numOf(sunE.attributes.elevation) !== undefined ? { az: numOf(sunE.attributes.azimuth) ?? 180, el: numOf(sunE.attributes.elevation)! } : posAt(sceneT);
  const sunP = live;
  const SW = Math.round(width - 8), SH = Math.round(SW * 0.8);
  const horizonY = Math.round(SH * 0.62), topY = Math.round(SH * 0.12);
  const xOfAz = (az: number) => Math.round(SW * (0.5 + clamp((az - 180) / 180, -1.1, 1.1) * 0.43));
  const yOfEl = (el: number) => Math.round(horizonY - (clamp(el, -20, 90) / 90) * (horizonY - topY));
  const night = sunP.el < -6, dusk = sunP.el >= -6 && sunP.el < 6;
  const weatherOn = boolOf(opt(cfg, "weather-enabled"), true);
  const wEnt = ents[str(opt(cfg, "weather-entity")) ?? ""];
  const cond = sky(wEnt?.state);
  const cloudE = readS(opt(cfg, "cloud-cover-entity")), precip = readS(opt(cfg, "precipitation-entity")), snowF = readS(opt(cfg, "snowfall-entity"));
  const cloud = weatherOn ? clamp(cloudE ?? cond.cloud, 0, 100) : 0;
  const rain = weatherOn ? (precip !== undefined ? clamp(precip / 4, 0, 1) : cond.rain) : 0, snow = weatherOn ? (snowF !== undefined ? clamp(snowF / 2, 0, 1) : cond.snow) : 0;
  const skyColor = mix(night ? "#0d1530" : dusk ? "#f0a070" : "#7ec0f0", cloud > 60 ? "#8a97a6" : night ? "#0d1530" : "#cfd8e3", clamp(cloud / 110, 0, 0.85));
  const groundColor = mix(night ? "#1f2d22" : "#6f9a6f", "#22302a", night ? 0.3 : 0);
  const moonMode = str(opt(cfg, "moon-display")) ?? "night";
  const phase = moonPhase(sceneT);
  const moonP = { az: (sunP.az + 180) % 360, el: sunP.el < 0 ? clamp(-sunP.el + 10, 10, 60) : 35 };
  const showMoon = moonMode === "always" || (moonMode !== "hidden" && night);

  // ---- live values ----
  const solarW = readP(solarC.power), gridRaw = readP(gridC.power), batRaw = readP(batC.power), soc = readS(batC.soc);
  const gridW = gridRaw === undefined ? undefined : gridRaw * (boolOf(gridC.inverted, false) ? -1 : 1);
  const batW = batRaw === undefined ? undefined : batRaw * (boolOf(batC.inverted, false) ? -1 : 1); // positive = discharging
  const homeW = solarW === undefined && gridW === undefined && batW === undefined ? undefined : Math.max(0, (solarW ?? 0) + (gridW ?? 0) + (batW ?? 0));
  const irr = readS(opt(cfg, "solar-irradiance-entity"));
  const tempE = ents[str(opt(cfg, "temperature-entity")) ?? ""], humE = ents[str(opt(cfg, "humidity-entity")) ?? ""];
  const tempV = tempE ? numOf(tempE.state) : numOf(wEnt?.attributes.temperature);
  const tempUnit = tempE ? String(tempE.attributes.unit_of_measurement ?? "°C") : String(wEnt?.attributes.temperature_unit ?? "°C");
  const humV = humE ? numOf(humE.state) : numOf(wEnt?.attributes.humidity);
  const price = readS(priceC.entity);
  const sources = [solarW, gridW, batW].some((v) => v !== undefined);
  const vis = (k: string, def = true) => boolOf(opt(cfg, k), def);
  const cc = (slot: string) => colourOf(opt(cfg, `chip-${slot}-color`)) ?? SLOTS[slot]!.color, ci = (slot: string) => str(opt(cfg, `chip-${slot}-icon`)) ?? SLOTS[slot]!.icon;
  const bucketV = (k: keyof typeof series) => (scrubIdx !== null ? at(k, times[scrubIdx]!) : undefined);
  const chips: Chip[] = [];
  const unitEn = (wh: number) => fmtEnergy(wh, energyUnit, powerUnit, dec, language);
  if (vis("chip-irradiance-visible") && (irr !== undefined || str(opt(cfg, "sun-chip-mode")) === "position" || hasLoc || sunE)) {
    const pos = str(opt(cfg, "sun-chip-mode")) === "position";
    chips.push({ slot: "irradiance", label: pos ? s.position : s.irradiance, value: pos ? `${Math.round(sunP.az)}° / ${Math.round(sunP.el)}°` : irr !== undefined ? fmtIrradiance(irr, irrUnit, dec, language) : "–", color: cc("irradiance"), icon: ci("irradiance"), entity: str(opt(cfg, "solar-irradiance-entity")) });
  }
  if (vis("chip-production-visible") && (solarW !== undefined || ids.solar)) chips.push({ slot: "production", label: s.production, value: scrubIdx !== null ? unitEn(bucketV("solar") ?? 0) : solarW !== undefined ? fmtPower(solarW, powerUnit, dec, language) : "–", color: cc("production"), icon: ci("production"), entity: str(solarC.power), series: "solar" });
  if (vis("chip-grid-visible") && (gridW !== undefined || ids.gimp)) chips.push({ slot: "grid", label: s.grid, value: scrubIdx !== null ? unitEn(bucketV("gimp")! - bucketV("gexp")!) : gridW !== undefined ? fmtPower(gridW, powerUnit, dec, language) : "–", color: cc("grid"), icon: ci("grid"), entity: str(gridC.power), series: "grid" });
  if (vis("chip-battery-visible") && (batW !== undefined || soc !== undefined)) {
    const socMode = str(opt(cfg, "battery-chip-mode")) === "soc";
    const shown = batSign === "hidden" ? Math.abs(batW ?? 0) : batSign === "inverted" ? -(batW ?? 0) : batW ?? 0;
    const lvl = soc === undefined ? undefined : clamp(Math.round(soc / 10) * 10, 0, 100);
    chips.push({ slot: "battery", label: s.battery, value: scrubIdx !== null ? unitEn(bucketV("bout")! - bucketV("bin")!) : socMode && soc !== undefined ? `${Math.round(soc)} %` : batW !== undefined ? fmtPower(shown, powerUnit, dec, language) : "–", color: cc("battery"), icon: str(opt(cfg, "chip-battery-icon")) ?? (lvl === undefined ? "mdi:battery" : lvl >= 100 ? "mdi:battery" : `mdi:battery-${lvl}`), entity: str(batC.power) ?? str(batC.soc), series: "battery" });
  }
  if (vis("chip-home-visible") && sources) chips.push({ slot: "home", label: s.home, value: scrubIdx !== null ? unitEn(homeAt(times[scrubIdx]!)) : homeW !== undefined ? fmtPower(homeW, powerUnit, dec, language) : "–", color: colourOf(opt(cfg, "chip-home-color")) ?? cc("home"), icon: ci("home"), series: "home" });
  if (weatherOn && vis("show-temperature") && tempV !== undefined) chips.push({ slot: "temperature", label: s.temperature, value: `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(tempUnit === "°F" ? tempV : toCelsius(tempV, tempUnit))} ${tempUnit === "K" ? "°C" : tempUnit}`, color: cc("temperature"), icon: ci("temperature"), entity: str(opt(cfg, "temperature-entity")) ?? str(opt(cfg, "weather-entity")) });
  if (weatherOn && vis("show-humidity") && humV !== undefined) chips.push({ slot: "humidity", label: s.humidity, value: `${Math.round(humV)} %`, color: cc("humidity"), icon: ci("humidity"), entity: str(opt(cfg, "humidity-entity")) ?? str(opt(cfg, "weather-entity")) });
  if (vis("show-cost") && price !== undefined && gridW !== undefined) chips.push({ slot: "cost", label: s.cost, value: `${new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((gridW / 1000) * price)} ${String(ents[str(priceC.entity) ?? ""]?.attributes.unit_of_measurement ?? "").split("/")[0] || "€"}/h`, color: cc("cost"), icon: ci("cost"), entity: str(priceC.entity) });
  // monitoring groups
  const groups = new Map<number, { w: number; devs: Obj[] }>();
  for (const d of devices) {
    if (hiddenDevices.has(String(d.entity))) continue;
    const g = Math.round(numOf(groupMap[String(d.entity)]) ?? 1);
    if (g < 1 || g > 4 || boolOf(gHidden[String(g)], false)) continue;
    const e = ents[String(d.entity)];
    const w = readP(d.entity) ?? 0;
    const cur = groups.get(g) ?? { w: 0, devs: [] };
    cur.w += e ? w : 0; cur.devs.push(d); groups.set(g, cur);
  }
  const groupChips: Chip[] = [...groups].sort((a, b) => a[0] - b[0]).map(([g, v]) => ({ slot: `g${g}`, label: str(gName[String(g)]) ?? s.group(g), value: scrubIdx !== null ? unitEn(v.devs.reduce((a, d) => a + (str(d.energy) ? bucketsOf(String(d.energy)).find((x) => x.t === times[scrubIdx])?.v ?? 0 : 0), 0)) : fmtPower(v.w, powerUnit, dec, language), color: colourOf(gColor[String(g)]) ?? GROUP_COLORS[g - 1]!, icon: str(gIcon[String(g)]) ?? "", series: `g${g}` }));

  // ---- the scene ----
  const sceneBox = { viewBox: `0 0 ${SW} ${SH}`, width: SW, height: SH } as const;
  const arcPts: ([number, number] | null)[] = [];
  const dayStart = day0(sceneT);
  for (let h = 0; h <= 24; h += 0.5) { const p = hasLoc ? sunPosition(lat!, lon!, dayStart + h * H) : posAt(dayStart + h * H); arcPts.push(p.el > -2 ? [xOfAz(p.az), yOfEl(p.el)] : null); }
  const arcD = polylinePath(arcPts, { smooth: true });
  const houseW = Math.round(SW * 0.2 * zoom), houseH = Math.round(houseW * 0.62), hx = Math.round(SW / 2 - houseW / 2), hy = Math.round(horizonY + SH * 0.1 - houseH);
  const roofH = Math.round(houseH * 0.5);
  const lit = homeW !== undefined && homeW > 50;
  const production = solarW !== undefined && solarW > 20;
  const sunX = xOfAz(sunP.az), sunY = yOfEl(sunP.el);
  const shadow = boolOf(opt(cfg, "shadows-enabled"), true) && sunP.el > 3 && sunP.el < 80;
  const sdir = (sunP.az + 180) * Math.PI / 180, slen = Math.min(houseW * 1.8, (houseH + roofH) / Math.tan(Math.max(sunP.el, 6) * Math.PI / 180) * 0.6);
  const sdx = Math.sin(sdir) * slen, sdy = -Math.cos(sdir) * slen * 0.25;
  const shadowD = `M${hx} ${hy + houseH}L${hx + houseW} ${hy + houseH}L${round2(hx + houseW + sdx)} ${round2(hy + houseH + sdy)}L${round2(hx + sdx)} ${round2(hy + houseH + sdy)}Z`;
  const flows: ReactNode[] = [];
  const flow = (key: string, d: string, w: number | undefined, color: string, toHome: boolean) => {
    if (w === undefined || Math.abs(w) < 5) return;
    flows.push(<Path key={key} d={d} stroke={color} strokeWidth={3} dash={[0.1, 9]} flowSpeed={Math.round(clamp(Math.abs(w) / maxPower, 0.05, 1) * 90) * (toHome ? 1 : -1)} lineCap="round" {...sceneBox} />);
  };
  const midY = hy + houseH * 0.6;
  flow("fs", `M${hx + houseW * 0.5} ${hy - roofH - 34}L${hx + houseW * 0.5} ${hy - roofH * 0.2}`, solarW, SLOTS.production!.color, true);
  flow("fg", `M${Math.round(SW * 0.08)} ${midY}L${hx} ${midY}`, gridW === undefined ? undefined : Math.abs(gridW), SLOTS.grid!.color, (gridW ?? 0) >= 0 ? true : false);
  flow("fb", `M${hx + houseW} ${midY}L${Math.round(SW * 0.92)} ${midY}`, batW === undefined ? undefined : Math.abs(batW), SLOTS.battery!.color, (batW ?? 0) < 0 ? false : true);
  void arcPath;
  // clouds, rain, snow
  const cloudCount = Math.round(cloud / 25);
  const cloudNodes: ReactNode[] = [];
  for (let i = 0; i < cloudCount; i++) {
    const cx = Math.round(SW * (0.15 + 0.7 * ((i * 0.37) % 1))), cy = Math.round(SH * (0.14 + 0.1 * (i % 3))), r = Math.round(SW * 0.06);
    const col = mix("#ffffff", "#8a97a6", clamp(rain + snow + (night ? 0.4 : 0), 0, 1));
    cloudNodes.push(<Path key={`c${i}`} d={`M${cx - r * 2} ${cy + r * 0.6}A${r} ${r} 0 0 1 ${cx - r} ${cy - r * 0.3}A${r * 1.2} ${r * 1.2} 0 0 1 ${cx + r * 0.6} ${cy - r * 0.5}A${r} ${r} 0 0 1 ${cx + r * 2} ${cy + r * 0.6}Z`} fill={col} opacity={0.85} {...sceneBox} />);
  }
  const precipNodes: ReactNode[] = [];
  if (rain > 0) for (let i = 0; i < Math.max(2, Math.round(rain * 6)); i++) { const x = Math.round(SW * (0.1 + 0.8 * ((i * 0.31) % 1))); precipNodes.push(<Path key={`r${i}`} d={`M${x} ${Math.round(SH * 0.1)}L${x - 8} ${Math.round(SH * 0.62)}`} stroke="#90caf9" strokeWidth={1.5} dash={[10, 22]} flowSpeed={140 + i * 12} {...sceneBox} />); }
  if (snow > 0) for (let i = 0; i < Math.max(2, Math.round(snow * 6)); i++) { const x = Math.round(SW * (0.12 + 0.76 * ((i * 0.43) % 1))); precipNodes.push(<Path key={`s${i}`} d={`M${x} ${Math.round(SH * 0.1)}L${x + 10} ${Math.round(SH * 0.62)}`} stroke="#ffffff" strokeWidth={3} dash={[0.1, 18]} lineCap="round" flowSpeed={40 + i * 6} {...sceneBox} />); }
  const bolt = cond.storm && weatherOn ? <Path key="bolt" d={`M${Math.round(SW * 0.7)} ${Math.round(SH * 0.24)}l-12 24h10l-8 22 20-30h-10l8-16z`} fill="#fff59d" {...sceneBox} /> : null;
  const sunTimes = boolOf(opt(cfg, "show-sun-times"), true);
  const timeFmt = (t: number) => { try { return new Date(t).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
  const riseT = Number.isFinite(rise) ? (sunE?.state === "above_horizon" ? rise - DAY : rise) : undefined, setT = Number.isFinite(set) ? set : undefined;
  const sceneEls: ReactNode[] = [
    <Path key="sky" d={`M0 0H${SW}V${horizonY}H0Z`} fill={skyColor} {...sceneBox} />,
    ...(showMoon ? [<Path key="moondisc" d={arcPath(xOfAz(moonP.az), yOfEl(moonP.el), 11, 0, 360)} fill="#37474f" opacity={0.5} {...sceneBox} />, <Path key="moon" d={moonPath(xOfAz(moonP.az), yOfEl(moonP.el), 11, phase)} fill="#f5f5dc" {...sceneBox} />] : []),
    <Path key="arc" d={arcD} stroke={night ? "#9fa8da" : "#ffffff"} strokeWidth={1.5} dash={[3, 5]} opacity={0.6} {...sceneBox} />,
    <Path key="ground" d={`M0 ${horizonY}H${SW}V${SH}H0Z`} fill={groundColor} {...sceneBox} />,
    ...(shadow ? [<Path key="shadow" d={shadowD} fill="#000000" opacity={clamp(numOf(opt(cfg, "shadow-opacity")) ?? 0.32, 0, 1)} {...sceneBox} />] : []),
    ...(sunP.el > -3 ? [<Path key="sunglow" d={arcPath(sunX, sunY, 19, 0, 360)} fill="#ffe082" opacity={clamp(0.35 - cloud / 400, 0.08, 0.35)} {...sceneBox} />, <Path key="sun" d={arcPath(sunX, sunY, 11, 0, 360)} fill="#ffca28" opacity={clamp(1 - cloud / 180, 0.35, 1)} {...sceneBox} />] : []),
    ...cloudNodes, ...precipNodes, ...(bolt ? [bolt] : []),
    <Path key="body" d={`M${hx} ${hy + houseH}V${hy}H${hx + houseW}V${hy + houseH}Z`} fill="#d7ccc8" {...sceneBox} />,
    <Path key="roof" d={`M${hx - 6} ${hy}L${hx + houseW / 2} ${hy - roofH}L${hx + houseW + 6} ${hy}Z`} fill={production ? "#37474f" : "#5d4037"} {...sceneBox} />,
    ...(production ? [<Path key="panels" d={`M${hx + houseW * 0.25} ${hy - roofH * 0.3}L${hx + houseW * 0.5} ${hy - roofH * 0.75}L${hx + houseW * 0.75} ${hy - roofH * 0.3}Z`} fill="#ffb300" opacity={clamp((solarW ?? 0) / maxPower, 0.3, 1)} {...sceneBox} />] : []),
    <Path key="win" d={`M${hx + houseW * 0.15} ${hy + houseH * 0.25}h${houseW * 0.2}v${houseH * 0.3}h${-houseW * 0.2}ZM${hx + houseW * 0.65} ${hy + houseH * 0.25}h${houseW * 0.2}v${houseH * 0.3}h${-houseW * 0.2}Z`} fill={lit ? "#ffe082" : "#546e7a"} {...sceneBox} />,
    ...flows,
  ];
  const stamp = (key: string, x: number, y: number, node: ReactNode) => <VStack key={key} spacing={0} align="center" offsetX={Math.round(x - SW / 2)} offsetY={Math.round(y - SH / 2)}>{node}</VStack>;
  const sceneTexts: ReactNode[] = [];
  if (sunTimes && (riseT !== undefined || setT !== undefined)) {
    if (riseT !== undefined) sceneTexts.push(stamp("tr", Math.round(SW * 0.2), horizonY + 22, <Text size={9} color="#ffffff">{`${s.sunrise} ${timeFmt(riseT)}`}</Text>));
    if (setT !== undefined) sceneTexts.push(stamp("ts", Math.round(SW * 0.8), horizonY + 22, <Text size={9} color="#ffffff">{`${s.sunset} ${timeFmt(setT)}`}</Text>));
  }
  if (flows.length) {
    sceneTexts.push(stamp("ig", Math.round(SW * 0.08), midY - 16, <Icon name="mdi:transmission-tower" size={16} color={SLOTS.grid!.color} />));
    if (batW !== undefined) sceneTexts.push(stamp("ib", Math.round(SW * 0.92), midY - 16, <Icon name="mdi:home-battery" size={16} color={SLOTS.battery!.color} />));
  }

  // ---- chips ----
  const act = (entity: string | undefined) => { setFailed(null); if (entity) void run({ action: "more-info" }, entity).catch((e: HomaticError) => setFailed(s.failed(e.code))); };
  const chipW = Math.floor((SW - 12) / 3);
  const chipNode = (c: Chip) => (
    <Pressable key={c.slot} onPress={() => { poke(); if (c.series && vis("show-detail-panel")) selectChip(chipSel === c.slot ? null : c.slot); else act(c.entity); }} onLongPress={c.entity ? () => act(c.entity) : undefined} padding={6} cornerRadius={10} width={chipW} background={chipSel === c.slot ? c.color : "secondary"} backgroundOpacity={chipSel === c.slot ? 0.3 : 0.12}>
      <HStack spacing={4} align="center">{c.icon ? <Icon name={c.icon} size={16} color={c.color} /> : <Text size={11} weight="bold" color={c.color}>{c.slot.replace("g", "")}</Text>}<VStack spacing={0} align="leading"><Text size={9} color="secondary" lineLimit={1}>{c.label}</Text><Text size={12} weight="semibold" lineLimit={1} monospacedDigit>{c.value}</Text></VStack></HStack>
    </Pressable>
  );
  const allChips = [...chips, ...groupChips];
  const chipRows = Array.from({ length: Math.ceil(allChips.length / 3) }, (_, k) => allChips.slice(k * 3, k * 3 + 3));

  // ---- timeline ----
  const uiHidden = boolOf(opt(cfg, "auto-hide-ui"), false) && idle - touched > clamp(numOf(opt(cfg, "no-ui-delay")) ?? 5, 1, 120) * 1000 && touched !== 0;
  const showTimeline = vis("show-timeline") && !uiHidden;
  const chartSeries = hasStats ? [
    { name: s.production, color: SLOTS.production!.color, kind: "area" as const, x: times, y: times.map((t) => round2(at("solar", t) / 1000)) },
    { name: s.consumption, color: "#e0e0e0", kind: "line" as const, x: times, y: times.map((t) => round2(homeAt(t) / 1000)) },
  ] : [];
  const selSeries = chipSel ? (() => {
    if (chipSel.startsWith("g")) { const g = Number(chipSel.slice(1)); const v = groups.get(g); if (!v) return undefined; return { name: str(gName[String(g)]) ?? s.group(g), color: colourOf(gColor[String(g)]) ?? GROUP_COLORS[g - 1]!, y: times.map((t) => round2(v.devs.reduce((a, d) => a + (str(d.energy) ? bucketsOf(String(d.energy)).find((x) => x.t === t)?.v ?? 0 : 0), 0) / 1000)) }; }
    const c = allChips.find((x) => x.slot === chipSel);
    if (!c) return undefined;
    const y = chipSel === "production" ? times.map((t) => at("solar", t)) : chipSel === "grid" ? times.map((t) => at("gimp", t) - at("gexp", t)) : chipSel === "battery" ? times.map((t) => at("bout", t) - at("bin", t)) : chipSel === "home" ? times.map(homeAt) : undefined;
    return y ? { name: c.label, color: c.color, y: y.map((v) => round2(v / 1000)) } : undefined;
  })() : undefined;
  const detail = vis("show-detail-panel") && chipSel && selSeries && hasStats ? (
    <VStack key="detail" spacing={4} align="leading">
      <Text size={11} color="secondary">{`${selSeries.name} · ${s.total} ${unitEn(selSeries.y.reduce((a, v) => a + v * 1000, 0))}`}</Text>
      <Chart series={[{ name: selSeries.name, color: selSeries.color, kind: "bar", x: times, y: selSeries.y }]} xKind="time" height={90} fillWidth axes="both" onSelect={({ index }) => setScrub(index)} />
    </VStack>
  ) : null;

  if (!chips.length && !groupChips.length && !hasLoc && !sunE) return <Text color="error">{s.noSources}</Text>;
  return (
    <VStack spacing={8} align="leading" fillWidth>
      <VStack spacing={6} align="leading">{chipRows.map((row, k) => <HStack key={k} spacing={6} align="center">{row.map(chipNode)}</HStack>)}</VStack>
      <Pressable onPress={poke}>
        <ZStack width={SW} height={SH} cornerRadius={14}>{sceneEls}{sceneTexts}</ZStack>
      </Pressable>
      {showTimeline ? (
        <VStack key="tl" spacing={6} align="leading">
          <ScrollView axis="horizontal" spacing={6}>{PERIODS.map((p) => <Pressable key={p} onPress={() => { poke(); setPeriod(p); }} padding={5} cornerRadius={8} background={period === p ? "accent" : "secondary"} backgroundOpacity={period === p ? 0.3 : 0.1}><Text size={11} lineLimit={1} weight={period === p ? "semibold" : "regular"}>{s.period[p === "d" ? "d" : p]!}</Text></Pressable>)}</ScrollView>
          {hasStats ? (
            <>
              <Chart series={chartSeries} xKind="time" height={110} fillWidth axes="both" onSelect={({ index }) => { poke(); setScrub(index); }} />
              <HStack spacing={6} align="center"><Text size={10} color="secondary">{scrubIdx !== null ? new Date(times[scrubIdx]!).toLocaleString(language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : s.live}</Text><Spacer />{scrubIdx !== null ? <Pressable onPress={() => setScrub(null)}><Text size={10} color="accent">{s.live}</Text></Pressable> : null}</HStack>
              <Slider value={scrubIdx ?? times.length - 1} min={0} max={Math.max(1, times.length - 1)} step={1} onChange={({ value }: { value: number }) => { poke(); setScrub(Math.round(value)); }} accessibilityLabel={s.scrub} />
            </>
          ) : <Text size={11} color="secondary">{stats.error ? s.denied : s.noData}</Text>}
        </VStack>
      ) : null}
      {detail}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
