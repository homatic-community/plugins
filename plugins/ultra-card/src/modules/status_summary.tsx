/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// status_summary: entities with their state and the time since they changed, colour-coded.
import { HStack, Spacer, VStack, entityIcon, useEntity, useNow } from "../ui.ts";
import { type HassEntity } from "@homatic/sdk";
import { fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, nameOf, num, obj, objs, str, type Obj } from "../model.ts";
import { Ic, T, fmtState, type ModuleProps } from "./common.tsx";

const MAX = 16;

/** Colour of a row by mode: state colours, minutes-since-change thresholds, or a custom/none colour. */
export function rowColor(mode: string, e: HassEntity, minutes: number, item: Obj, m: Obj): Color | undefined {
  if (mode === "state") return fg(obj(item.state_colors)?.[e.state] ?? obj(m.global_state_colors)?.[e.state]);
  if (mode === "time") {
    const stops = (objs(item.time_colors).length ? objs(item.time_colors) : objs(m.global_time_colors)).map((x) => ({ t: num(x.threshold) ?? 0, c: fg(x.color) })).sort((a, b) => a.t - b.t);
    let c: Color | undefined;
    for (const s of stops) if (minutes >= s.t && s.c) c = s.c;
    return c;
  }
  return undefined;
}

export function StatusSummaryModule({ m }: ModuleProps) {
  const env = useEnv();
  const now = useNow(60_000);
  const items = objs(m.entities).slice(0, MAX);
  const ents: HassEntity[] = [];
  for (let i = 0; i < MAX; i++) ents.push(useEntity(str(items[i]?.entity)));
  let rows = items.map((it, i) => ({ it, e: ents[i]!, min: Math.max(0, Math.round((now - Date.parse(ents[i]!.last_changed ?? "")) / 60000)) }))
    .filter((r) => str(r.it.entity));
  const maxAge = num(m.max_time_since_change);
  if (maxAge) rows = rows.filter((r) => Number.isNaN(r.min) || r.min <= maxAge);
  const dir = m.sort_direction === "desc" ? -1 : 1;
  if (m.sort_by === "name") rows.sort((a, b) => dir * nameOf(a.e, a.it.entity as string).localeCompare(nameOf(b.e, b.it.entity as string)));
  else if (m.sort_by === "last_change") rows.sort((a, b) => dir * ((a.min || 0) - (b.min || 0)));
  rows = rows.slice(0, clamp(num(m.max_items_to_show) ?? MAX, 1, MAX));
  const nameLen = clamp(num(m.max_entity_name_length) ?? 40, 4, 200);
  return (
    <VStack spacing={clamp(num(m.row_gap) ?? 4, 0, 64)} fillWidth={env.fill}>
      {m.show_title !== false && str(m.title) ? <T weight="semibold" color={fg(m.header_text_color)} lines={1}>{str(m.title)!}</T> : null}
      {rows.map(({ it, e, min }, i) => {
        const mode = str(it.color_mode) ?? str(m.global_color_mode) ?? "none";
        const color = mode === "custom" ? fg(obj(it.state_colors)?.default) : rowColor(mode, e, min, it, m);
        const name = str(it.label) ?? nameOf(e, str(it.entity));
        return (
          <VStack key={str(it.id) ?? i} spacing={4} fillWidth>
            <HStack spacing={8} fillWidth>
              {(it.show_icon ?? m.global_show_icon) !== false ? <Ic name={str(it.icon) ?? entityIcon(e)} size={20} color={color ?? fg(m.default_icon_color) ?? "secondary"} /> : null}
              <T color={color ?? fg(m.default_text_color)} lines={1}>{name.length > nameLen ? `${name.slice(0, nameLen)}…` : name}</T>
              <Spacer minLength={4} />
              {(it.show_state ?? m.global_show_state) !== false ? <T style="caption" color={color ?? "secondary"} lines={1}>{fmtState(e, env.s)}</T> : null}
              {m.show_time_header !== false ? <T style="caption" color="secondary" lines={1}>{Number.isNaN(min) ? "" : env.s.ago(min)}</T> : null}
            </HStack>
            {m.show_separator_lines === true && i < rows.length - 1 ? <VStack height={1} fillWidth background="secondary" backgroundOpacity={0.3} /> : null}
          </VStack>
        );
      })}
    </VStack>
  );
}
