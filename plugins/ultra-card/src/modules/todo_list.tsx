/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// todo_list: items of a to-do list (todo.get_items), check off and add items.
import { useEffect, useState } from "react";
import { HStack, Pressable, TextField, VStack, useEntity, useServiceResponse } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { useRun } from "../actions.tsx";
import { clamp, isObj, nameOf, num, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

interface Item { uid: string; summary: string; status: string; due?: string }

export function TodoListModule({ m }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const ask = useServiceResponse();
  const run = useRun();
  const [items, setItems] = useState<Item[] | null>(null);
  const [text, setText] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!id) return;
    let live = true;
    ask("todo", "get_items", {}, { entity_id: id }).then((r) => {
      const list = isObj(r) && isObj(r[id]) && Array.isArray(r[id].items) ? r[id].items : [];
      if (live) setItems(list.filter(isObj).map((x) => ({ uid: String(x.uid ?? x.summary), summary: String(x.summary ?? ""), status: String(x.status ?? "needs_action"), ...(str(x.due) ? { due: str(x.due)! } : {}) })));
    }, (err: { code?: string }) => { if (live) { setItems([]); run.setFailed(err.code ?? "EFAILED"); } });
    return () => { live = false; };
  }, [id, e.state, tick]);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const accent = fg(m.accent_color) ?? "accent";
  const all = items ?? [];
  const open = all.filter((x) => x.status !== "completed");
  const done = all.filter((x) => x.status === "completed");
  const shown = [...open, ...(m.show_completed !== false ? done : [])].slice(0, clamp(num(m.max_items) ?? 10, 1, 30));
  const svc = (service: string, data: Record<string, string>) => {
    run.setFailed(null);
    run.go({ action: "perform-action", perform_action: `todo.${service}`, data, target: { entity_id: id } })();
    setTimeout(() => setTick((t) => t + 1), 800);
  };
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      {m.show_title !== false ? <HStack spacing={6}><T weight="semibold" lines={1}>{str(m.title) ?? nameOf(e, id)}</T><T style="caption" color="secondary">{String(open.length)}</T></HStack> : null}
      {items === null ? <T style="caption" color="secondary">{env.s.loading}</T> : shown.length === 0 ? <T style="caption" color="secondary">{env.s.noItems}</T> : null}
      {shown.map((it) => (
        <Pressable key={it.uid} onPress={() => svc("update_item", { item: it.uid, status: it.status === "completed" ? "needs_action" : "completed" })} accessibilityLabel={it.summary} fillWidth disabled={env.inert}>
          <HStack spacing={10} fillWidth padding={4}>
            <Ic name={it.status === "completed" ? "mdi:checkbox-marked-circle" : "mdi:checkbox-blank-circle-outline"} size={22} color={it.status === "completed" ? accent : "secondary"} />
            <VStack spacing={0} align="leading">
              <T color={it.status === "completed" ? "secondary" : fg(m.text_color)} lines={2}>{it.summary}</T>
              {m.show_due_date !== false && it.due ? <T style="caption" color={fg(m.secondary_text_color) ?? "secondary"}>{it.due}</T> : null}
            </VStack>
          </HStack>
        </Pressable>
      ))}
      {m.show_completed === false && done.length ? <T style="caption" color="secondary">{env.s.completed(done.length)}</T> : null}
      {m.enable_add_item !== false ? (
        <HStack spacing={8} fillWidth>
          <TextField value={text} placeholder={env.s.addItem} onChange={({ value }) => setText(value)} onSubmit={({ value }) => { if (value.trim()) { svc("add_item", { item: value.trim() }); setText(""); } }} accessibilityLabel={env.s.addItem} fillWidth disabled={env.inert} />
        </HStack>
      ) : null}
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </VStack>
  );
}
