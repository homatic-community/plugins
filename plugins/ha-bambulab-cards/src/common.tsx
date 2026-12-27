import { type ReactNode } from "react";
import { Button, HStack, Icon, Modal, Pressable, Spacer, Text, VStack, useAction, useConfig, useDevice, useEntities, useLocale, useService, type HassEntity } from "@homatic/sdk";
import { entityMap, isGone, str, type Obj, type States } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

export interface Bambu {
  cfg: Obj;
  s: Strings;
  language: string;
  uses24h: boolean;
  deviceId: string | undefined;
  device: { name: string; model: string | null } | undefined;
  error: "missing" | "config" | undefined;
  loading: boolean;
  states: States;
  /** Entity id by translation key; `custom_<key>` from the config wins when that entity is readable. */
  id(...keys: string[]): string | undefined;
  e(...keys: string[]): HassEntity | undefined;
  more(id: string | undefined): void;
  press(id: string | undefined): void;
  setOn(id: string | undefined, on: boolean): void;
  select(id: string | undefined, option: string): void;
  call(domain: string, service: string, data: Record<string, string | number | boolean | string[]>): void;
}

/** The card's device (config key `printer` or `ams`) and its entities, looked up by translation key. */
export function useBambu(deviceKey: "printer" | "ams"): Bambu {
  const cfg = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const deviceId = str(cfg[deviceKey]);
  const dev = useDevice(deviceId ? deviceKey : null);
  const list = useEntities();
  const run = useAction();
  const service = useService();
  const states: States = {};
  for (const x of list) states[x.entity_id] = x;
  const map = entityMap(dev.data, states);
  const id = (...keys: string[]) => {
    for (const k of keys) {
      const custom = str(cfg[`custom_${k}`]);
      if (custom && states[custom]) return custom;
    }
    for (const k of keys) if (map[k]) return map[k];
    return undefined;
  };
  const quiet = (p: Promise<unknown>) => { void p.catch(() => {}); };
  return {
    cfg, s, language, uses24h, deviceId, states,
    device: dev.data ? { name: dev.data.name, model: dev.data.model } : undefined,
    error: !deviceId ? "config" : dev.error ? "missing" : undefined,
    loading: dev.loading && !dev.data,
    id,
    e: (...keys) => { const x = id(...keys); return x ? states[x] : undefined; },
    more: (x) => { if (x) quiet(run({ action: "more-info" }, x)); },
    press: (x) => { if (x) quiet(service("button", "press", { entity_id: x })); },
    setOn: (x, on) => { if (x) quiet(service(x.split(".")[0]!, on ? "turn_on" : "turn_off", { entity_id: x })); },
    select: (x, option) => { if (x) quiet(service("select", "select_option", { entity_id: x, option })); },
    call: (domain, svc, data) => quiet(service(domain, svc, data)),
  };
}

export function Problem({ b, deviceKey }: { b: Bambu; deviceKey: string }) {
  if (b.loading) return <Text color="secondary" style="caption">…</Text>;
  return (
    <HStack spacing={8} align="center" fillWidth>
      <Icon name="mdi:printer-3d-off" size={22} color="error" />
      <Text color="error" style="caption" lineLimit={3}>{b.error === "config" ? b.s.noDevice(deviceKey) : b.s.deviceMissing}</Text>
      <Spacer />
    </HStack>
  );
}

/** A small tappable value: icon, text, optional caption. */
export function Chip({ icon, text, label, color, onPress, active }: { icon: string; text: string; label?: string; color?: string; onPress?: () => void; active?: boolean }) {
  const body = (
    <HStack spacing={6} align="center" padding={8} background={(active ? color ?? "accent" : "secondary") as never} backgroundOpacity={active ? 0.22 : 0.12} cornerRadius={10} fillWidth>
      <Icon name={icon} size={18} color={(color ?? "secondary") as never} />
      <VStack spacing={0} align="leading" fillWidth>
        <Text size={14} weight="semibold" monospacedDigit lineLimit={1}>{text}</Text>
        {label ? <Text size={10} color="secondary" lineLimit={1}>{label}</Text> : null}
      </VStack>
    </HStack>
  );
  return onPress ? <Pressable onPress={onPress} fillWidth accessibilityLabel={label ? `${label} ${text}` : text}>{body}</Pressable> : body;
}

/** Items in rows of `cols`, padded so every cell has the same width. */
export function Grid({ cols, spacing = 8, children }: { cols: number; spacing?: number; children: ReactNode[] }) {
  const items = children.filter(Boolean);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <VStack spacing={spacing} fillWidth>
      {rows.map((r, i) => (
        <HStack key={i} spacing={spacing} align="top" fillWidth>
          {r}
          {Array.from({ length: cols - r.length }, (_, j) => <VStack key={`pad${j}`} fillWidth />)}
        </HStack>
      ))}
    </VStack>
  );
}

/** A round icon button. */
export function RoundButton({ icon, label, onPress, disabled, color }: { icon: string; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityLabel={label} opacity={disabled ? 0.4 : 1}>
      <Icon name={icon} size={22} color={(color ?? "primary") as never} padding={9} background={(color ?? "secondary") as never} backgroundOpacity={0.15} cornerRadius={20} />
    </Pressable>
  );
}

export function Confirm({ s, body, onConfirm, onCancel }: { s: Strings; body: string | null; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal presented={body !== null} title={s.confirm} onDismiss={onCancel}>
      <VStack spacing={16} align="leading" padding={4} fillWidth>
        <Text>{body ?? ""}</Text>
        <HStack spacing={12} fillWidth>
          <Spacer />
          <Button variant="bordered" onPress={onCancel}>{s.cancel}</Button>
          <Button variant="prominent" onPress={onConfirm}>{s.confirm}</Button>
        </HStack>
      </VStack>
    </Modal>
  );
}

export const on = (e: HassEntity | undefined) => !isGone(e) && e!.state === "on";
