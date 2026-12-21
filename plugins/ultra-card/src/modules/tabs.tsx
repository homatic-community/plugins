/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// tabs: switchable sections of modules.
import { useState } from "react";
import { HStack, Pressable, ScrollView, VStack } from "../ui.ts";
import { contrastOn, fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { ModuleList } from "../frame.tsx";
import { clamp, idx, num, objs, px, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

export function TabsModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const sections = objs(m.sections);
  const def = Math.max(0, sections.findIndex((s) => str(s.id) === str(m.default_tab)));
  const [active, setActive] = useState(def);
  if (!sections.length) return <T style="caption" color="secondary">{env.s.noContent}</T>;
  const cur = clamp(active, 0, sections.length - 1);
  const vertical = m.orientation === "vertical" || m.tab_position === "left" || m.tab_position === "right";
  const iconsOnly = m.mobile_icons_only === true && env.view.w <= (num(m.mobile_breakpoint) ?? 600);
  const activeBg = fg(m.active_tab_background) ?? "accent";
  const tabs = sections.map((s, i) => {
    const on = i === cur;
    const color = fg(on ? m.active_tab_color : m.inactive_tab_color) ?? (on ? contrastOn(activeBg) ?? "#ffffff" : "primary");
    const label = str(s.title) ?? `${i + 1}`;
    return (
      <Pressable key={str(s.id) ?? i} onPress={() => setActive(i)} accessibilityLabel={label} padding={10} cornerRadius={clamp(px(m.tab_border_radius, 40) ?? 10, 0, 24)}
        background={on ? activeBg : fg(m.inactive_tab_background) ?? "secondary"} backgroundOpacity={on ? 1 : 0.12} {...(m.alignment === "stretch" && !vertical ? { fillWidth: true } : {})}>
        <HStack spacing={6} {...(m.alignment === "stretch" && !vertical ? { fillWidth: true } : {})}>
          {str(s.icon) ? <Ic name={str(s.icon)} size={18} color={fg(m.icon_color) ?? color} /> : null}
          {!iconsOnly || !str(s.icon) ? <T size={px(m.font_size, 16) ?? 14} weight={on ? "semibold" : "regular"} color={color} lines={1} transform={str(m.text_transform)}>{label}</T> : null}
        </HStack>
      </Pressable>
    );
  });
  const gap = clamp(num(m.tab_gap) ?? 6, 0, 64);
  const bar = vertical ? <VStack spacing={gap} align="leading">{tabs}</VStack> : <ScrollView axis="horizontal" spacing={gap} fillWidth>{tabs}</ScrollView>;
  const contentBg = fg(m.content_background);
  const content = (
    <VStack fillWidth padding={clamp(px(m.content_padding, env.width) ?? 0, 0, 32)} {...(contentBg ? { background: contentBg, backgroundOpacity: 1 } : {})} cornerRadius={clamp(px(m.content_border_radius, 40) ?? 0, 0, 24)}>
      <ModuleList key={cur} modules={objs(sections[cur]!.modules)} path={idx(path, "sections", cur)} spacing={8} />
    </VStack>
  );
  if (vertical) return <HStack spacing={12} align="top" fillWidth={env.fill}>{m.tab_position === "right" ? content : bar}{m.tab_position === "right" ? bar : content}</HStack>;
  return <VStack spacing={10} fillWidth={env.fill}>{m.tab_position === "bottom" ? content : bar}{m.tab_position === "bottom" ? bar : content}</VStack>;
}
