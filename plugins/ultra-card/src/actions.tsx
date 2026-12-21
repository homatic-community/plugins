/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
// Ultra Card actions (tap / hold / double tap, legacy click_action) → Home Assistant action configs for useAction.
import { useState } from "react";
import { Pressable, useAction } from "./ui.ts";
import { type HomaticError, type JSONValue } from "@homatic/sdk";
import type { ReactNode } from "react";
import { obj, str, type Obj } from "./model.ts";

/** Domains whose "default" tap toggles (like the original's smart default). */
const TOGGLES = ["automation", "switch", "light", "fan", "input_boolean", "lock", "cover"];

/** Resolves `default`: button → press, script/scene → turn_on, switches & co → toggle, others → more-info. */
export function smartDefault(entity: string | undefined): Obj | null {
  if (!entity) return null;
  const d = entity.split(".")[0]!;
  if (d === "button" || d === "input_button") return { action: "perform-action", perform_action: `${d}.press`, target: { entity_id: entity } };
  if (d === "script" || d === "scene") return { action: "perform-action", perform_action: `${d}.turn_on`, target: { entity_id: entity } };
  if (TOGGLES.includes(d)) return { action: "toggle", entity };
  return { action: "more-info", entity };
}

/**
 * One Ultra Card action → an HA action. `tapDefault`: a missing action means "default" (the original's handler
 * resolves undefined tap actions smartly); hold and double tap default to nothing.
 */
export function toHa(raw: JSONValue | undefined, entity: string | undefined, opts: { tapDefault?: boolean; confirm?: boolean } = {}): Obj | null {
  const a = obj(raw);
  const kind = str(a?.action) ?? (opts.tapDefault ? "default" : "nothing");
  let out: Obj | null;
  const target = str(a?.entity) ?? entity;
  switch (kind) {
    case "nothing": case "none": out = null; break;
    case "default": out = smartDefault(target); break;
    case "more-info": out = target ? { action: "more-info", entity: target } : null; break;
    case "toggle": out = target ? { action: "toggle", entity: target } : null; break;
    case "navigate": out = str(a?.navigation_path) ? { action: "navigate", navigation_path: str(a?.navigation_path)! } : null; break;
    case "url": out = { action: "url", url_path: str(a?.url_path) ?? "" }; break;
    case "perform-action": case "call-service": {
      const svc = str(a?.perform_action) ?? str(a?.service);
      if (!svc) { out = null; break; }
      const data = obj(a?.data) ?? obj(a?.service_data);
      const t = obj(a?.target);
      out = { action: "perform-action", perform_action: svc };
      if (data) out.data = data;
      if (t) out.target = t;
      if (!data && !t && target) out.target = { entity_id: target };
      break;
    }
    default: out = null; // assist and unknown actions: not available in the app
  }
  if (out && opts.confirm) out.confirmation = true;
  return out;
}

/** Legacy `click_action` / `service` fields of icon and info items (and image `single_*`). */
export function legacyClick(kind: string | undefined, o: Obj, entity: string | undefined, prefix = ""): Obj | null {
  switch (kind) {
    case undefined: case "none": return null;
    case "more-info": return entity ? { action: "more-info", entity } : null;
    case "toggle": return entity ? { action: "toggle", entity } : null;
    case "navigate": return str(o[`${prefix}navigation_path`]) ? { action: "navigate", navigation_path: str(o[`${prefix}navigation_path`])! } : null;
    case "url": return { action: "url", url_path: str(o[`${prefix}url`]) ?? "" };
    case "service": return toHa({ action: "perform-action", service: o[`${prefix}service`] ?? null, service_data: o[`${prefix}service_data`] ?? null }, entity);
    default: return null;
  }
}

export interface Gestures { tap: Obj | null; hold: Obj | null; double: Obj | null }

/** tap_action / hold_action / double_tap_action of an element (with `prefix`, e.g. `left_`). */
export function gesturesOf(el: Obj, entity: string | undefined, opts: { tapDefault?: boolean; prefix?: string } = {}): Gestures {
  const p = opts.prefix ?? "";
  const confirm = el.confirm_action === true;
  return {
    tap: toHa(el[`${p}tap_action`], entity, { tapDefault: opts.tapDefault ?? false, confirm }),
    hold: toHa(el[`${p}hold_action`], entity, { confirm }),
    double: toHa(el[`${p}double_tap_action`], entity, { confirm }),
  };
}

export const live = (g: Gestures) => !!(g.tap || g.hold || g.double);

/** Runs actions and keeps the last failure (shown under the module). */
export function useRun() {
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);
  const go = (a: Obj | null, entity?: string) => () => {
    if (!a) return;
    setFailed(null);
    void run(a, entity).catch((e: HomaticError) => setFailed(e.code ?? "EFAILED"));
  };
  return { go, failed, setFailed };
}

/** Wraps `children` in a Pressable for the gestures (or returns them as they are). */
export function Gesture({ g, go, label, children, fill, disabled }: { g: Gestures; go: ReturnType<typeof useRun>["go"]; label?: string; children: ReactNode; fill?: boolean; disabled?: boolean }) {
  if (!live(g) || disabled) return <>{children}</>;
  return (
    <Pressable
      fillWidth={fill}
      {...(label ? { accessibilityLabel: label.slice(0, 200) } : {})}
      {...(g.tap ? { onPress: go(g.tap) } : {})}
      {...(g.hold ? { onLongPress: go(g.hold) } : {})}
      {...(g.double ? { onDoubleTap: go(g.double) } : {})}
    >
      {children}
    </Pressable>
  );
}
