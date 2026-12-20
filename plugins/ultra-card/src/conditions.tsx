/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "./ui.ts";
// Logic tab: display conditions (state, attribute, time, template), user visibility, devices, design logic.
import { useEffect, type ReactNode } from "react";
import { useEntity, useNow, useTemplate, useUserMatch } from "./ui.ts";
import { type HassEntity, type JSONValue } from "@homatic/sdk";
import { useEnv } from "./env.ts";
import { effectiveDesign } from "./design.tsx";
import { at, idx, isTemplate, list, num, obj, objs, parseUnified, str, truthy, type Obj } from "./model.ts";

/** At most this many conditions per element are evaluated (more are ignored). */
export const MAX_CONDITIONS = 8;

const parse = (v: unknown): number | null => {
  if (typeof v === "number") return v;
  if (typeof v === "string") { const n = parseFloat(v); return Number.isNaN(n) ? null : n; }
  return null;
};

/** Compares like Ultra Card: numbers when both sides are numeric, else strings (contains is case-insensitive). */
export function compare(current: JSONValue | undefined, operator: string | undefined, target: JSONValue | undefined): boolean {
  const op = operator || "=";
  const a = parse(current), b = parse(target);
  const both = a !== null && b !== null;
  const cs = current === undefined || current === null ? "" : typeof current === "object" ? JSON.stringify(current) : String(current);
  const ts = target === undefined || target === null ? "" : String(target);
  switch (op) {
    case "=": case "==": return both ? a === b : cs === ts;
    case "!=": return both ? a !== b : cs !== ts;
    case ">": return both && a! > b!;
    case ">=": return both && a! >= b!;
    case "<": return both && a! < b!;
    case "<=": return both && a! <= b!;
    case "contains": return cs.toLowerCase().includes(ts.toLowerCase());
    case "not_contains": return !cs.toLowerCase().includes(ts.toLowerCase());
    case "has_value": return current !== null && current !== undefined && cs !== "";
    case "no_value": return current === null || current === undefined || cs === "";
    default: return true;
  }
}

/** "HH:MM" window (may cross midnight) contains `minutes` of the day. */
export function inWindow(from: string | undefined, to: string | undefined, minutes: number): boolean {
  if (!from || !to) return true;
  const m = (s: string) => { const [h, mi] = s.split(":").map(Number); return (h ?? 0) * 60 + (mi ?? 0); };
  const f = m(from), t = m(to);
  return f <= t ? minutes >= f && minutes <= t : minutes >= f || minutes <= t;
}

/** One condition against its entity (already looked up), the clock and a rendered template. */
export function evalCondition(c: Obj, e: HassEntity, minutes: number, template: { result?: string; pending: boolean } | undefined): boolean {
  if (c.enabled === false) return true;
  const type = str(c.type) ?? "entity_state";
  if (type === "time") return inWindow(str(c.time_from), str(c.time_to), minutes);
  if (type === "template") {
    if (!template || template.pending || template.result === undefined) return true;
    return truthy(template.result) ?? false;
  }
  if (!str(c.entity)) return true;
  if (type === "entity_attribute") {
    const attr = str(c.attribute);
    if (!attr) return true;
    const v = e.attributes[attr];
    if (v === undefined) return true;
    return compare(v, str(c.operator), c.value);
  }
  return compare(e.state, str(c.operator), c.value);
}

/** Combines results by `display_mode` (always / every / any / never). */
export function combine(mode: string | undefined, results: boolean[]): boolean {
  if (mode === "never") return false;
  if (!mode || mode === "always" || results.length === 0) return true;
  return mode === "any" ? results.some(Boolean) : results.every(Boolean);
}

/** Conditions written on an element (plus the Design tab's `logic_*` as one more "every" condition). */
function conditionsOf(el: Obj, device: ReturnType<typeof useEnv>["device"], keys: Keys = DEFAULT_KEYS): { mode: string | undefined; list: Obj[]; logic?: Obj } {
  if (keys.cond !== "display_conditions") return { mode: str(el[keys.mode]), list: objs(el[keys.cond]).slice(0, MAX_CONDITIONS) };
  const d = effectiveDesign(el.design, device);
  const logic = str(d.logic_entity)
    ? { type: d.logic_attribute ? "entity_attribute" : "entity_state", entity: d.logic_entity ?? null, attribute: d.logic_attribute ?? "", operator: d.logic_operator ?? "=", value: d.logic_value ?? "" } as Obj
    : undefined;
  return { mode: str(el.display_mode), list: objs(el.display_conditions).slice(0, MAX_CONDITIONS), ...(logic ? { logic } : {}) };
}

interface Keys { mode: string; cond: string }
const DEFAULT_KEYS: Keys = { mode: "display_mode", cond: "display_conditions" };

interface GateProps {
  el: Obj;
  path: string;
  children?: ReactNode;
  /** Other condition keys (accordion `open_mode`/`open_conditions`, popup `trigger_mode`/`trigger_conditions`). */
  keys?: Keys;
  /** Report the result instead of only rendering (state switcher, auto-open). */
  report?: (visible: boolean) => void;
}

/**
 * Renders `children` only when the element is visible: `display_mode` + `display_conditions`, the Design tab's
 * logic, `user_visibility`, `hidden_on_devices`, and a row/column `unified_template` (`visible`).
 */
export function Gate(props: GateProps) {
  const env = useEnv();
  const el = props.el;
  const keys = props.keys ?? DEFAULT_KEYS;
  const own = keys === DEFAULT_KEYS;
  const fixed = el[keys.mode] === "never" || (own && list(el.hidden_on_devices).includes(env.device)) ? false : undefined;
  const c = conditionsOf(el, env.device, keys);
  const active = c.mode === "every" || c.mode === "any";
  const hasTime = active && c.list.some((x) => x.type === "time" && x.enabled !== false);
  const users = own && list(obj(el.user_visibility)?.users).length > 0;
  const tpl = own ? layoutTemplate(el) : undefined;
  if (fixed === false || (!active && !c.logic && !users && !tpl)) {
    const v = fixed ?? (keys === DEFAULT_KEYS ? true : c.mode !== "manual" && c.mode !== undefined ? true : false);
    return <Static v={v} report={props.report}>{props.children}</Static>;
  }
  // The key keeps hook order stable when the config changes the kind of gate.
  return <GateImpl key={`${hasTime}|${users}|${tpl ?? ""}`} {...props} keys={keys} withTime={hasTime} withUsers={users} tplKey={tpl} />;
}

/** Deprecated `template_mode`/`template`, or `unified_template_mode`/`unified_template` on rows and columns. */
function layoutTemplate(el: Obj): string | undefined {
  // Modules render their unified template themselves (useUnified); this is for rows, columns and the card.
  if (typeof el.type === "string" && !el.type.startsWith("custom:")) return undefined;
  if (el.unified_template_mode === true && str(el.unified_template)) return "unified_template";
  if (el.template_mode === true && str(el.template)) return "template";
  return undefined;
}

function Static({ v, report, children }: { v: boolean; report?: (v: boolean) => void; children?: ReactNode }) {
  useEffect(() => { report?.(v); }, [v]);
  return v ? <>{children}</> : null;
}

function GateImpl({ el, path, children, withTime, withUsers, tplKey, keys = DEFAULT_KEYS, report }: GateProps & { withTime: boolean; withUsers: boolean; tplKey: string | undefined }) {
  const env = useEnv();
  const c = conditionsOf(el, env.device, keys);
  const active = c.mode === "every" || c.mode === "any";
  const now = withTime ? useNowSafe() : 0;
  const minutes = withTime ? new Date(now).getHours() * 60 + new Date(now).getMinutes() : 0;
  const results: boolean[] = [];
  // Fixed number of slots, so the hooks run in the same order every render.
  for (let i = 0; i < MAX_CONDITIONS; i++) {
    const cond = active ? c.list[i] : undefined;
    const e = useEntity(cond ? str(cond.entity) : undefined);
    const tPath = cond && cond.type === "template" && cond.enabled !== false && str(cond.template) ? `${idx(path, keys.cond, i)}.template` : null;
    const t = useTemplate(tPath && env.budget.has(tPath) ? tPath : null);
    if (cond) results.push(evalCondition(cond, e, minutes, tPath ? { result: t.result, pending: t.loading || !env.budget.has(tPath) } : undefined));
  }
  const logicEntity = useEntity(c.logic ? str(c.logic.entity) : undefined);
  const user = useUserMatch(withUsers ? at(path, "user_visibility.users") : null);
  const lt = useTemplate(tplKey && env.budget.has(at(path, tplKey)) ? at(path, tplKey) : null);

  let visible = combine(c.mode, results);
  if (c.logic && !evalCondition(c.logic, logicEntity, minutes, undefined)) visible = false;
  if (withUsers) {
    const mode = str(obj(el.user_visibility)?.mode) ?? "show";
    const matched = user.data ? user.data.match !== null : false;
    if (user.loading) visible = visible && mode === "hide";
    else visible = visible && (mode === "hide" ? !matched : matched);
  }
  if (tplKey && lt.result !== undefined) {
    const u = parseUnified(lt.result);
    const v = u ? (u.visible !== undefined ? truthy(u.visible) : u.active !== undefined ? truthy(u.active) : u._string ? truthy(u.content) : undefined) : undefined;
    if (v === false) visible = false;
  }
  useEffect(() => { report?.(visible); }, [visible]);
  return visible ? <>{children}</> : null;
}

function useNowSafe(): number {
  return useNow(60_000);
}

/** Every template path in the config, in render order, that would subscribe (the app allows 8 per card). */
export function templatePaths(root: Obj, rowsPath: string): string[] {
  const out: string[] = [];
  const conds = (el: Obj, path: string) => {
    const mode = str(el.display_mode);
    if (mode === "every" || mode === "any") {
      objs(el.display_conditions).slice(0, MAX_CONDITIONS).forEach((c, i) => {
        if (c.type === "template" && c.enabled !== false && str(c.template)) out.push(`${idx(path, "display_conditions", i)}.template`);
      });
    }
    const t = layoutTemplate(el);
    if (t) out.push(at(path, t));
  };
  const unified = (el: Obj, path: string) => {
    if (el.unified_template_mode === true && str(el.unified_template)) out.push(at(path, "unified_template"));
  };
  const extra = (m: Obj, path: string, mode: string, cond: string) => {
    if (m[mode] === "every" || m[mode] === "any") objs(m[cond]).slice(0, MAX_CONDITIONS).forEach((c, i) => {
      if (c.type === "template" && c.enabled !== false && str(c.template)) out.push(`${idx(path, cond, i)}.template`);
    });
  };
  const module = (m: Obj, path: string) => {
    conds(m, path);
    extra(m, path, "open_mode", "open_conditions");
    extra(m, path, "trigger_mode", "trigger_conditions");
    if (m.type === "markdown" && isTemplate(m.markdown_content)) out.push(at(path, "markdown_content"));
    unified(m, path);
    for (const key of ["icons", "info_entities", "toggle_points", "entities"]) objs(m[key]).forEach((x, i) => unified(x, idx(path, key, i)));
    objs(m.modules).forEach((c, i) => module(c, idx(path, "modules", i)));
    objs(m.sections).forEach((s, i) => objs(s.modules).forEach((c, j) => module(c, idx(idx(path, "sections", i), "modules", j))));
  };
  conds(root, "");
  objs(list(rowsPath === "rows" ? root.rows : obj(root.layout)?.rows)).forEach((r, i) => {
    const rp = `${rowsPath}[${i}]`;
    conds(r, rp);
    objs(r.columns).forEach((col, j) => {
      const cp = idx(rp, "columns", j);
      conds(col, cp);
      objs(col.modules).forEach((m, k) => module(m, idx(cp, "modules", k)));
    });
  });
  return out;
}

export const numOr = (v: unknown, d: number) => num(v) ?? d;
