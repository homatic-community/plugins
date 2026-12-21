// Drawing helpers shared by the card's layout code: circles, rounded elbow lines and animated dots.
import type { ReactNode } from "react";
import { Path, VStack, arcPath } from "@homatic/sdk";
import { round2 } from "./util.ts";

export type Pt = readonly [number, number];
export interface Canvas { W: number; H: number }

/** A polyline with rounded corners (radius `r`) as a Path `d`. */
export function elbow(points: readonly Pt[], r = 14): string {
  const p = points;
  if (p.length < 2) return "";
  let d = `M${round2(p[0]![0])} ${round2(p[0]![1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1]!, b = p[i]!, c = p[i + 1]!;
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    if (rr <= 0.5) { d += `L${round2(b[0])} ${round2(b[1])}`; continue; }
    const s: Pt = [b[0] + ((a[0] - b[0]) / l1) * rr, b[1] + ((a[1] - b[1]) / l1) * rr];
    const e: Pt = [b[0] + ((c[0] - b[0]) / l2) * rr, b[1] + ((c[1] - b[1]) / l2) * rr];
    d += `L${round2(s[0])} ${round2(s[1])}Q${round2(b[0])} ${round2(b[1])} ${round2(e[0])} ${round2(e[1])}`;
  }
  const last = p[p.length - 1]!;
  return d + `L${round2(last[0])} ${round2(last[1])}`;
}
export const pathLength = (points: readonly Pt[]): number => points.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - points[i]![0], q[1] - points[i]![1]), 0);

export interface LineOpts { key: string; points: readonly Pt[]; color: string; active: boolean; speed?: number; idleColor?: string; idleOpacity?: number; width?: number; dots?: boolean }
/** A flow line: a thin base line plus, while active, dots travelling along it (`speed` in canvas units per second, negative = backwards). */
export function flowLine(c: Canvas, o: LineOpts): ReactNode[] {
  const d = elbow(o.points), box = { viewBox: `0 0 ${c.W} ${c.H}`, width: c.W, height: c.H } as const;
  const out: ReactNode[] = [<Path key={`${o.key}b`} d={d} stroke={o.active ? o.color : o.idleColor ?? o.color} strokeWidth={o.width ?? 2} opacity={o.active ? 0.45 : o.idleOpacity ?? 0.3} lineCap="round" lineJoin="round" {...box} />];
  if (o.active && o.dots !== false) out.push(<Path key={`${o.key}d`} d={d} stroke={o.color} strokeWidth={(o.width ?? 2) + 2.5} dash={[0.1, 11]} flowSpeed={o.speed ?? 30} lineCap="round" lineJoin="round" {...box} />);
  return out;
}
export const ring = (c: Canvas, key: string, cx: number, cy: number, r: number, color: string, width = 2, opacity?: number): ReactNode => (
  <Path key={key} d={arcPath(cx, cy, r, 0, 360)} stroke={color} strokeWidth={width} opacity={opacity} viewBox={`0 0 ${c.W} ${c.H}`} width={c.W} height={c.H} />
);
/** Puts `node` (of size w×h) with its centre at (x, y) of the canvas. */
export function placeAt(c: Canvas, key: string, x: number, y: number, w: number, h: number, node: ReactNode): ReactNode {
  return <VStack key={key} spacing={0} align="center" width={w} height={h} offsetX={Math.round(x - c.W / 2)} offsetY={Math.round(y - c.H / 2)}>{node}</VStack>;
}
