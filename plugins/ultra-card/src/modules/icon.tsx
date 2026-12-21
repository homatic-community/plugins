/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// icon: a grid of entity icons with name and state, active/inactive looks and per-icon actions.
import { HStack, Image, Spacer, VStack, entityIcon, useEntity, useUserMatch } from "../ui.ts";
import { type HassEntity } from "@homatic/sdk";
import { entityColor, fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { Gesture, gesturesOf, useRun } from "../actions.tsx";
import { at, chunk, clamp, idx, list, nameOf, num, obj, objs, str, truthy, type Obj } from "../model.ts";
import { Ic, T, fmtState, useUnified, type ModuleProps } from "./common.tsx";

/** Compares a value with `active_state` / `inactive_state` (exact, case-insensitive, or `>= 20`-style). */
export function matchesState(actual: string, configured: string): boolean {
  if (actual === configured || actual.toLowerCase() === configured.toLowerCase()) return true;
  const m = /^(>=|<=|!=|>|<|=)\s*(.+)$/.exec(configured);
  if (!m) return false;
  const a = parseFloat(actual), b = parseFloat(m[2]!.trim());
  if (!Number.isNaN(a) && !Number.isNaN(b)) {
    switch (m[1]) { case ">": return a > b; case ">=": return a >= b; case "<": return a < b; case "<=": return a <= b; case "!=": return a !== b; default: return a === b; }
  }
  const t = m[2]!.trim().toLowerCase();
  return m[1] === "!=" ? actual.toLowerCase() !== t : m[1] === "=" ? actual.toLowerCase() === t : false;
}

const ACTIVE = ["on", "true", "active", "open", "playing", "home"];
const INACTIVE = ["off", "false", "inactive", "closed", "paused", "stopped", "away", "unavailable", "unknown"];

/** Whether an icon item is active, like the original (configured states, attributes, then common patterns). */
export function iconActive(it: Obj, e: HassEntity, found: boolean): boolean {
  if (it.icon_mode === "static" || !found) return false;
  const attr = (k: unknown) => { const a = str(k); return a ? String(e.attributes[a] ?? "") : e.state; };
  const activeValue = attr(it.active_attribute), inactiveValue = attr(it.inactive_attribute);
  const as = str(it.active_state), is = str(it.inactive_state);
  if (as && is) return matchesState(activeValue, as);
  if (as) return matchesState(activeValue, as);
  if (is) return !matchesState(inactiveValue, is);
  if (str(it.active_attribute) || str(it.inactive_attribute)) {
    const v = str(it.active_attribute) ? activeValue : inactiveValue;
    const n = parseFloat(v);
    if (!Number.isNaN(n)) return n > 70;
    const l = v.toLowerCase();
    if (["cloudy", "rainy", "stormy", "snowy", "windy", "hot", "warm"].some((p) => l.includes(p))) return true;
    if (["sunny", "clear", "fair", "cold", "cool"].some((p) => l.includes(p))) return false;
    return true;
  }
  const v = e.state.toLowerCase();
  if (ACTIVE.includes(v)) return true;
  if (INACTIVE.includes(v)) return false;
  const n = parseFloat(v);
  return !Number.isNaN(n) && n > 0;
}

/** The entity's state colour (light colour, else on/off). */
const stateColor = (e: HassEntity, active: boolean): Color => entityColor(e) ?? (active ? "on" : "off");

function IconItem({ it, path, m, width }: { it: Obj; path: string; m: Obj; width: number }) {
  const env = useEnv();
  const isStatic = it.icon_mode === "static";
  const id = isStatic ? undefined : str(it.entity);
  const e = useEntity(id);
  const tpl = useUnified(it, path, id);
  const run = useRun();
  const uv = obj(it.user_visibility);
  const user = useUserMatch(list(uv?.users).length ? at(path, "user_visibility.users") : null);
  const found = !!id && e.state !== "unavailable";
  if (uv && list(uv.users).length) {
    const matched = !!user.data && user.data.match !== null;
    if (user.loading || (uv.mode === "hide" ? matched : !matched)) return null;
  }
  const tActive = tpl ? (tpl.active !== undefined ? truthy(tpl.active) : tpl.is_active !== undefined ? truthy(tpl.is_active) : undefined) : undefined;
  const active = tActive ?? iconActive(it, e, !!id);
  const on = (a: string, b: string, def = true) => (active ? it[a] !== false : it[b] !== false) && def;
  const showIcon = isStatic || on("show_icon_when_active", "show_icon_when_inactive");
  const showName = !isStatic && it.show_name !== false && on("show_name_when_active", "show_name_when_inactive");
  const showState = !isStatic && it.show_state !== false && on("show_state_when_active", "show_state_when_inactive");

  const iconName = str(tpl?.icon) ?? (tpl?._string && /^mdi:|^hass:/.test(String(tpl.content)) ? str(tpl.content) : undefined)
    ?? (active ? str(it.icon_active) ?? str(it.icon_inactive) : str(it.icon_inactive)) ?? (id ? entityIcon(e) : "mdi:help-circle-outline");
  const colorCfg = active
    ? it.use_state_color_for_active_icon === true ? stateColor(e, true) : it.use_entity_color_for_icon === true ? entityColor(e) ?? fg(it.active_icon_color ?? it.color_active) : fg(it.active_icon_color ?? it.color_active) ?? "accent"
    : it.use_state_color_for_inactive_icon === true ? stateColor(e, false) : it.use_entity_color_for_icon === true ? entityColor(e) ?? fg(it.inactive_icon_color ?? it.color_inactive) : fg(it.inactive_icon_color ?? it.color_inactive) ?? "secondary";
  const color = fg(tpl?.icon_color) ?? colorCfg;
  const baseIcon = num(active ? it.active_icon_size : it.inactive_icon_size) ?? num(it.icon_size) ?? num(m.icon_size) ?? 26;
  const textSize = num(active ? it.active_text_size : it.inactive_text_size) ?? num(it.text_size) ?? num(m.text_size) ?? 14;
  const stateSize = num(active ? it.active_state_size : it.inactive_state_size) ?? num(it.state_size) ?? textSize;

  const name = str(active ? it.custom_active_name_text : it.custom_inactive_name_text) ?? str(tpl?.name) ?? str(it.name) ?? (id ? nameOf(e, id) : "");
  const stateText = str(active ? it.custom_active_state_text : it.custom_inactive_state_text) ?? str(tpl?.state_text)
    ?? (id ? fmtState(e, env.s, { attribute: str(it.display_attribute), units: it.show_units !== false }) : "");

  const bgShape = str(active ? it.active_icon_background : it.inactive_icon_background) ?? str(it.icon_background) ?? "none";
  const bgColor = it.use_entity_color_for_icon_background === true ? entityColor(e) : fg(active ? it.active_icon_background_color ?? it.icon_background_color : it.inactive_icon_background_color ?? it.icon_background_color);
  const pad = clamp(num(active ? it.active_icon_background_padding : it.inactive_icon_background_padding) ?? num(it.icon_background_padding) ?? 8, 0, 32);
  const framed = bgShape !== "none" && bgColor;
  const iconSize = clamp(baseIcon, 8, 64);
  const picture = it.show_entity_picture !== false && !!id && typeof e.attributes.entity_picture === "string" && !str(it.icon_inactive) && !tpl?.icon;
  const iconNode = !showIcon ? null : picture
    ? <Image entity={id} width={iconSize + 8} height={iconSize + 8} cornerRadius={clamp((iconSize + 8) / 2, 0, 24)} contentMode="fill" />
    : (
      <Ic name={iconName} size={iconSize} color={color} />
    );
  const iconBox = framed && iconNode
    ? <VStack padding={pad} background={bgColor} backgroundOpacity={1} cornerRadius={bgShape === "circle" ? clamp((iconSize + 2 * pad) / 2, 0, 24) : 8}>{iconNode}</VStack>
    : iconNode;
  const nameColor = fg(tpl?.name_color) ?? fg(active ? it.active_name_color : it.inactive_name_color);
  const stColor = fg(tpl?.state_color) ?? fg(active ? it.active_state_color : it.inactive_state_color) ?? "secondary";
  const pos = str(m.icon_position) ?? "top";
  const vertical = pos === "top" || pos === "bottom";
  const al = vertical ? "center" : "leading";
  const texts = (showName && name) || (showState && stateText) ? (
    <VStack spacing={clamp(num(it.name_state_gap) ?? 2, 0, 64)} align={al}>
      {showName && name ? <T size={textSize} color={nameColor} align={al} lines={1}>{name}</T> : null}
      {showState && stateText ? <T size={stateSize} color={stColor} align={al} lines={1}>{stateText}</T> : null}
    </VStack>
  ) : null;
  const gap = clamp(num(it.name_icon_gap) ?? (vertical ? 8 : 8), 0, 64);
  const content = vertical
    ? <VStack spacing={gap} align="center">{pos === "bottom" ? texts : iconBox}{pos === "bottom" ? iconBox : texts}</VStack>
    : <HStack spacing={gap}>{pos === "right" ? texts : iconBox}{pos === "right" ? iconBox : texts}</HStack>;
  const shape = str(it.container_background_shape) ?? "none";
  const cbg = fg(tpl?.container_background_color) ?? (shape !== "none" ? fg(it.container_background_color) : undefined);
  const boxed = cbg
    ? <VStack padding={8} background={cbg} backgroundOpacity={1} cornerRadius={shape === "square" ? 0 : shape === "circle" ? 24 : 12} align="center" {...(num(it.container_width) ? { width: clamp(Math.round((width * num(it.container_width)!) / 100), 1, 1000) } : {})}>{content}</VStack>
    : content;
  const g = gesturesOf(it, id, { tapDefault: !!id });
  const confirm = m.confirm_action === true;
  if (confirm) for (const k of ["tap", "hold", "double"] as const) if (g[k]) g[k]!.confirmation = true;
  return (
    <VStack spacing={2} align="center" width={width} opacity={found || isStatic || !id ? 1 : 0.6}>
      <Gesture g={g} go={run.go} label={name || iconName} disabled={env.inert}>{boxed}</Gesture>
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </VStack>
  );
}

export function IconModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const icons = objs(m.icons).filter((i) => i.icon_mode === "static" || str(i.entity) || str(i.icon_inactive));
  if (!icons.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const gap = clamp(num(m.gap) ?? 16, 0, 64);
  const cols = m.allow_wrap === false ? icons.length : Math.max(1, Math.min(num(m.columns) ?? 3, icons.length));
  const cell = Math.max(1, Math.floor((env.width - gap * (cols - 1)) / cols));
  const lines = chunk(icons.map((it, i) => ({ it, i: objs(m.icons).indexOf(it) })), cols);
  const va = m.vertical_alignment === "top" ? "top" : m.vertical_alignment === "bottom" ? "bottom" : "center";
  return (
    <VStack spacing={gap} fillWidth={env.fill}>
      {lines.map((line, li) => (
        <HStack key={li} spacing={gap} align={va} fillWidth={env.fill}>
          {line.map(({ it, i }) => <IconItem key={str(it.id) ?? i} it={it} path={idx(path, "icons", i)} m={m} width={cell} />)}
          {line.length < cols ? <Spacer minLength={0} /> : null}
        </HStack>
      ))}
    </VStack>
  );
}
