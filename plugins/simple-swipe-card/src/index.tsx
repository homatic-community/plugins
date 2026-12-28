import { useEffect, useRef, useState } from "react";
import { ChildCard, Icon, Pressable, HStack, Spacer, Swipe, Text, VStack, useConfig, useEntities, useEntity, useLayout, useLocale, useService, useTemplate, useUserMatch, type JSONValue } from "@homatic/sdk";
import {
  AUTO_RESUME_MS, MAX_CARDS, MAX_HIDE_MS, autoInterval, autoStep, indexFromEntity, isCard, isJinja, isJs, isObj, loopOf, num, perPage, resetTarget, resetTimeout, step,
  fromSwipeCard, userPaths, verticalOf, visible, windowOf, writeToEntity, type Config, type Obj,
} from "./model.ts";
import { strings } from "./strings.ts";

export default function SimpleSwipeCard() {
  const config = fromSwipeCard(useConfig<Config & Record<string, JSONValue>>());
  const s = strings(useLocale().language);
  const call = useService();
  const all = useEntities();
  const stateEntity = useEntity(typeof config.state_entity === "string" && config.state_entity !== "" ? config.state_entity : undefined);
  const entities = Object.fromEntries(all.map((e) => [e.entity_id, e]));

  const layout = useLayout();

  // Timing options may be Home Assistant templates; each is one live subscription.
  const vars = { config };
  const tInterval = useTemplate(isJinja(config.auto_swipe_interval) ? "auto_swipe_interval" : null, { variables: vars });
  const tTimeout = useTemplate(isJinja(config.reset_after_timeout) ? "reset_after_timeout" : null, { variables: vars });
  const tTarget = useTemplate(isJinja(config.reset_target_card) ? "reset_target_card" : null, { variables: vars });
  const rendered = (raw: unknown, t: { result: string | undefined }): unknown => (isJinja(raw) ? (t.result === undefined ? undefined : Number(t.result.trim())) : raw);
  const intervalOpt = rendered(config.auto_swipe_interval, tInterval);
  const timeoutOpt = rendered(config.reset_after_timeout, tTimeout);
  const targetOpt = rendered(config.reset_target_card, tTarget);

  const raw = Array.isArray(config.cards) ? config.cards.slice(0, MAX_CARDS) : [];
  // `user` visibility conditions ask the app whether the signed-in user is in the condition's own list (up to 8 per card).
  const upaths = raw.flatMap((c, i) => (isObj(c) ? userPaths(c, i) : [])).slice(0, 8);
  const u = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useUserMatch(upaths[k] ?? null)); // eslint-disable-line react-hooks/rules-of-hooks
  const users: Record<string, boolean | undefined> = {};
  upaths.forEach((p, k) => { users[p] = u[k]!.data === undefined ? undefined : u[k]!.data!.match !== null; });
  const env = { entities, width: layout.viewportWidth, height: layout.viewportHeight, users };
  // Cards whose visibility conditions fail are left out; paths keep the card's place in the config.
  const shown = raw.map((c, i) => ({ c, i })).filter((x): x is { c: Obj; i: number } => isCard(x.c) && visible(x.c, x.i, env));
  const n = shown.length;
  // A carousel shows as many cards as fit the card's width; each position of the window is one page.
  const wide = config.view_mode === "carousel" && config.swipe_direction !== "vertical" ? perPage(config, layout.width, n) : 1;
  const positions = Math.max(n - wide + 1, 1);
  const loop = loopOf(config);
  const vertical = verticalOf(config);
  const resetOn = config.enable_reset_after === true;
  const target = resetTarget(targetOpt, positions);
  const syncing = stateEntity.state !== "unavailable" && typeof config.state_entity === "string";

  const [pos, setPos] = useState<number | null>(null);
  const [dotsShown, setDotsShown] = useState(true);
  const [forward, setForward] = useState(true);
  const [touched, setTouched] = useState(0);
  const lastWritten = useRef<number | undefined>(undefined);
  const externalNow = syncing ? indexFromEntity(stateEntity, positions) : undefined;
  const index = Math.min(pos ?? (resetOn ? target : externalNow ?? 0), Math.max(positions - 1, 0));

  // An outside change of the state entity moves the card; our own write coming back doesn't.
  useEffect(() => {
    if (externalNow !== undefined && externalNow !== lastWritten.current) setPos(externalNow);
  }, [externalNow]);

  const go = (j: number, manual: boolean) => {
    if (j === index) return;
    setPos(j);
    if (manual) setTouched((t) => t + 1);
    if (syncing) {
      const w = writeToEntity(stateEntity, j);
      if (w) { lastWritten.current = j; call(w.domain, w.service, { ...w.data, entity_id: stateEntity.entity_id }, { entity_id: stateEntity.entity_id }).catch(() => {}); }
    }
  };
  const swipe = (dir: 1 | -1) => { setDotsShown(true); go(step(index, positions, dir, loop), true); };

  // Auto-swipe: every interval, but five seconds after a manual swipe.
  const auto = config.enable_auto_swipe === true && positions > 1;
  const every = autoInterval(intervalOpt);
  useEffect(() => {
    if (!auto) return;
    const wait = touched > 0 ? Math.max(every, AUTO_RESUME_MS) : every;
    const t = setTimeout(() => {
      const next = autoStep(index, positions, forward, loop);
      setForward(next.forward);
      go(next.index, false);
    }, wait);
    return () => clearTimeout(t);
  }, [auto, every, index, positions, forward, loop, touched]);

  // Reset after inactivity: back to the target card.
  const resetAfter = resetTimeout(timeoutOpt);
  useEffect(() => {
    if (!resetOn || index === target) return;
    const t = setTimeout(() => go(target, false), resetAfter);
    return () => clearTimeout(t);
  }, [resetOn, resetAfter, index, target, touched]);

  // Auto-hide pagination after inactivity.
  const hideAfter = num(config.auto_hide_pagination, 0, 0, MAX_HIDE_MS);
  useEffect(() => {
    if (hideAfter === 0) { setDotsShown(true); return; }
    setDotsShown(true);
    const t = setTimeout(() => setDotsShown(false), hideAfter);
    return () => clearTimeout(t);
  }, [hideAfter, index, touched]);

  if (!Array.isArray(config.cards)) return <Text color="error">{s.noCards}</Text>;
  if (n === 0) return <Text color="secondary">{s.nothingVisible}</Text>;
  const bad = raw.findIndex((c) => !isCard(c));
  const templated = (["auto_swipe_interval", "reset_after_timeout", "reset_target_card"] as const).filter((k) => isJs(config[k]) || (isJinja(config[k]) && (k === "auto_swipe_interval" ? tInterval : k === "reset_after_timeout" ? tTimeout : tTarget).error));
  const current = shown[index]!;
  const showDots = config.show_pagination !== false && positions > 1 && dotsShown;

  const dots = (
    vertical
      ? <VStack spacing={2} align="center">{shown.slice(0, positions).map((x, k) => <Dot key={x.i} card={x.c} active={k === index} label={s.page(k + 1, positions)} onPress={() => { setDotsShown(true); go(k, true); }} />)}</VStack>
      : <HStack spacing={2}>{shown.slice(0, positions).map((x, k) => <Dot key={x.i} card={x.c} active={k === index} label={s.page(k + 1, positions)} onPress={() => { setDotsShown(true); go(k, true); }} />)}</HStack>
  );
  const card = (
    <Swipe fillWidth onSwipe={({ direction }) => {
      if (vertical ? direction === "up" : direction === "left") swipe(1);
      else if (vertical ? direction === "down" : direction === "right") swipe(-1);
    }}>
      {wide > 1 ? (
        <HStack spacing={num(config.card_spacing, 15, 0, 64)} align="top">
          {windowOf(index, wide, n, config.carousel_alignment).map((k) => <ChildCard key={shown[k]!.i} configPath={`cards[${shown[k]!.i}]`} fillWidth />)}
        </HStack>
      ) : (
        <ChildCard key={current.i} configPath={`cards[${current.i}]`} fillWidth />
      )}
    </Swipe>
  );

  return (
    <VStack spacing={6} align="leading">
      {vertical ? (
        <HStack spacing={6} align="top">{card}{showDots && dots}</HStack>
      ) : (
        <>
          {card}
          {showDots && <HStack spacing={0}><Spacer />{dots}<Spacer /></HStack>}
        </>
      )}
      {templated.map((k) => <Text key={k} style="caption" color="warning">{isJs(config[k]) ? s.template(k) : s.templateFailed(k)}</Text>)}
      {bad >= 0 && <Text style="caption" color="error">{s.badCard(bad + 1)}</Text>}
    </VStack>
  );
}

/** A pagination dot, or the slide's `pagination_icon`. */
function Dot({ card, active, label, onPress }: { card: Obj; active: boolean; label: string; onPress: () => void }) {
  const icon = typeof card.pagination_icon === "string" && card.pagination_icon !== "" ? card.pagination_icon : null;
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} padding={5}>
      {icon ? (
        <Icon name={icon} size={active ? 18 : 14} color={active ? "accent" : "secondary"} opacity={active ? 1 : 0.6} />
      ) : (
        <VStack width={8} height={8} cornerRadius={4} background={active ? "accent" : "secondary"} backgroundOpacity={active ? 1 : 0.4} />
      )}
    </Pressable>
  );
}
