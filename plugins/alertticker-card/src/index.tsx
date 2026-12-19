import { HStack, Icon, Image, Modal, Pressable, Spacer, Swipe, Text, VStack, useAction, useAreas, useConfig, useEntities, useEntity, useForecast, useLocale, useNow, useStorage, useTemplate, useUserMatch } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  LEVEL_COLOR, alertsOf, bool, colour, conditionHolds, fill, fmtTimer, getPath, isObj, matchEntities, num, prettyState, str, themeOf, timeInRange, timerLeft, trimBattery, valueOf,
  type AlertCfg, type Fill, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const MAX_TEMPLATES = 8;
const MAX_ACTIVE = 40;
const WEATHER_ICON: Record<string, string> = { "clear-night": "mdi:weather-night", sunny: "mdi:weather-sunny", cloudy: "mdi:weather-cloudy", partlycloudy: "mdi:weather-partly-cloudy", rainy: "mdi:weather-rainy", pouring: "mdi:weather-pouring", snowy: "mdi:weather-snowy", fog: "mdi:weather-fog", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", windy: "mdi:weather-windy", hail: "mdi:weather-hail", exceptional: "mdi:alert-outline" };

type Persist = { snoozed: Record<string, number>; dismissed: Record<string, string>; persisted: Record<string, { state: string; attr?: string; at: number }>; history: { t: number; text: string; level: string }[] };
const EMPTY: Persist = { snoozed: {}, dismissed: {}, persisted: {}, history: [] };

interface Active { key: string; alert: AlertCfg; id: string; entity: HassEntity; name: string; message: string; level: ReturnType<typeof themeOf>["level"]; emoji: string; priority: number; fire: Fill }

function Tpl({ path, id, report }: { path: string; id: string; report: (id: string, v: string | undefined) => void }) {
  const t = useTemplate(path);
  useEffect(() => { report(id, t.error ? undefined : t.result); }, [t.result, t.error, id, report]);
  return null;
}
function Who({ path, id, report }: { path: string; id: string; report: (id: string, v: { match: string | null; admin: boolean } | undefined) => void }) {
  const u = useUserMatch(path);
  useEffect(() => { report(id, u.data ? { match: u.data.match, admin: u.data.isAdmin } : undefined); }, [u.data, id, report]);
  return null;
}

export default function AlertTickerCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language, uses24h } = useLocale();
  const s: Strings = strings(language);
  const now = useNow(1000);
  const run = useAction();
  const all = useEntities();
  const areas = useAreas();
  const [stored, setStored] = useStorage<Persist>("state", EMPTY);
  const st: Persist = { ...EMPTY, ...stored };
  const [tpl, setTpl] = useState<Record<string, string | undefined>>({});
  const [who, setWho] = useState<Record<string, { match: string | null; admin: boolean } | undefined>>({});
  const [base, setBase] = useState<{ idx: number; at: number }>({ idx: 0, at: now });
  const [view, setView] = useState<"alerts" | "history">("alerts");
  const [menu, setMenu] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);
  const reportTpl = useMemo(() => (id: string, v: string | undefined) => setTpl((t) => (t[id] === v ? t : { ...t, [id]: v })), []);
  const reportWho = useMemo(() => (id: string, v: { match: string | null; admin: boolean } | undefined) => setWho((w) => ({ ...w, [id]: v })), []);
  const since = useRef(new Map<string, number>());
  const lastSeen = useRef(new Map<string, string>());
  const changedAt = useRef(new Map<string, number>());
  const seenActive = useRef(new Set<string>());
  const firstRun = useRef(true);
  const clock = useRef(0);
  clock.current = now;

  const alerts = alertsOf(cfg);
  const byId = useMemo(() => { const m = new Map(all.map((e) => [e.entity_id, e])); return (id: string) => m.get(id); }, [all]);
  const areaNames = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of areas.data?.areas ?? []) for (const id of a.entities) m.set(id, [...(m.get(id) ?? []), a.name, a.area_id]);
    return (id: string) => m.get(id) ?? [];
  }, [areas.data]);
  const test = bool(cfg.test_mode, false);
  const fontScale = clamp(num(cfg.font_scale, 1), 0.5, 3);
  const F = (n: number) => clamp(n * fontScale, 8, 96);

  // templates: state and message strings with {{ }} / {% %}, at most 8 live
  const isTpl = (v: unknown) => typeof v === "string" && /\{\{|\{%/.test(v);
  const tplPaths: { id: string; path: string }[] = [];
  for (const a of alerts) {
    if (isTpl(a.cfg.state)) tplPaths.push({ id: `${a.index}.state`, path: `alerts[${a.index}].state` });
    if (isTpl(a.cfg.message)) tplPaths.push({ id: `${a.index}.message`, path: `alerts[${a.index}].message` });
  }
  const whoPaths = alerts.filter((a) => a.cfg.visible_to !== undefined && a.cfg.visible_to !== "admin" && a.cfg.visible_to !== "non_admin").map((a) => ({ id: String(a.index), path: `alerts[${a.index}].visible_to` }));
  const adminPaths = alerts.filter((a) => a.cfg.visible_to === "admin" || a.cfg.visible_to === "non_admin").map((a) => ({ id: String(a.index), path: `alerts[${a.index}].visible_to` }));

  // --- active alerts ------------------------------------------------------------------------------------------------
  const active: Active[] = [];
  const seenKeys = new Set<string>();
  for (const a of alerts) {
    if (!bool(a.cfg.enabled, true) || (!test && !timeInRange(a.cfg.time_range, now))) continue;
    const vt = a.cfg.visible_to;
    if (vt !== undefined && !test) {
      const w = who[String(a.index)];
      const admin = w?.admin ?? false;
      if (vt === "admin" ? !admin : vt === "non_admin" ? admin || w === undefined : !(w && w.match !== null)) continue;
    }
    const matches = matchEntities(a, all, byId, areaNames);
    const stateTpl = isTpl(a.cfg.state) ? tpl[`${a.index}.state`] : a.cfg.state === undefined ? undefined : String(a.cfg.state);
    for (const m of matches) {
      seenKeys.add(m.key);
      const prev = lastSeen.current.get(m.key);
      if (prev !== undefined && prev !== m.entity.state) changedAt.current.set(m.key, now);
      lastSeen.current.set(m.key, m.entity.state);
      let on: boolean;
      if (test) on = true;
      else if (bool(a.cfg.on_change, false)) {
        const at = changedAt.current.get(m.key);
        const ttl = a.cfg.auto_dismiss_after === undefined ? Infinity : num(a.cfg.auto_dismiss_after, 0) * 1000;
        on = at !== undefined && now - at < ttl;
      } else if (a.cfg.state === undefined && !a.cfg.conditions) on = false;
      else if (isTpl(a.cfg.state) && stateTpl === undefined) on = false;
      else on = conditionHolds(a, m.entity, a.cfg.state === undefined ? undefined : stateTpl, byId, now);
      if (on && !test && !bool(a.cfg.on_change, false)) {
        const delay = num(a.cfg.trigger_delay, 0) * 1000;
        if (!since.current.has(m.key)) since.current.set(m.key, now);
        if (delay > 0 && now - (since.current.get(m.key) ?? now) < delay) on = false;
        const dismissAfter = a.cfg.auto_dismiss_after === undefined ? undefined : num(a.cfg.auto_dismiss_after, 0) * 1000;
        if (on && dismissAfter !== undefined && dismissAfter > 0 && now - (since.current.get(m.key) ?? now) - delay >= dismissAfter) on = false;
      } else if (!on) since.current.delete(m.key);
      const pers = st.persisted[m.key];
      if (!on && bool(a.cfg.persistent, false) && pers) on = true;
      if (!on) continue;
      if ((st.snoozed[m.key] ?? 0) > now) continue;
      if (st.dismissed[m.key] !== undefined && st.dismissed[m.key] === m.entity.state) continue;
      const th = themeOf(a.cfg.theme);
      const e = m.entity;
      const fire: Fill = {
        name: str(e.attributes.friendly_name) ?? e.entity_id, entity: e.entity_id, state: prettyState(e.state), device: str(e.attributes.device_name) ?? "", area: areaNames(e.entity_id)[0] ?? "",
        timer: (() => { const l = timerLeft(e, now); return l === undefined ? "" : fmtTimer(l); })(), trigger_state: pers?.state ?? e.state, trigger_attribute: pers?.attr ?? (str(a.cfg.attribute) ? String(valueOf(e, str(a.cfg.attribute)) ?? "") : ""), trigger_time: new Date(pers?.at ?? now).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }),
      };
      if (a.cfg.theme === "battery" && bool(a.cfg.battery_trim_name, false)) fire.name = trimBattery(fire.name);
      const rawMsg = isTpl(a.cfg.message) ? tpl[`${a.index}.message`] ?? "" : str(a.cfg.message) ?? "";
      active.push({ key: m.key, alert: a, id: m.id, entity: e, name: fire.name, message: fill(rawMsg, fire), level: th.level, emoji: th.emoji, priority: clamp(Math.floor(num(a.cfg.priority, 1)), 1, 4), fire });
    }
  }
  active.sort((x, y) => x.priority - y.priority || x.alert.index - y.alert.index || x.name.localeCompare(y.name));
  const shownActive = active.slice(0, MAX_ACTIVE);

  // history + persistent bookkeeping after each render of a changed set
  const sig = shownActive.map((a) => `${a.key}=${a.entity.state}`).join("|");
  useEffect(() => {
    const fresh = shownActive.filter((a) => !seenActive.current.has(a.key));
    for (const a of shownActive) seenActive.current.add(a.key);
    for (const k of [...seenActive.current]) if (!shownActive.some((a) => a.key === k)) seenActive.current.delete(k);
    if (firstRun.current) firstRun.current = false;
    if (!fresh.length) return;
    const max = clamp(Math.floor(num(cfg.history_max_events, 50)), 1, 200);
    const add = fresh.map((a) => ({ t: clock.current, text: str(a.alert.cfg.history_message) ? fill(String(a.alert.cfg.history_message), a.fire) : a.message || a.name, level: a.level }));
    const persisted = { ...st.persisted };
    for (const a of fresh) if (bool(a.alert.cfg.persistent, false) && !persisted[a.key]) persisted[a.key] = { state: a.entity.state, attr: a.fire.trigger_attribute, at: clock.current };
    setStored({ ...st, history: [...add, ...st.history].slice(0, max), persisted }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  // --- actions ---------------------------------------------------------------------------------------------------------
  const dismiss = (a: Active) => setStored({ ...st, dismissed: { ...st.dismissed, [a.key]: a.entity.state }, persisted: Object.fromEntries(Object.entries(st.persisted).filter(([k]) => k !== a.key)) }).catch(() => setFailed(true));
  const undismissAll = () => setStored({ ...st, dismissed: {} }).catch(() => setFailed(true));
  const snooze = (a: Active, hours: number) => {
    setStored({ ...st, snoozed: { ...st.snoozed, [a.key]: now + hours * 3_600_000 } }).catch(() => setFailed(true));
    if (isObj(a.alert.cfg.snooze_action)) run(a.alert.cfg.snooze_action as never, a.id).catch(() => setFailed(true));
    setMenu(undefined);
  };
  const doAction = (conf: unknown, a?: Active, clearCard?: boolean) => {
    if (!isObj(conf)) return;
    const kind = str(conf.action);
    if (!kind || kind === "none") return;
    if (kind === "dismiss" && a) { dismiss(a); return; }
    if (kind === "undismiss" || kind === "dismiss-group") { if (kind === "undismiss") undismissAll(); else for (const x of shownActive) if (x.alert.index === a?.alert.index) dismiss(x); return; }
    if (kind === "fire-dom-event" || kind === "assist") return;
    void clearCard;
    run(conf as never, str(conf.entity_id) ?? a?.id).catch(() => setFailed(true));
  };

  const fast = Math.max(1, num(cfg.cycle_interval, 5));
  const total = shownActive.length + (bool(cfg.show_widget_in_cycle, false) && shownActive.length > 0 ? 1 : 0);
  const idx = total ? (base.idx + Math.floor((now - base.at) / (fast * 1000))) % total : 0;
  const go = (d: number) => setBase({ idx: (idx + d + total) % total, at: now });
  const cur = idx < shownActive.length ? shownActive[idx] : undefined;

  const reporters = (
    <>
      {tplPaths.slice(0, MAX_TEMPLATES).map((p) => <Tpl key={p.id} id={p.id} path={p.path} report={reportTpl} />)}
      {[...whoPaths, ...adminPaths].map((p) => <Who key={p.id} id={p.id} path={p.path} report={reportWho} />)}
    </>
  );

  if (!alerts.length) return <Box title={s.noAlerts} text={s.invalid} />;

  const snoozedCount = Object.values(st.snoozed).filter((t) => t > now).length;
  const dismissedList = Object.keys(st.dismissed).map((k) => ({ k, a: alerts.find((x) => x.index === Number(k.split(":")[0])) })).filter((x) => x.a);
  const compact = bool(cfg.compact, false), vertical = bool(cfg.vertical, false);
  const center = cfg.text_align === "center" || vertical;
  const height = num(cfg.card_height, 0);
  const wrap = (child: ReactElement) => (height > 0 ? <VStack height={clamp(height, 40, 1000)} fillWidth>{child}</VStack> : child);

  if (view === "history") {
    return wrap(
      <VStack spacing={6} align="leading" fillWidth>
        {reporters}
        <HStack spacing={8} align="center">
          <Pressable onPress={() => setView("alerts")} accessibilityLabel={s.back}><Icon name="mdi:arrow-left" size={20} color="accent" /></Pressable>
          <Text weight="semibold">{s.history}</Text>
          <Spacer />
          <Pressable onPress={() => { setStored({ ...st, history: [] }).catch(() => setFailed(true)); }} accessibilityLabel={s.clear}><Text size={13} color="accent">{s.clear}</Text></Pressable>
        </HStack>
        {st.history.length ? st.history.slice(0, 30).map((h, i) => (
          <HStack key={i} spacing={6} align="top">
            <VStack width={8} height={8} cornerRadius={4} background={LEVEL_COLOR[h.level as keyof typeof LEVEL_COLOR] ?? "accent"} backgroundOpacity={1} />
            <Text size={12} color="secondary" width={96}>{new Intl.DateTimeFormat(language, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: !uses24h }).format(new Date(h.t))}</Text>
            <Text size={13} lineLimit={2}>{h.text}</Text>
          </HStack>
        )) : <Text color="secondary">{s.emptyHistory}</Text>}
      </VStack>,
    );
  }

  let body: ReactElement | null = null;
  if (cur) {
    const a = cur.alert.cfg;
    const color = colour(a.icon_color) ?? LEVEL_COLOR[cur.level];
    const showBadge = bool(a.show_badge, true);
    const badge = str(a.badge_label) ?? s.badge[cur.level];
    const iconStr = str(a.icon);
    const pic = bool(a.use_entity_picture, false) && typeof cur.entity.attributes.entity_picture === "string" ? cur.id : undefined;
    const img = str(a.icon_image);
    const imgSize = clamp(/^\d/.test(String(a.icon_size ?? "")) ? Math.round(parseFloat(String(a.icon_size)) * (String(a.icon_size).endsWith("rem") || String(a.icon_size).endsWith("em") ? 16 : 1)) : 32, 16, 96);
    let glyph: ReactElement;
    if (img && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(img)) glyph = <Image path={img} contentMode="fit" width={imgSize} height={imgSize} />;
    else if (pic) glyph = <Image entity={pic} contentMode="fit" width={imgSize} height={imgSize} />;
    else if (iconStr?.startsWith("mdi:")) glyph = <Icon name={iconStr} size={F(30)} color={color} />;
    else if (bool(a.use_ha_icon, false)) glyph = <Icon name={str(cur.entity.attributes.icon) ?? "mdi:alert"} size={F(30)} color={color} />;
    else glyph = <Text size={F(30)}>{iconStr ?? cur.emoji}</Text>;
    const secEnt = str(a.secondary_entity);
    const sec = secEnt ? byId(secEnt) : undefined;
    const secVal = sec ? String(getPath(sec.attributes, str(a.secondary_attribute) ?? "") ?? (a.secondary_attribute ? "" : sec.state)) : "";
    const secText = [bool(a.show_secondary_name, false) && sec ? String(sec.attributes.friendly_name ?? sec.entity_id) : "", secVal].filter(Boolean).join(": ");
    const staticSecondary = str(a.secondary_text) ? fill(String(a.secondary_text), cur.fire) : "";
    const right = a.secondary_value_align === "right";
    const nameLine = bool(a.show_filter_name, true) && (a.entity_filter !== undefined || a.device_class !== undefined || a.area_filter !== undefined || a.label_filter !== undefined) ? `${cur.name}${bool(a.show_filter_state, false) ? ` · ${prettyState(cur.entity.state)}` : ""}` : "";
    const buttons = (
      <HStack spacing={vertical ? 12 : 8} align="center">
        {total > 1 ? <Pressable onPress={() => go(-1)} accessibilityLabel={s.prev}><Icon name="mdi:chevron-left" size={20} color="secondary" /></Pressable> : null}
        {bool(cfg.show_snooze_button, true) ? <Pressable onPress={() => { const d = a.snooze_duration !== undefined ? a.snooze_duration : cfg.snooze_default_duration; if (typeof d === "number" && d > 0) snooze(cur, d); else setMenu(cur.key); }} accessibilityLabel={s.snooze}>
          <Text size={F(18)} {...(bool(cfg.large_buttons, false) ? { background: "secondary", backgroundOpacity: 0.2, cornerRadius: 12, padding: 6 } : {})}>💤</Text></Pressable> : null}
        {bool(cfg.show_history_button, true) ? <Pressable onPress={() => setView("history")} accessibilityLabel={s.history}>
          <Text size={F(18)} {...(bool(cfg.large_buttons, false) ? { background: "secondary", backgroundOpacity: 0.2, cornerRadius: 12, padding: 6 } : {})}>📋</Text></Pressable> : null}
        {bool(a.persistent, false) ? <Pressable onPress={() => dismiss(cur)} accessibilityLabel={s.dismiss}><Icon name="mdi:close" size={20} color="secondary" /></Pressable> : null}
        {total > 1 ? <Pressable onPress={() => go(1)} accessibilityLabel={s.next}><Icon name="mdi:chevron-right" size={20} color="secondary" /></Pressable> : null}
      </HStack>
    );
    const textBlock = (
      <VStack spacing={2} align={center ? "center" : "leading"} fillWidth>
        <HStack spacing={6} align="center">
          {showBadge ? <Text size={F(10)} weight="bold" color={LEVEL_COLOR[cur.level]} background={LEVEL_COLOR[cur.level]} backgroundOpacity={0.2} cornerRadius={8} padding={3}>{badge.toUpperCase()}</Text> : null}
          {bool(cfg.show_counter, true) && total > 1 ? <Text size={F(11)} color="secondary">{`${idx + 1}/${total}`}</Text> : null}
        </HStack>
        <HStack spacing={6} align="center">
          <Text weight="semibold" size={F(compact ? 15 : 17)} alignment={center ? "center" : "leading"} lineLimit={3}>{cur.message || cur.name}</Text>
          {right && secText ? <Spacer /> : null}
          {right && secText ? <Text size={F(14)} color={LEVEL_COLOR[cur.level]} weight="semibold">{secText}</Text> : null}
        </HStack>
        {nameLine ? <Text size={F(12)} color="secondary" alignment={center ? "center" : "leading"}>{nameLine}</Text> : null}
        {!right && secText ? <Text size={F(14)} color={LEVEL_COLOR[cur.level]} weight="semibold">{secText}</Text> : null}
        {staticSecondary ? <Text size={F(12)} color="secondary" alignment={center ? "center" : "leading"} lineLimit={3}>{staticSecondary}</Text> : null}
      </VStack>
    );
    const frame = { padding: compact ? 8 : 12, cornerRadius: 14, background: LEVEL_COLOR[cur.level], backgroundOpacity: 0.14, fillWidth: true, ...(bool(cfg.severity_border, true) ? { borderColor: LEVEL_COLOR[cur.level], borderWidth: 1 } : {}) } as const;
    const inner = vertical
      ? <VStack spacing={8} align="center" {...frame}>{glyph}{textBlock}{buttons}</VStack>
      : compact
        ? <VStack spacing={6} align="leading" {...frame}><HStack spacing={8} align="center">{glyph}<Spacer />{buttons}</HStack>{textBlock}</VStack>
        : <HStack spacing={10} align="center" {...frame}>{glyph}{textBlock}<VStack spacing={8} align="center">{buttons}</VStack></HStack>;
    const gesture = (
      <Pressable onPress={() => doAction(a.tap_action, cur)} onLongPress={() => doAction(a.hold_action, cur)} onDoubleTap={() => doAction(a.double_tap_action, cur)} accessibilityLabel={cur.message || cur.name}>
        {inner}
      </Pressable>
    );
    body = bool(cfg.swipe_to_snooze, false)
      ? <Swipe onSwipe={(d: { direction: string }) => { if (d.direction === "left") { const dur = cfg.snooze_default_duration; if (typeof dur === "number" && dur > 0) snooze(cur, dur); else setMenu(cur.key); } }} onPress={() => doAction(a.tap_action, cur)}>{inner}</Swipe>
      : gesture;
  } else if (total > 0 || bool(cfg.show_when_clear, false)) {
    body = <Clear cfg={cfg} s={s} now={now} uses24h={uses24h} language={language} run={(c) => doAction(c)} byId={byId} />;
  }

  const menuAlert = menu ? shownActive.find((a) => a.key === menu) : undefined;
  const options = [1, 4, 8, 24];
  return wrap(
    <VStack spacing={6} align="leading" fillWidth>
      {reporters}
      {!cur && total > 1 && bool(cfg.show_counter, true) ? <HStack spacing={6} align="center"><Pressable onPress={() => go(-1)} accessibilityLabel={s.prev}><Icon name="mdi:chevron-left" size={20} color="secondary" /></Pressable><Text size={11} color="secondary">{`${idx + 1}/${total}`}</Text><Pressable onPress={() => go(1)} accessibilityLabel={s.next}><Icon name="mdi:chevron-right" size={20} color="secondary" /></Pressable></HStack> : null}
      {body}
      {snoozedCount > 0 && bool(cfg.show_snooze_bar, true) ? (
        <Pressable onPress={() => { setStored({ ...st, snoozed: {} }).catch(() => setFailed(true)); }} accessibilityLabel={s.resume}>
          <HStack spacing={6} align="center" padding={6} cornerRadius={10} background="warning" backgroundOpacity={0.18}><Text size={12}>{`💤 ${snoozedCount} ${s.snoozed.toLowerCase()}`}</Text><Spacer /><Text size={12} color="accent">{s.resume}</Text></HStack>
        </Pressable>
      ) : null}
      {bool(cfg.show_dismiss_bar, true) && dismissedList.length > 0 ? (
        <HStack spacing={6} align="center" padding={6} cornerRadius={10} background="secondary" backgroundOpacity={0.1}>
          <Text size={12} color="secondary" lineLimit={1}>{`${s.dismissed}: ${dismissedList.map((d) => str(d.a!.cfg.name) ?? str(d.a!.cfg.entity) ?? d.k).join(", ")}`}</Text>
          <Spacer />
          <Pressable onPress={undismissAll} accessibilityLabel={s.undismiss}><Text size={12} color="accent">{s.undismiss}</Text></Pressable>
        </HStack>
      ) : null}
      {failed ? <Text size={11} color="error">!</Text> : null}
      <Modal presented={!!menuAlert} title={s.menu} onDismiss={() => setMenu(undefined)}>
        {menuAlert ? (
          <VStack spacing={10} align="leading" padding={12}>
            {options.map((h) => <Pressable key={h} onPress={() => snooze(menuAlert, h)} accessibilityLabel={`${s.snooze} ${s.hours(h)}`}><Text>{`💤 ${s.hours(h)}`}</Text></Pressable>)}
            {bool(cfg.snooze_menu_dismiss, false) ? <Pressable onPress={() => { dismiss(menuAlert); setMenu(undefined); }} accessibilityLabel={s.dismissAll}><Text color="accent">{s.dismissAll}</Text></Pressable> : null}
          </VStack>
        ) : null}
      </Modal>
    </VStack>,
  );
}

function Clear({ cfg, s, now, uses24h, language, run, byId }: { cfg: Obj; s: Strings; now: number; uses24h: boolean; language: string; run: (a: unknown) => void; byId: (id: string) => HassEntity | undefined }) {
  const mode = str(cfg.clear_display_mode) ?? "message";
  const wId = str(cfg.clear_weather_entity);
  const w = useEntity(wId);
  const needsForecast = mode.includes("forecast");
  const fc = useForecast(needsForecast ? wId : undefined, "daily");
  const h12 = cfg.clear_clock_12h === true;
  const size = clamp(num(cfg.clear_clock_size, 1), 0.5, 3);
  const date = bool(cfg.clear_clock_show_date, true);
  const secs = bool(cfg.clear_clock_show_seconds, true);
  const time = new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit", ...(secs ? { second: "2-digit" } : {}), hour12: h12 }).format(new Date(now));
  const dateText = new Intl.DateTimeFormat(language, { weekday: "long", month: "long", day: "numeric" }).format(new Date(now));
  const icon = str(cfg.clear_icon) ?? "✅";
  const iconColor = colour(cfg.clear_icon_color) ?? "success";
  const num2 = (id: unknown, attr?: string) => { const e = byId(String(id ?? "")); return e ? (attr ? e.attributes[attr] : e.state) : undefined; };
  const temp = str(cfg.clear_weather_temperature_entity) ? num2(cfg.clear_weather_temperature_entity) : w.attributes.temperature;
  const hum = str(cfg.clear_weather_humidity_entity) ? num2(cfg.clear_weather_humidity_entity) : w.attributes.humidity;
  const hi = str(cfg.clear_weather_temp_high_entity) ? num2(cfg.clear_weather_temp_high_entity) : fc.forecast?.[0]?.temperature;
  const lo = str(cfg.clear_weather_temp_low_entity) ? num2(cfg.clear_weather_temp_low_entity) : fc.forecast?.[0]?.templow;
  const aqi = str(cfg.clear_weather_aqi_entity) ? num2(cfg.clear_weather_aqi_entity) : undefined;
  const message = (
    <HStack spacing={10} align="center">
      {icon.startsWith("mdi:") ? <Icon name={icon} size={30} color={iconColor} /> : <Text size={30}>{icon}</Text>}
      <VStack align="leading" spacing={2}>
        <Text size={10} weight="bold" color="success" background="success" backgroundOpacity={0.2} cornerRadius={8} padding={3}>{(str(cfg.clear_badge_label) ?? s.resolved).toUpperCase()}</Text>
        {str(cfg.clear_message) ? <Text weight="semibold">{String(cfg.clear_message)}</Text> : null}
      </VStack>
    </HStack>
  );
  const clock = (
    <VStack spacing={2} align="center" fillWidth>
      {date && cfg.clear_clock_date_position === "above" ? <Text size={13} color="secondary">{dateText}</Text> : null}
      <Text size={clamp(34 * size, 20, 96)} weight="bold" monospacedDigit>{time}</Text>
      {date && cfg.clear_clock_date_position !== "above" ? <Text size={13} color="secondary">{dateText}</Text> : null}
    </VStack>
  );
  const weather = wId ? (
    <HStack spacing={10} align="center">
      <Icon name={WEATHER_ICON[w.state] ?? "mdi:weather-cloudy"} size={32} color="accent" />
      <VStack align="leading" spacing={1}>
        <Text weight="semibold" size={20}>{temp !== undefined ? `${String(temp)}°` : "--"}</Text>
        <Text size={12} color="secondary">{[prettyState(w.state), hum !== undefined ? `${String(hum)}%` : "", hi !== undefined && lo !== undefined ? `${String(hi)}° / ${String(lo)}°` : "", aqi !== undefined ? `AQI ${String(aqi)}` : ""].filter(Boolean).join(" · ")}</Text>
      </VStack>
    </HStack>
  ) : null;
  const forecast = (
    <HStack spacing={8} align="top">
      {(fc.forecast ?? []).slice(0, 5).map((d, i) => (
        <VStack key={i} spacing={1} align="center" fillWidth>
          {bool(cfg.clear_forecast_show_date, true) ? <Text size={11} color="secondary">{new Intl.DateTimeFormat(language, { weekday: "short" }).format(new Date(d.datetime))}</Text> : null}
          <Icon name={WEATHER_ICON[d.condition ?? ""] ?? "mdi:weather-cloudy"} size={20} color="accent" />
          <Text size={12}>{`${Math.round(d.temperature ?? 0)}°`}</Text>
          {bool(cfg.clear_forecast_show_rain, true) && d.precipitation_probability !== undefined ? <Text size={10} color="secondary">{`${d.precipitation_probability}%`}</Text> : null}
        </VStack>
      ))}
    </HStack>
  );
  const slice = Math.floor(now / (Math.max(1, num(cfg.weather_forecast_interval, 5)) * 1000)) % 2;
  const inner =
    mode === "clock" ? clock : mode === "weather" ? weather : mode === "weather_clock" ? <VStack spacing={8} align="center" fillWidth>{weather}{clock}</VStack>
      : mode === "forecast" ? forecast : mode === "weather_forecast" ? (slice === 0 ? weather : forecast) : message;
  const tapAct = cfg.clear_tap_action, holdAct = cfg.clear_hold_action, dbl = cfg.clear_double_tap_action;
  const box = <VStack padding={12} cornerRadius={14} background="success" backgroundOpacity={0.12} borderColor="success" borderWidth={bool(cfg.severity_border, true) ? 1 : 0} fillWidth align="center">{inner ?? message}</VStack>;
  return (isObj(tapAct) || isObj(holdAct) || isObj(dbl))
    ? <Pressable onPress={() => run(tapAct)} onLongPress={() => run(holdAct)} onDoubleTap={() => run(dbl)} accessibilityLabel={s.resolved}>{box}</Pressable>
    : box;
}

function Box({ title, text }: { title: string; text: string }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background="warning" cornerRadius={12}>
      <Text weight="semibold" color="warning">{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}

