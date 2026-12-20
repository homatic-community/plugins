/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// toggle: a segmented switch of points; the active point follows an entity, a tap runs its action.
import { useState } from "react";
import { HStack, Pressable, VStack, useEntity } from "../ui.ts";
import { type HassEntity } from "@homatic/sdk";
import { contrastOn, fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { toHa } from "../actions.tsx";
import { clamp, list, num, objs, str, type Obj } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

/** Index of the active point: its own match_entity/match_state, else the tracking entity's state = label. */
export function activePoint(points: Obj[], tracking: HassEntity | undefined, matchStates: (HassEntity | undefined)[]): number {
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const ms = Array.isArray(p.match_state) ? list(p.match_state).map(String) : str(p.match_state) ? [str(p.match_state)!] : [];
    const e = matchStates[i];
    if (str(p.match_entity) && e && ms.length && ms.includes(e.state)) return i;
    if (!str(p.match_entity) && tracking && ms.length && ms.includes(tracking.state)) return i;
  }
  if (tracking) {
    const s = tracking.state.toLowerCase();
    const i = points.findIndex((p) => (str(p.label) ?? "").toLowerCase() === s);
    if (i >= 0) return i;
  }
  return -1;
}

const SLOTS = 8;

export function ToggleModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const points = objs(m.toggle_points).slice(0, SLOTS);
  const tracking = useEntity(str(m.tracking_entity));
  const matches: HassEntity[] = [];
  for (let i = 0; i < SLOTS; i++) matches.push(useEntity(str(points[i]?.match_entity)));
  const [local, setLocal] = useState<number | null>(null);
  const detected = activePoint(points, str(m.tracking_entity) ? tracking : undefined, matches);
  const active = detected >= 0 ? detected : local ?? -1;
  const size = str(m.size) ?? "normal";
  const pad = size === "compact" ? 6 : size === "large" ? 14 : 10;
  const vertical = m.orientation === "vertical";
  const showIcons = m.show_icons !== false;
  const iconSize = clamp(num(m.icon_size) ?? 18, 8, 64);
  const items = points.map((p, i) => {
    const on = i === active;
    const back = fg(on ? p.active_background_color ?? m.default_active_background_color : p.background_color ?? m.default_background_color) ?? (on ? "accent" : "secondary");
    const text = fg(on ? p.active_text_color ?? m.default_active_text_color : p.text_color ?? m.default_text_color) ?? (on ? contrastOn(back) ?? "#ffffff" : "primary");
    const icon = showIcons ? str(p.icon) : undefined;
    const label = str(p.label) ?? "";
    const pos = str(m.icon_position) ?? "left";
    const inner = pos === "above" || pos === "below"
      ? <VStack spacing={2} align="center">{pos === "above" && icon ? <Ic name={icon} size={iconSize} color={text} /> : null}{label ? <T size={size === "compact" ? 13 : 15} weight={on ? "semibold" : "regular"} color={text} lines={1}>{label}</T> : null}{pos === "below" && icon ? <Ic name={icon} size={iconSize} color={text} /> : null}</VStack>
      : <HStack spacing={6}>{pos !== "right" && icon ? <Ic name={icon} size={iconSize} color={text} /> : null}{label ? <T size={size === "compact" ? 13 : 15} weight={on ? "semibold" : "regular"} color={text} lines={1}>{label}</T> : null}{pos === "right" && icon ? <Ic name={icon} size={iconSize} color={text} /> : null}</HStack>;
    return (
      <Pressable key={str(p.id) ?? i} onPress={() => { setLocal(i); run.go(toHa(p.tap_action, str(m.tracking_entity)))(); }} accessibilityLabel={label || icon || String(i + 1)}
        padding={pad} cornerRadius={10} background={back} backgroundOpacity={on ? 1 : 0.15} fillWidth={m.alignment === "justify" || !vertical} disabled={env.inert}
        {...(fg(on ? p.active_border_color : p.border_color) ? { borderColor: fg(on ? p.active_border_color : p.border_color)!, borderWidth: 1 } : {})}>
        <VStack align="center" fillWidth={m.alignment === "justify" || !vertical}>{inner}</VStack>
      </Pressable>
    );
  });
  const spacing = clamp(num(m.spacing) ?? 6, 0, 64);
  return (
    <VStack spacing={6} fillWidth={env.fill} align={m.alignment === "center" ? "center" : m.alignment === "right" ? "trailing" : "leading"}>
      {m.show_title === true && str(m.title) ? <T weight="semibold" lines={1}>{str(m.title)!}</T> : null}
      {vertical ? <VStack spacing={spacing}>{items}</VStack> : <HStack spacing={spacing} fillWidth={env.fill}>{items}</HStack>}
    </VStack>
  );
}
