// Pure helpers of the UV index card: risk levels and the pyramid geometry.
export const COLOURS = { idle: "#EDEDED", low: "#4caf50", moderate: "#ffeb3b", high: "#ff9800", veryHigh: "#f44336", extreme: "#8a2be2" } as const;

/** Risk level 0–4 of a UV index: low below 3, moderate below 6, high below 8, very high below 11, else extreme. */
export const levelOf = (uv: number) => (uv >= 11 ? 4 : uv >= 8 ? 3 : uv >= 6 ? 2 : uv >= 3 ? 1 : 0);

/** The colour of stripe `k` (1 = bottom, 12 = top) when the index is `uv`. */
export function stripeColour(k: number, uv: number): string {
  if (uv < k) return COLOURS.idle;
  return k >= 11 ? COLOURS.extreme : k >= 8 ? COLOURS.veryHigh : k >= 6 ? COLOURS.high : k >= 3 ? COLOURS.moderate : COLOURS.low;
}

const r = (n: number) => Math.round(n * 100) / 100;
/** Trapezoid of stripe `k` of the pyramid in a 162×136 box: 12 stripes from the base (k = 1) to the tip (k = 12). */
export function stripePath(k: number): string {
  const base = 122, pitch = 10.2, h = 8.4, top = 3, apexX = 81, bottomHalf = 80, height = 129;
  const yb = base - (k - 1) * pitch, yt = yb - h;
  const hw = (y: number) => (bottomHalf * Math.max(0, y - top)) / height;
  return `M${r(apexX - hw(yb))} ${r(yb)}L${r(apexX + hw(yb))} ${r(yb)}L${r(apexX + hw(yt))} ${r(yt)}L${r(apexX - hw(yt))} ${r(yt)}Z`;
}
export const BASE_PATH = "M1 125.4L161 125.4L161 132.8L1 132.8Z";

/** The UV value shown: the sensor's number, 0 while it is unknown. */
export const uvOf = (state: string | undefined): number => { const n = parseFloat(state ?? ""); return Number.isFinite(n) ? n : 0; };
