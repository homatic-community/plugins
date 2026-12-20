/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// text: a line (or paragraph) of text with an optional icon.
import { HStack, Spacer } from "../ui.ts";
import { fg } from "../color.ts";
import { effectiveDesign } from "../design.tsx";
import { useEnv } from "../env.ts";
import { num, plainText, str, weightOf, type Obj } from "../model.ts";
import { Ic, T, tplText, type ModuleProps } from "./common.tsx";

/** Alignment: Design tab, then the module's `alignment`, else centred (the original's default). */
export function alignOf(m: Obj, d: Obj, def: "leading" | "center" | "trailing" = "center"): "leading" | "center" | "trailing" {
  const a = str(d.text_align) ?? str(m.alignment);
  return a === "left" || a === "justify" ? "leading" : a === "right" ? "trailing" : a === "center" ? "center" : def;
}

export function TextModule({ m, tpl }: ModuleProps) {
  const env = useEnv();
  const d = effectiveDesign(m.design, env.device);
  const rich = str(m.rich_text_content);
  const content = m.unified_template_mode === true ? tplText(tpl) ?? "" : rich ? plainText(rich) : str(m.text) ?? "";
  if (m.hide_if_no_link === true && !str(m.link) && !m.tap_action) return null;
  const align = alignOf(m, d);
  const size = num(m.font_size) ?? num(m.text_size) ?? 22;
  const color = fg(d.color) ?? fg(tpl?.color) ?? fg(m.color);
  const weight = weightOf(d.font_weight ?? m.font_weight, m.bold === true);
  const upper = m.uppercase === true ? "uppercase" : str(d.text_transform) ?? str(m.text_transform);
  const icon = str(tpl?.icon) ?? str(m.icon);
  const pos = str(m.icon_position) ?? "before";
  const iconColor = fg(tpl?.icon_color) ?? fg(m.icon_color) ?? color;
  if (!content && !icon) return <T style="caption" color="secondary">{env.s.noContent}</T>;
  const text = content ? <T size={d.font_size === undefined ? size : undefined} color={color} weight={weight} align={align} transform={upper}>{content}</T> : null;
  const ic = icon && pos !== "none" ? <Ic name={icon} size={num(m.icon_size) ?? size} color={iconColor} /> : null;
  return (
    <HStack spacing={8} fillWidth={env.fill}>
      {align !== "leading" && env.fill ? <Sp /> : null}
      {pos === "after" ? text : ic}
      {pos === "after" ? ic : text}
      {align !== "trailing" && env.fill ? <Sp /> : null}
    </HStack>
  );
}

const Sp = () => <Spacer minLength={0} />;
