import { useEffect, useRef, useState } from "react";
import { HStack, Slider, Spacer, Text, VStack, ZStack, useLayout, useNow, useService } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { cardPx, clampPct, cssHex, lowestProgress, nativeOf, num, progressOf, specFor, valueOfProgress, type Call, type SliderCfg, type Spec } from "./model.ts";
import type { Strings } from "./strings.ts";

const parsePx = (v: unknown): number | undefined => { const m = typeof v === "string" ? /^\s*(\d+(?:\.\d+)?)px\s*$/.exec(v) : null; return m ? Number(m[1]) : undefined; };

/** The slider of my-slider-v2 (and my-slider, and the one inside my-button) for one entity. */
export function SliderView({ cfg, e, s, defaultHeight = 50 }: { cfg: SliderCfg; e: HassEntity; s: Strings; defaultHeight?: number }) {
  const call = useService();
  const layout = useLayout();
  const spec = specFor(e, cfg);
  const seek = spec.mode === "seekbar";
  const now = useNow(seek ? 1000 : 3_600_000);
  const [drag, setDrag] = useState<number | null>(null);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (spec.error) {
    const [kind, a, b] = spec.error.split(":");
    return <Text color="warning">{kind === "mode" ? s.mode(a!, e.entity_id) : kind === "attribute" ? s.attribute(a!, b!) : s.unsupported(a!)}</Text>;
  }
  const vertical = cfg.vertical ?? spec.vertical;
  const flipped = cfg.flipped ?? spec.flipped;
  const inverse = cfg.inverse ?? spec.inverse;
  const minT = num(cfg.minThreshold, 15), maxT = num(cfg.maxThreshold, 75);

  // Value shown: the entity's (a playing seekbar moves on), or the finger's.
  let value = spec.value;
  if (seek && e.state === "playing") {
    const upd = Date.parse(String(e.attributes.media_position_updated_at));
    if (!Number.isNaN(upd)) value = Math.min(spec.max, spec.value + (now - upd) / 1000);
  }
  const shown = drag ?? (spec.toggle ? (spec.value > 0 ? 100 : minT) : value);

  const toProgress = (v: number) => (spec.toggle ? clampPct(v) : progressOf(spec, v, cfg));
  const lo = spec.toggle ? 0 : lowestProgress(spec, cfg);
  const ends = [nativeOf(lo, inverse, flipped), nativeOf(100, inverse, flipped)];
  const nMin = Math.min(...ends), nMax = Math.max(...ends);
  const fromNative = (n: number) => {
    const p = inverse !== flipped ? 100 - n : n;
    return spec.toggle ? p : valueOfProgress(spec, p, cfg);
  };

  const run = async (groups: Call[][]) => {
    for (const g of groups) await Promise.all(g.map((c) => call(c.domain, c.service, c.data, { entity_id: String(c.data.entity_id) }).catch(() => {})));
  };
  const intervalMs = Math.max(0, num(cfg.intermediateInterval, 100));
  const onChange = (n: number) => {
    const v = fromNative(n);
    setDrag(v);
    if (cfg.intermediate === true && !spec.toggle && !spec.disabled && Date.now() - last.current >= intervalMs) { last.current = Date.now(); void run(spec.calls(v)); }
  };
  const onEnd = (n: number) => {
    const v = fromNative(n);
    if (spec.disabled) { setDrag(null); return; }
    if (spec.toggle) { setDrag(null); if (v >= maxT) void run(spec.calls(v)); return; }
    setDrag(v);
    void run(spec.calls(v));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDrag(null), 1500);
  };

  // Size: `styles: card:` height / width in px, or the old height option.
  const wantH = cardPx(cfg.styles, "height") ?? parsePx(cfg.height);
  const wantW = cardPx(cfg.styles, "width") ?? parsePx(cfg.width);
  const thickness = Math.min(240, Math.max(16, vertical ? wantW ?? 60 : wantH ?? defaultHeight));
  const length = Math.min(400, Math.max(60, vertical ? wantH ?? 180 : wantW ?? layout.width - 16));
  const color = spec.track ? undefined : cfg.colorFromEntity === true && spec.color ? spec.color : cssHex(cfg.mainSliderColor) ?? "accent";
  const trackProps = spec.track === "hue" ? { trackStyle: "hue" as const } : spec.track === "colorTemperature" ? { trackStyle: "colorTemperature" as const }
    : spec.track === "saturation" ? { trackStyle: "gradient" as const, gradient: ["#ffffff", spec.color ?? "#ff0000"] } : {};

  const perUnit = cfg.showMin === true && spec.max !== 0 ? 100 / spec.max : (100 - lo) / (spec.max - spec.min);
  const label = cfg.label === true ? String(e.attributes.friendly_name ?? e.entity_id.split(".")[1]) : typeof cfg.label === "string" && !cfg.label.includes("[[[") ? cfg.label : "";
  const valueText = String(Math.round(shown * 100) / 100);
  const markers = Array.isArray(cfg.markers) ? cfg.markers.filter((m) => typeof m?.value === "number") : [];
  const dim = (spec: Spec) => (spec.disabled ? 0.5 : 1);

  const slider = (
    <Slider thumb={false} cornerRadius={12}
      {...(vertical ? { height: length } : { fillWidth: true })}
      orientation={vertical ? "vertical" : "horizontal"} thickness={thickness}
      value={Math.min(nMax, Math.max(nMin, nativeOf(toProgress(shown), inverse, flipped)))} min={nMin} max={nMax}
      step={spec.toggle ? 0 : Math.max(0.01, spec.step * perUnit)}
      color={color ?? "accent"} {...trackProps} disabled={spec.disabled} accessibilityLabel={label || e.entity_id}
      opacity={dim(spec)} onChange={({ value: n }) => onChange(n)} onEnd={({ value: n }) => onEnd(n)}
    />
  );
  const showVal = cfg.showValue === true && drag !== null;
  const bubble = showVal ? <Text monospacedDigit weight="semibold" background="accent" backgroundOpacity={0.3} cornerRadius={8} padding={4}>{valueText}</Text> : null;
  const overlay = label || showVal ? (vertical ? (
    <VStack spacing={4} padding={6} align="center" width={thickness} height={length}>
      {label ? <Text style="caption" weight="medium" lineLimit={1}>{label}</Text> : null}
      <Spacer />
      {bubble}
    </VStack>
  ) : (
    <HStack spacing={8} padding={12} fillWidth height={thickness}>
      {label ? <Text lineLimit={1} weight="medium">{label}</Text> : null}
      <Spacer />
      {bubble}
    </HStack>
  )) : null;
  const marks = markers.map((m, i) => {
    const f = nativeOf(toProgress(Number(m.value)), inverse, flipped) / 100;
    const pos = Math.round(Math.min(1, Math.max(0, f)) * length);
    return vertical
      ? <VStack key={i} width={thickness} height={2} background="primary" backgroundOpacity={0.6} offsetY={length - pos} />
      : <VStack key={i} width={2} height={thickness} background="primary" backgroundOpacity={0.6} offsetX={pos} />;
  });
  return (
    <ZStack align={vertical ? "topLeading" : "leading"} fillWidth={!vertical}>
      {slider}
      {marks}
      {overlay}
    </ZStack>
  );
}
