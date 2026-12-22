/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// info: entity values with icon and name, in a grid.
import { HStack, Image, Spacer, VStack, entityIcon, useEntity } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { Gesture, legacyClick, useRun } from "../actions.tsx";
import { chunk, clamp, idx, nameOf, num, objs, str, type Obj } from "../model.ts";
import { Ic, T, fmtState, useUnified, type ModuleProps } from "./common.tsx";

const al = (v: unknown, def: "leading" | "center" | "trailing") => (v === "start" || v === "left" ? "leading" : v === "end" || v === "right" ? "trailing" : v === "center" ? "center" : def);

function InfoItem({ it, path, m, width }: { it: Obj; path: string; m: Obj; width: number }) {
  const env = useEnv();
  const id = str(it.entity);
  const e = useEntity(id);
  const tpl = useUnified(it, path, id);
  const run = useRun();
  const textSize = num(it.text_size) ?? num(m.text_size) ?? 14;
  const nameSize = num(it.name_size) ?? 12;
  const iconSize = num(it.icon_size) ?? num(m.icon_size) ?? 26;
  const name = str(tpl?.name) ?? str(it.name) ?? (id ? nameOf(e, id) : "");
  const value = str(tpl?.state_text) ?? (tpl?._string ? str(tpl.content) : undefined) ?? (id ? fmtState(e, env.s, { attribute: str(it.attribute), units: it.show_units !== false }) : "");
  const icon = str(tpl?.icon) ?? str(it.icon) ?? (id ? entityIcon(e) : undefined);
  const picture = it.show_entity_picture === true && !!id && typeof e.attributes.entity_picture === "string";
  const iconNode = it.show_icon === false ? null : picture
    ? <Image entity={id} width={clamp(iconSize, 8, 64)} height={clamp(iconSize, 8, 64)} cornerRadius={clamp(iconSize / 2, 0, 24)} contentMode="fill" />
    : <Ic name={icon} size={iconSize} color={fg(tpl?.icon_color) ?? fg(it.icon_color) ?? "secondary"} />;
  const nameColor = fg(tpl?.name_color) ?? fg(it.name_color) ?? "secondary";
  const valueColor = fg(tpl?.state_color) ?? fg(it.state_color) ?? fg(it.text_color);
  const tf = (u: unknown) => (u === true ? "uppercase" : undefined);
  const nameNode = it.show_name !== false && name ? <T size={nameSize} color={nameColor} weight={it.name_bold === true ? "bold" : undefined} transform={tf(it.name_uppercase)} align={al(it.name_alignment, "leading")} lines={1}>{name}</T> : null;
  const valueNode = it.show_state !== false && value ? <T size={textSize} color={valueColor} weight={it.text_bold === true ? "bold" : "medium"} transform={tf(it.text_uppercase)} align={al(it.state_alignment, "leading")} lines={1}>{value}</T> : null;
  const valueFirst = it.name_value_order === "value-first";
  const nvGap = clamp(num(it.name_value_gap) ?? 2, 0, 64);
  const pair = it.name_value_layout === "horizontal"
    ? <HStack spacing={Math.max(nvGap, 6)}>{valueFirst ? valueNode : nameNode}{valueFirst ? nameNode : valueNode}</HStack>
    : <VStack spacing={nvGap} align={al(it.name_alignment, "leading")}>{valueFirst ? valueNode : nameNode}{valueFirst ? nameNode : valueNode}</VStack>;
  const pos = str(it.icon_position) ?? "left";
  const gap = clamp(num(it.icon_gap) ?? 8, 0, 64);
  const content = pos === "top" || pos === "bottom"
    ? <VStack spacing={gap} align="center">{pos === "top" ? iconNode : pair}{pos === "top" ? pair : iconNode}</VStack>
    : <HStack spacing={gap}>{pos === "right" ? pair : iconNode}{pos === "right" ? iconNode : pair}</HStack>;
  // Per-item legacy click_action; the module's own actions wrap the whole module.
  const click = legacyClick(str(it.click_action), it, id);
  const g = { tap: click, hold: null, double: null };
  const a = str(it.overall_alignment) ?? "center";
  return (
    <HStack width={width} spacing={0}>
      {a !== "left" ? <Spacer minLength={0} /> : null}
      <VStack spacing={2} opacity={!id || e.state !== "unavailable" ? 1 : 0.6}>
        <Gesture g={g} go={run.go} label={name} disabled={env.inert}>{content}</Gesture>
        {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
      </VStack>
      {a !== "right" ? <Spacer minLength={0} /> : null}
    </HStack>
  );
}

export function InfoModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const items = objs(m.info_entities);
  if (!items.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const gap = clamp(num(m.gap) ?? 12, 0, 64);
  const cols = Math.max(1, Math.min(num(m.columns) ?? 1, items.length));
  const cell = Math.max(1, Math.floor((env.width - gap * (cols - 1)) / cols));
  return (
    <VStack spacing={gap} fillWidth={env.fill}>
      {chunk(items.map((it, i) => ({ it, i })), cols).map((line, li) => (
        <HStack key={li} spacing={gap} align={m.vertical_alignment === "top" ? "top" : m.vertical_alignment === "bottom" ? "bottom" : "center"}>
          {line.map(({ it, i }) => <InfoItem key={str(it.id) ?? i} it={it} path={idx(path, "info_entities", i)} m={m} width={cell} />)}
        </HStack>
      ))}
    </VStack>
  );
}

