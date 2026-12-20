import { useEffect, useRef, useState, type ReactNode } from "react";
import { HStack, Icon, Image, Modal, Pressable, Spacer, Text, TextField, VStack, stateActive, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import {
  BUTTONS, FAMILIES, actionOf, adbText, colour, family, isAndroid, isObj, launchers, layoutFor, resolveLaunch, rokuLit, scaleOf, type Config, type Family, type Launch, type Obj,
} from "./model.ts";
import { strings } from "./strings.ts";

const localImage = (v: unknown) => (typeof v === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined);
const REPEAT = ["up-button", "down-button", "left-button", "right-button", "volume-up-button", "volume-down-button", "channel-up-button", "channel-down-button", "backspace-button"];
const EXTRA_ICON_COLOURS: Record<string, string> = { "red-button": "#ff3b30", "green-button": "#34c759", "yellow-button": "#ffcc00", "blue-button": "#007aff" };

export default function Firemote() {
  const c = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const call = useService();
  const id = typeof c.entity === "string" && c.entity !== "" ? c.entity : undefined;
  const dev = useEntity(id && id !== "none" ? id : undefined);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | undefined>(undefined);
  // Hold-to-repeat state per button: a start timer, the repeat interval and whether it already repeated.
  const holds = useRef<Record<string, { t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval>; rep: boolean }>>({});
  const stopHold = (n: string) => { const h = holds.current[n]; if (h) { clearTimeout(h.t); clearInterval(h.i); h.t = undefined; h.i = undefined; } };
  useEffect(() => () => { for (const n of Object.keys(holds.current)) stopHold(n); }, []);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (c.device_family !== undefined && !FAMILIES.includes(c.device_family as Family)) return <Text color="error">{s.badFamily(String(c.device_family))}</Text>;
  const fam = family(c);
  const android = isAndroid(fam);
  const remoteKey = fam === "apple-tv" ? "apple_tv_remote_entity" : fam === "roku" ? "roku_remote_entity" : undefined;
  const remoteId = remoteKey ? (c[remoteKey] as string | undefined) : android ? (c.android_tv_remote_entity as string | undefined) : undefined;
  if (remoteKey && !remoteId) return <Text color="error">{s.missingRemote(remoteKey)}</Text>;
  const noDev = id === "none";
  const dead = !noDev && dev.state === "unavailable";
  const isOn = !noDev && !["off", "standby", "unavailable", "unknown"].includes(dev.state);
  const playing = dev.state === "playing";
  const scale = scaleOf(c);
  const W = Math.max(200, Math.min(width, Math.round(280 * scale)));
  const pad = 12; const gap = 8;
  const col = Math.floor((W - 2 * pad - 2 * gap) / 3);
  const h = Math.max(40, Math.round(46 * scale));
  const overrides: Record<string, Obj> = isObj(c.button_overrides) ? (c.button_overrides as Record<string, Obj>) : {};
  const highlights = c.hide_button_highlights !== true;
  const nameText = typeof c.visible_name_text === "string" ? c.visible_name_text : "";
  const namePos = c.name_position === "top" || c.name_position === "bottom" ? c.name_position : c.name_position === "hidden" || nameText === "" ? "hidden" : "bottom";
  const nameColor = colour(c.visible_name_text_color) ?? "primary";
  const skin = c.useCustomSkin === true ? colour(c.skin) : undefined;
  const frames = c.hide_button_group_frame !== true;

  const send = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => {
    setMsg(undefined);
    call(domain, service, data, { entity_id: ids.length === 1 ? ids[0]! : ids }).catch(() => setMsg(s.failed));
  };
  const key = (name: string) => {
    const b = BUTTONS[name]!;
    if (fam === "apple-tv" || fam === "roku") {
      const cmd = fam === "apple-tv" ? b.apple : b.roku;
      if (name === "power-button") { send("media_player", isOn ? "turn_off" : "turn_on", {}, [id]); return; }
      if (cmd && remoteId) send("remote", "send_command", { command: cmd, num_repeats: 1, delay_secs: 0, hold_secs: 0 }, [remoteId]);
      return;
    }
    if (!b.android || noDev) return;
    if (remoteId) send("remote", "send_command", { command: b.android }, [remoteId]);
    else send("androidtv", "adb_command", { command: `input keyevent ${b.android}` }, [id]);
  };
  const press = (name: string) => {
    const o = overrides[name];
    if (o && isObj(o)) {
      const a = actionOf(o);
      if (a) { send(a.domain, a.service, a.data, a.ids.length ? a.ids : [id]); return; }
      if (typeof o.script === "string") { setMsg(s.scriptNote); return; }
    }
    if (name === "keyboard-button") { setTyping(true); return; }
    key(name);
  };
  const launch = (l: Launch) => {
    if (l.kind === "function") { press(l.button); return; }
    if (l.kind === "custom") {
      const a = actionOf(l.launcher);
      if (a) send(a.domain, a.service, a.data, a.ids.length ? a.ids : [id]); else setMsg(s.scriptNote);
      return;
    }
    if (l.kind === "unknown") return;
    if (noDev) return;
    if (l.kind === "hdmi") {
      if (android) { if (remoteId) send("remote", "send_command", { command: `KEYCODE_TV_INPUT_HDMI_${l.n}` }, [remoteId]); else send("androidtv", "adb_command", { command: `input keyevent KEYCODE_TV_INPUT_HDMI_${l.n}` }, [id]); }
      else send("media_player", "select_source", { source: `HDMI ${l.n}` }, [id]);
      return;
    }
    if (android) { const pkg = l.pkg ?? l.app?.pkg; if (pkg) send("androidtv", "adb_command", { command: `monkey -p ${pkg} -c android.intent.category.LAUNCHER 1` }, [id]); return; }
    send("media_player", "select_source", { source: l.app?.source ?? l.label }, [id]);
  };

  const cell = (children: ReactNode, w: number, label: string, onPress: () => void, opts: { bg?: string; hl?: boolean; disabled?: boolean; round?: number; repeat?: string } = {}) => (
    <Pressable key={label} accessibilityLabel={label} disabled={dead || opts.disabled} onPress={() => { const hd = opts.repeat ? holds.current[opts.repeat] : undefined; if (hd?.rep) { hd.rep = false; return; } onPress(); }}
      onPressStart={opts.repeat ? () => { const n = opts.repeat!; stopHold(n); const hd = (holds.current[n] ??= { rep: false }); hd.rep = false; hd.t = setTimeout(() => { hd.rep = true; onPress(); hd.i = setInterval(onPress, 150); }, 500); } : undefined}
      onPressEnd={opts.repeat ? () => stopHold(opts.repeat!) : undefined}
      width={w} height={h} cornerRadius={opts.round ?? 12}
      background={opts.bg ?? (opts.hl ? "success" : "secondary")} backgroundOpacity={opts.bg ? 1 : opts.hl ? 0.3 : 0.18}>
      <VStack align="center" width={w} height={h}><Spacer />{children}<Spacer /></VStack>
    </Pressable>
  );
  const btn = (name: string, w = col, round?: number) => {
    const o = overrides[name];
    if (isObj(o) && o.hidden === true) return null;
    const b = BUTTONS[name]!;
    const hl = highlights && ((name === "power-button" && isOn) || (name === "playpause-button" && playing));
    const empty = fam === "none" ? !(isObj(o) && (actionOf(o) || o.script)) : !(b.android || b.apple || b.roku) && name !== "keyboard-button" && !isObj(o);
    const label = (language.startsWith("hu") ? s.buttons[name] : undefined) ?? b.label;
    return cell(<Icon name={b.icon} size={Math.round(22 * Math.min(1.2, scale))} color={EXTRA_ICON_COLOURS[name] ?? (hl ? "success" : name === "power-button" && !isOn ? "error" : "primary")} />, w, label, () => press(name), { hl, disabled: empty, round, repeat: REPEAT.includes(name) ? name : undefined });
  };
  const row = (...items: (ReactNode)[]) => <HStack spacing={gap} align="center">{items}</HStack>;
  const group = (children: ReactNode, k: string) => (
    <VStack key={k} spacing={gap} align="center" padding={frames ? 6 : 0} cornerRadius={14} borderColor={frames ? "secondary" : undefined} borderWidth={frames ? 1 : undefined}>{children}</VStack>
  );

  const lay = layoutFor(fam, { mediaControls: c.show_media_controls === true });
  const apps = launchers(c).map((l) => ({ ...l, r: resolveLaunch(l.value, c) }));
  const appW = apps.length > 0 ? Math.floor((W - 2 * pad - 3 * gap) / 4) : col;
  const appRows: typeof apps[] = [];
  for (let i = 0; i < apps.length; i += 4) appRows.push(apps.slice(i, i + 4));
  const nameEl = namePos !== "hidden" && nameText !== "" ? <Text weight="semibold" color={nameColor} lineLimit={1}>{nameText}</Text> : null;
  const overrideOnly = Object.keys(overrides).filter((n) => BUTTONS[n] && !(isObj(overrides[n]) && (overrides[n] as Obj).hidden === true) && !layoutNames(lay).includes(n));

  return (
    <VStack align="center" fillWidth>
      <VStack spacing={gap} align="center" width={W} padding={pad} cornerRadius={24} background={skin ?? "secondary"} backgroundOpacity={skin ? 1 : c.use_theme_background === true ? 0 : 0.1}>
        {namePos === "top" ? nameEl : null}
        {lay.top.length > 0 ? group(row(...lay.top.map((n) => btn(n))), "top") : null}
        {lay.dpad ? group(
          <>
            {row(<VStack key="l" width={col} height={h} />, btn("up-button"), <VStack key="r" width={col} height={h} />)}
            {row(btn("left-button"), btn("center-button", col, 24), btn("right-button"))}
            {row(<VStack key="l" width={col} height={h} />, btn("down-button"), <VStack key="r" width={col} height={h} />)}
          </>, "dpad") : null}
        {lay.nav.length > 0 ? group(row(...lay.nav.map((n) => btn(n))), "nav") : null}
        {lay.media.length > 0 ? group(row(...lay.media.map((n) => btn(n, Math.floor((W - 2 * pad - 12 - (lay.media.length - 1) * gap) / lay.media.length)))), "media") : null}
        {lay.volume.length > 0 || lay.channel.length > 0 ? group(
          <>
            {lay.volume.length > 0 ? row(...lay.volume.map((n) => btn(n))) : null}
            {lay.channel.length > 0 ? row(...lay.channel.map((n) => btn(n, Math.floor((col * 3 + 2 * gap - gap) / 2)))) : null}
          </>, "vol") : null}
        {overrideOnly.length > 0 ? group(<>{chunk(overrideOnly, 3).map((r, i) => <HStack key={i} spacing={gap}>{r.map((n) => btn(n))}</HStack>)}</>, "extra") : null}
        {appRows.map((r, i) => group(row(...r.map((a) => {
          const l = a.r;
          const custom = l.kind === "custom" ? l.launcher : undefined;
          const iconName = l.kind === "app" || l.kind === "function" ? l.icon : l.kind === "hdmi" ? "mdi:video-input-hdmi" : typeof custom?.icon === "string" ? custom.icon : "mdi:gesture-tap";
          const img = custom ? localImage(custom.image_path) : undefined;
          const fg = colour(custom?.color) ?? "primary";
          const bgc = colour(custom?.background);
          return cell(
            <VStack spacing={1} align="center">{img ? <Image path={img} width={24} height={24} contentMode="fit" accessibilityLabel={l.label} /> : <Icon name={iconName} size={20} color={fg} />}<Text size={9} color={fg} lineLimit={1}>{l.label}</Text></VStack>,
            appW, l.label, () => launch(l), { bg: bgc, disabled: l.kind === "unknown" || (noDev && l.kind !== "custom" && l.kind !== "function") });
        })), `apps${i}`))}
        {namePos === "bottom" ? nameEl : null}
        {noDev && Object.keys(overrides).length === 0 && apps.length === 0 ? <Text size={11} color="secondary">{s.noDevice}</Text> : null}
        {dead ? <Text size={12} color="warning">{s.unavailable}</Text> : null}
        {msg ? <Text size={12} color="error">{msg}</Text> : null}
        {c.show_version_number === true ? <Text size={9} color="secondary">Firemote 0.1.0</Text> : null}
      </VStack>
      <Modal presented={typing} title={s.keyboard} onDismiss={() => setTyping(false)}>
        <VStack spacing={10} align="leading" fillWidth>
          <TextField value={text} placeholder={s.typeHere} maxLength={100} accessibilityLabel={s.keyboard} onChange={({ value }) => setText(value)}
            onSubmit={({ value }) => { sendText(value); }} />
          <Pressable accessibilityLabel={s.send} height={44} cornerRadius={12} background="accent" backgroundOpacity={0.3} onPress={() => sendText(text)}>
            <HStack align="center" height={44}><Spacer /><Text weight="semibold">{s.send}</Text><Spacer /></HStack>
          </Pressable>
        </VStack>
      </Modal>
    </VStack>
  );

  function sendText(value: string) {
    if (value === "") return;
    if (fam === "roku" && remoteId) { for (const cmd of rokuLit(value)) send("remote", "send_command", { command: cmd, num_repeats: 1, delay_secs: 0, hold_secs: 0 }, [remoteId]); }
    else if (android) send("androidtv", "adb_command", { command: adbText(value) }, [id!]);
    setText(""); setTyping(false);
  }
}

function chunk<T>(list: T[], n: number): T[][] { const out: T[][] = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
function layoutNames(l: ReturnType<typeof layoutFor>): string[] { return [...l.top, ...(l.dpad ? ["up-button", "down-button", "left-button", "right-button", "center-button"] : []), ...l.nav, ...l.media, ...l.volume, ...l.channel]; }
