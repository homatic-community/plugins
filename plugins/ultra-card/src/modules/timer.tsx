/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// timer: a countdown (local, or a timer.* entity) with presets, start / pause / reset and an action at zero.
import { useEffect, useRef, useState } from "react";
import { HStack, Path, Pressable, Progress, Spacer, VStack, ZStack, arcPath, useEntity, useNow } from "../ui.ts";
import { useEnv } from "../env.ts";
import { toHa } from "../actions.tsx";
import { clamp, duration, hms, list, num, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";
import { IconButton } from "./controls.tsx";

export function TimerModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const tid = str(m.timer_entity);
  const te = useEntity(tid);
  const [total, setTotal] = useState(clamp(num(m.duration_seconds) ?? 300, 1, 86_400));
  // Local timer: seconds left, counted down by the app clock's ticks while running.
  const [left, setLeft] = useState<number | null>(null);
  const [going, setGoing] = useState(false);
  const last = useRef<number | null>(null);
  const running = tid ? te.state === "active" : going;
  const now = useNow(running ? 1000 : 3_600_000);
  useEffect(() => {
    if (tid || !going) { last.current = null; return; }
    if (last.current !== null) {
      const next = Math.max(0, (left ?? total) - (now - last.current) / 1000);
      setLeft(next);
      if (next <= 0) { setGoing(false); run.go(toHa(m.on_expire_action, undefined))(); }
    }
    last.current = now;
  }, [now, going]);
  let remaining: number;
  let full = total;
  if (tid) {
    full = hms(te.attributes.duration) ?? total;
    const fin = typeof te.attributes.finishes_at === "string" ? Date.parse(te.attributes.finishes_at) : NaN;
    remaining = te.state === "active" && !Number.isNaN(fin) ? Math.max(0, (fin - now) / 1000) : te.state === "paused" ? hms(te.attributes.remaining) ?? full : full;
  } else remaining = left ?? total;
  const svc = (service: string) => tid && run.go({ action: "perform-action", perform_action: `timer.${service}`, target: { entity_id: tid } })();
  const start = () => { if (tid) return svc("start"); if (!left) setLeft(total); setGoing(true); };
  const pause = () => { if (tid) return svc("pause"); setGoing(false); };
  const reset = () => { if (tid) return svc("cancel"); setGoing(false); setLeft(null); };
  const frac = full ? clamp(remaining / full, 0, 1) : 0;
  const style = str(m.style) ?? "circle";
  const time = <T size={style === "digital" ? 40 : 28} weight="semibold" mono>{duration(remaining)}</T>;
  const disabled = env.inert || (!!tid && te.state === "unavailable");
  const display = style === "circle" ? (
    <ZStack width={140} height={140}>
      <Path d={arcPath(50, 50, 44, 0, 360)} stroke="secondary" strokeWidth={6} opacity={0.25} width={140} height={140} />
      {frac > 0 ? <Path d={arcPath(50, 50, 44, 0, 360 * frac)} stroke="accent" strokeWidth={6} lineCap="round" width={140} height={140} /> : null}
      {time}
    </ZStack>
  ) : style === "progress_bar" || style === "background_fill" ? <VStack spacing={6} align="center" fillWidth>{time}<Progress value={frac} thickness={style === "background_fill" ? 24 : 8} fillWidth /></VStack> : time;
  const presets = list(m.preset_durations).map(Number).filter((x) => x > 0).slice(0, 6);
  return (
    <VStack spacing={10} align="center" fillWidth={env.fill}>
      {str(m.title) ? <HStack spacing={6}>{str(m.icon) ? <Ic name={str(m.icon)} size={20} /> : null}<T weight="semibold">{str(m.title)!}</T></HStack> : null}
      {display}
      {!tid && left === 0 ? <T color="warning" weight="semibold">{env.s.timerDone}</T> : null}
      <HStack spacing={12}>
        {running ? <IconButton icon="mdi:pause" label={env.s.pause} onPress={pause} active disabled={disabled} /> : <IconButton icon="mdi:play" label={env.s.start} onPress={start} active disabled={disabled} />}
        <IconButton icon="mdi:restore" label={env.s.reset} onPress={reset} disabled={disabled} />
      </HStack>
      {presets.length && !tid ? (
        <HStack spacing={6}>
          <Spacer minLength={0} />
          {presets.map((p) => <IconButtonText key={p} label={duration(p)} onPress={() => { setTotal(p); setLeft(null); setGoing(false); }} active={p === total} disabled={disabled} />)}
          <Spacer minLength={0} />
        </HStack>
      ) : null}
    </VStack>
  );
}

function IconButtonText({ label, onPress, active, disabled }: { label: string; onPress: () => void; active: boolean; disabled: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} height={40} padding={8} cornerRadius={10} background={active ? "accent" : "secondary"} backgroundOpacity={active ? 1 : 0.15} disabled={disabled}>
      <T size={13} mono color={active ? "#ffffff" : undefined}>{label}</T>
    </Pressable>
  );
}
