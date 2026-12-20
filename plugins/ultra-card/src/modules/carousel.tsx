/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// slider (carousel): pages of modules split at page breaks, with arrows, dots, swipe and auto-play.
import { useEffect, useState } from "react";
import { HStack, Pressable, Spacer, Swipe, VStack } from "../ui.ts";
import { fg } from "../color.ts";
import { EnvContext, useEnv } from "../env.ts";
import { ModuleFrame } from "../frame.tsx";
import { clamp, idx, num, objs, str, type Obj } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

/** Pages: modules between `pagebreak`s (each module is a page when there are no breaks). */
export function pagesOf(mods: Obj[]): { c: Obj; i: number }[][] {
  const all = mods.map((c, i) => ({ c, i }));
  if (!all.some((x) => x.c.type === "pagebreak")) return all.map((x) => [x]);
  const pages: { c: Obj; i: number }[][] = [[]];
  for (const x of all) { if (x.c.type === "pagebreak") pages.push([]); else pages[pages.length - 1]!.push(x); }
  return pages.filter((p) => p.length);
}

export function CarouselModule({ m, path }: ModuleProps) {
  const env = useEnv();
  const pages = pagesOf(objs(m.modules));
  const [page, setPage] = useState(0);
  const n = pages.length;
  const loop = m.loop !== false;
  const go = (d: number) => setPage((p) => (loop ? (p + d + n) % n : clamp(p + d, 0, n - 1)));
  useEffect(() => {
    if (m.auto_play !== true || n < 2) return;
    const t = setInterval(() => go(1), clamp(num(m.auto_play_delay) ?? 3000, 1000, 60_000));
    return () => clearInterval(t);
  }, [m.auto_play, m.auto_play_delay, n]);
  if (!n) return <T style="caption" color="secondary">{env.s.noContent}</T>;
  const cur = clamp(page, 0, n - 1);
  const color = fg(m.pagination_color) ?? "secondary";
  const activeColor = fg(m.pagination_active_color) ?? "accent";
  const arrows = m.show_arrows !== false && n > 1;
  const content = (
    <VStack spacing={8} fillWidth {...(m.auto_height === false && num(m.slider_height) ? { height: clamp(num(m.slider_height)!, 40, 1000) } : {})}>
      {pages[cur]!.map(({ c, i }) => <ModuleFrame key={str(c.id) ?? i} m={c} path={idx(path, "modules", i)} />)}
    </VStack>
  );
  const arrow = (icon: string, d: number, label: string) => (
    <Pressable onPress={() => go(d)} accessibilityLabel={label} width={40} height={40} cornerRadius={20} disabled={!loop && (cur + d < 0 || cur + d >= n)}
      {...(fg(m.arrow_background_color) ? { background: fg(m.arrow_background_color)!, backgroundOpacity: 1 } : {})}>
      <VStack width={40} height={40} align="center"><Spacer minLength={0} /><Ic name={icon} size={clamp(num(m.arrow_size) ?? 24, 12, 40)} color={fg(m.arrow_color) ?? "secondary"} /><Spacer minLength={0} /></VStack>
    </Pressable>
  );
  const dots = m.show_pagination !== false && n > 1 ? (
    m.pagination_style === "numbers" || m.pagination_style === "fraction"
      ? <T style="caption" color="secondary">{env.s.page(cur + 1, n)}</T>
      : <HStack spacing={6}>{pages.map((_, i) => <VStack key={i} width={i === cur && m.pagination_style === "dots-and-dash" ? 16 : 8} height={8} cornerRadius={4} background={i === cur ? activeColor : color} backgroundOpacity={i === cur ? 1 : 0.4} />)}</HStack>
  ) : null;
  const vertical = m.slider_direction === "vertical";
  const body = m.allow_swipe === false ? content : (
    <Swipe onSwipe={({ direction }) => go(vertical ? (direction === "up" ? 1 : direction === "down" ? -1 : 0) : direction === "left" ? 1 : direction === "right" ? -1 : 0)} fillWidth accessibilityLabel={env.s.page(cur + 1, n)}>{content}</Swipe>
  );
  return (
    <VStack spacing={8} align="center" fillWidth={env.fill}>
      {m.pagination_position === "top" ? dots : null}
      <HStack spacing={4} fillWidth>
        {arrows ? arrow(str(m.prev_arrow_icon) ?? "mdi:chevron-left", -1, env.s.previous) : null}
        <EnvContext.Provider value={{ ...env, width: Math.max(40, env.width - (arrows ? 88 : 0)) }}>{body}</EnvContext.Provider>
        {arrows ? arrow(str(m.next_arrow_icon) ?? "mdi:chevron-right", 1, env.s.next) : null}
      </HStack>
      {m.pagination_position !== "top" ? dots : null}
    </VStack>
  );
}
