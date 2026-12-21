import type { ReactNode } from "react";
import { Path, Text, VStack, ZStack, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import {
  DEFAULT_HIGHLIGHTS, arcD, boxText, circle, clamp, clippedArcs, clippedDisc, cssColor, highlightsOf, isObj, lengthOf, numOf, pt, round2, splitAlpha, str, type Highlight, type Obj,
} from "./model.ts";
import { strings } from "./strings.ts";

const flag = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : v === "false" ? false : v === "true" ? true : def);

export default function CanvasGaugeCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width: cardWidth } = useLayout();
  const id = str(config.entity);
  const e = useEntity(id);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (config.gauge !== undefined && !isObj(config.gauge)) return <Text color="error">{s.badGauge}</Text>;
  const g: Obj = isObj(config.gauge) ? config.gauge : {};
  const linear = g.type === "linear-gauge";
  const W0 = clamp(numOf(g.width) ?? (linear ? 150 : 200), 40, 1000);
  const H0 = clamp(numOf(g.height) ?? (linear ? 400 : 200), 40, 1000);
  const display = Math.min(W0, Math.max(80, cardWidth - 16));
  const px = display / W0; // display points per gauge pixel
  const cardH = numOf(config.card_height);
  const viewH = cardH !== undefined && cardH > 0 ? Math.min(H0, cardH) : H0;
  const W = Math.round(W0 * px), H = Math.round(viewH * px);
  const vb = `0 0 ${W0} ${viewH}`;
  const common = { viewBox: vb, width: W, height: H } as const;

  const min = numOf(g.minValue) ?? 0, maxRaw = numOf(g.maxValue) ?? 100;
  const max = maxRaw === min ? min + 1 : maxRaw;
  const value = numOf(e.state);
  const frac = value === undefined ? undefined : clamp((value - min) / (max - min), 0, 1);
  const col = (key: string, def: string): { color: string; alpha: number } => { const c = splitAlpha(cssColor(g[key]) ?? def); return { color: c.color ?? def, alpha: c.alpha }; };
  const nodes: ReactNode[] = [];
  const labels: ReactNode[] = [];
  const at = (x: number, y: number) => ({ offsetX: Math.round(x * px - W / 2), offsetY: Math.round(y * px - H / 2) });
  const txt = (key: string, x: number, y: number, text: string, size: number, color: string, extra: Record<string, unknown> = {}) =>
    labels.push(<Text key={key} size={Math.round(clamp(size * px, 8, 60))} color={color} lineLimit={1} {...at(x, y)} {...extra}>{text}</Text>);
  const path = (key: string, d: string, p: Record<string, unknown>) => { if (d) nodes.push(<Path key={key} d={d.slice(0, 8000)} {...common} {...p} />); };

  const majors = (Array.isArray(g.majorTicks) ? g.majorTicks.map(String) : ["0", "20", "40", "60", "80", "100"]).slice(0, 40);
  const minorN = clamp(Math.round(numOf(g.minorTicks) ?? 10), 0, 20);
  const highlights: Highlight[] = (g.highlights === false || g.highlights === "false") ? [] : highlightsOf(g.highlights) ?? DEFAULT_HIGHLIGHTS;
  const strokeTicks = flag(g.strokeTicks, true);

  if (!linear) {
    // ---- radial gauge: coordinates are in gauge pixels, the plate centred in the gauge ----
    const cx = W0 / 2, cy = H0 / 2, R = Math.min(W0, H0) / 2;
    const k = R / 100;
    const startA = numOf(g.startAngle) ?? 45, sweep = clamp(numOf(g.ticksAngle) ?? 270, 1, 360);
    const from = 180 + startA;
    const borders = flag(g.borders, true);
    const bo = borders ? clamp(numOf(g.borderOuterWidth) ?? 3, 0, 30) : 0, bm = borders ? clamp(numOf(g.borderMiddleWidth) ?? 3, 0, 30) : 0, bi = borders ? clamp(numOf(g.borderInnerWidth) ?? 3, 0, 30) : 0;
    const shadow = borders ? clamp(numOf(g.borderShadowWidth) ?? 3, 0, 30) : 0;
    let r = R - shadow * k;
    if (shadow > 0) { const c = col("colorBorderShadow", "#222222"); path("bsh", clippedDisc(cx, cy, R, viewH), { fill: c.color, opacity: 0.25 * c.alpha }); }
    for (const [key, w, def] of [["Outer", bo, "#dddddd"], ["Middle", bm, "#eeeeee"], ["Inner", bi, "#e8e8e8"]] as [string, number, string][]) {
      if (w > 0) { const c = col(`colorBorder${key}`, def); path(`b${key}`, clippedDisc(cx, cy, r, viewH), { fill: c.color, opacity: c.alpha }); r -= w * k; }
    }
    const plate = col("colorPlate", "#ffffff");
    path("plate", clippedDisc(cx, cy, r, viewH), { fill: plate.color, opacity: plate.alpha });
    const Rp = r;
    const hw = clamp(numOf(g.highlightsWidth) ?? 15, 0, 60) * k;
    const rOut = Rp * 0.94;
    const rTick = rOut - hw - 0.02 * Rp; // ticks start inside the highlight band
    // The bar (a progress ring) is off unless barWidth is set.
    const barW = clamp(numOf(g.barWidth) ?? 0, 0, 100) * k;
    const rNumFloor = rTick - 0.1 * Rp;
    if (barW > 0) {
      const rb = rNumFloor - 0.18 * Rp - barW / 2;
      const track = col("colorBar", "#eeeeee");
      path("bar", clippedArcs(cx, cy, rb, from, sweep, viewH), { stroke: track.color, strokeWidth: barW, opacity: track.alpha, lineCap: "butt" });
      if (flag(g.barProgress, true) && frac !== undefined && frac > 0) { const p = col("colorBarProgress", "#327eb3"); path("barp", clippedArcs(cx, cy, rb, from, frac * sweep, viewH), { stroke: p.color, strokeWidth: barW, opacity: p.alpha, lineCap: "butt" }); }
    }
    // Highlights: the outermost band.
    if (hw > 0) {
      const rh = rOut - hw / 2;
      highlights.forEach((h, i) => {
        const a = clamp((h.from - min) / (max - min), 0, 1), b = clamp((h.to - min) / (max - min), 0, 1);
        if (b <= a) return;
        const c = splitAlpha(h.color);
        path(`h${i}`, clippedArcs(cx, cy, rh, from + a * sweep, (b - a) * sweep, viewH), { stroke: c.color, strokeWidth: hw, opacity: c.alpha, lineCap: g.highlightsLineCap === "round" ? "round" : "butt" });
      });
    }
    // Ticks.
    const majorLen = 0.08 * Rp, minorLen = 0.045 * Rp;
    const majorC = col("colorMajorTicks", "#444444"), minorC = col("colorMinorTicks", "#666666");
    const nMaj = Math.max(1, majors.length - 1);
    let dMaj = "", dMin = "";
    const line = (a: number, len: number) => {
      const [x1, y1] = pt(cx, cy, rTick, a), [x2, y2] = pt(cx, cy, rTick - len, a);
      return y1 > viewH || y2 > viewH ? "" : `M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`;
    };
    for (let i = 0; i <= nMaj; i++) {
      dMaj += line(from + (i / nMaj) * sweep, majorLen);
      if (i < nMaj && minorN > 1) for (let j = 1; j < minorN; j++) dMin += line(from + ((i + j / minorN) / nMaj) * sweep, minorLen);
    }
    if (strokeTicks) path("tring", clippedArcs(cx, cy, rTick, from, sweep, viewH), { stroke: majorC.color, strokeWidth: 0.6 * k, opacity: majorC.alpha });
    if (dMin) path("tmin", dMin, { stroke: minorC.color, strokeWidth: Math.max(0.5, numOf(g.ticksWidthMinor) ?? 1) * k, opacity: minorC.alpha });
    path("tmaj", dMaj, { stroke: majorC.color, strokeWidth: Math.max(0.5, numOf(g.ticksWidth) ?? 2) * k, opacity: majorC.alpha });
    // Numbers.
    const numC = col("colorNumbers", "#444444");
    // Shrunk to the arc between two majors, so neighbouring labels never run into each other.
    const longest = Math.max(1, ...majors.map((m) => m.length));
    const step = (rNumFloor * sweep * Math.PI) / 180 / nMaj;
    const numSize = Math.min((numOf(g.fontNumbersSize) ?? 20) * k * 0.85, step / (0.6 * longest + 0.25));
    const rNum = rNumFloor - numSize * 0.55;
    if (g.fontNumbersSize !== 0)
      majors.forEach((label, i) => { const [x, y] = pt(cx, cy, rNum, from + (i / nMaj) * sweep); if (y + numSize * 0.6 <= viewH) txt(`n${i}`, x, y, label, numSize, numC.color, { opacity: numC.alpha }); });
    // Title and units.
    if (str(g.title)) { const c = col("colorTitle", "#888888"); txt("title", cx, cy - 0.2 * Rp, String(g.title), (numOf(g.fontTitleSize) ?? 24) * k * 0.62, c.color, { opacity: c.alpha, weight: "medium" }); }
    if (str(g.units)) { const c = col("colorUnits", "#888888"); txt("units", cx, cy + 0.3 * Rp, String(g.units), (numOf(g.fontUnitsSize) ?? 22) * k * 0.62, c.color, { opacity: c.alpha }); }
    // Needle and its hub.
    if (flag(g.needle, true) && frac !== undefined) {
      const a = from + frac * sweep;
      const tipR = Rp * (clamp(numOf(g.needleEnd) ?? 85, 10, 100) / 100) , tailR = Rp * (clamp(numOf(g.needleStart) ?? 20, 0, 60) / 100);
      const width = (numOf(g.needleWidth) ?? 3) * k;
      const needleC = col("colorNeedle", "#f08080");
      const [tx, ty] = pt(cx, cy, tipR, a);
      let d: string;
      if (g.needleType === "line") {
        const [bx, by] = pt(cx, cy, -tailR, a);
        d = `M${round2(bx)} ${round2(by)}L${round2(tx)} ${round2(ty)}`;
        if (flag(g.needleShadow, true)) path("nsh", d, { stroke: "#000000", strokeWidth: width + 1, opacity: 0.15, lineCap: "round" });
        path("needle", d, { stroke: needleC.color, strokeWidth: width, opacity: needleC.alpha, lineCap: "round" });
      } else {
        const ang = ((a) * Math.PI) / 180, nx = Math.cos(ang) * width, ny = Math.sin(ang) * width;
        const [bx, by] = pt(cx, cy, -tailR, a);
        d = `M${round2(tx)} ${round2(ty)}L${round2(cx + nx)} ${round2(cy + ny)}L${round2(bx)} ${round2(by)}L${round2(cx - nx)} ${round2(cy - ny)}Z`;
        path("needle", d, { fill: needleC.color, stroke: col("colorNeedleEnd", "#ffa07a").color, strokeWidth: 0.5 * k, lineJoin: "round", opacity: needleC.alpha });
      }
    }
    const hub = (numOf(g.needleCircleSize) ?? 10) * k;
    if (flag(g.needleCircleOuter, true) && hub > 0) { const c = col("colorNeedleCircleOuter", "#f0f0f0"); path("hubo", circle(cx, cy, hub), { fill: c.color, opacity: c.alpha, stroke: "#00000033", strokeWidth: 0.6 * k }); }
    if (flag(g.needleCircleInner, true) && hub > 0) { const c = col("colorNeedleCircleInner", "#e8e8e8"); path("hubi", circle(cx, cy, hub * 0.6), { fill: c.color, opacity: c.alpha }); }
    // Value box.
    if (flag(g.valueBox, true) && value !== undefined) {
      const bg = col("colorValueBoxBackground", "#babab2"), tc = col("colorValueText", "#444444");
      const size = (numOf(g.fontValueSize) ?? 40) * k * 0.55;
      const y = cy + 0.62 * Rp;
      if (y + size * 0.7 <= viewH) labels.push(<Text key="value" size={Math.round(clamp(size * px, 9, 48))} weight="semibold" monospacedDigit color={tc.color} background={bg.color} backgroundOpacity={bg.alpha} cornerRadius={Math.min(24, numOf(g.valueBoxBorderRadius) ?? 3)} padding={Math.round(3 * px)} lineLimit={1} {...at(cx, y)}>{boxText(value, clamp(Math.round(numOf(g.valueInt) ?? 3), 1, 6), clamp(Math.round(numOf(g.valueDec) ?? 2), 0, 6))}</Text>);
    }
  } else {
    // ---- linear gauge: a bar along the long side, ticks and numbers beside it ----
    const horizontal = W0 > H0;
    const barW = clamp(numOf(g.barWidth) ?? 20, 2, 100);
    const len = (horizontal ? W0 : H0) * 0.82, off = ((horizontal ? W0 : H0) - len) / 2;
    const cross = (horizontal ? H0 : W0) / 2;
    const P = (along: number, across: number): [number, number] => (horizontal ? [off + along, across] : [across, off + len - along]);
    const bar = col("colorBar", "#eeeeee"), prog = col("colorBarProgress", "#327eb3");
    const seg = (a: number, b: number, across: number) => { const [x1, y1] = P(a * len, across), [x2, y2] = P(b * len, across); return `M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`; };
    const barAcross = horizontal ? cross - 0.1 * cross : cross * 0.8;
    path("bar", seg(0, 1, barAcross), { stroke: bar.color, strokeWidth: barW, opacity: bar.alpha, lineCap: g.barBeginCircle === false ? "butt" : "round" });
    if (barW > 0) highlights.forEach((h, i) => {
      const a = clamp((h.from - min) / (max - min), 0, 1), b = clamp((h.to - min) / (max - min), 0, 1);
      if (b > a) { const c = splitAlpha(h.color); path(`h${i}`, seg(a, b, barAcross), { stroke: c.color, strokeWidth: Math.min(barW, clamp(numOf(g.highlightsWidth) ?? 10, 0, 60)), opacity: c.alpha }); }
    });
    if (flag(g.barProgress, true) && frac !== undefined && frac > 0) path("barp", seg(0, frac, barAcross), { stroke: prog.color, strokeWidth: Math.max(1, barW * 0.5), opacity: prog.alpha, lineCap: "round" });
    const side = g.tickSide === "left" ? -1 : 1;
    const tickAcross = barAcross + side * (barW / 2 + 4);
    const majorC = col("colorMajorTicks", "#444444"), minorC = col("colorMinorTicks", "#666666"), numC = col("colorNumbers", "#444444");
    const nMaj = Math.max(1, majors.length - 1);
    let dMaj = "", dMin = "";
    const tick = (f: number, l: number) => { const [x1, y1] = P(f * len, tickAcross), [x2, y2] = P(f * len, tickAcross + side * l); return `M${round2(x1)} ${round2(y1)}L${round2(x2)} ${round2(y2)}`; };
    for (let i = 0; i <= nMaj; i++) {
      dMaj += tick(i / nMaj, 10);
      if (i < nMaj && minorN > 1) for (let j = 1; j < minorN; j++) dMin += tick((i + j / minorN) / nMaj, 5);
    }
    if (dMin) path("tmin", dMin, { stroke: minorC.color, strokeWidth: 1, opacity: minorC.alpha });
    path("tmaj", dMaj, { stroke: majorC.color, strokeWidth: 2, opacity: majorC.alpha });
    if (strokeTicks) path("tline", seg(0, 1, tickAcross), { stroke: majorC.color, strokeWidth: 1, opacity: majorC.alpha });
    const numSize = (numOf(g.fontNumbersSize) ?? 18) * 0.85;
    if (g.fontNumbersSize !== 0) majors.forEach((label, i) => { const [x, y] = P((i / nMaj) * len, tickAcross + side * (10 + (horizontal ? numSize * 0.9 : numSize * 1.1))); txt(`n${i}`, x, y, label, numSize, numC.color, { opacity: numC.alpha }); });
    if (flag(g.needle, true) && frac !== undefined && g.needleSide !== "none") {
      const c = col("colorNeedle", "#f08080");
      const [x, y] = P(frac * len, barAcross - side * (barW / 2 + 2));
      const s2 = 6;
      const d = horizontal ? `M${round2(x)} ${round2(y + side * 0)}L${round2(x - s2)} ${round2(y - side * s2 * 1.6)}L${round2(x + s2)} ${round2(y - side * s2 * 1.6)}Z` : `M${round2(x)} ${round2(y)}L${round2(x - side * s2 * 1.6)} ${round2(y - s2)}L${round2(x - side * s2 * 1.6)} ${round2(y + s2)}Z`;
      path("needle", d, { fill: c.color, opacity: c.alpha });
    }
    if (str(g.title)) { const c = col("colorTitle", "#888888"); txt("title", W0 / 2, 14, String(g.title), (numOf(g.fontTitleSize) ?? 24) * 0.7, c.color, { opacity: c.alpha, weight: "medium" }); }
    if (str(g.units)) { const c = col("colorUnits", "#888888"); txt("units", W0 / 2, 30, String(g.units), (numOf(g.fontUnitsSize) ?? 22) * 0.6, c.color, { opacity: c.alpha }); }
    if (flag(g.valueBox, true) && value !== undefined) {
      const bg = col("colorValueBoxBackground", "#babab2"), tc = col("colorValueText", "#444444");
      labels.push(<Text key="value" size={Math.round(clamp(16 * px, 9, 40))} weight="semibold" monospacedDigit color={tc.color} background={bg.color} backgroundOpacity={bg.alpha} cornerRadius={3} padding={3} lineLimit={1} {...at(W0 / 2, viewH - 14)}>{boxText(value, clamp(Math.round(numOf(g.valueInt) ?? 3), 1, 6), clamp(Math.round(numOf(g.valueDec) ?? 2), 0, 6))}</Text>);
    }
  }

  // The name in a shadow band under the gauge.
  const name = str(config.name);
  const sh = lengthOf(config.shadow_height, viewH);
  const shadowPt = sh !== undefined ? Math.round(clamp(sh * px, 12, 120)) : undefined;
  const fontPt = lengthOf(config.font_size, 14, 14);
  const bgc = splitAlpha(cssColor(config.background_color));
  const gap = Math.round(clamp(lengthOf(config.shadow_bottom, 0) ?? 4, 0, 64) * px);
  const wrongValue = value === undefined;
  return (
    <VStack spacing={gap} align="center" fillWidth background={bgc.color} backgroundOpacity={bgc.alpha} cornerRadius={bgc.color ? 12 : undefined}>
      <ZStack width={W} height={H}>
        {nodes}
        {labels}
      </ZStack>
      {wrongValue ? <Text style="caption" color="secondary">{e.state === "unavailable" ? s.unavailable : e.state}</Text> : null}
      {name ? (
        <Text size={Math.round(clamp((fontPt ?? 14) * Math.max(px, 0.8), 9, 28))} weight="medium" color="primary" lineLimit={1} alignment="center"
          background="primary" backgroundOpacity={flag(config.dropshadow, true) ? 0.12 : 0.04} cornerRadius={8} padding={4} width={Math.round(W * 0.9)} height={shadowPt}>{name}</Text>
      ) : null}
    </VStack>
  );
}
