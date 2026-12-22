/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// Layout modules: horizontal, vertical, stack overlay, grid layout, scroll row, state switcher, flip card.
import { useState } from "react";
import { HStack, Pressable, ScrollView, Spacer, VStack, ZStack, useEntity } from "../ui.ts";
import { Gate } from "../conditions.tsx";
import { EnvContext, useEnv } from "../env.ts";
import { ModuleFrame, ModuleList, ModuleRow } from "../frame.tsx";
import { Gesture } from "../actions.tsx";
import { clamp, idx, num, obj, objs, px, str, type Obj } from "../model.ts";
import type { ModuleProps } from "./common.tsx";

const gapOf = (m: Obj, def: number) => clamp(m.gap_unit === "rem" || m.gap_unit === "em" ? (num(m.gap) ?? 0) * 16 : num(m.gap) ?? def, 0, 64);

export function HorizontalModule({ m, path, g, run }: ModuleProps) {
  const env = useEnv();
  const va = str(m.vertical_alignment);
  const body = (
    <ModuleRow modules={objs(m.modules)} path={path} spacing={gapOf(m, 8)} align={va === "top" ? "top" : va === "bottom" ? "bottom" : "center"} justify={str(m.alignment) ?? "left"} />
  );
  return <Gesture g={g} go={run.go} fill={env.fill} disabled={env.inert}>{body}</Gesture>;
}

export function VerticalModule({ m, path, g, run }: ModuleProps) {
  const env = useEnv();
  const ha = str(m.horizontal_alignment);
  const list = <ModuleList modules={objs(m.modules)} path={path} spacing={gapOf(m, 8)} align={ha === "center" ? "center" : ha === "right" ? "trailing" : "leading"} fill={!ha || ha === "stretch" || ha === "left"} />;
  return <Gesture g={g} go={run.go} fill={env.fill} disabled={env.inert}>{list}</Gesture>;
}

const ANCHOR: Record<string, "topLeading" | "top" | "topTrailing" | "leading" | "center" | "trailing" | "bottomLeading" | "bottom" | "bottomTrailing"> = {
  "top-left": "topLeading", "top-center": "top", "top-right": "topTrailing", "middle-left": "leading", center: "center",
  "middle-right": "trailing", "bottom-left": "bottomLeading", "bottom-center": "bottom", "bottom-right": "bottomTrailing",
};
const RATIO: Record<string, number> = { "16:9": 16 / 9, "4:3": 4 / 3, "3:2": 3 / 2, "1:1": 1, "2:3": 2 / 3 };

/** stack: children layered by their `stack_layer` anchor and offsets. */
export function StackModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const w = env.width;
  const ratio = RATIO[str(m.aspect_ratio) ?? ""];
  const h = clamp(Math.round(px(m.height, w) ?? (ratio ? w / ratio : 200)), 40, 1000);
  const kids = objs(m.modules);
  const order = kids.map((c, i) => ({ c, i, z: num(obj(c.stack_layer)?.z_index_override) ?? i })).sort((a, b) => a.z - b.z);
  return (
    <ZStack width={Math.round(w)} height={h}>
      {order.map(({ c, i }) => {
        const l = obj(c.stack_layer) ?? {};
        const a = ANCHOR[str(l.anchor) ?? "center"] ?? "center";
        const lw = px(l.width, w);
        return (
          <ZStack key={str(c.id) ?? i} align={a} width={Math.round(w)} height={h}>
            <VStack offsetX={clamp(px(l.offset_x, w) ?? 0, -1000, 1000)} offsetY={clamp(px(l.offset_y, h) ?? 0, -1000, 1000)} {...(lw ? { width: clamp(Math.round(lw), 1, 1000) } : {})}
              {...(num(l.opacity) !== undefined ? { opacity: clamp(num(l.opacity)! > 1 ? num(l.opacity)! / 100 : num(l.opacity)!, 0, 1) } : {})}>
              <EnvContext.Provider value={{ ...env, width: lw ?? w, fill: !!lw }}><ModuleFrame m={c} path={idx(path, "modules", i)} /></EnvContext.Provider>
            </VStack>
          </ZStack>
        );
      })}
    </ZStack>
  );
}

/** grid_layout: fixed or auto-fit columns, per-child column spans. */
export function GridLayoutModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const gap = clamp(num(m.gap) ?? 8, 0, 64);
  const rowGap = clamp(num(m.row_gap) ?? gap, 0, 64);
  let cols = clamp(num(m.columns) ?? 2, 1, 12);
  if (m.column_mode === "auto-fit") cols = clamp(Math.floor((env.width + gap) / ((px(m.min_column_width, env.width) ?? 120) + gap)), 1, 12);
  if (num(m.mobile_breakpoint) && env.view.w <= num(m.mobile_breakpoint)! && num(m.mobile_columns)) cols = clamp(num(m.mobile_columns)!, 1, 12);
  const cell = Math.max(1, (env.width - gap * (cols - 1)) / cols);
  const spans = obj(m.item_spans) ?? {};
  const kids = objs(m.modules).map((c, i) => ({ c, i, span: clamp(num(obj(spans[str(c.id) ?? ""])?.columns) ?? 1, 1, cols) }));
  // Pack spans into lines.
  const lines: { c: Obj; i: number; span: number }[][] = [];
  let cur: typeof kids = [];
  let used = 0;
  for (const k of kids) {
    if (used + k.span > cols && cur.length) { lines.push(cur); cur = []; used = 0; }
    cur.push(k); used += k.span;
  }
  if (cur.length) lines.push(cur);
  const align = str(m.item_alignment);
  return (
    <VStack spacing={rowGap} fillWidth={env.fill}>
      {lines.map((line, li) => (
        <HStack key={li} spacing={gap} align={align === "start" ? "top" : align === "end" ? "bottom" : "center"} fillWidth={env.fill}>
          {line.map(({ c, i, span }) => {
            const w = Math.floor(cell * span + gap * (span - 1));
            return (
              <VStack key={str(c.id) ?? i} width={w} align={align === "center" ? "center" : "leading"}>
                <EnvContext.Provider value={{ ...env, width: w, fill: align !== "center" }}><ModuleFrame m={c} path={idx(path, "modules", i)} /></EnvContext.Provider>
              </VStack>
            );
          })}
          <Spacer minLength={0} />
        </HStack>
      ))}
    </VStack>
  );
}

/** scroll_row: a horizontally scrolling row of fixed-width items. */
export function ScrollRowModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const w = clamp(Math.round(px(m.item_width, env.width) ?? env.width * 0.8), 40, 1000);
  return (
    <ScrollView axis="horizontal" spacing={clamp(num(m.gap) ?? 12, 0, 64)} showsIndicators={m.show_scrollbar === true} fillWidth={env.fill}>
      {objs(m.modules).map((c, i) => (
        <VStack key={str(c.id) ?? i} width={w}>
          <EnvContext.Provider value={{ ...env, width: w, fill: true }}><ModuleFrame m={c} path={idx(path, "modules", i)} /></EnvContext.Provider>
        </VStack>
      ))}
    </ScrollView>
  );
}

/** state_switcher: only the first child whose logic conditions match (else the fallback). */
export function StateSwitcherModule({ m, path }: ModuleProps) {
  const kids = objs(m.modules);
  const [seen, setSeen] = useState<Record<number, boolean>>({});
  const report = (i: number) => (v: boolean) => setSeen((s) => (s[i] === v ? s : { ...s, [i]: v }));
  let pick = kids.findIndex((_, i) => seen[i] === true);
  const settled = kids.every((_, i) => seen[i] !== undefined);
  if (pick < 0 && settled) pick = m.fallback_mode === "first" ? 0 : m.fallback_mode === "last" ? kids.length - 1 : -1;
  // Children are probed with their own conditions; the chosen one renders without them (it already matched).
  return (
    <>
      {kids.map((c, i) => <Gate key={`p${i}`} el={c} path={idx(path, "modules", i)} report={report(i)} />)}
      {pick >= 0 ? <ModuleFrame key={pick} m={{ ...kids[pick]!, display_mode: "always" }} path={idx(path, "modules", pick)} /> : null}
    </>
  );
}

/** flip_card: front and back faces (split at a page break, else the first module is the front); tap or an entity flips. */
export function FlipCardModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const kids = objs(m.modules).map((c, i) => ({ c, i }));
  const br = kids.findIndex((k) => k.c.type === "pagebreak");
  const front = br >= 0 ? kids.slice(0, br) : kids.slice(0, 1);
  const back = br >= 0 ? kids.slice(br + 1) : kids.slice(1);
  const fe = useEntity(m.flip_trigger === "entity" ? str(m.flip_entity) : undefined);
  const [flipped, setFlipped] = useState(false);
  const byEntity = m.flip_trigger === "entity" ? String(str(m.flip_attribute) ? fe.attributes[str(m.flip_attribute)!] ?? "" : fe.state) === (str(m.flip_value) ?? "on") : undefined;
  const show = (byEntity ?? flipped) ? back : front;
  const face = <VStack spacing={8} fillWidth={env.fill}>{show.map(({ c, i }) => <ModuleFrame key={str(c.id) ?? i} m={c} path={idx(path, "modules", i)} />)}</VStack>;
  if (m.flip_trigger === "entity") return face;
  return <Pressable onPress={() => setFlipped(!flipped)} accessibilityLabel="flip" fillWidth={env.fill} disabled={env.inert}>{face}</Pressable>;
}

