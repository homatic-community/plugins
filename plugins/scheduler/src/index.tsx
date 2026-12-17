import { useEffect, useRef, useState } from "react";
import {
  Button, HStack, Icon, Spacer, Text, Toggle, VStack,
  useApi, useConfig, useEntity, useLocale, useRequest, useService, useSubscription,
  type HomaticError, type JSONValue,
} from "@homatic/sdk";
import {
  DAYS, DAY_GROUPS, SHIFT, actionLabel, canStep, currentSlot, dayActive, daysLabel, editBody, formatTime, minutes,
  nextTrigger, relative, runsToday, shiftBoundary, sorted, stepAction, toggleDay, visible,
  type Action, type Schedule, type Timeslot,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

interface Config {
  title?: string | boolean;
  show_header_toggle?: boolean;
  sort_by?: string | string[];
  exclude?: string[];
  tags?: string | string[];
  display_options?: { primary_info?: string | string[]; secondary_info?: string | string[] };
}

/** At most this many schedules (and their rows) are drawn; the node budget is 500. */
const MAX_SHOWN = 20;

interface Ctx { s: Strings; language: string; uses24h: boolean }

export default function SchedulerCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language, uses24h } = useLocale();
  const ctx: Ctx = { s: strings(language), language, uses24h };
  const list = useRequest<Schedule[]>("scheduler", { type: "scheduler" });
  useSubscription("scheduler", "scheduler_updated", () => list.refresh());
  const [editing, setEditing] = useState<string | null>(null);

  // A config edit resets what the app granted from earlier responses: ask again.
  const configKey = JSON.stringify(config);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    list.refresh();
  }, [configKey]);

  const all = visible(Array.isArray(list.data) ? list.data : [], config);
  const open = editing ? all.find((x) => x.schedule_id === editing) : undefined;
  const title = config.title === false || config.title === "" ? null : typeof config.title === "string" ? config.title : ctx.s.title;

  return (
    <VStack spacing={10} align="leading">
      {open ? (
        <Editor key={open.schedule_id} schedule={open} ctx={ctx} onClose={() => setEditing(null)} />
      ) : (
        <>
          {(title !== null || config.show_header_toggle) && <Header title={title} schedules={all} toggle={!!config.show_header_toggle} />}
          <Body state={list} schedules={all} config={config} ctx={ctx} onEdit={setEditing} />
        </>
      )}
    </VStack>
  );
}

function Header({ title, schedules, toggle }: { title: string | null; schedules: Schedule[]; toggle: boolean }) {
  const call = useService();
  const anyOn = schedules.some((x) => x.enabled);
  return (
    <HStack spacing={8}>
      {title !== null && <Text style="headline" weight="semibold">{title}</Text>}
      <Spacer />
      {toggle && schedules.length > 0 && (
        <Toggle
          value={anyOn}
          accessibilityLabel={title ?? "Schedules"}
          onChange={({ value }) => {
            const ids = schedules.filter((x) => x.enabled !== value).map((x) => x.entity_id);
            if (ids.length) call("switch", value ? "turn_on" : "turn_off", { entity_id: ids }).catch(() => {});
          }}
        />
      )}
    </HStack>
  );
}

function Body({ state, schedules, config, ctx, onEdit }: {
  state: { data: Schedule[] | undefined; error: HomaticError | undefined; loading: boolean };
  schedules: Schedule[]; config: Config; ctx: Ctx; onEdit: (id: string) => void;
}) {
  if (state.error && !state.data) {
    return <Text color="secondary">{state.error.code === "EDENIED" ? ctx.s.denied : ctx.s.unavailable}</Text>;
  }
  if (!state.data) return <Text color="secondary">{ctx.s.loading}</Text>;
  if (schedules.length === 0) return <Text color="secondary">{ctx.s.empty}</Text>;
  return <List schedules={schedules} config={config} ctx={ctx} onEdit={onEdit} />;
}

function List({ schedules, config, ctx, onEdit }: { schedules: Schedule[]; config: Config; ctx: Ctx; onEdit: (id: string) => void }) {
  // Sorting by title needs entity names; the rows read them, so sort by the schedule's own data here.
  const ordered = sorted(schedules, config.sort_by, (x) => x.name ?? x.timeslots[0]?.actions[0]?.entity_id ?? "", (x) => x.enabled);
  const shown = ordered.slice(0, MAX_SHOWN);
  return (
    <VStack spacing={12} align="leading">
      {shown.map((x) => <Row key={x.schedule_id} schedule={x} config={config} ctx={ctx} onEdit={() => onEdit(x.schedule_id)} />)}
      {ordered.length > shown.length && <Text style="caption" color="secondary">{ctx.s.more(ordered.length - shown.length)}</Text>}
    </VStack>
  );
}

function firstAction(x: Schedule): Action | undefined {
  return x.timeslots.find((t) => t.actions.length)?.actions[0];
}

function Row({ schedule: x, config, ctx, onEdit }: { schedule: Schedule; config: Config; ctx: Ctx; onEdit: () => void }) {
  const call = useService();
  const sw = useEntity(x.entity_id);
  const action = firstAction(x);
  const target = useEntity(action?.entity_id);
  const on = sw.state === "unavailable" || sw.state === "unknown" ? x.enabled : sw.state === "on" || sw.state === "triggered";
  const completed = sw.state === "completed";
  const targetName = String(target.attributes.friendly_name ?? action?.entity_id ?? "");
  const primary = x.name ?? `${targetName}${action ? `: ${actionLabel(action, target, ctx.s, ctx.language)}` : ""}`;
  const secondary = secondaryInfo(x, target, config, ctx, completed);
  const icon = typeof sw.attributes.icon === "string" && sw.attributes.icon !== "mdi:calendar-clock"
    ? sw.attributes.icon
    : typeof target.attributes.icon === "string" ? target.attributes.icon : "mdi:calendar-clock";
  return (
    <HStack spacing={10}>
      <Icon name={icon} size={22} color={on ? "accent" : "off"} />
      <VStack spacing={2} align="leading" opacity={on ? 1 : 0.6}>
        <Text weight="medium" lineLimit={2}>{primary}</Text>
        {secondary && <Text style="caption" color="secondary" lineLimit={2}>{secondary}</Text>}
      </VStack>
      <Spacer />
      <Button variant="plain" onPress={onEdit} accessibilityLabel={`${ctx.s.edit}: ${primary}`}>✎</Button>
      <Toggle
        value={on}
        accessibilityLabel={primary}
        onChange={({ value }) => { call("switch", value ? "turn_on" : "turn_off", { entity_id: x.entity_id }).catch(() => {}); }}
      />
    </HStack>
  );
}

function secondaryInfo(x: Schedule, target: ReturnType<typeof useEntity>, config: Config, ctx: Ctx, completed: boolean): string {
  const opt = config.display_options?.secondary_info;
  const keys = opt === undefined ? ["relative-time", "additional-tasks"] : Array.isArray(opt) ? opt : [opt];
  const parts: string[] = [];
  if (completed) parts.push(ctx.s.completed);
  const now = new Date();
  for (const k of keys) {
    if (k === "days") parts.push(daysLabel(x.weekdays, ctx.s));
    if (k === "time" || k === "relative-time") {
      const n = nextTrigger(x);
      const slot = n ? x.timeslots[n.slot] : nextSlotToday(x, now);
      const a = slot?.actions[0];
      if (slot && a) {
        const when = k === "relative-time" && n ? relative(n.at, now, ctx.s) : formatTime(slot.start, ctx.uses24h);
        parts.push(ctx.s.next(when, actionLabel(a, target, ctx.s, ctx.language)));
      }
    }
    if (k === "additional-tasks") {
      const c = x.timeslots.reduce((n, t) => n + t.conditions.length, 0);
      if (c) parts.push(ctx.s.conditions(new Set(x.timeslots.flatMap((t) => t.conditions.map((q) => q.entity_id))).size));
    }
  }
  return parts.join(" · ");
}

function nextSlotToday(x: Schedule, now: Date): Timeslot | undefined {
  if (!runsToday(x.weekdays, now)) return undefined;
  const i = currentSlot(x.timeslots, now.getHours() * 60 + now.getMinutes());
  return i >= 0 ? x.timeslots[(i + 1) % x.timeslots.length] : undefined;
}

// --- editor ----------------------------------------------------------------------------------------------

function Editor({ schedule, ctx, onClose }: { schedule: Schedule; ctx: Ctx; onClose: () => void }) {
  const api = useApi("scheduler");
  const [draft, setDraft] = useState<Schedule>(schedule);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(editBody(draft)) !== JSON.stringify(editBody(schedule));
  const s = ctx.s;
  const target = useEntity(firstAction(schedule)?.entity_id);
  const name = schedule.name ?? String(target.attributes.friendly_name ?? "");

  const save = () => {
    setSaving(true);
    setError(null);
    api.post("scheduler/edit", editBody(draft)).then(
      () => { setSaving(false); onClose(); },
      (e: HomaticError) => { setSaving(false); setError(s.saveFailed(e.code)); },
    );
  };
  const setSlots = (timeslots: Timeslot[]) => setDraft({ ...draft, timeslots });

  return (
    <VStack spacing={12} align="leading">
      <HStack spacing={8}>
        <Text style="headline" weight="semibold" lineLimit={2}>{name}</Text>
        <Spacer />
        <Button variant="plain" disabled={saving} onPress={onClose}>{s.cancel}</Button>
        <Button variant="prominent" disabled={!dirty || saving} onPress={save}>{saving ? s.saving : s.save}</Button>
      </HStack>
      {error && <Text style="caption" color="error">{error}</Text>}
      <Days days={draft.weekdays} s={s} disabled={saving} onChange={(weekdays) => setDraft({ ...draft, weekdays })} />
      <VStack spacing={6} align="leading">
        {draft.timeslots.map((t, i) => (
          <SlotRows key={i} slots={draft.timeslots} i={i} ctx={ctx} disabled={saving} onChange={setSlots} />
        ))}
      </VStack>
    </VStack>
  );
}

function Days({ days, s, disabled, onChange }: { days: string[]; s: Strings; disabled: boolean; onChange: (d: string[]) => void }) {
  const chip = (d: string, label: string) => (
    <Button key={d} variant={dayActive(days, d) ? "prominent" : "bordered"} disabled={disabled}
      accessibilityLabel={label} onPress={() => onChange(toggleDay(days, d))}>{label}</Button>
  );
  return (
    <VStack spacing={6} align="leading">
      <HStack spacing={6}>{DAY_GROUPS.map((d) => chip(d, s[d]))}</HStack>
      <HStack spacing={4}>{DAYS.map((d) => chip(d, s.dayShort[d]!))}</HStack>
    </VStack>
  );
}

function SlotRows({ slots, i, ctx, disabled, onChange }: { slots: Timeslot[]; i: number; ctx: Ctx; disabled: boolean; onChange: (t: Timeslot[]) => void }) {
  const t = slots[i]!;
  const last = i === slots.length - 1;
  const range = `${formatTime(t.start, ctx.uses24h)}–${formatTime(t.stop, ctx.uses24h, true)}`;
  const setAction = (j: number, a: Action) => {
    const out = [...slots];
    out[i] = { ...t, actions: t.actions.map((x, k) => (k === j ? a : x)) };
    onChange(out);
  };
  const shift = (delta: number) => { const n = shiftBoundary(slots, i, delta); if (n) onChange(n); };
  return (
    <VStack spacing={6} align="leading">
      <VStack spacing={4} align="leading" padding={10} background="secondary" cornerRadius={12}>
        <HStack spacing={6}>
          <Text style="subheadline" weight="semibold" lineLimit={1}>{range}</Text>
          <Spacer />
          {t.conditions.length > 0 && <Text style="caption" color="secondary" lineLimit={1}>{ctx.s.conditions(t.conditions.length)}</Text>}
        </HStack>
        {t.actions.map((a, j) => (
          <ActionRow key={j} action={a} ctx={ctx} disabled={disabled} onChange={(x) => setAction(j, x)} />
        ))}
      </VStack>
      {!last && minutes(t.stop) !== null && (
        <HStack spacing={6} padding={4}>
          <Icon name="mdi:clock-outline" size={14} color="secondary" />
          <Text style="caption" color="secondary">{formatTime(t.stop, ctx.uses24h)}</Text>
          <Spacer />
          <Button variant="bordered" disabled={disabled || !shiftBoundary(slots, i, -SHIFT)}
            accessibilityLabel={`${formatTime(t.stop, ctx.uses24h)} −${SHIFT}`} onPress={() => shift(-SHIFT)}>{`−${SHIFT}′`}</Button>
          <Button variant="bordered" disabled={disabled || !shiftBoundary(slots, i, SHIFT)}
            accessibilityLabel={`${formatTime(t.stop, ctx.uses24h)} +${SHIFT}`} onPress={() => shift(SHIFT)}>{`+${SHIFT}′`}</Button>
        </HStack>
      )}
    </VStack>
  );
}

function ActionRow({ action, ctx, disabled, onChange }: {
  action: Action; ctx: Ctx; disabled: boolean; onChange: (a: Action) => void;
}) {
  const e = useEntity(action.entity_id);
  const value = actionLabel(action, e, ctx.s, ctx.language);
  const entityName = String(e.attributes.friendly_name ?? action.entity_id);
  return (
    <HStack spacing={8}>
      <Text style="caption" color="secondary" lineLimit={2}>{entityName}</Text>
      <Spacer />
      <Button variant="bordered" disabled={disabled || !canStep(action, e, -1)} accessibilityLabel={`${entityName} −`}
        onPress={() => onChange(stepAction(action, e, -1))}>−</Button>
      <Text weight="semibold">{value}</Text>
      <Button variant="bordered" disabled={disabled || !canStep(action, e, 1)} accessibilityLabel={`${entityName} +`}
        onPress={() => onChange(stepAction(action, e, 1))}>+</Button>
    </HStack>
  );
}
