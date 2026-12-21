import { useState, type ReactNode } from "react";
import { HStack, Icon, Image, Path, Pressable, Spacer, Text, VStack, ZStack, arcPath, polylinePath, useAction, useConfig, useEntities, useHistory, useLayout, useLocale, useNow, useStatistics, type HassEntity, type HistoryPoint, type HomaticError, type StatisticsRow } from "@homatic/sdk";
import { MAX_DAYS, UNIT_LABEL, binPairs, compassNames, convertSpeed, cssColour, degreesToLetters, fillText, matchSeries, niceMax, parseDirection, periodMs, rangesFor, statsOf, textOn, unitOf, windowOf, type Pair, type Range, type Sample, type Unit } from "./model.ts";
import { strings, type Strings } from "./strings.ts";
import { clamp, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

const MAX_SPEEDS = 16;
const GROUP_SLOTS = 4;
const LOCAL = /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/;
const SECTOR_NAMES = ["N", "E", "S", "W"];

interface SpeedCfg { cfg: Obj; id: string; input: Unit; out: Unit; samples: Sample[]; loading: boolean }

const actionProps = (a: unknown) => (isObj(a) && a.action !== "none" ? a : undefined);

function samplesOf(points: HistoryPoint[] | undefined, pick: (p: HistoryPoint) => number | undefined): Sample[] {
  const out: Sample[] = [];
  for (const p of points ?? []) { const v = pick(p); if (v !== undefined) out.push({ t: p.t, v }); }
  return out.sort((a, b) => a.t - b.t);
}
function statSamples(rows: StatisticsRow[] | undefined, type: "mean" | "min" | "max"): Sample[] {
  const out: Sample[] = [];
  for (const r of rows ?? []) { const v = numOf(r[type] ?? r.mean); if (v !== undefined) out.push({ t: r.start, v }); }
  return out.sort((a, b) => a.t - b.t);
}

export default function WindroseCard() {
  const cfg = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const layout = useLayout();
  const run = useAction();
  const refresh = clamp(numOf(cfg.refresh_interval) ?? 300, 10, 3600);
  const live = useNow(refresh * 1000);
  const now = Math.floor(live / (refresh * 1000)) * refresh * 1000;
  const all = useEntities();
  const [failed, setFailed] = useState<string | null>(null);

  const dirCfg = isObj(cfg.wind_direction_entity) ? cfg.wind_direction_entity : {};
  const dirId = str(dirCfg.entity);
  const speedCfgs = (Array.isArray(cfg.windspeed_entities) ? cfg.windspeed_entities : []).filter(isObj).filter((e) => str(e.entity)).slice(0, MAX_SPEEDS);
  const buttonsCfg = isObj(cfg.buttons_config) ? cfg.buttons_config : {};
  const buttons = (Array.isArray(buttonsCfg.buttons) ? buttonsCfg.buttons : []).filter(isObj).slice(0, 12);
  const initialPeriodBtn = buttons.find((b) => b.type === "period_selector" && b.active === true);
  const initialSpeedBtn = buttons.find((b) => b.type === "windrose_speed_selector" && b.active === true);
  const configured = speedCfgs.findIndex((e) => e.use_for_windrose === true);
  const [periodOverride, setPeriodOverride] = useState<Obj | null>(initialPeriodBtn ?? null);
  const [shift, setShift] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(numOf(initialSpeedBtn?.windspeed_entity_index) ?? (configured >= 0 ? configured : 0));

  const basePeriod = isObj(cfg.data_period) ? cfg.data_period : {};
  const period = periodOverride ?? basePeriod;
  const win = windowOf(period, now, shift);
  const useStats = (e: Obj) => (typeof period.use_statistics === "boolean" ? period.use_statistics : e.use_statistics === true);
  const statPeriod = (e: Obj) => (str(period.statistics_period) ?? str(e.statistics_period) ?? "5minute") as "5minute" | "hour" | "day" | "week" | "month";
  const statType = (e: Obj) => (str(period.statistics_type) ?? str(e.statistics_type) ?? "mean") as "mean" | "min" | "max";

  const dirStats = useStats(dirCfg);
  const dirHist = useHistory(dirId && !dirStats ? dirId : undefined, { start: win.start, end: win.end, attribute: str(dirCfg.attribute), maxPoints: 1000 });
  const dirStat = useStatistics(dirId && dirStats ? dirId : undefined, { period: statPeriod(dirCfg), start: win.start, end: win.end, types: ["mean"] });
  // One request per distinct attribute (history) or period and type (statistics), each with all its entities.
  const histKey = (e: Obj) => str(e.attribute) ?? "";
  const statKey = (e: Obj) => `${statPeriod(e)}|${statType(e)}`;
  const histKeys = [...new Set(speedCfgs.filter((e) => !useStats(e)).map(histKey))].slice(0, GROUP_SLOTS);
  const statKeys = [...new Set(speedCfgs.filter((e) => useStats(e)).map(statKey))].slice(0, GROUP_SLOTS);
  const speedHist = Array.from({ length: GROUP_SLOTS }, (_, g) => {
    const key = histKeys[g];
    const ids = key === undefined ? undefined : speedCfgs.filter((e) => !useStats(e) && histKey(e) === key).map((e) => str(e.entity)!);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useHistory(ids, { start: win.start, end: win.end, attribute: key || undefined, maxPoints: 1000 });
  });
  const speedStat = Array.from({ length: GROUP_SLOTS }, (_, g) => {
    const key = statKeys[g];
    const [per, typ] = key === undefined ? ["hour", "mean"] : key.split("|");
    const ids = key === undefined ? undefined : speedCfgs.filter((e) => useStats(e) && statKey(e) === key).map((e) => str(e.entity)!);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useStatistics(ids, { period: per as "hour", start: win.start, end: win.end, types: [typ as "mean"] });
  });

  if (!dirId) return <Text color="error">{s.noDirection}</Text>;
  if (speedCfgs.length === 0) return <Text color="error">{s.noSpeed}</Text>;

  const byId = new Map<string, HassEntity>(all.map((e) => [e.entity_id, e]));
  const letters = str(dirCfg.direction_letters);
  const comp = numOf(dirCfg.direction_compensation) ?? 0;
  const dirSamples: Sample[] = dirStats
    ? statSamples(dirStat.data?.[dirId], "mean").map((x) => ({ t: x.t, v: ((x.v + comp) % 360 + 360) % 360 }))
    : samplesOf(dirHist.data?.[dirId], (p) => parseDirection(str(dirCfg.attribute) ? p.a : p.v ?? p.s, letters, comp));

  const speeds: SpeedCfg[] = speedCfgs.map((e) => {
    const id = str(e.entity)!;
    const ent = byId.get(id);
    const out = unitOf(e.output_speed_unit) ?? "mps";
    const input = unitOf(e.speed_unit) ?? unitOf(ent?.attributes.unit_of_measurement) ?? "mps";
    const factor = numOf(e.speed_compensation_factor) ?? 1, abs = numOf(e.speed_compensation_absolute) ?? 0;
    const conv = (v: number) => convertSpeed(v, input, out) * factor + abs;
    const stat = useStats(e);
    const slot = stat ? speedStat[statKeys.indexOf(statKey(e))] : speedHist[histKeys.indexOf(histKey(e))];
    const raw = stat
      ? statSamples(slot?.data?.[id], statType(e))
      : samplesOf(slot?.data?.[id], (p) => (str(e.attribute) ? numOf(p.a) : p.v));
    const loading = slot?.loading ?? false;
    return { cfg: e, id, input, out, samples: raw.map((x) => ({ t: x.t, v: conv(x.v) })), loading };
  });
  const roseIdx = clamp(speedIdx, 0, speeds.length - 1);
  const rose = speeds[roseIdx]!;
  const strategy = isObj(cfg.matching_strategy) ? cfg.matching_strategy : {};
  const pairs: Pair[] = matchSeries(dirSamples, rose.samples, strategy.name, numOf(strategy.time_interval) ?? 60);
  const avg = pairs.length ? pairs.reduce((a, p) => a + p.speed, 0) / pairs.length : 0;
  const ranges = rangesFor(rose.cfg, rose.out, avg);
  const loading = dirHist.loading || dirStat.loading || rose.loading;

  // --- configuration of the rose ---
  const rc = isObj(cfg.rose_config) ? cfg.rose_config : {};
  const dirCount = clamp(Math.round(numOf(rc.wind_direction_count) ?? 16), 4, 32);
  const cc = isObj(rc.center_circle) ? rc.center_circle : {};
  const centerOn = cc.enabled !== false && rc.center_calm_percentage !== false;
  const firstInLeaves = rc.first_segment_in_leaves === true || !centerOn;
  const comp2 = isObj(cfg.compass_direction) ? cfg.compass_direction : {};
  const compEnt = str(comp2.entity) ? byId.get(str(comp2.entity)!) : undefined;
  const compRaw = comp2.auto_rotate === true && compEnt ? numOf(str(comp2.attribute) ? compEnt.attributes[str(comp2.attribute)!] : compEnt.state) : undefined;
  const rot = (numOf(rc.windrose_draw_north_offset) ?? 0) + (compRaw === undefined ? 0 : comp2.as_heading === true ? -compRaw : compRaw);
  const colors = isObj(cfg.colors) ? cfg.colors : {};
  const col = (k: string, d: string): string => cssColour(colors[k]) ?? d;

  // --- binning ---
  const binned = binPairs(pairs, dirCount, ranges, (p) => p.speed);
  const total = binned.total || 1;
  const pct = (n: number) => (n / total) * 100;
  const calmPct = pct(binned.bins[0] ?? 0);
  const leafFrom = firstInLeaves ? 0 : 1;
  const leafTotals = binned.counts.map((row) => pct(row.slice(leafFrom).reduce((a, b) => a + b, 0)));
  const maxLeaf = Math.max(0, ...leafTotals);
  const outer = numOf(rc.outer_circle_percentage) ?? niceMax(maxLeaf);
  const circleCount = clamp(Math.round(numOf(rc.cirlce_count) ?? numOf(rc.circle_count) ?? (outer <= 5 ? Math.round(outer) : outer <= 10 ? 5 : 4)), 1, 10);

  const W = Math.max(160, Math.round(layout.width - 16));
  const barRight = cfg.windspeed_bar_location === "right" && cfg.hide_windspeed_bar !== true;
  const S = Math.round(Math.min(barRight ? W - 84 : W, 340));
  const k = S / 500;
  const R = 78;
  const C = 100;
  const rad = (r: number) => (r / outer) * R;
  const fz = (v: number, lo: number, hi: number) => clamp(Math.round(v * k), lo, hi);

  const sector = 360 / dirCount;
  const leafPaths: ReactNode[] = [];
  for (let b = leafFrom; b < ranges.length; b++) {
    let d = "";
    for (let i = 0; i < dirCount; i++) {
      const row = binned.counts[i]!;
      let below = 0;
      for (let j = leafFrom; j < b; j++) below += row[j]!;
      const n = row[b]!;
      if (n === 0) continue;
      const r0 = rad(pct(below)), r1 = rad(pct(below + n));
      const a = i * sector + rot;
      const half = sector * 0.42;
      d += arcPath(C, C, Math.max(r1, r0 + 0.6), a - half, a + half, { inner: r0 });
    }
    if (d) leafPaths.push(<Path key={`b${b}`} d={d} viewBox="0 0 200 200" fill={ranges[b]!.color as never} opacity={clamp(numOf(rc.rose_opacity) ?? 1, 0, 1)} width={S} height={S} />);
  }
  // Legend circles and the cross.
  const lineCol = col("rose_lines", "#a0a0a0");
  let grid = `M${C - R} ${C}H${C + R}M${C} ${C - R}V${C + R}`;
  for (let i = 1; i <= circleCount; i++) { const r = (R * i) / circleCount; grid += `M${C - r} ${C}A${r} ${r} 0 1 1 ${C + r} ${C}A${r} ${r} 0 1 1 ${C - r} ${C}Z`; }
  const bg = str(rc.background_image);
  const bgPath = bg && LOCAL.test(bg) ? bg : undefined;

  // --- labels ---
  const dl = isObj(cfg.direction_labels) ? cfg.direction_labels : {};
  const cardLetters = str(dl.cardinal_direction_letters) ?? "NESW";
  const names16 = compassNames(cardLetters);
  const custom = isObj(dl.custom_labels) ? dl.custom_labels : {};
  const labelFor = (idx16: number) => {
    const std = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][idx16]!;
    return str(custom[std]) ?? names16[idx16]!;
  };
  const labels: { text: string; deg: number; size: number; color: string }[] = [];
  const addLabels = (step: number, offset: number, size: number, colorKey: string) => { for (let i = offset; i < 16; i += step) labels.push({ text: labelFor(i), deg: i * 22.5, size, color: col(colorKey, "primary") }); };
  if (dl.show_cardinal_directions !== false) addLabels(4, 0, numOf(dl.cardinal_directions_text_size) ?? 50, "rose_cardinal_direction_labels");
  if (dl.show_intercardinal_directions === true) addLabels(4, 2, numOf(dl.intercardinal_directions_text_size) ?? 40, "rose_intercardinal_direction_labels");
  if (dl.show_secondary_intercardinal_directions === true) { addLabels(4, 1, numOf(dl.secondary_intercardinal_directions_text_size) ?? 30, "rose_secondary_intercardinal_direction_labels"); addLabels(4, 3, numOf(dl.secondary_intercardinal_directions_text_size) ?? 30, "rose_secondary_intercardinal_direction_labels"); }
  void SECTOR_NAMES;

  // --- current direction ---
  const cd = isObj(cfg.current_direction) ? cfg.current_direction : {};
  const dirEnt = byId.get(dirId);
  const curDir = dirEnt ? parseDirection(str(dirCfg.attribute) ? dirEnt.attributes[str(dirCfg.attribute)!] : dirEnt.state, letters, comp) : undefined;
  const roseEnt = byId.get(rose.id);
  const curSpeedRaw = roseEnt ? numOf(str(rose.cfg.attribute) ? roseEnt.attributes[str(rose.cfg.attribute)!] : roseEnt.state) : undefined;
  const curSpeed = curSpeedRaw === undefined ? undefined : convertSpeed(curSpeedRaw, rose.input, rose.out) * (numOf(rose.cfg.speed_compensation_factor) ?? 1) + (numOf(rose.cfg.speed_compensation_absolute) ?? 0);
  const hideBelow = numOf(cd.hide_direction_below_speed);
  const arrowHidden = hideBelow !== undefined && curSpeed !== undefined && curSpeed <= hideBelow;
  const arrowSize = clamp(numOf(cd.arrow_size) ?? 50, 10, 120) * 0.4;
  let arrow: ReactNode = null;
  if (cd.show_arrow === true && curDir !== undefined && !arrowHidden) {
    const to = str(cd.arrow_locatoin ?? cd.arrow_location) === "to";
    const inward = (str(cd.arrow_direction) ?? "in") === "in";
    const ang = curDir + rot + (to ? 180 : 0);
    const a = (ang * Math.PI) / 180;
    const at = (r: number, side = 0): [number, number] => [C + Math.sin(a) * r - Math.cos(a) * side, C - Math.cos(a) * r - Math.sin(a) * side];
    const tip = inward ? at(R - arrowSize - 4) : at(R - 2), tail = inward ? at(R - 2) : at(R - arrowSize - 4);
    const dx = tip[0] - tail[0], dy = tip[1] - tail[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const head = (sgn: number): [number, number] => [tip[0] - ux * 7 - sgn * uy * 4, tip[1] - uy * 7 + sgn * ux * 4];
    arrow = <Path key="arrow" d={polylinePath([tail, tip, null, head(1), tip, head(-1)].map((p) => (p ? ([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] as [number, number]) : null)))} viewBox="0 0 200 200" stroke={col("rose_current_direction_arrow", "#ff0000") as never} strokeWidth={2.6} lineCap="round" lineJoin="round" width={S} height={S} />;
  } else if (cd.show_arrow === true && !arrowHidden) {
    arrow = <Path key="dot" d={`M${C - 4} ${C}A4 4 0 1 1 ${C + 4} ${C}A4 4 0 1 1 ${C - 4} ${C}Z`} viewBox="0 0 200 200" fill={col("rose_current_direction_arrow", "#ff0000") as never} width={S} height={S} />;
  }

  // --- text values ---
  const fmtDate = (ms: number) => new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(new Date(ms));
  const fmtTime = (ms: number) => new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(new Date(ms));
  const st = statsOf(pairs.map((p) => p.speed));
  const outLabel = str(rose.cfg.output_speed_unit_label) ?? UNIT_LABEL[rose.out];
  const bftIdx = clamp(Math.round(convertSpeed(st.q3 - 0, rose.out, "bft")), 0, 12);
  const values: Record<string, string> = {
    "start-time": fmtTime(win.start), "start-date": fmtDate(win.start), "end-time": fmtTime(win.end), "end-date": fmtDate(win.end),
    "date-first-direction": dirSamples[0] ? fmtDate(dirSamples[0].t) : "–", "time-first-direction": dirSamples[0] ? fmtTime(dirSamples[0].t) : "–",
    "date-last-direction": dirSamples.length ? fmtDate(dirSamples[dirSamples.length - 1]!.t) : "–", "time-last-direction": dirSamples.length ? fmtTime(dirSamples[dirSamples.length - 1]!.t) : "–",
    "direction-count": String(dirSamples.length), "match-count": String(pairs.length),
    "date-first-match": pairs[0] ? fmtDate(pairs[0].t) : "–", "time-first-match": pairs[0] ? fmtTime(pairs[0].t) : "–",
    "date-last-match": pairs.length ? fmtDate(pairs[pairs.length - 1]!.t) : "–", "time-last-match": pairs.length ? fmtTime(pairs[pairs.length - 1]!.t) : "–",
    "period-minutes": String(Math.round((win.end - win.start) / 60000)), "period-hours": fmtNumber((win.end - win.start) / 3_600_000, language, 1),
    "match-period-minutes": pairs.length ? String(Math.round((pairs[pairs.length - 1]!.t - pairs[0]!.t) / 60000)) : "0", "match-period-hours": pairs.length ? fmtNumber((pairs[pairs.length - 1]!.t - pairs[0]!.t) / 3_600_000, language, 1) : "0",
    "min-speed": fmtNumber(st.min, language, 1), "max-speed": fmtNumber(st.max, language, 1), "average-speed": fmtNumber(st.avg, language, 1), "median-speed": fmtNumber(st.median, language, 1),
    "q1-speed": fmtNumber(st.q1, language, 1), "q3-speed": fmtNumber(st.q3, language, 1), "iqr-range": `${fmtNumber(st.q1, language, 1)} - ${fmtNumber(st.q3, language, 1)}`, "p90-speed": fmtNumber(st.p90, language, 1),
    "calm-percentage": fmtNumber(calmPct, language, 0), "wind-description": s.windDescriptions[clamp(Math.round(bftIdx / 1.6), 0, 7)] ?? "",
  };
  speeds.forEach((sd, i) => {
    values[`speed-${i}-count`] = String(sd.samples.length);
    values[`date-first-speed-${i}`] = sd.samples[0] ? fmtDate(sd.samples[0].t) : "–"; values[`time-first-speed-${i}`] = sd.samples[0] ? fmtTime(sd.samples[0].t) : "–";
    values[`date-last-speed-${i}`] = sd.samples.length ? fmtDate(sd.samples[sd.samples.length - 1]!.t) : "–"; values[`time-last-speed-${i}`] = sd.samples.length ? fmtTime(sd.samples[sd.samples.length - 1]!.t) : "–";
  });
  const entityText = (id: string, attr?: string) => { const e = byId.get(id); if (!e) return undefined; const v = attr ? e.attributes[attr] : e.state; return v === undefined || v === null ? undefined : String(v); };

  // --- actions ---
  const act = (a: unknown, fallbackEntity: string | undefined) => () => {
    setFailed(null);
    const x = actionProps(a);
    if (!x) return;
    if (x.action === "url") { setFailed(s.noLink); return; }
    void run(x as never, str(x.entity) ?? fallbackEntity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const acts = isObj(cfg.actions) ? cfg.actions : {};
  const wrap = (key: string, node: ReactNode, entity: string | undefined) => {
    const a = isObj(acts[key]) ? acts[key] : undefined;
    if (!a || (!actionProps(a.tap_action) && !actionProps(a.hold_action) && !actionProps(a.double_tap_action))) return node;
    return <Pressable key={key} onPress={actionProps(a.tap_action) ? act(a.tap_action, entity) : undefined} onLongPress={actionProps(a.hold_action) ? act(a.hold_action, entity) : undefined} onDoubleTap={actionProps(a.double_tap_action) ? act(a.double_tap_action, entity) : undefined}>{node}</Pressable>;
  };

  // --- corner info ---
  const ci = isObj(cfg.corner_info) ? cfg.corner_info : {};
  const SPEED_KEY: Record<string, Unit> = { bft: "bft", mps: "mps", kph: "kph", mph: "mph", fps: "fps", knots: "knot" };
  const corner = (key: string) => {
    const c = isObj(ci[key]) ? ci[key] as Obj : undefined;
    const id = c ? str(c.entity) : undefined;
    if (!c || !id) return null;
    const e = byId.get(id);
    let text = "–";
    if (e) {
      const raw = str(c.attribute) ? e.attributes[str(c.attribute)!] : e.state;
      const inU = str(c.input_unit), outU = str(c.output_unit);
      const n = numOf(raw);
      if (inU === "degrees" && outU === "letters" && n !== undefined) text = degreesToLetters(n, str(c.direction_letters));
      else if (inU === "letters" && outU === "degrees") { const d = parseDirection(raw, str(c.direction_letters)); text = d === undefined ? "–" : String(Math.round(d)); }
      else if (n !== undefined) {
        const to = outU ? SPEED_KEY[outU] : undefined, from = inU ? SPEED_KEY[inU] : undefined;
        const v = to && from ? convertSpeed(n, from, to) : n;
        text = typeof numOf(c.precision) === "number" ? fmtNumber(v, language, numOf(c.precision)!, numOf(c.precision)!) : fmtNumber(v, language, 1);
      } else if (raw !== undefined && raw !== null) text = String(raw);
    }
    const colr = cssColour(c.color) ?? "primary";
    const align = key.endsWith("right") ? "trailing" : "leading";
    return wrap(key, (
      <VStack key={key} spacing={0} align={align}>
        {str(c.label) ? <Text size={fz(numOf(c.label_text_size) ?? 50, 9, 16)} color="secondary" lineLimit={1}>{str(c.label)}</Text> : null}
        <Text size={fz(numOf(c.value_text_size) ?? 80, 14, 30)} weight="semibold" color={colr as never} lineLimit={1}>{`${text}${typeof c.unit === "string" ? c.unit : ""}`}</Text>
      </VStack>
    ), id);
  };
  const cornerRow = (l: string, r: string) => {
    const a = corner(l), b = corner(r);
    return a || b ? <HStack key={l} spacing={8} fillWidth>{a}<Spacer />{b}</HStack> : null;
  };

  // --- text blocks ---
  const tb = isObj(cfg.text_blocks) ? cfg.text_blocks : {};
  const block = (key: string) => {
    const b = isObj(tb[key]) ? tb[key] as Obj : undefined;
    if (!b || !str(b.text)) return null;
    return <Text key={`tb${key}`} size={clamp(Math.round(numOf(b.text_size) ?? 13), 8, 40)} color={(cssColour(b.text_color) ?? "primary") as never} alignment="center" fillWidth lineLimit={8}>{fillText(String(b.text), values, entityText)}</Text>;
  };

  // --- buttons ---
  const bc = isObj(buttonsCfg.default_colors) ? buttonsCfg.default_colors : {};
  const btnLoc = str(buttonsCfg.location) ?? "top";
  const buttonRows: ReactNode[] = [];
  if (buttons.length) {
    const rows: Obj[][] = []; let cur: Obj[] = [];
    for (const b of buttons) { if (b.new_row === true && cur.length) { rows.push(cur); cur = []; } cur.push(b); }
    if (cur.length) rows.push(cur);
    rows.forEach((row, ri) => buttonRows.push(
      <HStack key={`br${ri}`} spacing={6} fillWidth>
        {row.map((b, i) => {
          const bcol = isObj(b.colors) ? b.colors : {};
          const type = str(b.type);
          const isActive = type === "period_selector" ? periodOverride === b || (periodOverride === null && b.active === true) || (periodOverride !== null && JSON.stringify(periodOverride) === JSON.stringify(b)) : type === "windrose_speed_selector" ? numOf(b.windspeed_entity_index) === roseIdx : false;
          const pick = (k: string) => cssColour(bcol[k]) ?? cssColour(bc[k]);
          const press = () => {
            if (type === "period_selector") { setPeriodOverride(isActive ? null : b); setShift(0); }
            else if (type === "period_shift") { const m = periodMs(b.shift_period ?? (numOf(b.hours) !== undefined ? numOf(b.hours)! : undefined)); if (m !== undefined) setShift((x) => Math.min(0, x + m)); }
            else if (type === "windrose_speed_selector") setSpeedIdx(clamp(Math.round(numOf(b.windspeed_entity_index) ?? 0), 0, speeds.length - 1));
          };
          if (type === "period_shift_play") return null;
          return (
            <Pressable key={i} onPress={press} accessibilityLabel={str(b.button_text)} padding={6} cornerRadius={8} background={((isActive ? pick("active_bg_color") : pick("bg_color")) ?? (isActive ? "accent" : "secondary")) as never} backgroundOpacity={isActive && !pick("active_bg_color") ? 0.2 : 0.15} borderColor={(isActive ? pick("active_border_color") : pick("border_color")) as never} borderWidth={isActive ? 1 : 0}>
              <Text size={13} weight={isActive ? "semibold" : "regular"} lineLimit={1} color={((isActive ? pick("active_color") ?? "error" : pick("color")) ?? "primary") as never}>{str(b.button_text) ?? ""}</Text>
            </Pressable>
          );
        })}
      </HStack>,
    ));
  }

  // --- speed bars ---
  const hideBar = cfg.hide_windspeed_bar === true;
  const barNodes = hideBar ? [] : speeds.map((sd, i) => {
    const rg = rangesFor(sd.cfg, sd.out, sd.samples.length ? sd.samples.reduce((a, b) => a + b.v, 0) / sd.samples.length : 0);
    const counts = Array<number>(rg.length).fill(0);
    for (const x of sd.samples) { let b = 0; for (let j = 0; j < rg.length; j++) if (x.v >= rg[j]!.from) b = j; counts[b]! += 1; }
    const tot = sd.samples.length || 1;
    let last = counts.length - 1;
    if (sd.cfg.windspeed_bar_full === false) while (last > 0 && counts[last] === 0) last--;
    const shown = rg.slice(0, last + 1).map((r, j) => ({ r, pct: (counts[j]! / tot) * 100, j }));
    const absolute = str(sd.cfg.bar_render_scale) === "absolute";
    const sum = shown.reduce((a, x) => a + (absolute ? 1 : Math.max(x.pct, 0.0001)), 0);
    const widthTotal = barRight ? S : W - 8;
    const cur = byId.get(sd.id);
    const curV = cur ? numOf(str(sd.cfg.attribute) ? cur.attributes[str(sd.cfg.attribute)!] : cur.state) : undefined;
    const curConv = curV === undefined ? undefined : convertSpeed(curV, sd.input, sd.out);
    const name = str(sd.cfg.name) ?? str(cur?.attributes.friendly_name) ?? sd.id;
    const seg = (x: (typeof shown)[number]) => {
      const len = Math.max(2, Math.round(((absolute ? 1 : Math.max(x.pct, 0.0001)) / sum) * widthTotal));
      const tc = cssColour(colors.bar_percentages) ?? textOn(x.r.color);
      return { x, len, tc };
    };
    const segs = shown.map(seg);
    const labelCol = col("bar_name", "primary"), valCol = col("bar_unit_values", "secondary");
    const content = barRight ? (
      <VStack key={`bar${i}`} spacing={2} align="leading" width={72}>
        <Text size={11} color={labelCol as never} lineLimit={1}>{name}</Text>
        <HStack spacing={0}>
          <VStack spacing={0} width={70}>
            {segs.map(({ x, len, tc }) => (
              <HStack key={x.j} spacing={2} align="center" width={70} height={Math.max(8, Math.round((len / widthTotal) * S))} background={x.r.color as never} backgroundOpacity={1}>
                <Text size={9} color={tc as never} lineLimit={1}>{`${fmtNumber(x.r.from, language, 1)}`}</Text>
                <Spacer />
                {len > 18 ? <Text size={9} color={tc as never} lineLimit={1}>{`${Math.round(x.pct)}%`}</Text> : null}
              </HStack>
            ))}
          </VStack>
        </HStack>
        <Text size={10} color={valCol as never} lineLimit={1}>{str(sd.cfg.output_speed_unit_label) ?? UNIT_LABEL[sd.out]}</Text>
      </VStack>
    ) : (
      <VStack key={`bar${i}`} spacing={5} align="leading" fillWidth>
        <HStack spacing={6} align="center" fillWidth>
          <Text size={clamp(Math.round((numOf(sd.cfg.bar_label_text_size) ?? 40) * k * 0.4), 10, 16)} color={labelCol as never} lineLimit={1}>{name}</Text>
          <Spacer />
          {sd.cfg.current_speed_arrow === true && curConv !== undefined ? <Icon name="mdi:arrow-down-bold" size={14} color={col("rose_current_direction_arrow", "#ff0000") as never} /> : null}
          {curConv !== undefined ? <Text size={clamp(Math.round((numOf(sd.cfg.bar_speed_text_size) ?? 40) * k * 0.4), 10, 16)} weight="semibold" lineLimit={1}>{`${fmtNumber(curConv, language, sd.out === "bft" ? 0 : 1)} ${str(sd.cfg.output_speed_unit_label) ?? UNIT_LABEL[sd.out]}`}</Text> : null}
        </HStack>
        <HStack spacing={0}>
          {segs.map(({ x, len, tc }) => (
            <ZStack key={x.j} align="center" width={len} height={22} background={x.r.color as never} backgroundOpacity={1} borderColor={col("bar_border", "#a0a0a0") as never} borderWidth={0.5}>
              {len >= 26 ? <Text size={10} color={tc as never} lineLimit={1} alignment="center" width={len}>{`${Math.round(x.pct)}%`}</Text> : <Text size={8}>{" "}</Text>}
            </ZStack>
          ))}
        </HStack>
        <HStack spacing={0}>
          {segs.map(({ x, len }) => <Text key={x.j} size={9} color={valCol as never} lineLimit={1} width={len}>{len >= 18 ? fmtNumber(x.r.from, language, 1) : " "}</Text>)}
        </HStack>
      </VStack>
    );
    return i < 2 ? wrap(`speed_bar_${i + 1}`, content, sd.id) : content;
  });

  // --- the rose ---
  const centerR = centerOn ? clamp((numOf(cc.size) ?? 60) * 0.4, 4, 40) : 0;
  const centerText = centerOn ? fillText(str(cc.text) ?? "${calm-percentage}%", values, entityText) : "";
  const firstColor = ranges[0]!.color;
  const roseNode = (
    <ZStack align="center" width={S} height={S}>
      {bgPath ? <Image path={bgPath} width={S} height={S} contentMode="fit" opacity={0.9} /> : null}
      <Path d={grid} viewBox="0 0 200 200" stroke={lineCol as never} strokeWidth={0.6} width={S} height={S} />
      {leafPaths}
      {centerOn ? <Path d={`M${C - centerR} ${C}A${centerR} ${centerR} 0 1 1 ${C + centerR} ${C}A${centerR} ${centerR} 0 1 1 ${C - centerR} ${C}Z`} viewBox="0 0 200 200" fill={(cssColour(colors.rose_center_background) ?? firstColor) as never} stroke={lineCol as never} strokeWidth={0.6} width={S} height={S} /> : null}
      {arrow}
      {centerOn && centerText ? <Text size={fz(numOf(cc.text_size) ?? 40, 9, 22)} weight="semibold" color={(cssColour(colors.rose_center_percentage) ?? textOn(firstColor)) as never} lineLimit={1} alignment="center" width={Math.round(centerR * 2 * (S / 200))}>{centerText}</Text> : null}
      {Array.from({ length: circleCount }, (_, i) => {
        const r = (R * (i + 1)) / circleCount;
        const v = (outer * (i + 1)) / circleCount;
        return <Text key={`lg${i}`} size={fz(numOf(rc.circle_legend_text_size) ?? 30, 8, 13)} color={(cssColour(colors.rose_percentages) ?? "secondary") as never} lineLimit={1} alignment="center" width={32} offsetX={Math.round(r * 0.7 * (S / 200)) + 2} offsetY={-Math.round(r * 0.7 * (S / 200))}>{`${fmtNumber(v, language, v < 10 ? 1 : 0)}%`}</Text>;
      })}
      {labels.map((l, i) => {
        const a = ((l.deg + rot) * Math.PI) / 180, rr = ((R + 10) * S) / 200;
        const size = fz(l.size * 0.9, 9, 20);
        return <Text key={`d${i}`} size={size} weight="semibold" color={l.color as never} lineLimit={1} alignment="center" width={Math.ceil(l.text.length * size * 0.9) + 6} offsetX={Math.round(Math.sin(a) * rr)} offsetY={-Math.round(Math.cos(a) * rr)}>{l.text}</Text>;
      })}
    </ZStack>
  );
  const roseWrapped = wrap("windrose", roseNode, dirId);

  const body = pairs.length === 0 ? (
    <Text size={13} color="secondary" alignment="center" fillWidth>{loading ? s.loading : s.noData}</Text>
  ) : barRight ? (
    <HStack spacing={8} align="top" fillWidth>{roseWrapped}<VStack spacing={8} align="leading">{barNodes}</VStack></HStack>
  ) : <VStack spacing={8} align="center" fillWidth>{roseWrapped}</VStack>;
  const topButtons = btnLoc === "top" || btnLoc === "top-below-text" ? buttonRows : null;
  const bottomButtons = btnLoc === "bottom" || btnLoc === "bottom-above-text" ? buttonRows : null;
  const topText = block("top"), bottomText = block("bottom");
  const clamped = win.clampedFrom !== undefined;
  void MAX_DAYS;

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline" lineLimit={1}>{str(cfg.title)}</Text> : null}
      {btnLoc === "top" ? topButtons : null}
      {topText}
      {btnLoc === "top-below-text" ? topButtons : null}
      {cornerRow("top_left", "top_right")}
      {body}
      {cornerRow("bottom_left", "bottom_right")}
      {btnLoc === "bottom-above-text" ? bottomButtons : null}
      {bottomText}
      {btnLoc === "bottom" ? bottomButtons : null}
      {barRight ? null : barNodes}
      {clamped ? <Text size={11} color="secondary" alignment="center" fillWidth>{s.tooLong(MAX_DAYS)}</Text> : null}
      {failed ? <Text size={12} color="error">{failed}</Text> : null}
    </VStack>
  );
}
