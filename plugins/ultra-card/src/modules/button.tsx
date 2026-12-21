/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// button: a labelled button running its tap / hold / double-tap actions.
import { HStack, Spacer, useEntity } from "../ui.ts";
import { contrastOn, entityColor, fg, type Color } from "../color.ts";
import { Gesture } from "../actions.tsx";
import { useEnv } from "../env.ts";
import { clamp, num, obj, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

export function ButtonModule({ m, g, run }: ModuleProps) {
  const env = useEnv();
  const ce = useEntity(str(m.background_color_entity));
  const stateColors = obj(m.background_state_colors);
  const byState = str(m.background_color_entity) ? fg(stateColors?.[ce.state]) ?? (m.use_entity_color === true ? entityColor(ce) : undefined) : undefined;
  const style = str(m.style) ?? "flat";
  const outline = style === "outline" || style === "dashed" || style === "dots";
  const back: Color = byState ?? fg(m.background_color) ?? "accent";
  // Outline buttons draw the colour as the border; the label stays readable in light and dark.
  const text = fg(m.text_color) ?? (outline ? "primary" : contrastOn(back) ?? (back === "accent" ? "#ffffff" : undefined));
  const label = str(m.label) ?? "";
  const icon = m.show_icon === true || (m.show_icon !== false && str(m.icon)) ? str(m.icon) : undefined;
  const iconSize = clamp(num(m.icon_size) ?? 18, 8, 64);
  const a = str(m.alignment) ?? "center";
  const full = a === "justify";
  const content = (
    <HStack spacing={8} padding={12} cornerRadius={style === "theme" ? 12 : 8} background={outline ? "none" : back} backgroundOpacity={1}
      {...(outline ? { borderColor: back, borderWidth: 2 } : {})} {...(full ? { fillWidth: true } : {})}>
      {full ? <Spacer minLength={0} /> : null}
      {icon && m.icon_position !== "after" ? <Ic name={icon} size={iconSize} color={text} /> : null}
      {label ? <T weight="medium" color={text} lines={1}>{label}</T> : null}
      {icon && m.icon_position === "after" ? <Ic name={icon} size={iconSize} color={text} /> : null}
      {full ? <Spacer minLength={0} /> : null}
    </HStack>
  );
  return (
    <HStack fillWidth={env.fill}>
      {a === "center" || a === "right" ? <Spacer minLength={0} /> : null}
      <Gesture g={g} go={run.go} label={label || icon} disabled={env.inert} fill={full}>{content}</Gesture>
      {a === "center" || a === "left" ? <Spacer minLength={0} /> : null}
    </HStack>
  );
}
