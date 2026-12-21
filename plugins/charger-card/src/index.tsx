import { useState, type ReactNode } from "react";
import { HStack, Icon, Image, Path, Picker, Pressable, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import {
  BODY_COLOURS, DEFAULT_LIMITS, MAX_CALC, THEMES, asItem, asItems, calc, entityValue, fillServiceData, forState, hidden, iconFor, iconName, isObj, ledMode,
  localPath, roundValue, splitCall, splitService, themeFor, type Config, type Details, type Item, type LedMode, type Theme,
} from "./model.ts";
import { strings, tr, type Strings } from "./strings.ts";

interface Ctx { s: Strings; theme: Theme; main: string; state: string | null; limits: number[]; translate: boolean; more: (id: string | undefined) => void; send: (item: Item, data: Record<string, JSONValue> | undefined, fallback: string[]) => void }

interface Resolved { item: Item; e: HassEntity | undefined; id: string | undefined; value: string | null; unit: string; text: string; icon: string; hide: boolean }

/** Resolves one entity item: its entity, attribute or calculation, unit, text, icon and condition. */
function Resolve({ item, ctx, children }: { item: Item; ctx: Ctx; children: (r: Resolved) => ReactNode }) {
  const calculated = item.entity_id === "calculated";
  const id = typeof item.entity_id === "string" && item.entity_id !== "" && !calculated ? item.entity_id : undefined;
  const e = useEntity(id);
  const cond = useEntity(typeof item.conditional_entity === "string" ? item.conditional_entity : undefined);
  const list = Array.isArray(item.calc_entities) ? item.calc_entities.slice(0, MAX_CALC) : [];
  const c0 = useEntity(list[0]?.entity_id); const c1 = useEntity(list[1]?.entity_id); const c2 = useEntity(list[2]?.entity_id); const c3 = useEntity(list[3]?.entity_id);
  const c4 = useEntity(list[4]?.entity_id); const c5 = useEntity(list[5]?.entity_id); const c6 = useEntity(list[6]?.entity_id); const c7 = useEntity(list[7]?.entity_id);
  const slots = [c0, c1, c2, c3, c4, c5, c6, c7];
  const known = id !== undefined && !(e.state === "unavailable" && Object.keys(e.attributes).length === 0) ? e : undefined;

  let raw: string | number | null = known ? entityValue(known, item.attribute) : null;
  if (calculated && list.length > 0) {
    const values = list.map((c, i) => entityValue(slots[i], c.attribute));
    const n = calc(item.calc_function, values);
    raw = n === undefined || Number.isNaN(n) ? null : n;
  }
  const value = roundValue(raw, item.round);
  const unit = typeof item.unit === "string" ? item.unit : typeof known?.attributes.unit_of_measurement === "string" ? known.attributes.unit_of_measurement : "";
  const text = typeof item.text === "string" ? item.text : typeof known?.attributes.friendly_name === "string" ? known.attributes.friendly_name : "";
  const base = iconFor(item, known);
  const icon = base === "mdi:crosshairs-question" && known ? entityIcon(known) : base;
  return <>{children({ item, e: known, id, value, unit, text, icon, hide: hidden(item, cond) })}</>;
}

const show = (r: Resolved, ctx: Ctx): string => {
  if (r.value === null) return "";
  const v = tr(ctx.s, r.value, "states", ctx.translate);
  return r.item.unit_show && r.unit !== "" ? `${v} ${r.unit}` : v;
};
const label = (r: Resolved, ctx: Ctx): string => `${tr(ctx.s, r.text, "table", ctx.translate)}${r.item.unit_showontext && r.unit !== "" ? ` (${r.unit})` : ""}`;

/** One item of a collapsible group: info (more-info), service (call) or dropdown (picker). */
function GroupItem({ item, kind, ctx }: { item: Item; kind: string; ctx: Ctx }) {
  return (
    <Resolve item={item} ctx={ctx}>
      {(r) => {
        if (r.hide) return null;
        const t = String(item.type ?? kind);
        const body = (
          <VStack spacing={2} align="center" width={74} padding={2}>
            <Icon name={r.icon} size={22} color={ctx.theme.icon} />
            <Text size={13} weight="semibold" color={ctx.theme.text} lineLimit={1}>{show(r, ctx) || "–"}</Text>
            <Text size={10} color={ctx.theme.text} opacity={0.7} lineLimit={2} alignment="center">{label(r, ctx)}</Text>
          </VStack>
        );
        if (t === "dropdown") {
          const source = (Array.isArray(item.dropdownitems) ? item.dropdownitems : ctx.limits).slice(0, 50);
          const cur = r.value !== null && Number.isFinite(Number(r.value)) ? String(Number(r.value)) : "";
          return (
            <VStack spacing={0} align="center" width={74}>
              {body}
              <Picker value={cur} style="menu" accessibilityLabel={label(r, ctx)} options={source.map((o) => ({ value: String(o).slice(0, 64), label: String(o) }))}
                onChange={({ value }) => ctx.send(item, item.service_data ? fillServiceData(item.service_data, value) : undefined, r.id ? [r.id] : [ctx.main])} />
            </VStack>
          );
        }
        if (t === "service") {
          return <Pressable accessibilityLabel={label(r, ctx)} onPress={() => ctx.send(item, item.service_data, r.id ? [r.id] : [ctx.main])}>{body}</Pressable>;
        }
        return <Pressable accessibilityLabel={label(r, ctx)} onPress={() => ctx.more(r.id)}>{body}</Pressable>;
      }}
    </Resolve>
  );
}

function Group({ items, kind, ctx }: { items: Item[]; kind: string; ctx: Ctx }) {
  if (items.length === 0) return <Text color="warning" size={12}>{ctx.s.noGroup}</Text>;
  const rows: Item[][] = [];
  for (let i = 0; i < items.length; i += 4) rows.push(items.slice(i, i + 4));
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {rows.map((row, ri) => (
        <HStack key={ri} spacing={4} align="top" fillWidth>
          {row.map((it, i) => <GroupItem key={i} item={it} kind={kind} ctx={ctx} />)}
        </HStack>
      ))}
    </VStack>
  );
}

function InfoItem({ item, ctx, right }: { item: Item; ctx: Ctx; right: boolean }) {
  return (
    <Resolve item={item} ctx={ctx}>
      {(r) => r.hide ? null : (
        <Pressable accessibilityLabel={label(r, ctx)} onPress={() => ctx.more(r.id)}>
          <HStack spacing={3} align="center" height={32}>
            {!right ? <Icon name={r.icon} size={18} color={ctx.theme.icon} /> : null}
            <Text size={12} color={ctx.theme.text} lineLimit={1}>{show(r, ctx)}</Text>
            {right ? <Icon name={r.icon} size={18} color={ctx.theme.icon} /> : null}
          </HStack>
        </Pressable>
      )}
    </Resolve>
  );
}

function Stat({ item, ctx }: { item: Item; ctx: Ctx }) {
  return (
    <Resolve item={item} ctx={ctx}>
      {(r) => r.hide ? null : (
        <Pressable accessibilityLabel={label(r, ctx)} onPress={() => ctx.more(r.id)}>
          <VStack spacing={1} align="center" width={78} padding={2}>
            <Text size={16} weight="semibold" color={ctx.theme.text} lineLimit={1}>{show(r, ctx) || "–"}</Text>
            <Text size={11} color={ctx.theme.text} opacity={0.7} lineLimit={2} alignment="center">{label(r, ctx)}</Text>
          </VStack>
        </Pressable>
      )}
    </Resolve>
  );
}

function ToolButton({ item, ctx }: { item: Item; ctx: Ctx }) {
  return (
    <Resolve item={item} ctx={ctx}>
      {(r) => {
        if (r.hide || typeof item.text !== "string") return null;
        const t = tr(ctx.s, item.text, "table", ctx.translate);
        return (
          <Pressable accessibilityLabel={t} onPress={() => ctx.send(item, item.service_data, r.id ? [r.id] : [ctx.main])}>
            <VStack spacing={1} align="center" width={84} height={48}>
              <Icon name={iconName(item.icon, "mdi:gesture-tap")} size={24} color={ctx.theme.icon} />
              <Text size={10} color={ctx.theme.text} lineLimit={1}>{t}</Text>
            </VStack>
          </Pressable>
        );
      }}
    </Resolve>
  );
}

const LED_X = [26, 38, 50, 62];
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;

/** The charger drawn natively (body colour from `chargerImage`) with the status LEDs, or a `/local` image under the LEDs. */
function ChargerArt({ cfg, mode, smart, w, h }: { cfg: Config; mode: LedMode; smart: boolean; w: number; h: number }) {
  const custom = localPath(cfg.customImage);
  const body = BODY_COLOURS[String(cfg.chargerImage)] ?? BODY_COLOURS.Generic!;
  const lit = mode === "error" ? "#f44336" : smart ? "#2196f3" : "#ffffff";
  const count = mode === "off" ? 0 : mode === "two" ? 2 : 4;
  const dark = body === BODY_COLOURS.White || body === BODY_COLOURS.Generic;
  return (
    <ZStack width={w} height={h} align="center">
      {custom
        ? <Image path={custom} contentMode="fit" width={w} height={h} accessibilityLabel="charger" />
        : <Path viewBox="0 0 84 112" width={w} height={h} fill={body} stroke={dark ? "#90a4ae" : "#000000"} strokeWidth={1}
            d="M14 4 H70 A10 10 0 0 1 80 14 V98 A10 10 0 0 1 70 108 H14 A10 10 0 0 1 4 98 V14 A10 10 0 0 1 14 4 Z" />}
      {cfg.show_leds !== false ? (
        <>
          <Path viewBox="0 0 84 112" width={w} height={h} fill={dark ? "#455a64" : "#111111"} d={LED_X.map((x) => circle(x + 4, 30, 5.5)).join(" ")} />
          {count > 0 ? <Path viewBox="0 0 84 112" width={w} height={h} fill={lit} d={LED_X.slice(0, count).map((x) => circle(x + 4, 30, 4)).join(" ")} /> : null}
          {mode === "flashing" ? <Path viewBox="0 0 84 112" width={w} height={h} stroke={lit} strokeWidth={2} lineCap="round" dash={[3, 6]} flowSpeed={16} d="M20 46 H64" /> : null}
        </>
      ) : null}
    </ZStack>
  );
}

function Header({ cfg, d, ctx, compact }: { cfg: Config; d: Details; ctx: Ctx; compact: boolean }) {
  const nameItem = asItem(d.name);
  const locItem = asItem(d.location);
  const statusItem = asItem(d.status);
  const subItem = asItem(d.substatus);
  const smartItem = asItem(d.smartcharging);
  const smart = useEntity(typeof smartItem?.entity_id === "string" ? smartItem.entity_id : undefined);
  const mainEntity = useEntity(ctx.main);
  const mode = ledMode(ctx.state);
  const w = compact ? 54 : 84;
  const h = compact ? 74 : 112;
  const fallbackName = typeof cfg.name === "string" ? cfg.name : "";

  const text = (r: Resolved | undefined, def: string) => (r ? (r.value ?? r.text) : def);
  const nameLine = () => {
    if (cfg.show_name === false) return null;
    const hasName = nameItem !== undefined; const hasLoc = locItem !== undefined;
    if (!hasName && !hasLoc) return fallbackName !== "" ? <Text size={compact ? 14 : 17} weight="semibold" color={ctx.theme.text} lineLimit={1}>{fallbackName}</Text> : null;
    return (
      <Resolve item={nameItem ?? { text: "" }} ctx={ctx}>
        {(n) => (
          <Resolve item={locItem ?? { text: "" }} ctx={ctx}>
            {(l) => {
              const a = hasName ? `${text(n, "")}${n.item.unit_show ? n.unit : ""}` : "";
              const b = hasLoc ? `${text(l, "")}${l.item.unit_show ? l.unit : ""}` : "";
              return <Pressable accessibilityLabel={`${a} ${b}`} onPress={() => ctx.more(n.id)}><Text size={compact ? 14 : 17} weight="semibold" color={ctx.theme.text} lineLimit={1}>{[a, b].filter((x) => x !== "").join(" - ")}</Text></Pressable>;
            }}
          </Resolve>
        )}
      </Resolve>
    );
  };
  const statusLine = () => {
    if (cfg.show_status === false) return null;
    const stateText = isObj(d.statetext) ? d.statetext : undefined;
    return (
      <Resolve item={statusItem ?? { text: "" }} ctx={ctx}>
        {(st) => (
          <Resolve item={subItem ?? { text: "" }} ctx={ctx}>
            {(sub) => {
              let status = statusItem ? (st.value ?? st.text) : (mainEntity.state === "unavailable" && Object.keys(mainEntity.attributes).length === 0 ? "" : mainEntity.state);
              if (stateText && status in stateText && typeof stateText[status] === "string") {
                const t = stateText[status]!;
                status = t.startsWith("_") ? t.slice(1) : tr(ctx.s, t, "table", ctx.translate);
              } else status = tr(ctx.s, status, "table", ctx.translate);
              const sub2 = subItem ? tr(ctx.s, sub.value ?? sub.text, "table", ctx.translate) : "";
              return (
                <VStack spacing={1} align="leading" fillWidth>
                  <Pressable accessibilityLabel={status} onPress={() => ctx.more(st.id ?? ctx.main)}>
                    <Text size={compact ? 18 : 24} weight="bold" color={ctx.theme.text} lineLimit={2}>{`${status}${statusItem?.unit_show ? st.unit : ""}`}</Text>
                  </Pressable>
                  {sub2 !== "" ? <Pressable accessibilityLabel={sub2} onPress={() => ctx.more(sub.id)}><Text size={12} color={ctx.theme.text} opacity={0.8} lineLimit={2}>{`${sub2}${subItem?.unit_show ? sub.unit : ""}`}</Text></Pressable> : null}
                </VStack>
              );
            }}
          </Resolve>
        )}
      </Resolve>
    );
  };
  return (
    <HStack spacing={12} align="center" fillWidth>
      <Pressable accessibilityLabel="charger" onPress={() => ctx.more(ctx.main)}>
        <ChargerArt cfg={cfg} mode={mode} smart={smart.state === "on"} w={w} h={h} />
      </Pressable>
      <VStack spacing={4} align="leading" fillWidth>
        {nameLine()}
        {statusLine()}
      </VStack>
    </HStack>
  );
}

export default function ChargerCard() {
  const cfg = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const call = useService();
  const run = useAction();
  const main = typeof cfg.entity === "string" && cfg.entity !== "" ? cfg.entity : undefined;
  const e = useEntity(main);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState(false);

  if (!main) return <Text color="error">{s.noEntity}</Text>;
  const missing = e.state === "unavailable" && Object.keys(e.attributes).length === 0;
  const d: Details = isObj(cfg.details) ? (cfg.details as Details) : {};
  const state = missing ? null : e.state;
  const theme = themeFor(THEMES.includes(String(cfg.customCardTheme)) ? String(cfg.customCardTheme) : "theme_default");
  const limits = Array.isArray(d.currentlimits) ? d.currentlimits.filter((n) => typeof n === "number") : DEFAULT_LIMITS;
  const ctx: Ctx = {
    s, theme, main, state, limits, translate: cfg.localize !== false,
    more: (id) => { void run({ action: "more-info" } as never, id ?? main).catch(() => {}); },
    send: (item, data, fallback) => {
      const svc = splitService(item.service);
      if (!svc) { setFailed(true); return; }
      const t = splitCall(data, fallback);
      setFailed(false);
      call(svc[0], svc[1], t.data, { entity_id: t.ids.length === 1 ? t.ids[0]! : t.ids }).catch(() => setFailed(true));
    },
  };

  if (missing) return <VStack spacing={4} align="leading"><Text color="warning">{s.notFound(main)}</Text></VStack>;

  const compact = cfg.compact_view === true;
  const groups: { key: "group1" | "group2" | "group3"; kind: string; icon: string; tip: string }[] = (["group1", "group2", "group3"] as const).map((key, i) => {
    const b = d.collapsiblebuttons?.[key];
    const defs = [["click_for_group1", "mdi:speedometer", "dropdown"], ["click_for_group2", "mdi:information", "info"], ["click_for_group3", "mdi:cog", "info"]][i]!;
    return { key, kind: defs[2]!, icon: iconName(b?.icon, defs[1]!), tip: tr(s, b?.text ?? defs[0]!, "table", ctx.translate) };
  });
  const stats = forState(d.stats, e.state);
  const left = forState(d.toolbar_left, e.state);
  const right = forState(d.toolbar_right, e.state);
  const statRows: Item[][] = [];
  for (let i = 0; i < stats.length; i += 4) statRows.push(stats.slice(i, i + 4));
  const infoLeft = asItems(d.info_left);
  const infoRight = asItems(d.info_right);

  return (
    <VStack spacing={10} align="leading" fillWidth padding={theme.bg ? 12 : 0} background={theme.bg} backgroundOpacity={1} cornerRadius={theme.bg ? 12 : 0}>
      <Header cfg={cfg} d={d} ctx={ctx} compact={compact} />
      {(!compact && infoLeft.length > 0) || infoRight.length > 0 ? (
        <HStack spacing={10} align="center" fillWidth>
          {!compact ? infoLeft.map((it, i) => <InfoItem key={`l${i}`} item={it} ctx={ctx} right={false} />) : null}
          <Spacer />
          {infoRight.map((it, i) => <InfoItem key={`r${i}`} item={it} ctx={ctx} right />)}
        </HStack>
      ) : null}
      {!compact && cfg.show_collapsibles !== false ? (
        <VStack spacing={6} align="leading" fillWidth>
          <HStack spacing={8} fillWidth>
            {groups.map((g) => (
              <Pressable key={g.key} accessibilityLabel={g.tip} onPress={() => setOpen({ ...open, [g.key]: !open[g.key] })}>
                <VStack spacing={1} align="center" width={72} height={48} background={open[g.key] ? theme.icon : "none"} backgroundOpacity={0.2} cornerRadius={10}>
                  <Icon name={g.icon} size={22} color={theme.icon} />
                  <Text size={10} color={theme.text} lineLimit={1}>{g.tip}</Text>
                </VStack>
              </Pressable>
            ))}
            <Spacer />
          </HStack>
          {groups.map((g) => (open[g.key] ? <Group key={g.key} items={asItems(d[g.key])} kind={g.kind} ctx={ctx} /> : null))}
        </VStack>
      ) : null}
      {cfg.show_stats !== false && statRows.length > 0 ? (
        <VStack spacing={6} fillWidth>
          {statRows.map((row, ri) => (
            <HStack key={ri} spacing={4} align="top" fillWidth>
              {row.map((it, i) => <Stat key={i} item={it} ctx={ctx} />)}
              <Spacer />
            </HStack>
          ))}
        </VStack>
      ) : null}
      {failed ? <Text size={12} color={theme.bg ? "#ffcdd2" : "error"}>{s.failed}</Text> : null}
      {cfg.show_toolbar !== false && (left.length > 0 || right.length > 0) ? (
        <HStack spacing={4} align="center" fillWidth>
          {left.map((it, i) => <ToolButton key={`l${i}`} item={it} ctx={ctx} />)}
          <Spacer />
          {right.map((it, i) => <ToolButton key={`r${i}`} item={it} ctx={ctx} />)}
        </HStack>
      ) : null}
    </VStack>
  );
}
