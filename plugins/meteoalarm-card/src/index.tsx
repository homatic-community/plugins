import { useState } from "react";
import { HStack, Icon, Spacer, Swipe, Text, VStack, useConfig, useEntities, useLayout, useLocale } from "@homatic/sdk";
import { EVENTS, EVENT_ICONS, INTEGRATIONS, alertsOf, entityIds, fitHeadline, headlinesOf, sortAlerts, type Alert, type Integration } from "./model.ts";
import { strings, type Level } from "./strings.ts";
import { isObj, str, type Obj } from "./weather.ts";

const BG: Record<Level, string> = { yellow: "#f9d71c", orange: "#f08a24", red: "#d93b30" };
const FG: Record<Level, string> = { yellow: "#1b1b1b", orange: "#1b1b1b", red: "#ffffff" };
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase()) : []);

export default function MeteoalarmCard() {
  const cfg = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const [page, setPage] = useState(0);
  const integration = str(cfg.integration) as Integration | undefined;
  const ids = entityIds(cfg.entities);

  if (ids.length === 0) return <Text color="error">{s.noEntities}</Text>;
  if (!integration || !(INTEGRATIONS as readonly string[]).includes(integration)) return <Text color="error">{s.badIntegration(integration ?? "")}</Text>;

  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const ignoredLevels = strList(cfg.ignored_levels), ignoredEvents = strList(cfg.ignored_events);
  const alerts: Alert[] = sortAlerts(ids.flatMap((id) => { const e = byId.get(id); return e ? alertsOf(integration, { entity_id: id, state: e.state, attributes: e.attributes }) : []; }))
    .filter((a) => !ignoredLevels.includes(a.level) && !ignoredEvents.includes(a.event.toLowerCase()));

  if (alerts.length === 0 && cfg.hide_when_no_warning === true) return null;
  const inner = Math.max(100, width - 40);
  const mode = str(cfg.scaling_mode) ?? "headline_and_scale";

  if (alerts.length === 0) {
    return (
      <HStack spacing={10} align="center" padding={12} background="secondary" backgroundOpacity={0.15} cornerRadius={12} fillWidth>
        <Icon name="mdi:check-circle-outline" size={32} color="success" />
        <Text size={18} weight="semibold" lineLimit={1}>{s.none}</Text>
        <Spacer />
      </HStack>
    );
  }

  const swiper = cfg.disable_swiper !== true && alerts.length > 1;
  const shown = swiper ? [alerts[Math.min(page, alerts.length - 1)]!] : alerts;
  const index = Math.min(page, alerts.length - 1);
  const card = (a: Alert, key: string | number) => {
    const eventName = s.events[a.event] ?? a.event;
    const cands = headlinesOf(a, cfg.override_headline === true, s.levels[a.level], eventName, s.warning);
    const h = fitHeadline(cands, inner - 44, mode);
    const caption = a.caption === "advance" && cfg.hide_caption !== true ? s.advance : a.caption === "current" && cfg.hide_caption !== true && ids.length > 1 ? s.current : undefined;
    return (
      <HStack key={key} spacing={12} align="center" padding={12} background={BG[a.level] as never} backgroundOpacity={1} cornerRadius={12} fillWidth>
        <Icon name={EVENT_ICONS[a.event] ?? EVENT_ICONS["Unknown Event"]!} size={34} color={FG[a.level] as never} />
        <VStack spacing={2} align="leading" fillWidth>
          {caption ? <Text size={11} color={FG[a.level] as never} opacity={0.8} lineLimit={1}>{caption}</Text> : null}
          <Text size={h.size} weight="semibold" color={FG[a.level] as never} lineLimit={mode === "disabled" || mode === "scale" ? 1 : 2}>{h.text}</Text>
        </VStack>
      </HStack>
    );
  };
  const body = (
    <VStack spacing={6} fillWidth>
      {shown.map((a, i) => card(a, `${a.source}${i}`))}
      {swiper ? (
        <HStack spacing={5} align="center">
          <Spacer />
          {alerts.map((_, i) => <VStack key={i} width={7} height={7} cornerRadius={4} background={i === index ? "primary" : "secondary"} backgroundOpacity={i === index ? 0.8 : 0.3} />)}
          <Text size={11} color="secondary">{s.page(index + 1, alerts.length)}</Text>
          <Spacer />
        </HStack>
      ) : null}
    </VStack>
  );
  void EVENTS; void isObj;
  return swiper ? (
    <Swipe accessibilityLabel={s.page(index + 1, alerts.length)} onSwipe={(e: { direction: string }) => { if (e.direction === "left") setPage((p) => Math.min(alerts.length - 1, p + 1)); else if (e.direction === "right") setPage((p) => Math.max(0, p - 1)); }}>{body}</Swipe>
  ) : body;
}
