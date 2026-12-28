import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { HStack, Icon, Pressable, Slider, Spacer, Swipe, Text, TextField, VStack, ZStack, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";
import type { ColorValue, JSONValue } from "@homatic/sdk";
import { APPS, BUTTONS, DEFAULT_ROWS, MEDIA_BUTTONS, devicesOf, isObj, remoteOf, rowOf, splitService, str, type AppDef, type Obj } from "./model.ts";

const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const hex = (v: unknown, d: ColorValue): ColorValue => (typeof v === "string" && HEX.test(v) ? (v as ColorValue) : d);

interface Btn { key: string; icon: string; name: string; press: () => void; hold?: () => void; repeat?: string; keyboard?: "live" | "send"; toggle?: boolean }

export default function GoogleTvRemoteCard() {
  const cfg = useConfig<Obj>();
  const { language } = useLocale();
  const hu = language.toLowerCase().startsWith("hu");
  const call = useService();
  const devices = devicesOf(cfg);
  const [tab, setTab] = useState(0);
  const [gesture, setGesture] = useState<boolean | null>(null);
  const [kb, setKb] = useState<"live" | "send" | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const dev = devices[Math.min(tab, Math.max(0, devices.length - 1))];
  const player = useEntity(dev?.entity);
  const t = (en: string, h: string) => (hu ? h : en);
  if (!dev) return <Text color="error">{t("Set the TV's media player (entity).", "Add meg a TV media playerét (entity).")}</Text>;
  if (player.state === "unavailable" && Object.keys(player.attributes).length === 0) return <Text color="warning">{t(`Not found: ${dev.entity}`, `Nem található: ${dev.entity}`)}</Text>;

  const remote = remoteOf(dev);
  const guard = (p: Promise<void>) => { setError(""); p.catch(() => setError(t("The TV did not accept the command. Is remote_entity set?", "A TV nem fogadta el a parancsot. Be van állítva a remote_entity?"))); };
  const send = (command: string, extra: Record<string, JSONValue> = {}) => guard(call("remote", "send_command", { command, ...extra }, { entity_id: remote }));
  const longSend = (command: string) => send(command, { hold_secs: 1 });
  const svc = (s: unknown, data: unknown) => { const p = splitService(s); if (p) guard(call(p[0], p[1], isObj(data) ? data : {})); };

  const resolve = (item: JSONValue, i: number): Btn | undefined => {
    if (typeof item === "string") {
      const b = BUTTONS[item];
      if (!b) return undefined;
      return {
        key: `${item}${i}`, icon: b.icon, name: b.name, keyboard: b.keyboard, toggle: b.dpadToggle,
        press: () => { if (b.power) guard(call("media_player", "toggle", {}, { entity_id: dev.entity })); else if (b.command) send(b.command); },
        hold: b.holdCommand ? () => longSend(b.holdCommand!) : b.command ? () => longSend(b.command!) : undefined,
        repeat: b.repeat ? b.command : undefined,
      };
    }
    if (!isObj(item)) return undefined;
    const command = str(item.command), service = str(item.service);
    if (!command && !service) return undefined;
    const press = () => (command ? send(command) : svc(service, item.data));
    const hold = str(item.hold_command) ? () => longSend(str(item.hold_command)!) : str(item.hold_service) ? () => svc(item.hold_service, item.hold_data) : command ? () => longSend(command) : undefined;
    return { key: `c${i}`, icon: str(item.icon) ?? "mdi:gesture-tap-button", name: str(item.name) ?? command ?? service ?? "", press, hold, repeat: item.repeat === true && command ? command : undefined };
  };

  const startRepeat = (b: Btn) => { send(b.repeat!); if (timer.current) clearInterval(timer.current); timer.current = setInterval(() => send(b.repeat!), 300); };
  const stopRepeat = () => { if (timer.current) { clearInterval(timer.current); timer.current = undefined; } };

  const isGesture = (row: { style: string; toggle: boolean }) => (gesture ?? row.style === "gesture");

  const button = (b: Btn, size = 52) => {
    const base = { accessibilityLabel: b.name } as const;
    const face = (
      <VStack width={size} height={size} align="center" background={b.icon === "mdi:power" ? "#ff3b30" : "secondary"} backgroundOpacity={b.icon === "mdi:power" ? 0.2 : 0.14} cornerRadius={Math.min(24, size / 2)}>
        <Spacer /><Icon name={b.icon} size={22} color={b.icon === "mdi:power" ? "#ff3b30" : "primary"} /><Spacer />
      </VStack>
    );
    if (b.keyboard) return <Pressable key={b.key} {...base} onPress={() => { setKb(kb === b.keyboard ? null : b.keyboard!); setText(""); }}>{face}</Pressable>;
    if (b.toggle) return <Pressable key={b.key} {...base} onPress={() => setGesture(!(gesture ?? false))}>{face}</Pressable>;
    if (b.repeat) return <Pressable key={b.key} {...base} onPressStart={() => startRepeat(b)} onPressEnd={stopRepeat}>{face}</Pressable>;
    return <Pressable key={b.key} {...base} onPress={b.press} {...(b.hold ? { onLongPress: b.hold } : {})}>{face}</Pressable>;
  };

  const vol = Number(player.attributes.volume_level);
  const muted = player.attributes.is_volume_muted === true;
  const appName = String(player.attributes.app_name ?? player.attributes.source ?? "");
  const on = player.state !== "off" && player.state !== "unavailable";

  const renderRow = (r: JSONValue, ri: number): ReactNode => {
    const row = rowOf(r);
    if (!row) return null;
    if (row.kind === "buttons") {
      const bs = row.items.map(resolve).filter((b): b is Btn => !!b);
      // Five 52 pt buttons overflow a 358 pt card, so longer rows shrink.
      return <HStack key={ri} spacing={bs.length > 4 ? 8 : 10} align="center" fillWidth><Spacer />{bs.map((b) => button(b, bs.length > 4 ? 46 : 52))}<Spacer /></HStack>;
    }
    if (row.kind === "media") return <HStack key={ri} spacing={14} align="center" fillWidth><Spacer />{MEDIA_BUTTONS.map((k, i) => resolve(k, i)!).map((b) => button(b))}<Spacer /></HStack>;
    if (row.kind === "volume") {
      if (row.slider) {
        const m = resolve("mute", 0)!;
        return (
          <HStack key={ri} spacing={12} align="center" fillWidth>
            {button({ ...m, icon: muted ? "mdi:volume-off" : "mdi:volume-high" }, 44)}
            <Slider fillWidth thumb={false} thickness={32} cornerRadius={16} value={Number.isFinite(vol) ? Math.round(vol * 100) : 0} min={0} max={100} step={1} color="accent" accessibilityLabel={t("Volume", "Hangerő")} onChange={() => {}}
              onEnd={({ value }) => guard(call("media_player", "volume_set", { volume_level: value / 100 }, { entity_id: dev.entity }))} />
          </HStack>
        );
      }
      return <HStack key={ri} spacing={12} align="center" fillWidth><Spacer />{["volume_down", "mute", "volume_up"].map((k, i) => button(resolve(k, i)!))}<Spacer /></HStack>;
    }
    if (row.kind === "apps") {
      const apps = row.items.map((a, i) => {
        if (typeof a === "string") { const d = APPS[a]; return d ? { id: a + i, d } : undefined; }
        if (isObj(a) && str(a.activity)) return { id: `a${i}`, d: { name: str(a.name) ?? "", activity: a.activity as string, color: hex(a.color, "#475569"), text_color: str(a.text_color), icon: str(a.icon) } as AppDef };
        return undefined;
      }).filter((a): a is { id: string; d: AppDef } => !!a);
      const tile = ({ id, d }: { id: string; d: AppDef }) => {
        const fg = hex(d.text_color, "#ffffff");
        return (
          <Pressable key={id} accessibilityLabel={d.name} onPress={() => guard(call("remote", "turn_on", { activity: d.activity }, { entity_id: remote }))}>
            <VStack spacing={4} width={66} align="center">
              <VStack width={56} height={56} align="center" background={hex(d.color, "#475569")} backgroundOpacity={1} cornerRadius={14}>
                <Spacer />
                {d.icon ? <Icon name={d.icon} size={26} color={fg} /> : <Text size={d.badge && d.badge.length > 2 ? 14 : 22} weight="bold" color={fg} lineLimit={1}>{d.badge ?? d.name.slice(0, 1)}</Text>}
                <Spacer />
              </VStack>
              <Text size={11} color="secondary" lineLimit={1}>{d.name}</Text>
            </VStack>
          </Pressable>
        );
      };
      return <HStack key={ri} spacing={6} align="top" fillWidth>{row.center ? <Spacer /> : null}{apps.slice(0, 4).map(tile)}{row.center ? <Spacer /> : <Spacer />}</HStack>;
    }
    // dpad
    const g = isGesture(row);
    const corner = (k: string) => { const v = row.corners[k]; const b = v === undefined || v === null ? undefined : resolve(v, 0); return b ? button(b, 40) : <VStack width={40} height={40} />; };
    const center = g ? (
      <Swipe width={190} height={190} cornerRadius={24} background="secondary" backgroundOpacity={0.12} accessibilityLabel={t("Touchpad", "Érintőpad")}
        onSwipe={({ direction }) => send({ up: "DPAD_UP", down: "DPAD_DOWN", left: "DPAD_LEFT", right: "DPAD_RIGHT" }[direction])} onPress={() => send("DPAD_CENTER")}>
        <VStack width={190} height={190} align="center"><Spacer /><Icon name="mdi:gesture-swipe" size={36} color="secondary" /><Spacer /></VStack>
      </Swipe>
    ) : (
      <ZStack align="center" width={190} height={190}>
        <VStack width={190} height={190} cornerRadius={24} background="secondary" backgroundOpacity={0.14} />
        {([["up", 0, -66], ["down", 0, 66], ["left", -66, 0], ["right", 66, 0]] as const).map(([k, x, y]) => {
          const b = resolve(k, 0)!;
          return <Pressable key={k} accessibilityLabel={b.name} offsetX={x} offsetY={y} onPressStart={() => startRepeat(b)} onPressEnd={stopRepeat}><Icon name={b.icon} size={30} color="primary" padding={6} /></Pressable>;
        })}
        <Pressable accessibilityLabel="OK" onPress={() => send("DPAD_CENTER")} onLongPress={() => longSend("DPAD_CENTER")}>
          <VStack width={72} height={72} align="center" cornerRadius={24} background="secondary" backgroundOpacity={0.25}><Spacer /><Text weight="bold">OK</Text><Spacer /></VStack>
        </Pressable>
      </ZStack>
    );
    const hasCorners = Object.values(row.corners).some((v) => v !== undefined) || row.toggle;
    const toggleBtn = row.toggle ? button({ ...resolve("dpad_toggle", 0)!, toggle: false, press: () => setGesture(!g), icon: g ? "mdi:dots-circle" : "mdi:gesture-swipe" }, 40) : null;
    return (
      <VStack key={ri} spacing={4} align="center" fillWidth>
        {hasCorners ? <HStack fillWidth align="center">{corner("top_left")}<Spacer />{toggleBtn}<Spacer />{corner("top_right")}</HStack> : null}
        {center}
        {hasCorners ? <HStack fillWidth align="center">{corner("bottom_left")}<Spacer />{corner("bottom_right")}</HStack> : null}
      </VStack>
    );
  };

  const rows = Array.isArray(cfg.rows) && cfg.rows.length ? cfg.rows : DEFAULT_ROWS;
  const title = str(cfg.name) ?? String(player.attributes.friendly_name ?? dev.entity);

  const onKb = (v: string) => {
    if (kb === "live") {
      if (v.length > text.length && v.startsWith(text)) send(`text:${v.slice(text.length)}`);
      else if (v.length < text.length) for (let i = 0; i < text.length - v.length; i++) send("DEL");
    }
    setText(v);
  };

  return (
    <VStack spacing={14} align="leading" fillWidth>
      {devices.length > 1 ? (
        <HStack spacing={6} align="center" fillWidth>
          {devices.map((d, i) => (
            <Pressable key={d.entity} accessibilityLabel={d.name ?? d.entity} onPress={() => setTab(i)}>
              <HStack spacing={4} align="center" padding={8} cornerRadius={14} background={i === tab ? "accent" : "secondary"} backgroundOpacity={i === tab ? 0.25 : 0.1}>
                {d.icon ? <Icon name={d.icon} size={16} color={i === tab ? "accent" : "secondary"} /> : null}
                {d.icon && i !== tab ? null : <Text size={13} weight={i === tab ? "semibold" : "regular"} lineLimit={1}>{d.name ?? d.entity.split(".")[1]!.replace(/_/g, " ")}</Text>}
              </HStack>
            </Pressable>
          ))}
        </HStack>
      ) : null}
      {cfg.show_header === false ? null : (
        <HStack spacing={8} align="center" fillWidth>
          <VStack spacing={1} align="leading"><Text style="headline" lineLimit={1}>{title}</Text>{on && appName ? <Text style="caption" color="secondary" lineLimit={1}>{appName}</Text> : null}</VStack>
          <Spacer />
          <Icon name="mdi:circle" size={10} color={on ? "success" : "off"} />
        </HStack>
      )}
      {rows.map(renderRow)}
      {kb ? (
        <HStack spacing={8} align="center" fillWidth>
          <TextField fillWidth value={text} placeholder={kb === "live" ? t("Type on the TV", "Írj a TV-n") : t("Text to send", "Elküldendő szöveg")} onChange={({ value }) => onKb(value)} onSubmit={({ value }) => { if (kb === "send") { send(`text:${value}`); setText(""); } }} accessibilityLabel="keyboard" />
          {kb === "send" ? <Pressable accessibilityLabel={t("Send", "Küldés")} onPress={() => { if (text) { send(`text:${text}`); setText(""); } }}><Icon name="mdi:send" size={22} color="accent" /></Pressable> : null}
          <Pressable accessibilityLabel="Enter" onPress={() => send("ENTER")}><Icon name="mdi:keyboard-return" size={22} color="secondary" /></Pressable>
        </HStack>
      ) : null}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
