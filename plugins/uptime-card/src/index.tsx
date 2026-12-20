import { useState, type ReactNode } from "react";
import { HStack, Icon, Image, Path, Pressable, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useHistory, useLayout, useLocale, useNow, type HomaticError } from "@homatic/sdk";
import { fillJs } from "./js.ts";
import { barColor, barPeriods, clip, durationHours, fromWindow, isOk, MAX_HISTORY_HOURS, minimalDate, parseConfig, pointsOf, repartition, type Cfg, type Period, type Repartition } from "./model.ts";
import { strings } from "./strings.ts";
import { clamp, isObj, round2, type Obj } from "./util.ts";

const VIEW_W = 500, LIFT = 5;

/** Two items laid out like the original's `left` / `right` / `center` / `spaced` strategies. */
function arrange(a: ReactNode, b: ReactNode, mode: string, key: string): ReactNode {
  const items = [a, b].filter((x) => x !== null);
  if (mode === "spaced" && items.length === 2) return <HStack key={key} spacing={8} align="center">{a}<Spacer />{b}</HStack>;
  return <HStack key={key} spacing={8} align="center">{mode === "right" || mode === "center" ? <Spacer /> : null}{a}{b}{mode === "left" || mode === "center" || mode === "spaced" ? <Spacer /> : null}</HStack>;
}

function rectPath(x: number, y: number, w: number, h: number, r0: number): string {
  const r = Math.min(r0, w / 2, h / 2), n = round2;
  if (r <= 0) return `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`;
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`;
}

export default function UptimeCard() {
  const raw = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const parsed = parseConfig(isObj(raw) ? raw : {});
  const entityId = typeof parsed === "string" ? undefined : parsed.entity;
  const entity = useEntity(entityId);
  const run = useAction();
  const [picked, setPicked] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const cfg: Cfg | undefined = typeof parsed === "string" ? undefined : parsed;
  const hours = cfg ? Math.max(durationHours(cfg.duration), 1 / 60) : 24;
  const now = useNow(Math.max(1, cfg?.updateInterval ?? 30) * 1000);
  const blinkSpeed = cfg?.blink?.speed ?? 1;
  const blinkNow = useNow(cfg?.blink ? Math.max(1000, Math.round(blinkSpeed * 500)) : 3_600_000);
  const hist = useHistory(entityId ? [entityId] : [], { hours: fromWindow(hours), ...(cfg?.attribute ? { attribute: cfg.attribute } : {}), maxPoints: 1000 });

  if (!cfg) return <Text color="error">{s.missingEntity}</Text>;

  const state = cfg.attribute ? (entity.attributes[cfg.attribute] === undefined ? undefined : String(entity.attributes[cfg.attribute])) : entity.state;
  const status = entity.state === "unavailable" && !cfg.attribute ? entity.state : state;
  const current = isOk(cfg, status);
  const stateColor = (v: boolean | undefined) => (v === true ? cfg.color.ok : v === false ? cfg.color.ko : cfg.color.none);
  const scope = { entity, configuration: raw };

  // ---- data ----
  const points = pointsOf(hist.data?.[cfg.entity], cfg.attribute);
  const periods: Period[] = barPeriods(cfg, now);
  // The recorder window is capped at 31 days: bars before it stay "none".
  const earliest = now - MAX_HISTORY_HOURS * 3.6e6;
  const reps: Repartition[] = periods.map((p) => (p.to < earliest || !points.length ? { ok: 0, ko: 0, none: 100 } : repartition(cfg, points, p)));
  const uptime = reps.reduce((a, r) => a + r.ok, 0) / reps.length;

  // ---- text ----
  const blinking = (target: string) => !!cfg.blink && cfg.blink.target === target && !(cfg.blink.effect === "shadow" && target !== "card") && !current && Math.floor(blinkNow / Math.max(1000, Math.round(blinkSpeed * 500))) % 2 === 0;
  const dim = (target: string) => (blinking(target) ? 0.35 : undefined);
  const aliasText = current === true && cfg.alias.ok ? cfg.alias.ok : current === false && cfg.alias.ko ? cfg.alias.ko : current === undefined ? s.unknown : status ?? s.unknown;
  const statusText = clip(fillJs(cfg.statusTemplate, { ...scope, variables: { current: aliasText, ok: cfg.alias.ok ?? cfg.ok?.[0] ?? "ok", ko: cfg.alias.ko ?? cfg.ko?.[0] ?? "ko" } }), cfg.clip.status);
  const titleText = clip(fillJs(cfg.titleTemplate, { ...scope, variables: {} }), cfg.clip.title);
  const averageText = fillJs(cfg.averageTemplate, { ...scope, variables: { uptime } });

  const dateFmt = (t: number, f: "from" | "to"): string => {
    const u = cfg.duration.unit, h12 = !cfg.tooltip.hour24;
    const o: Intl.DateTimeFormatOptions = u === "minute" ? { hour: "numeric", minute: "numeric", second: "numeric", hour12: h12 } : u === "hour" ? (f === "from" ? { weekday: "short", day: "numeric", hour: "numeric", minute: "numeric", hour12: h12 } : { hour: "numeric", minute: "numeric", hour12: h12 }) : u === "day" || u === "week" ? { weekday: "short", day: "numeric", hour: "numeric", minute: "numeric", hour12: h12 } : { weekday: "short", day: "numeric", month: "short", year: "numeric" };
    try { return new Date(t).toLocaleString(language, o); } catch { return new Date(t).toISOString(); }
  };
  void uses24h;

  // ---- timeline ----
  const hoverable = cfg.show.status && cfg.tooltip.animation;
  const viewH = cfg.bar.height + (hoverable ? LIFT : 0);
  const spacingTotal = cfg.bar.spacing * (cfg.bar.amount - 1);
  const barW = Math.max(1, Math.floor((VIEW_W - spacingTotal) / cfg.bar.amount));
  const left = Math.max(0, (VIEW_W - spacingTotal - barW * cfg.bar.amount) / 2);
  const W = Math.max(60, Math.round(width - 8));
  const H = Math.max(2, Math.round((viewH * W) / VIEW_W));
  const byColor = new Map<string, string[]>();
  reps.forEach((r, i) => {
    const sel = picked === i && hoverable;
    const c = barColor(cfg, r);
    const d = rectPath(i * (barW + cfg.bar.spacing) + left, hoverable ? (sel ? 0 : LIFT) : 0, barW, sel ? cfg.bar.height + LIFT : cfg.bar.height, cfg.bar.round);
    const list = byColor.get(c) ?? []; list.push(d); byColor.set(c, list);
  });
  const barPaths: ReactNode[] = [];
  for (const [c, ds] of byColor) for (let i = 0; i < ds.length; i += 30) barPaths.push(<Path key={`${c}${i}`} d={ds.slice(i, i + 30).join("")} fill={c} viewBox={`0 0 ${VIEW_W} ${viewH}`} width={W} height={H} />);
  const tapBar = ({ x }: { x: number }) => {
    const i = clamp(Math.floor((x * VIEW_W - left + cfg.bar.spacing / 2) / (barW + cfg.bar.spacing)), 0, cfg.bar.amount - 1);
    setPicked((p) => (p === i ? null : i));
  };

  const act = () => {
    setFailed(null);
    const a = cfg.tapAction;
    if (!a || a.action === "none") return;
    void run(a, a.entity ? undefined : cfg.entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };

  // ---- pieces ----
  const iconName = (): string => {
    const custom = current === undefined && cfg.none_icon ? cfg.none_icon : current === false && cfg.ko_icon ? cfg.ko_icon : cfg.icon;
    return custom ?? (typeof entity.attributes.icon === "string" ? entity.attributes.icon : "") ?? "";
  };
  const iconNode = (): ReactNode => {
    if (!cfg.show.icon) return null;
    const name = iconName() || "mdi:heart";
    const color = cfg.adaptive.icon ? stateColor(current) : current === false && cfg.color.ko_icon ? cfg.color.ko_icon : cfg.color.icon ?? "secondary";
    if (name.startsWith("/local/")) return <Image key="icon" path={name} width={28} height={28} opacity={dim("icon")} />;
    return <Icon key="icon" name={name.startsWith("http") ? entityIcon(entity) : name} size={26} color={color} opacity={dim("icon")} />;
  };
  void entityIcon;
  const titleNode = cfg.show.title ? <Text key="title" style="headline" lineLimit={2} color={cfg.adaptive.title ? stateColor(current) : cfg.color.title} opacity={dim("title")}>{titleText}</Text> : null;
  const header = cfg.show.header ? arrange(...(cfg.align.iconFirst ? [iconNode(), titleNode] as const : [titleNode, iconNode()] as const), cfg.align.header, "header") : null;

  const sel = picked !== null ? reps[picked] : undefined;
  const tooltipNode = sel && picked !== null ? (
    <Text key="tip" style="caption" color={cfg.adaptive.tooltip ? (sel.ok >= 100 ? cfg.color.ok : sel.ko >= 100 ? cfg.color.ko : sel.none >= 100 ? cfg.color.none : cfg.color.half) : cfg.color.tooltip} lineLimit={2}>
      {fillJs(cfg.tooltip.template, { ...scope, variables: { from_date: dateFmt(periods[picked]!.from, "from"), to_date: dateFmt(periods[picked]!.to, "to"), average: sel.ok.toFixed(2) } })}
    </Text>
  ) : null;
  const statusNode = <Text key="status" style="subheadline" color={cfg.adaptive.status ? stateColor(current) : cfg.color.status} opacity={dim("status")}>{statusText}</Text>;
  const statusRow = cfg.show.status ? arrange(...(cfg.align.tooltipFirst ? [tooltipNode, statusNode] as const : [statusNode, tooltipNode] as const), cfg.align.status, "statusrow") : null;

  const line = (key: string) => <Path key={key} d="M0 1H100" stroke={cfg.color.footer} strokeWidth={1} viewBox="0 0 100 2" fillWidth height={2} />;
  const footer = cfg.show.footer && cfg.show.timeline ? (
    <HStack key="footer" spacing={6} align="center">
      <Text style="caption" color={cfg.color.footer}>{minimalDate(cfg.duration, s)}</Text>
      {cfg.show.average ? line("l1") : <Spacer />}
      {cfg.show.average ? <Text style="caption" color={cfg.color.footer}>{averageText}</Text> : null}
      {line("l2")}
      <Text style="caption" color={cfg.color.footer}>{s.now}</Text>
    </HStack>
  ) : null;

  const tappable = !!cfg.tapAction && cfg.tapAction.action !== "none";
  // Pressables don't nest: the card's tap action covers the header, status and footer, the timeline picks a bar.
  const tap = (node: ReactNode, key: string) => (node && tappable ? <Pressable key={key} onPress={act}>{node}</Pressable> : node);
  return (
    <VStack spacing={8} align="leading" fillWidth background={blinking("card") && cfg.blink?.effect === "fade" ? "error" : "none"} backgroundOpacity={0.12} cornerRadius={12}>
      {tap(header, "h")}
      {tap(statusRow, "s")}
      {cfg.show.timeline ? (
        <Pressable key="timeline" onTapLocation={tapBar} accessibilityLabel={`${titleText} ${averageText}`}>
          <ZStack align="topLeading" width={W} height={H}>{barPaths}</ZStack>
        </Pressable>
      ) : null}
      {tap(footer, "f")}
      {hist.error ? <Text style="caption" color="warning">{s.denied}</Text> : null}
      {durationHours(cfg.duration) > MAX_HISTORY_HOURS ? <Text style="caption" color="secondary">{s.longWindow}</Text> : null}
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
