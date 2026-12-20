/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// separator: a line (solid, double, dotted, shadow) or blank space, optionally with a title.
import { HStack, Path, Spacer, VStack } from "../ui.ts";
import { fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, num, px, str, transform } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

function Line({ style, thick, color, length, vertical }: { style: string; thick: number; color: Color; length?: number; vertical: boolean }) {
  const size = vertical ? { width: thick, ...(length ? { height: length } : { fillHeight: true }) } : { height: thick, ...(length ? { width: length } : { fillWidth: true }) };
  if (style === "dotted" || style === "double_dotted") {
    const one = (
      <Path d={vertical ? "M 0.5 0 V 100" : "M 0 0.5 H 100"} viewBox={vertical ? "0 0 1 100" : "0 0 100 1"} stroke={color} strokeWidth={1}
        dash={[1, 1.5]} lineCap="round" {...size} />
    );
    return style === "double_dotted" ? <VStack spacing={thick}>{one}{one}</VStack> : one;
  }
  const bar = <VStack {...size} background={color} backgroundOpacity={style === "shadow" ? 0.35 : 1} cornerRadius={style === "shadow" ? thick : 0} />;
  if (style === "double_line") return vertical ? <HStack spacing={thick}>{bar}{bar}</HStack> : <VStack spacing={thick}>{bar}{bar}</VStack>;
  return bar;
}

export function SeparatorModule({ m }: ModuleProps) {
  const env = useEnv();
  const style = str(m.separator_style) ?? "line";
  const thick = clamp(num(m.thickness) ?? 1, 1, 64);
  const color = fg(m.color) ?? "secondary";
  const vertical = m.orientation === "vertical";
  const widthPct = px(typeof m.width_percent === "number" ? `${m.width_percent}%` : m.width_percent, env.width) ?? env.width;
  if (style === "blank") return <VStack height={Math.max(thick, 1)} fillWidth={env.fill} />;
  if (vertical) {
    const h = clamp(px(m.height_px, 200) ?? 100, 1, 1000);
    return <HStack fillWidth={env.fill}><Sp /><Line style={style} thick={thick} color={color} length={h} vertical /><Sp /></HStack>;
  }
  const length = widthPct < env.width ? Math.round(widthPct) : undefined;
  const title = m.show_title === true ? str(m.title) : undefined;
  const icon = str(m.title_icon);
  if (!title && !icon) return <HStack fillWidth={env.fill}>{length ? <Sp /> : null}<Line style={style} thick={thick} color={color} length={length} vertical={false} />{length ? <Sp /> : null}</HStack>;
  const tColor = fg(m.title_color) ?? color;
  const label = (
    <HStack spacing={6}>
      {icon && m.title_icon_position !== "after" ? <Ic name={icon} size={num(m.title_icon_size) ?? num(m.title_size) ?? 14} color={fg(m.title_icon_color) ?? tColor} /> : null}
      {title ? <T size={num(m.title_size) ?? 14} color={tColor} weight={m.title_bold === true ? "bold" : undefined} lines={1} transform={m.title_uppercase === true ? "uppercase" : undefined}>{transform(title, undefined)}</T> : null}
      {icon && m.title_icon_position === "after" ? <Ic name={icon} size={num(m.title_icon_size) ?? num(m.title_size) ?? 14} color={fg(m.title_icon_color) ?? tColor} /> : null}
    </HStack>
  );
  const align = str(m.title_align) ?? "center";
  const seg = <Line style={style} thick={thick} color={color} vertical={false} />;
  return (
    <HStack spacing={8} fillWidth={env.fill} {...(length ? { width: length } : {})}>
      {align !== "left" ? seg : null}
      {label}
      {align !== "right" ? seg : null}
    </HStack>
  );
}

const Sp = () => <Spacer minLength={0} />;
