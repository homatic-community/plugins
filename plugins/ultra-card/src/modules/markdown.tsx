/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// markdown: Markdown text (headings, paragraphs, lists, quotes, code, tables, rules); templates rendered by HA.
import { HStack, ScrollView, VStack, useTemplate } from "../ui.ts";
import { fg } from "../color.ts";
import { effectiveDesign } from "../design.tsx";
import { useEnv } from "../env.ts";
import { at, clamp, isTemplate, num, plainText, px, str } from "../model.ts";
import { T, tplText, type ModuleProps } from "./common.tsx";
import { alignOf } from "./text.tsx";

export type Block =
  | { k: "h"; level: number; text: string }
  | { k: "p"; text: string }
  | { k: "li"; text: string; mark: string; depth: number }
  | { k: "quote"; text: string }
  | { k: "code"; text: string }
  | { k: "hr" }
  | { k: "table"; rows: string[][] };

/** Inline markup → plain text (bold, italics, code, links, images, HTML). */
export function inline(s: string): string {
  return plainText(s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(\*|_)(.+?)\1/g, "$2")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1"));
}

/** A small Markdown block parser (at most `max` blocks). */
export function parseMarkdown(src: string, max = 40): Block[] {
  const out: Block[] = [];
  const lines = src.replace(/\r/g, "").split("\n");
  let para: string[] = [];
  const flush = () => { if (para.length) { out.push({ k: "p", text: inline(para.join(" ")) }); para = []; } };
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const line = lines[i]!;
    const t = line.trim();
    if (t.startsWith("```")) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i]!.trim().startsWith("```"); i++) code.push(lines[i]!);
      out.push({ k: "code", text: code.join("\n") });
      continue;
    }
    if (t === "") { flush(); continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(t);
    if (h) { flush(); out.push({ k: "h", level: h[1]!.length, text: inline(h[2]!) }); continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(t)) { flush(); out.push({ k: "hr" }); continue; }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) { flush(); out.push({ k: "li", text: inline(li[3]!.replace(/^\[( |x)\]\s*/i, (_, c: string) => (c.trim() ? "☑ " : "☐ "))), mark: /\d/.test(li[2]!) ? li[2]! : "•", depth: Math.min(3, Math.floor(li[1]!.length / 2)) }); continue; }
    if (t.startsWith(">")) { flush(); out.push({ k: "quote", text: inline(t.replace(/^>\s?/, "")) }); continue; }
    if (t.startsWith("|") && t.endsWith("|")) {
      flush();
      const rows: string[][] = [];
      for (; i < lines.length && lines[i]!.trim().startsWith("|"); i++) {
        const cells = lines[i]!.trim().slice(1, -1).split("|").map((c) => inline(c.trim()));
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
      }
      i--;
      out.push({ k: "table", rows: rows.slice(0, 12) });
      continue;
    }
    if (/^<[a-z]/i.test(t) && m_htmlBlock(t)) { flush(); out.push({ k: "p", text: plainText(t) }); continue; }
    para.push(t);
  }
  flush();
  return out;
}
const m_htmlBlock = (t: string) => /^<(p|div|h[1-6]|br|ul|ol|li|table|span|b|i|strong|em|ha-)/i.test(t);

const HEADING = [26, 22, 19, 17, 15, 14];

export function MarkdownModule({ m, path, tpl }: ModuleProps) {
  const env = useEnv();
  const d = effectiveDesign(m.design, env.device);
  const raw = str(m.markdown_content) ?? "";
  const p = at(path, "markdown_content");
  const templated = isTemplate(raw) && env.budget.has(p);
  const t = useTemplate(templated ? p : null);
  const src = m.unified_template_mode === true && tplText(tpl) !== undefined ? tplText(tpl)! : templated ? t.result ?? "" : raw;
  if (!src.trim()) return <T style="caption" color="secondary">{templated && t.loading ? env.s.loading : env.s.noContent}</T>;
  const size = num(m.font_size) ?? 14;
  const color = fg(d.color) ?? fg(tpl?.color) ?? fg(m.color);
  const align = alignOf(m, d, "leading");
  const blocks = parseMarkdown(src);
  const body = (
    <VStack spacing={6} align={align} fillWidth>
      {t.error ? <T style="caption" color="error">{env.s.templateError}</T> : null}
      {blocks.map((b, i) => {
        switch (b.k) {
          case "h": return <T key={i} size={HEADING[b.level - 1]! * (size / 14)} weight="bold" color={color} align={align}>{b.text}</T>;
          case "p": return <T key={i} size={size} color={color} align={align}>{b.text}</T>;
          case "li": return (
            <HStack key={i} spacing={6} align="top" padding={0}>
              {b.depth ? <VStack width={b.depth * 14} /> : null}
              <T size={size} color={color}>{b.mark}</T>
              <T size={size} color={color}>{b.text}</T>
            </HStack>
          );
          case "quote": return <HStack key={i} spacing={8}><VStack width={3} height={size + 6} background="secondary" backgroundOpacity={0.6} /><T size={size} color="secondary">{b.text}</T></HStack>;
          case "code": return <VStack key={i} padding={8} cornerRadius={6} background="secondary" fillWidth><T size={size - 1} mono color={color}>{b.text}</T></VStack>;
          case "hr": return <VStack key={i} height={1} fillWidth background="secondary" backgroundOpacity={0.5} />;
          case "table": return (
            <VStack key={i} spacing={2} fillWidth>
              {b.rows.map((r, ri) => (
                <HStack key={ri} spacing={8} fillWidth>
                  {r.slice(0, 6).map((c, ci) => <T key={ci} size={size - 1} weight={ri === 0 ? "semibold" : undefined} color={color} fill>{c}</T>)}
                </HStack>
              ))}
            </VStack>
          );
        }
      })}
    </VStack>
  );
  const maxH = px(m.max_height, 0);
  return maxH && m.overflow_behavior !== "visible" ? <ScrollView maxHeight={clamp(maxH, 40, 2000)}>{body}</ScrollView> : body;
}
