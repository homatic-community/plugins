import { HStack, Icon, Pressable, ScrollView, Spacer, Text, TextField, VStack, useAction, useAreas, useConfig, useEntities, useLocale, useNow } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { useState } from "react";
import type { ReactElement } from "react";
import { bool, columnsOf, footer, isObj, num, parseSort, rowsFor, sortRows, str, substitute, text, type Col, type Obj, type Row, type Source } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const NODE_BUDGET = 420;
const rx = (p: unknown): RegExp | undefined => { try { return typeof p === "string" && p ? new RegExp(p) : undefined; } catch { return undefined; } };

export default function FlexTableCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language } = useLocale();
  const s: Strings = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const all = useEntities();
  const areas = useAreas();
  const [sortSel, setSortSel] = useState<{ key: string; dir: 1 | -1 } | undefined>();
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);

  const cols = columnsOf(cfg.columns);
  if (!cols.length) return <Box title={s.noColumns} text={s.noColumnsHint} />;
  const visible = cols.filter((c) => !c.hidden);
  const visibleIdx = visible.map((c) => c.index);

  const ctx = {
    area: (id: string) => (areas.data?.areas ?? []).find((a) => a.entities.includes(id))?.name,
    floor: (id: string) => { const a = (areas.data?.areas ?? []).find((x) => x.entities.includes(id)); return (areas.data?.floors ?? []).find((f) => f.floor_id === a?.floor_id)?.name; },
  };
  const byId = new Map(all.map((e) => [e.entity_id, e]));

  // data sources: static_data, entities (list or include / exclude)
  const sources: Source[] = [];
  const ent = cfg.entities;
  if (isObj(cfg.static_data)) {
    for (const rows of Object.values(cfg.static_data)) if (Array.isArray(rows)) rows.filter(isObj).forEach((r, i) => sources.push({ stat: r, id: `static:${sources.length}:${i}` }));
  } else if (Array.isArray(ent)) {
    for (const x of ent) { const id = typeof x === "string" ? x : isObj(x) ? str(x.entity) : undefined; const e = id ? byId.get(id) : undefined; if (e) sources.push({ entity: e, id: e.entity_id }); }
  } else if (isObj(ent)) {
    const inc = rx(ent.include), exc = rx(ent.exclude);
    if (inc) for (const e of all) if (inc.test(e.entity_id) && !(exc && exc.test(e.entity_id))) sources.push({ entity: e, id: e.entity_id });
  }

  const autoFormat = bool(cfg.auto_format, false);
  let rows: Row[] = sources.flatMap((src) => rowsFor(src, cols, ctx, { autoFormat, now }));
  if (bool(cfg.strict, false)) rows = rows.filter((r) => cols.every((_c, i) => r.ok[i]));
  const q = query.trim().toLowerCase();
  if (bool(cfg.enable_search, false) && q) rows = rows.filter((r) => visible.some((c) => text(r.cells[c.index]).toLowerCase().includes(q)));
  const base = parseSort(cfg.sort_by);
  const legacy = Object.keys(cfg).find((k) => /^sort_by[-+]$/.test(k));
  const sortBy = sortSel ?? (legacy ? { key: String(cfg[legacy]), dir: (legacy.endsWith("-") ? -1 : 1) as 1 | -1 } : base);
  rows = sortRows(rows, cols, sortBy?.key, sortBy?.dir ?? 1);
  const total = rows.length;
  const maxRows = Math.floor(num(cfg.max_rows, 0));
  if (maxRows > 0) rows = rows.slice(0, maxRows);
  const cap = Math.max(1, Math.floor(NODE_BUDGET / (visible.length + 2)));
  const capped = rows.length > cap;
  rows = rows.slice(0, cap);

  const act = (a: unknown, row: Row) => {
    if (!isObj(a)) return;
    const conf = substitute(a, row, visibleIdx);
    if (!str(conf.action) || conf.action === "none" || conf.action === "fire-dom-event") return;
    run(conf as never, str(conf.entity) ?? row.src.entity?.entity_id).catch(() => setFailed(true));
  };
  const clickable = bool(cfg.clickable, false);

  const head = (
    <HStack spacing={4} align="center" fillWidth padding={4}>
      {visible.map((c) => {
        const sortable = !bool(cfg.disable_header_sort, false);
        const active = sortBy?.key === c.id;
        const label = (
          <HStack spacing={2} align="center">
            {str(c.cfg.icon) ? <Icon name={String(c.cfg.icon)} size={14} color="secondary" /> : null}
            <Text size={12} weight="bold" color="secondary" lineLimit={1}>{c.name}</Text>
            {active ? <Icon name={sortBy!.dir === 1 ? "mdi:arrow-up" : "mdi:arrow-down"} size={12} color="accent" /> : null}
          </HStack>
        );
        return (
          <VStack key={c.index} fillWidth align={c.align}>
            {sortable ? <Pressable onPress={() => setSortSel({ key: c.id, dir: active && sortBy!.dir === 1 ? -1 : 1 })} accessibilityLabel={`sort ${c.name || c.id}`}>{label}</Pressable> : label}
          </VStack>
        );
      })}
    </HStack>
  );

  const cellEl = (c: Col, r: Row, rowEl: number): ReactElement => {
    const v = r.cells[c.index];
    const content = !r.ok[c.index] && v === undefined
      ? <Icon name="mdi:alert-circle-outline" size={14} color="secondary" />
      : c.cfg.fmt === "icon" ? <Icon name={text(v)} size={18} color="primary" />
        : <Text size={13} alignment={c.align} lineLimit={3}>{`${text(c.cfg.prefix === undefined ? "" : c.cfg.prefix)}${text(v)}${text(c.cfg.suffix === undefined ? "" : c.cfg.suffix)}`}</Text>;
    const hasAct = isObj(c.cfg.tap_action) || isObj(c.cfg.hold_action) || isObj(c.cfg.double__tap_action) || isObj(c.cfg.double_tap_action);
    const inner = <VStack fillWidth align={c.align}>{content}</VStack>;
    return hasAct
      ? <Pressable key={c.index} onPress={() => act(c.cfg.tap_action, r)} onLongPress={() => act(c.cfg.hold_action, r)} onDoubleTap={() => act(c.cfg.double__tap_action ?? c.cfg.double_tap_action, r)} accessibilityLabel={`cell ${rowEl}-${c.index}`}>{inner}</Pressable>
      : <VStack key={c.index} fillWidth align={c.align}>{content}</VStack>;
  };
  const body = rows.map((r, i) => {
    const row = <HStack spacing={4} align="center" fillWidth padding={4}>{visible.map((c) => cellEl(c, r, i))}</HStack>;
    return clickable && r.src.entity
      ? <Pressable key={`${r.src.id}:${i}`} onPress={() => run({ action: "more-info" }, r.src.entity!.entity_id).catch(() => setFailed(true))} accessibilityLabel={String(r.src.entity.attributes.friendly_name ?? r.src.id)}>{row}</Pressable>
      : <VStack key={`${r.src.id}:${i}`} fillWidth>{row}</VStack>;
  });

  const foot = bool(cfg.display_footer, false) ? (
    <HStack spacing={4} align="center" fillWidth padding={4}>
      {visible.map((c) => <VStack key={c.index} fillWidth align={c.align}><Text size={13} weight="bold" alignment={c.align}>{`${footer(c, rows, c.index) ?? ""}`}</Text></VStack>)}
    </HStack>
  ) : null;

  const scroll = <VStack spacing={0} fillWidth>{body}</VStack>;
  const maxH = (() => { const m = /^(\d+(?:\.\d+)?)\s*px$/.exec(String(cfg.max_height ?? "")); return m ? Number(m[1]) : undefined; })();
  const frozen = num(cfg.freeze_row, 0) > 0;
  const table = maxH || frozen ? <ScrollView maxHeight={maxH ?? 360}>{scroll}</ScrollView> : scroll;

  return (
    <VStack spacing={6} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline">{String(cfg.title)}</Text> : null}
      {bool(cfg.enable_search, false) ? <TextField value={query} placeholder={s.search} onChange={(v: { value: string }) => setQuery(v.value)} accessibilityLabel={s.search} /> : null}
      {str(cfg.action) ? <Text size={12} color="warning">{s.actionUnsupported}</Text> : null}
      {head}
      {rows.length ? table : <Text color="secondary">{sources.length ? s.noData : s.denied}</Text>}
      {foot}
      {capped ? <Text size={11} color="secondary">{s.showing(rows.length, total)}</Text> : null}
      {failed ? <Text size={11} color="error">!</Text> : null}
      <Spacer />
    </VStack>
  );
}

function Box({ title, text }: { title: string; text: string }) {
  return (<VStack spacing={4} align="leading" padding={12} background="warning" cornerRadius={12}><Text weight="semibold" color="warning">{title}</Text><Text style="subheadline" color="secondary">{text}</Text></VStack>);
}
