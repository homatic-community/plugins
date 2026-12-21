import { HStack, Icon, Image, Pressable, Progress, Spacer, Text, VStack, entityIcon, stateActive, useAction, useConfig, useEntity, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import {
  PROPS, activeModifications, clamp, computeTimer, cssColor, cssPercent, cssPoints, formatTime, humanize, isObj, str, type Computed, type Inputs, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const MAX_ROWS = 16;

const asAction = (a: unknown, fallback: ActionConfig): ActionConfig => {
  const o = typeof a === "string" ? { action: a } : isObj(a) ? a : undefined;
  if (!o || typeof o.action !== "string") return fallback;
  return o.action === "url" || o.action === "fire-dom-event" ? { action: "none" } : (o as ActionConfig);
};

const CARD_ONLY = ["type", "entities", "entity", "compressed", "filter", "show_empty", "header_entity", "header_secondary", "extend_paper_buttons_row"];

/** The row's options: the card's, overridden by the entity's own. The card `name` is the title when there are `entities`. */
function rowConfig(card: Obj, item: JSONValue | undefined, hasEntities: boolean): Obj {
  const base: Obj = {};
  for (const [k, v] of Object.entries(card)) if (!CARD_ONLY.includes(k) && !(k === "name" && hasEntities)) base[k] = v;
  if (item === undefined) return card.entity !== undefined ? { ...base, entity: card.entity } : base;
  if (typeof item === "string") return { ...base, entity: item };
  return isObj(item) ? { ...base, ...item } : base;
}

function ago(iso: string | undefined, now: number, s: Strings): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "";
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  if (sec < 10) return s.now;
  if (sec < 60) return s.ago(sec, "s");
  if (sec < 3600) return s.ago(Math.floor(sec / 60), "m");
  if (sec < 86400) return s.ago(Math.floor(sec / 3600), "h");
  return s.ago(Math.floor(sec / 86400), "d");
}

const ent = (e: HassEntity | undefined, id: string | undefined): Inputs["main"] => (id && e && !(e.state === "unavailable" && Object.keys(e.attributes).length === 0) ? e : undefined);

/** The status of a row for filtering and sorting, from the main entity alone. */
function quickMode(cfg: Obj, e: HassEntity | undefined, id: string | undefined, now: number): Computed["mode"] {
  const main = ent(e, id);
  return computeTimer(cfg, { main, end: main, start: main, duration: main, remain: main, script: undefined }, id, now).mode;
}

function Row({ cfg, now, run, s, width }: { cfg: Obj; now: number; run: ReturnType<typeof useAction>; s: Strings; width: number }) {
  const id = str(cfg.entity);
  const main = useEntity(id);
  const ids = PROPS.map((n) => (isObj(cfg[n]) ? str((cfg[n] as Obj).entity) : undefined));
  const scriptId = PROPS.map((n) => (isObj(cfg[n]) ? str((cfg[n] as Obj).script) : undefined)).find((x) => x !== undefined);
  const e0 = useEntity(ids[0]), e1 = useEntity(ids[1]), e2 = useEntity(ids[2]), e3 = useEntity(ids[3]);
  const script = useEntity(scriptId);
  const inputs: Inputs = { main: ent(main, id), start: ent(e0, ids[0]), end: ent(e1, ids[1]), duration: ent(e2, ids[2]), remain: ent(e3, ids[3]), script: ent(script, scriptId) };
  const t = computeTimer(cfg, inputs, id, now);
  const mushroom = cfg.mushroom !== undefined;
  const mush: Obj = isObj(cfg.mushroom) ? cfg.mushroom : {};

  // Modifications by elapsed / remaining time.
  const remainingS = t.remaining ?? 0;
  const mods = t.mode === "active" || t.mode === "paused"
    ? activeModifications(cfg.modifications, { elapsed: t.duration !== undefined ? t.duration - remainingS : 0, remaining: remainingS, duration: t.duration })
    : [];
  const eff: Obj = Object.assign({}, cfg, ...mods);

  const unavailable = t.mode === "unavailable";
  const status = t.mode === "unavailable" ? "unavailable" : t.mode === "idle" ? (t.raw && !["idle"].includes(t.raw) && id && !(id.startsWith("timer.")) ? t.raw : "idle") : t.mode;
  const translations = isObj(cfg.translations) ? cfg.translations : {};
  const statusText = str(translations[status]) ?? str(translations[t.raw]) ?? s.status[status] ?? humanize(status);
  const resolution = str(cfg.resolution);
  const format = str(cfg.format) ?? (resolution === "minutes" ? "hm" : resolution === "automatic" ? ((t.remaining ?? 0) >= 3600 ? "hm" : "hms") : "hms");
  const showTime = t.mode === "active" && t.remaining !== undefined;
  const timeText = showTime ? formatTime(t.remaining!, format, { duration: t.duration }) : statusText;

  // Name, icon, image.
  const nameCfg = eff.name;
  const nameParts = Array.isArray(nameCfg) ? nameCfg.map((p) => (isObj(p) ? (p.type === "entity" ? String(main.attributes.friendly_name ?? id ?? "") : String(p.text ?? "")) : String(p))).filter(Boolean).join(" ") : undefined;
  const name = nameParts ?? str(nameCfg) ?? String(main.attributes.friendly_name ?? id ?? "");
  const mode = t.mode;
  const icon = str(mode === "active" ? eff.active_icon : mode === "paused" ? eff.pause_icon ?? eff.active_icon : mode === "waiting" ? eff.waiting_icon : eff.idle_icon) ?? str(eff.icon) ?? (id ? entityIcon(main) : "mdi:timer-outline");
  const image = str(eff.image) && /^\/local\/[A-Za-z0-9._~/-]+$/.test(eff.image as string) && !(eff.image as string).includes("..") ? (eff.image as string) : undefined;
  const fg = cssColor(eff.bar_foreground) ?? cssColor(eff.color) ?? cssColor(mush.color) ?? (mushroom ? "success" : "accent");
  const iconColor = cssColor(mush.icon_color) ?? (eff.state_color === true ? (mode === "active" || stateActive(main) ? fg : "secondary") : mushroom ? fg : "secondary");
  const bg = cssColor(eff.bar_background);
  const heightPts = cssPoints(eff.bar_height);
  const thickness = clamp(Math.round(heightPts ?? (mushroom ? 8 : 8)), 1, 32);
  const radius = cssPoints(eff.bar_radius);
  const invert = eff.invert === true;
  const rtl = str(eff.bar_direction) === "rtl";
  const fraction = invert ? 1 - t.fraction : t.fraction;
  // A bar that grows from the right is a bar that grows from the left in the background colour over a track in the foreground colour.
  const barProps = rtl
    ? { value: clamp(1 - fraction, 0, 1), color: bg ?? "secondary", trackColor: fg }
    : { value: clamp(fraction, 0, 1), color: fg, ...(bg ? { trackColor: bg } : {}) };
  const barPct = cssPercent(eff.bar_width);
  const textW = cssPoints(eff.text_width);
  const hideTime = textW === 0;
  const layout = str(eff.layout) ?? "normal";
  const showIcon = layout !== "full_row" && mush.icon_type !== "none";
  const showName = layout === "normal" && !mushroom;
  const nameWidth = Math.round(clamp(width * 0.28, 60, 150));
  // A percentage bar never pushes the time past the card edge.
  const room = width - (showIcon ? 30 : 0) - (showName ? nameWidth + 8 : 0) - (hideTime ? 0 : (textW ?? 56) + 8);
  const barWidth = barPct !== undefined ? Math.round(clamp(Math.min(width * (barPct / 100), room), 20, 1000)) : undefined;
  const tapDefault: ActionConfig = id ? { action: "more-info" } : { action: "none" };
  const tap = asAction(cfg.tap_action, tapDefault), hold = asAction(cfg.hold_action, { action: "none" }), dbl = asAction(cfg.double_tap_action, { action: "none" });
  const go = (a: ActionConfig) => () => { run({ ...a, entity: str(a.entity) ?? id }, id).catch(() => {}); };

  const bar = (
    <Progress {...barProps} thickness={thickness} {...(radius !== undefined ? { cornerRadius: clamp(Math.round(radius), 0, 24) } : {})}
      {...(barWidth !== undefined ? { width: barWidth } : { fillWidth: true })} accessibilityLabel={`${name} ${timeText}`} />
  );
  const iconNode = !showIcon ? null : image
    ? <Image path={image} width={28} height={28} cornerRadius={14} contentMode="fill" accessibilityLabel={name} />
    : <Icon name={icon} size={22} color={unavailable ? "off" : iconColor}
      {...(mushroom && mush.icon_background !== false ? { padding: 8, background: unavailable ? "off" : iconColor, backgroundOpacity: 0.2, cornerRadius: 20 } : {})} />;
  const timeNode = hideTime ? null : (
    <Text style="caption" color={showTime ? "primary" : "secondary"} monospacedDigit lineLimit={1} alignment="trailing" width={textW !== undefined && textW > 0 ? Math.round(textW) : mushroom ? undefined : 56}>{timeText}</Text>
  );

  let body: JSX.Element;
  if (mushroom) {
    const info = (k: unknown, dflt: string) => {
      const v = str(k) ?? dflt;
      return v === "name" ? name : v === "state" ? timeText : v === "last-changed" ? ago(main.last_changed, now, s) : v === "last-updated" ? ago(main.last_updated, now, s) : "";
    };
    const primary = str(mush.primary_info) === undefined ? name : info(mush.primary_info, "name");
    const secondary = str(cfg.format) !== undefined || mush.secondary_info === undefined ? timeText : info(mush.secondary_info, "state");
    const vertical = mush.layout === "vertical";
    const texts = (
      <VStack spacing={2} align={vertical ? "center" : "leading"}>
        {primary ? <Text weight="medium" lineLimit={1}>{primary}</Text> : null}
        {secondary ? <Text style="caption" color="secondary" lineLimit={1} monospacedDigit>{secondary}</Text> : null}
      </VStack>
    );
    body = vertical
      ? <VStack spacing={6} align="center" fillWidth>{iconNode}{texts}{bar}</VStack>
      : <HStack spacing={10} align="center" fillWidth>{iconNode}<VStack spacing={4} align="leading" fillWidth>{texts}{bar}</VStack></HStack>;
  } else {
    body = (
      <HStack spacing={8} align="center" fillWidth>
        {iconNode}
        {showName ? <Text lineLimit={1} width={nameWidth}>{name}</Text> : null}
        {bar}
        {timeNode}
      </HStack>
    );
  }
  const debug = cfg.debug === true
    ? <Text style="caption" color="secondary">{`${id ?? "—"}: ${t.raw} -> ${t.mode}; start ${t.start ?? "?"} end ${t.end ?? "?"} duration ${t.duration ?? "?"} remaining ${t.remaining === undefined ? "?" : Math.round(t.remaining)}`}</Text> : null;
  const has = tap.action !== "none" || hold.action !== "none" || dbl.action !== "none";
  const surface = has
    ? <Pressable fillWidth accessibilityLabel={name} onPress={tap.action === "none" ? undefined : go(tap)} onLongPress={hold.action === "none" ? undefined : go(hold)} onDoubleTap={dbl.action === "none" ? undefined : go(dbl)}>{body}</Pressable>
    : body;
  return <VStack spacing={2} align="leading" fillWidth>{surface}{debug}</VStack>;
}

function Header({ cfg, now, s }: { cfg: Obj; now: number; s: Strings }) {
  const id = str(cfg.header_entity);
  const e = useEntity(id);
  if (!id) return str(cfg.name) ? <Text style="headline">{String(cfg.name)}</Text> : null;
  const sec = str(cfg.header_secondary);
  const second = sec === "last-changed" ? ago(e.last_changed, now, s) : sec === "last-updated" ? ago(e.last_updated, now, s) : sec === "entity-id" ? id : sec === "state" ? e.state : "";
  return (
    <HStack spacing={10} align="center" fillWidth>
      <Icon name={entityIcon(e)} size={26} color={stateActive(e) ? "on" : "secondary"} />
      <VStack spacing={2} align="leading">
        <Text style="headline" lineLimit={1}>{String(e.attributes.friendly_name ?? id)}</Text>
        {second ? <Text style="caption" color="secondary" lineLimit={1}>{second}</Text> : null}
      </VStack>
      <Spacer />
    </HStack>
  );
}

export default function TimerBarCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const now = useNow(1000);
  const run = useAction();
  const layout = useLayout();
  const items = Array.isArray(config.entities) ? config.entities.slice(0, MAX_ROWS) : undefined;
  const hasEntities = items !== undefined;
  const rows = (items ?? [undefined]).map((it) => rowConfig(config, it, hasEntities));
  // The main entities, a fixed number of hooks, for filtering and sorting by status.
  const e = Array.from({ length: MAX_ROWS }, (_, i) => useEntity(str(rows[i]?.entity))); // eslint-disable-line react-hooks/rules-of-hooks
  const filter = config.filter === true;
  const order = { active: 0, paused: 1, waiting: 2, idle: 3, unavailable: 4 } as const;
  const shown = rows.map((r, i) => ({ r, i, mode: quickMode(r, e[i], str(r.entity), now) }))
    .filter((x) => !filter || (x.mode !== "idle" && x.mode !== "unavailable"))
    .sort((a, b) => (filter ? order[a.mode] - order[b.mode] : 0) || a.i - b.i);

  const hasState = isObj(config.state) && config.state.fixed !== undefined;
  if (!rows.some((r) => str(r.entity)) && !hasState) return <Text color="error">{s.noEntity}</Text>;

  const paper = isObj(config.extend_paper_buttons_row) ? config.extend_paper_buttons_row : undefined;
  const buttons = paper && Array.isArray(paper.buttons) ? paper.buttons.filter(isObj).slice(0, 6) : [];
  const compressed = config.compressed === true;
  const side = buttons.length > 0 ? (
    <HStack spacing={2}>
      {buttons.map((b, i) => {
        const a = asAction(b.tap_action, { action: "none" });
        return (
          <Pressable key={i} accessibilityLabel={str(b.name) ?? str(b.icon) ?? `#${i + 1}`} disabled={a.action === "none"} padding={4}
            onPress={() => { run({ ...a, entity: str(a.entity) ?? str(b.entity) }, str(b.entity)).catch(() => {}); }}>
            <Icon name={str(b.icon) ?? "mdi:gesture-tap-button"} size={22} color="secondary" />
          </Pressable>
        );
      })}
    </HStack>
  ) : null;
  const list = (
    <VStack spacing={compressed ? 4 : 12} align="leading" fillWidth>
      {shown.length === 0 && str(config.show_empty) ? <Text color="secondary">{String(config.show_empty)}</Text> : null}
      {shown.length === 0 && !str(config.show_empty) ? <Text style="caption" color="secondary">{""}</Text> : null}
      {shown.map((x) => <Row key={x.i} cfg={x.r} now={now} run={run} s={s} width={layout.width} />)}
    </VStack>
  );
  return (
    <VStack spacing={compressed ? 6 : 10} align="leading" fillWidth>
      {hasEntities || str(config.header_entity) ? <Header cfg={config} now={now} s={s} /> : null}
      {side && paper?.position === "left" ? <HStack spacing={6} align="center" fillWidth>{side}{list}</HStack>
        : side ? <HStack spacing={6} align="center" fillWidth>{list}{side}</HStack> : list}
    </VStack>
  );
}
