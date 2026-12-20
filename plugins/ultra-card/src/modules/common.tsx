/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// Shared pieces of the module renderers: inherited text, state formatting, unified templates.
import { Icon, Text, useEntity, useTemplate } from "../ui.ts";
import { type HassEntity, type JSONValue } from "@homatic/sdk";
import { fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { at, clamp, fmtNumber, num, parseUnified, str, transform, unitOf, type Obj } from "../model.ts";
import type { Strings } from "../strings.ts";
import type { Gestures, useRun } from "../actions.tsx";

/** What every module renderer gets. */
export interface ModuleProps {
  m: Obj;
  path: string;
  /** Parsed unified template of the module (if any). */
  tpl?: Obj;
  run: ReturnType<typeof useRun>;
  /** The module's own gestures (for modules that place them on an inner control). */
  g: Gestures;
}

interface TProps {
  children: string | number;
  size?: number;
  weight?: "regular" | "medium" | "semibold" | "bold";
  color?: Color;
  align?: "leading" | "center" | "trailing";
  lines?: number;
  style?: "title" | "headline" | "body" | "subheadline" | "caption";
  transform?: string;
  mono?: boolean;
  fill?: boolean;
}

/** Text with the inherited design (colour, size, weight, alignment, transform) under its own options. */
export function T(p: TProps) {
  const env = useEnv();
  const t = env.text;
  const size = p.size ?? t.size;
  const color = p.color ?? t.color;
  const weight = p.weight ?? t.weight;
  const align = p.align ?? t.align;
  const lines = p.lines ?? t.lines;
  const text = transform(String(p.children), p.transform ?? t.transform);
  return (
    <Text
      {...(p.style ? { style: p.style } : {})}
      {...(size !== undefined ? { size: clamp(Math.round(size), 8, 96) } : {})}
      {...(weight ? { weight } : {})}
      {...(color ? { color } : {})}
      {...(align ? { alignment: align } : {})}
      {...(lines ? { lineLimit: clamp(lines, 1, 10) } : {})}
      {...(p.mono ? { monospacedDigit: true } : {})}
      {...(p.fill ? { fillWidth: true } : {})}
    >
      {text.slice(0, 1000)}
    </Text>
  );
}

/** An icon with a size in points (Icon caps at 64). */
export function Ic({ name, size, color, opacity }: { name: string | undefined; size?: number; color?: Color; opacity?: number }) {
  if (!name) return null;
  return <Icon name={name.slice(0, 64)} size={clamp(Math.round(size ?? 24), 8, 64)} {...(color ? { color } : {})} {...(opacity !== undefined ? { opacity } : {})} />;
}

const OPENING = ["door", "window", "garage_door", "opening"];
const DETECT = ["motion", "occupancy", "moisture", "smoke", "gas", "sound", "vibration", "tamper", "problem", "safety"];

/** The state (or an attribute) for display: translated, number with unit and precision. */
export function fmtState(e: HassEntity, s: Strings, opts: { attribute?: string; units?: boolean } = {}): string {
  const raw = opts.attribute ? e.attributes[opts.attribute] : e.state;
  if (raw === undefined || raw === null) return opts.attribute ? "" : s.state.unknown!;
  if (typeof raw === "object") return JSON.stringify(raw).slice(0, 200);
  const v = String(raw);
  const n = num(v);
  const unit = opts.attribute ? "" : unitOf(e);
  if (n !== undefined && /^-?[0-9.]+(e-?\d+)?$/i.test(v.trim())) {
    const prec = num(e.attributes.display_precision);
    const text = fmtNumber(n, prec);
    return opts.units !== false && unit ? `${text} ${unit}` : text;
  }
  if (!opts.attribute && e.attributes.device_class === "timestamp") {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString();
  }
  if (!opts.attribute && e.entity_id?.startsWith("binary_sensor.") && (v === "on" || v === "off")) {
    const dc = String(e.attributes.device_class ?? "");
    const key = OPENING.includes(dc) ? (v === "on" ? "open" : "closed") : DETECT.includes(dc) ? (v === "on" ? "detected" : "clear") : dc === "lock" ? (v === "on" ? "unlocked" : "locked") : dc === "presence" ? (v === "on" ? "home" : "not_home") : v;
    return s.state[key] ?? v;
  }
  return s.state[v] ?? v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/** Variables a unified template gets for its entity (like Ultra Card's entity context). */
export function entityVars(id: string | undefined, e: HassEntity, extra: Obj = {}): Record<string, JSONValue> {
  const name = str(extra.name) ?? String(e.attributes.friendly_name ?? id ?? "");
  return {
    entity: id ?? "", state: e.state, name, attributes: e.attributes as Obj, unit: unitOf(e), domain: id ? id.split(".")[0]! : "",
    device_class: String(e.attributes.device_class ?? ""), friendly_name: String(e.attributes.friendly_name ?? ""),
    state_number: num(e.state) ?? null, state_boolean: ["on", "true", "yes"].includes(e.state), config: extra,
  };
}

/** The parsed `unified_template` of `el` (at `path`), when enabled and within the card's template budget. */
export function useUnified(el: Obj, path: string, entityId: string | undefined): Obj | undefined {
  const env = useEnv();
  const e = useEntity(entityId);
  const on = el.unified_template_mode === true && !!str(el.unified_template);
  const p = at(path, "unified_template");
  const allowed = on && env.budget.has(p);
  const t = useTemplate(allowed ? p : null, { variables: entityVars(entityId, e, { name: str(el.name) ?? null, text: str(el.text) ?? null }) });
  if (!allowed) return undefined;
  if (t.error) return { _error: true };
  return parseUnified(t.result);
}

/** Colour from a unified template key, else the configured one. */
export const tplColor = (tpl: Obj | undefined, key: string, fallback: unknown): Color | undefined => fg(tpl?.[key]) ?? fg(fallback);

/** Plain text of a unified template (`state_text`, then `content`). */
export const tplText = (tpl: Obj | undefined): string | undefined => (tpl && !tpl._error ? str(tpl.state_text) ?? str(tpl.content) : undefined);
