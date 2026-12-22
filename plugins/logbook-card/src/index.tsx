import { HStack, Icon, Pressable, ScrollView, Spacer, Text, VStack, entityIcon, useAction, useConfig, useEntity, useHistory, useLocale, useNow } from "@homatic/sdk";
import type { ColorValue, HassEntity, HistoryPoint, JSONValue } from "@homatic/sdk";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  attributesOf, bool, colour, dateText, durationCfg, entriesOf, hiddenOf, humanize, isObj, neededAttributes, num, prettyState, sameDay, stateMapOf, str, type AttrCfg, type Entry, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const MAX_ROWS = 30;
const MAX_ENTITIES = 12;
const DEFAULT_SHOW = { state: true, duration: true, start_date: true, end_date: true, icon: true, separator: false, entity_name: true };

interface EntityCfg { index: number; entity: string; label?: string; cfg: Obj }
const entityList = (cfg: Obj, multiple: boolean): EntityCfg[] => {
  if (!multiple) return str(cfg.entity) ? [{ index: 0, entity: String(cfg.entity), cfg }] : [];
  const raw = Array.isArray(cfg.entities) ? cfg.entities : [];
  const out: EntityCfg[] = [];
  raw.forEach((e, i) => {
    const o = typeof e === "string" ? { entity: e } : isObj(e) ? e : undefined;
    if (o && str(o.entity)) out.push({ index: i, entity: String(o.entity), label: str(o.label), cfg: o });
  });
  return out.slice(0, MAX_ENTITIES);
};

type Report = (index: number, r: { entries?: Entry[]; error?: string; loading: boolean; title?: string }) => void;

/** Loads one entity's history and reports its entries up; renders nothing. */
function Loader({ ec, hours, minimal, report }: { ec: EntityCfg; hours: number; minimal?: number; report: Report }) {
  const { language } = useLocale();
  const now = useNow(60_000);
  const e = useEntity(ec.entity);
  const attrsCfg = useMemo(() => attributesOf(ec.cfg.attributes), [JSON.stringify(ec.cfg.attributes)]);
  const map = useMemo(() => stateMapOf(ec.cfg.state_map), [JSON.stringify(ec.cfg.state_map)]);
  const hidden = useMemo(() => hiddenOf(ec.cfg.hidden_state), [JSON.stringify(ec.cfg.hidden_state)]);
  const names = neededAttributes(attrsCfg, hidden, map);
  const show = ec.cfg.show_history === undefined ? true : bool(ec.cfg.show_history, true);
  const main = useHistory(show ? ec.entity : null, { hours, maxPoints: 1000 });
  const a0 = useHistory(show && names[0] ? ec.entity : null, { hours, maxPoints: 1000, attribute: names[0] });
  const a1 = useHistory(show && names[1] ? ec.entity : null, { hours, maxPoints: 1000, attribute: names[1] });
  const a2 = useHistory(show && names[2] ? ec.entity : null, { hours, maxPoints: 1000, attribute: names[2] });
  const attrHist: Record<string, HistoryPoint[]> = {};
  [a0, a1, a2].forEach((h, i) => { if (names[i] && h.data?.[ec.entity]) attrHist[names[i]] = h.data[ec.entity]; });
  const loading = show && (main.loading || [a0, a1, a2].some((h, i) => names[i] && h.loading && !h.data));
  const error = main.error?.code ?? [a0, a1, a2].find((h, i) => names[i] && h.error)?.error?.code;
  const unit = typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : undefined;
  const entries = useMemo(() => {
    if (!show) return [];
    const points = main.data?.[ec.entity];
    if (!points) return undefined;
    const name = ec.label ?? String(e.attributes.friendly_name ?? ec.entity);
    return entriesOf(points, attrHist, { entity: ec.entity, name, now, map, hidden, minimalDuration: minimal, unit, labelOf: (s) => prettyState(s, unit) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [main.data, a0.data, a1.data, a2.data, now, map, hidden, show, minimal, e.attributes.friendly_name, unit]);
  const title = String(e.attributes.friendly_name ?? ec.entity);
  const sig = JSON.stringify([entries?.length, entries?.[0]?.start, entries?.[entries.length - 1]?.end, entries?.map((x) => x.state + x.label).join("|"), loading, error, title, language]);
  const last = useRef("");
  useEffect(() => {
    if (last.current === sig) return;
    last.current = sig;
    report(ec.index, { entries, error, loading: !!loading && !entries, title });
  }, [sig, entries, error, loading, title, report, ec.index]);
  void language;
  return null;
}

function IconBadge({ e, entity, c }: { e: Entry; entity: HassEntity; c: { show: typeof DEFAULT_SHOW } }) {
  if (!c.show.icon) return null;
  const icon = e.icon ?? entityIcon({ ...entity, state: e.state });
  const col: ColorValue = e.iconColor ?? (e.state === "on" || e.state === "home" || e.state === "open" || e.state === "playing" ? "on" : "accent");
  return <Icon name={icon} size={22} color={col} width={36} />;
}

const attrLines = (e: Entry, attrs: AttrCfg[], fmt: string | undefined, now: number, locale: string): { key: string; value: string }[] => {
  const out: { key: string; value: string }[] = [];
  for (const a of attrs) {
    const v = e.attrs[a.value];
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) continue;
    if (Array.isArray(v)) out.push({ key: a.label ?? a.value, value: v.join(",") });
    else if (isObj(v)) for (const [k, x] of Object.entries(v)) out.push({ key: k, value: String(x) });
    else if (a.type === "date") out.push({ key: a.label ?? a.value, value: dateText(new Date(String(v)).getTime(), fmt, now, locale) });
    else out.push({ key: a.label ?? a.value, value: a.type === "url" ? a.link_label ?? String(v) : String(v) });
  }
  return out;
};

export default function LogbookCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language } = useLocale();
  const s: Strings = strings(language);
  const now = useNow(60_000);
  const run = useAction();
  const multiple = String(cfg.type ?? "").includes("multiple") || (Array.isArray(cfg.entities) && !cfg.entity);
  const list = entityList(cfg, multiple);
  const [data, setData] = useState<Record<number, { entries?: Entry[]; error?: string; loading: boolean; title?: string }>>({});
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const report: Report = useMemo(() => (i, r) => setData((d) => ({ ...d, [i]: r })), []);
  const first = list[0] ? list[0].entity : undefined;
  const e0 = useEntity(first);

  const hours = Math.max(1, Math.min(744, Math.floor(cfg.hours_to_show !== undefined ? num(cfg.hours_to_show, 120) : cfg.history !== undefined ? num(cfg.history, 5) * 24 : 120)));
  const show = { ...DEFAULT_SHOW, ...(isObj(cfg.show) ? Object.fromEntries(Object.entries(cfg.show).filter(([, v]) => typeof v === "boolean")) : {}) };
  const dur = durationCfg(cfg);
  const fmt = str(cfg.date_format);
  const locale = language;
  const act = (kind: "tap_action" | "hold_action" | "double_tap_action", entity: string) => {
    const a = cfg[kind] ?? (kind === "tap_action" ? { action: "more-info" } : undefined);
    if (!isObj(a) || a.action === "none" || a.action === undefined) return;
    run(a as never, entity).catch(() => setFailed(true));
  };
  const link = (entity: string, child: ReactElement) => (
    <Pressable onPress={() => act("tap_action", entity)} onLongPress={() => act("hold_action", entity)} onDoubleTap={() => act("double_tap_action", entity)} accessibilityLabel={entity}>{child}</Pressable>
  );

  if (!list.length) return <Message title={s.missingEntity} text={s.missingEntityHint} />;

  const states = list.map((ec) => data[ec.index]);
  const error = states.find((d) => d?.error)?.error;
  const loading = states.some((d) => !d || d.loading);
  let entries: Entry[] = states.flatMap((d) => d?.entries ?? []).sort((a, b) => a.start - b.start);
  if (bool(cfg.desc, true)) entries = entries.reverse();
  const maxItems = Math.floor(num(cfg.max_items, -1));
  if (maxItems > 0) entries = entries.slice(0, maxItems);
  const total = entries.length;
  const capped = entries.slice(0, MAX_ROWS);
  const collapse = cfg.collapse !== undefined ? Math.floor(num(cfg.collapse, 0)) : 0;
  const folded = collapse > 0 && capped.length > collapse && !open;
  const visible = folded ? capped.slice(0, collapse) : capped;

  const title = multiple ? str(cfg.title) : str(cfg.title) ?? s.history(String(e0.attributes.friendly_name ?? list[0].entity));
  const entityOf = (entity: string): HassEntity => (entity === first ? e0 : { entity_id: entity, state: "unknown", attributes: {}, last_changed: "", last_updated: "" });
  const sep = isObj(cfg.separator_style) ? cfg.separator_style : {};
  const sepW = Math.max(0.5, Math.min(8, num(sep.width, 1)));
  const sepColor = colour(sep.color) ?? "secondary";
  const group = bool(cfg.group_by_day, false);
  const rows: ReactElement[] = [];
  visible.forEach((e, i) => {
    if (group && (i === 0 || !sameDay(e.start, visible[i - 1].start))) {
      rows.push(<Text key={`d${e.start}`} weight="bold" padding={4}>{new Intl.DateTimeFormat(language, { year: "numeric", month: "long", day: "numeric" }).format(new Date(e.start))}</Text>);
    }
    const attrs = attrLines(e, attributesOf((list.find((l) => l.entity === e.entity) ?? list[0]).cfg.attributes), fmt, now, locale);
    const dates = show.start_date && show.end_date ? `${dateText(e.start, fmt, now, locale)} - ${dateText(e.end, fmt, now, locale)}` : show.end_date ? dateText(e.end, fmt, now, locale) : show.start_date ? dateText(e.start, fmt, now, locale) : "";
    const ec = list.find((l) => l.entity === e.entity) ?? list[0];
    rows.push(
      <VStack key={`${e.entity}:${e.start}:${i}`} spacing={0} align="leading" fillWidth>
        {show.separator && i > 0 ? <VStack height={sepW} fillWidth background={sepColor} backgroundOpacity={0.5} /> : null}
        <HStack spacing={6} align="top" fillWidth padding={4}>
          <IconBadge e={e} entity={entityOf(ec.entity)} c={{ show }} />
          <VStack spacing={1} align="leading" fillWidth>
            {multiple && show.entity_name ? link(ec.entity, <Text size={13} color="accent">{e.name}</Text>) : null}
            <HStack spacing={6} align="top">
              {show.state ? <Text lineLimit={3}>{e.label}</Text> : null}
              <Spacer />
              {show.duration && e.duration > 0 ? <Text size={12} color="secondary">{humanize(e.duration, dur, s)}</Text> : null}
            </HStack>
            {dates ? <Text size={12} color="secondary">{dates}</Text> : null}
            {attrs.map((a, k) => <HStack key={k} spacing={6}><Text size={12} color="secondary">{a.key}</Text><Spacer /><Text size={12} color="secondary" lineLimit={2}>{a.value}</Text></HStack>)}
          </VStack>
        </HStack>
      </VStack>,
    );
  });

  let body: ReactElement;
  if (error) body = <Text color="error">{error === "EDENIED" ? s.denied : s.failed}</Text>;
  else if (loading && !entries.length) body = <Text color="secondary">{s.loading}</Text>;
  else if (!entries.length) body = <Text color="secondary">{str(cfg.no_event) ?? s.noEvent}</Text>;
  else {
    const inner = (
      <VStack spacing={2} align="leading" fillWidth>
        {rows}
        {total > capped.length ? <Text size={11} color="secondary">{`+${total - capped.length}`}</Text> : null}
        {collapse > 0 && capped.length > collapse ? <Pressable onPress={() => setOpen(!open)} accessibilityLabel={open ? s.showLess : s.showMore}><Text size={12} color="accent" alignment="trailing">{open ? `‹ ${s.showLess}` : `› ${s.showMore}`}</Text></Pressable> : null}
      </VStack>
    );
    body = bool(cfg.scroll, true) ? <ScrollView maxHeight={345}>{inner}</ScrollView> : inner;
  }

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {list.map((ec) => <Loader key={`${ec.index}:${ec.entity}`} ec={ec} hours={hours} minimal={cfg.minimal_duration === undefined ? undefined : num(cfg.minimal_duration, 0)} report={report} />)}
      {title ? (multiple ? <Text style="headline">{title}</Text> : link(list[0].entity, <Text style="headline" lineLimit={2}>{title}</Text>)) : null}
      {body}
      {failed ? <Text size={11} color="error">!</Text> : null}
    </VStack>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background="error" cornerRadius={12}>
      <Text weight="semibold" color="error">{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}
