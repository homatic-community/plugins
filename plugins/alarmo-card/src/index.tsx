import { useEffect, useState } from "react";
import {
  HStack, Icon, Modal, Pressable, Progress, Spacer, Text, TextField, Toggle, VStack, ZStack,
  useConfig, useEntity, useLocale, useNow, useRequest, useService,
} from "@homatic/sdk";
import type { HomaticError, JSONValue } from "@homatic/sdk";
import { COLOR, ICON, MODE_OF, availableStates, clamp, isObj, num, prettyName, sensorList, stateCfg, str, type ArmState, type Obj } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Obj;
interface AlarmoConfig { code_arm_required?: boolean; code_disarm_required?: boolean; code_mode_change_required?: boolean; code_format?: string | null }
interface Area { entity_id: string; modes?: Obj }
type Action = { kind: "arm"; state: ArmState } | { kind: "disarm" };

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** The code field and (for numeric codes) the keypad; both edit the same text. */
function CodeEntry({ s, code, setCode, numeric, keypad, scale, onSubmit }: { s: Strings; code: string; setCode: (c: string) => void; numeric: boolean; keypad: boolean; scale: number; onSubmit?: () => void }) {
  const h = Math.round(44 * scale);
  const key = (label: string, onPress: () => void, a11y = label, icon?: string) => (
    <Pressable key={a11y} accessibilityLabel={a11y} fillWidth onPress={onPress}>
      <HStack fillWidth height={h} cornerRadius={12} background="secondary" backgroundOpacity={0.15} align="center">
        <Spacer />{icon ? <Icon name={icon} size={Math.round(20 * scale)} color="primary" /> : <Text size={Math.round(20 * scale)} weight="medium">{label}</Text>}<Spacer />
      </HStack>
    </Pressable>
  );
  return (
    <VStack spacing={8} fillWidth>
      <TextField value={code} keyboard={numeric ? "pin" : "text"} placeholder={s.enterCode} maxLength={32} accessibilityLabel={s.code} fillWidth
        onChange={({ value }) => setCode(value)} onSubmit={() => onSubmit?.()} />
      {numeric && keypad ? (
        <VStack spacing={6} fillWidth>
          {[0, 3, 6].map((i) => <HStack key={i} spacing={6} fillWidth>{KEYS.slice(i, i + 3).map((k) => key(k, () => setCode((code + k).slice(0, 32))))}</HStack>)}
          <HStack spacing={6} fillWidth>
            {key(s.backspace, () => setCode(code.slice(0, -1)), s.backspace, "mdi:backspace-outline")}
            {key("0", () => setCode((code + "0").slice(0, 32)))}
            {key(s.clear, () => setCode(""), s.clear, "mdi:close")}
          </HStack>
        </VStack>
      ) : null}
    </VStack>
  );
}

export default function AlarmoCard() {
  const config = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const id = str(config.entity);
  const e = useEntity(id);
  const call = useService();
  const now = useNow(1000);
  const [code, setCode] = useState("");
  const [menu, setMenu] = useState(false);
  const [skipDelay, setSkipDelay] = useState(false);
  const [bypass, setBypass] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Action | null>(null);
  const [stamp, setStamp] = useState<{ remaining: number; at: number } | null>(null);

  const state = e.state;
  const counting = state === "arming" || state === "pending";
  const ready = config.show_ready_indicator !== false && state === "disarmed";
  const cfgReq = useRequest<AlarmoConfig>("alarmo", id ? { type: "alarmo/config" } : null);
  const areasReq = useRequest<Area[]>("alarmo", id ? { type: "alarmo/areas" } : null);
  const countdown = useRequest<{ delay?: number; remaining?: number }>("alarmo", id && counting ? { type: "alarmo/countdown", entity_id: id } : null);
  const readyReq = useRequest<unknown>("alarmo", id && ready ? { type: "alarmo/ready_to_arm_modes", entity_id: id } : null);
  useEffect(() => {
    if (countdown.data && typeof countdown.data.remaining === "number") setStamp({ remaining: countdown.data.remaining, at: now });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown.data]);
  useEffect(() => { if (!counting) setStamp(null); }, [counting]);
  // A new state clears the last message; the next call sets a fresh one.
  useEffect(() => { setMessage(null); }, [state]);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("alarm_control_panel.")) return <Text color="error">{s.notAlarm}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const a = e.attributes;
  const unavailable = state === "unavailable";
  const scaleA = clamp(num(config.button_scale_actions) || 1, 1, 2.5);
  const scaleK = clamp(num(config.button_scale_keypad) || 1, 1, 2.5);
  const settings = cfgReq.data;
  const codeFormat = settings && "code_format" in settings ? settings.code_format : (a.code_format as string | null | undefined);
  const numeric = codeFormat === "number";
  const armRequired = settings?.code_arm_required ?? (a.code_arm_required === true);
  const disarmRequired = settings?.code_disarm_required ?? (codeFormat !== null && codeFormat !== undefined);
  const area = Array.isArray(areasReq.data) ? areasReq.data.find((x) => x.entity_id === id) : undefined;
  const available = availableStates(area?.modes, num(a.supported_features));
  const armed = state.startsWith("armed_");
  const disarmed = state === "disarmed";
  const stateLabel = (st: string) => stateCfg(config.states, st).state_label ?? s.state[st] ?? st.replace(/_/g, " ");
  const color = unavailable ? "off" : stateCfg(config.states, state).color ?? COLOR[state] ?? "secondary";
  const name = str(config.name) ?? String(a.friendly_name ?? id);

  const needCode = (kind: Action["kind"]) => (kind === "arm" ? armRequired : disarmRequired);
  // Until the code settings are known (or known to be missing) no code field is drawn: it would flash and vanish.
  const settingsKnown = settings !== undefined || cfgReq.error !== undefined;
  const keypadWanted = config.use_code_dialog === true || !settingsKnown ? false
    : config.keep_keypad_visible === true || (disarmed ? armRequired : disarmRequired);
  const showPad = config.hide_keypad !== true;

  const failMessage = (err: unknown, usedCode: boolean) => {
    const code_ = (err as HomaticError)?.code;
    setMessage(usedCode || code_ === "EFAILED" ? s.wrongCode : s.failed);
  };
  const run = (action: Action, withCode: string) => {
    setMessage(null);
    if (needCode(action.kind) && withCode === "" && codeFormat !== null) { setMessage(s.noCode); return; }
    const data: Record<string, JSONValue> = { entity_id: id };
    if (withCode !== "") data.code = withCode;
    if (action.kind === "arm") {
      data.mode = MODE_OF[action.state];
      if (skipDelay) data.skip_delay = true;
      if (bypass) data.force = true;
    }
    call("alarmo", action.kind === "arm" ? "arm" : "disarm", data).then(() => { setCode(""); setDialog(null); setSkipDelay(false); setBypass(false); setMenu(false); }, (err) => { setDialog(null); failMessage(err, withCode !== ""); setCode(""); });
  };
  const press = (action: Action) => {
    if (config.use_code_dialog === true && needCode(action.kind)) { setDialog(action); return; }
    run(action, code);
  };

  // Countdown (exit / entry delay).
  const remaining = stamp ? Math.max(0, Math.ceil(stamp.remaining - (now - stamp.at) / 1000)) : (counting && Number.isFinite(num(a.delay)) ? Math.ceil(num(a.delay)) : undefined);
  const delay = countdown.data && typeof countdown.data.delay === "number" ? countdown.data.delay : num(a.delay);

  // Which buttons: arm modes while disarmed, the disarm button otherwise.
  const armButtons = available.map((st) => ({ st, cfg: stateCfg(config.states, st) })).filter((b) => !b.cfg.hide).sort((x, y) => (x.cfg.button_order ?? 0) - (y.cfg.button_order ?? 0));
  const disarmCfg = stateCfg(config.states, "disarmed");
  const readyModes: string[] | undefined = Array.isArray(readyReq.data) ? readyReq.data.map(String) : isObj(readyReq.data) && Array.isArray(readyReq.data.modes) ? readyReq.data.modes.map(String) : undefined;
  const iconSize = Math.round(22 * scaleA);
  const buttonHeight = Math.round(60 * scaleA);
  const chunks: (typeof armButtons)[] = [];
  for (let i = 0; i < armButtons.length; i += 3) chunks.push(armButtons.slice(i, i + 3));

  const open = sensorList(a.open_sensors), bypassed = sensorList(a.bypassed_sensors);
  const sensorLines = (list: { id: string; state: string }[]) => list.slice(0, 8).map((x) => <Text key={x.id} style="caption" color="secondary" lineLimit={1}>{s.sensor(prettyName(x.id), x.state)}</Text>);
  const showMessages = config.show_messages !== false;

  const header = (
    <HStack spacing={12} align="center" fillWidth>
      <Icon name={ICON[state] ?? "mdi:shield"} size={26} color={color} padding={8} background={color} backgroundOpacity={0.2} cornerRadius={20} />
      <VStack spacing={2} align="leading">
        <Text weight="medium" lineLimit={1}>{name}</Text>
        <Text style="subheadline" color={color} lineLimit={1}>{unavailable ? s.unavailable : stateLabel(state)}</Text>
      </VStack>
      <Spacer />
      {disarmed ? (
        <Pressable accessibilityLabel={s.options} padding={4} onPress={() => setMenu(!menu)}>
          <Icon name="mdi:dots-vertical" size={22} color={menu ? "accent" : "secondary"} />
        </Pressable>
      ) : null}
    </HStack>
  );

  const armOptions = menu && disarmed ? (
    <VStack spacing={6} fillWidth padding={8} background="secondary" backgroundOpacity={0.1} cornerRadius={12}>
      <HStack spacing={8} align="center" fillWidth><Text>{s.skipDelay}</Text><Spacer /><Toggle value={skipDelay} accessibilityLabel={s.skipDelay} onChange={({ value }) => setSkipDelay(value)} /></HStack>
      <HStack spacing={8} align="center" fillWidth><Text>{s.bypass}</Text><Spacer /><Toggle value={bypass} accessibilityLabel={s.bypass} onChange={({ value }) => setBypass(value)} /></HStack>
    </VStack>
  ) : null;

  const btn = (key: string, label: string, icon: string, c: string, onPress: () => void, dot?: boolean | undefined) => (
    <Pressable key={key} accessibilityLabel={label} disabled={unavailable} fillWidth onPress={onPress}>
      <VStack spacing={2} fillWidth height={buttonHeight} cornerRadius={14} background={c} backgroundOpacity={0.15} align="center">
        {/* The ready dot is a badge on the icon's corner, so the icon stays centred over the label. */}
        <ZStack>
          <Icon name={icon} size={iconSize} color={unavailable ? "off" : c} />
          {dot !== undefined ? <Icon name="mdi:circle" size={8} color={dot ? "success" : "error"} offsetX={iconSize / 2 + 2} offsetY={-iconSize / 2 + 2} /> : null}
        </ZStack>
        <Text style="caption" weight="medium" lineLimit={1}>{label}</Text>
      </VStack>
    </Pressable>
  );

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {header}
      {armOptions}

      {counting && remaining !== undefined ? (
        <VStack spacing={4} align="center" fillWidth>
          <Text size={34} weight="semibold" color={color} monospacedDigit>{s.secondsLeft(remaining)}</Text>
          {Number.isFinite(delay) && delay > 0 ? <Progress value={clamp(remaining / delay, 0, 1)} color={color} fillWidth /> : null}
        </VStack>
      ) : null}

      {message ? <Text color="error" style="subheadline">{message}</Text> : null}
      {showMessages && disarmed && open.length > 0 ? <VStack spacing={2} align="leading"><Text style="caption" color="warning">{s.cannotArm}</Text>{sensorLines(open)}</VStack> : null}
      {showMessages && state === "triggered" && open.length > 0 ? <VStack spacing={2} align="leading"><Text style="caption" color="error">{s.triggeredBy}</Text>{sensorLines(open)}</VStack> : null}
      {config.show_bypassed_sensors !== false && armed && bypassed.length > 0 ? <VStack spacing={2} align="leading"><Text style="caption" color="warning">{s.bypassed}</Text>{sensorLines(bypassed)}</VStack> : null}

      {keypadWanted && !unavailable && config.use_code_dialog !== true ? (
        <CodeEntry s={s} code={code} setCode={setCode} numeric={numeric} keypad={showPad} scale={scaleK} onSubmit={() => { if (!disarmed) run({ kind: "disarm" }, code); }} />
      ) : null}

      {disarmed ? (
        <VStack spacing={8} fillWidth>
          {chunks.map((row, i) => (
            <HStack key={i} spacing={8} fillWidth>
              {row.map((b) => btn(b.st, b.cfg.button_label ?? s.button[b.st]!, b.cfg.button_icon ?? ICON[b.st]!, b.cfg.color ?? COLOR[b.st]!, () => press({ kind: "arm", state: b.st }),
                readyModes ? readyModes.includes(MODE_OF[b.st]!) : undefined))}
            </HStack>
          ))}
        </VStack>
      ) : !unavailable && !disarmCfg.hide ? (
        <HStack fillWidth>{btn("disarm", disarmCfg.button_label ?? s.button.disarmed!, disarmCfg.button_icon ?? "mdi:shield-off", disarmCfg.color ?? COLOR.disarmed!, () => press({ kind: "disarm" }))}</HStack>
      ) : null}

      <Modal presented={dialog !== null} title={s.code} onDismiss={() => { setDialog(null); setCode(""); }}>
        {dialog ? <VStack spacing={10} padding={12} fillWidth>
          <CodeEntry s={s} code={code} setCode={setCode} numeric={numeric} keypad={showPad} scale={scaleK} onSubmit={() => run(dialog, code)} />
          <HStack spacing={8} fillWidth>
            <Pressable accessibilityLabel={s.cancel} fillWidth onPress={() => { setDialog(null); setCode(""); }}><HStack fillWidth height={44} cornerRadius={12} background="secondary" backgroundOpacity={0.15} align="center"><Spacer /><Text>{s.cancel}</Text><Spacer /></HStack></Pressable>
            <Pressable accessibilityLabel={s.confirm} fillWidth onPress={() => run(dialog, code)}><HStack fillWidth height={44} cornerRadius={12} background="accent" backgroundOpacity={0.25} align="center"><Spacer /><Text weight="semibold">{s.confirm}</Text><Spacer /></HStack></Pressable>
          </HStack>
        </VStack> : null}
      </Modal>
    </VStack>
  );
}
