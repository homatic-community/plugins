import { useEffect, useRef, useState } from "react";
import { HStack, Icon, Image, Modal, Pressable, ScrollView, Spacer, Text, VStack, useAreas, useConfig, useEntity, useLayout, useLocale, useService } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import {
  DEFAULT_SOURCES, LOGO_ICONS, MEDIA_COMMANDS, SOUND_OUTPUTS, colour, dims, isObj, override, parseStyle, splitService, targetsOf, titleOf, volumeTarget,
  type Config, type Source,
} from "./model.ts";
import { strings } from "./strings.ts";

const localImage = (v: unknown) => (typeof v === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/ -]+$/.test(v) ? v.replace(/ /g, "%20") : undefined);

/** The title when it is built from name parts: area and floor names come from the areas of the TV. */
function ComposedTitle({ c, entityName, color }: { c: Config; entityName: string; color: string }) {
  const { data } = useAreas();
  const area = data?.areas.find((a) => a.entities.includes(c.entity!));
  const floor = area ? data?.floors.find((f) => f.floor_id === area.floor_id) : undefined;
  const t = titleOf(c.name, { entityName, area: area?.name, floor: floor?.name });
  return t === "" ? null : <Text weight="semibold" color={color} lineLimit={1}>{t}</Text>;
}

export default function LgRemote() {
  const c = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const call = useService();
  const id = typeof c.entity === "string" && c.entity !== "" ? c.entity : undefined;
  const tv = useEntity(id);
  const amp = useEntity(typeof c.ampli_entity === "string" ? c.ampli_entity : undefined);
  const [view, setView] = useState<"remote" | "keypad" | "inputs" | "sound">("remote");
  const [channels, setChannels] = useState(false);
  const [failed, setFailed] = useState(false);
  // Hold-to-repeat of the volume keys: a delay, then a repeat timer until the finger lifts.
  const holds = useRef<Record<string, { t?: ReturnType<typeof setTimeout>; i?: ReturnType<typeof setInterval>; rep: boolean }>>({});
  const stopHold = (n: string) => { const h = holds.current[n]; if (h) { clearTimeout(h.t); clearInterval(h.i); h.t = undefined; h.i = undefined; } };
  useEffect(() => () => { for (const n of Object.keys(holds.current)) stopHold(n); }, []);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (tv.state === "unavailable" && Object.keys(tv.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  const dead = tv.state === "unavailable";

  const { scale, border } = dims(c);
  const W = Math.max(200, Math.min(width, Math.round(260 * scale)));
  const gap = 6;
  const pad = 10;
  const col = Math.floor((W - 2 * pad - 2 * gap) / 3);
  const rowH = Math.max(40, Math.round(44 * scale));
  const bg = colour(c.colors?.background);
  const frame = colour(c.colors?.border) ?? "primary";
  const btnBg = colour(c.colors?.buttons);
  const text = colour(c.colors?.texts ?? c.colors?.text) ?? "primary";
  const titleColor = colour(c.tv_name_color) ?? "primary";
  const off = tv.state === "off" || dead;
  const vol = volumeTarget(c, tv, amp);

  const send = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => {
    setFailed(false);
    call(domain, service, data, { entity_id: ids.length === 1 ? ids[0]! : ids }).catch(() => setFailed(true));
  };
  /** Runs the key's override service when it has one (its own data only), else the default call. */
  const run = (key: string, domain: string, service: string, data: Record<string, JSONValue>, targetId = id, times = 1) => {
    const o = override(c, key);
    const custom = splitService(o.service);
    for (let i = 0; i < times; i++) {
      if (custom) { const t = targetsOf(o.data, id); send(custom[0], custom[1], t.data, t.ids); } else send(domain, service, data, [targetId]);
    }
  };
  const button = (key: string) => run(key, "webostv", "button", { button: key });
  const command = (key: string) => run(key, "webostv", "command", { command: MEDIA_COMMANDS[key]! });
  const power = () => run("POWER", "media_player", off ? "turn_on" : "turn_off", {});

  const Btn = ({ k, icon, label, w = col, h = rowH, onPress, onLongPress, fallbackText, tint, round, fill, repeat }: { k?: string; icon?: string; label: string; w?: number; h?: number; onPress: () => void; onLongPress?: () => void; fallbackText?: string; tint?: string; round?: number; fill?: string; repeat?: { key: string; delay: number; every: number } }) => {
    const o = k ? override(c, k) : {};
    const st = parseStyle(o.style);
    const ic = typeof o.icon === "string" && o.icon !== "" ? o.icon : icon;
    const fg = st.color ?? tint ?? text;
    const back = st.background ?? fill ?? btnBg;
    return (
      <Pressable key={label} accessibilityLabel={label} disabled={dead} onLongPress={onLongPress}
        onPress={() => { const hd = repeat ? holds.current[repeat.key] : undefined; if (hd?.rep) { hd.rep = false; return; } onPress(); }}
        onPressStart={repeat ? () => { stopHold(repeat.key); const hd = (holds.current[repeat.key] ??= { rep: false }); hd.rep = false; hd.t = setTimeout(() => { hd.rep = true; onPress(); hd.i = setInterval(onPress, repeat.every); }, repeat.delay); } : undefined}
        onPressEnd={repeat ? () => stopHold(repeat.key) : undefined}
        width={w} height={h} cornerRadius={round ?? 12} background={back ?? "secondary"} backgroundOpacity={back ? 1 : 0.15}>
        <VStack align="center" width={w} height={h}>
          <Spacer />
          {ic ? <Icon name={ic} size={Math.round(22 * Math.min(1.2, scale))} color={fg} /> : <Text weight="semibold" size={15} color={fg}>{fallbackText ?? label}</Text>}
          <Spacer />
        </VStack>
      </Pressable>
    );
  };
  const key = (k: string, icon: string, extra: { onPress?: () => void; onLongPress?: () => void; w?: number; tint?: string; h?: number; repeat?: { key: string; delay: number; every: number } } = {}) =>
    Btn({ k, icon, label: s.key[k] ?? k, onPress: extra.onPress ?? (() => button(k)), onLongPress: extra.onLongPress, w: extra.w, tint: extra.tint, h: extra.h, repeat: extra.repeat });
  const rowOf = (...items: JSX.Element[]) => <HStack spacing={gap} align="center">{items}</HStack>;

  const sources: Source[] = Array.isArray(c.sources) ? c.sources.filter(isObj) as Source[] : DEFAULT_SOURCES;
  const sourceList = Array.isArray(tv.attributes.source_list) ? (tv.attributes.source_list as unknown[]).map(String) : [];
  const currentSource = typeof tv.attributes.source === "string" ? tv.attributes.source : "";
  const soundOut = typeof tv.attributes.sound_output === "string" ? tv.attributes.sound_output : "";
  const showColors = !!c.color_buttons && c.color_buttons !== "disable";
  const muted = tv.attributes.is_volume_muted === true;
  const chans = (Array.isArray(c.channels) ? c.channels : []).filter(isObj);
  const entityName = typeof tv.attributes.friendly_name === "string" ? tv.attributes.friendly_name : id;
  const hasTitle = c.name !== undefined && c.name !== "" && !(Array.isArray(c.name) && c.name.length === 0);

  const mainView = view === "keypad" ? (
    <VStack spacing={gap} align="center">
      {[["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"]].map((r) => rowOf(...r.map((k) => Btn({ k, label: k, fallbackText: k, onPress: () => button(k) }))))}
      {rowOf(<Spacer key="a" minLength={col} />, Btn({ k: "0", label: "0", fallbackText: "0", onPress: () => button("0") }), <Spacer key="b" minLength={col} />)}
    </VStack>
  ) : view === "inputs" ? (
    <VStack spacing={gap} align="leading" width={W - 2 * pad}>
      <HStack spacing={gap} align="center"><Text weight="bold" color={text}>{s.source}</Text><Spacer />{Btn({ label: s.back, icon: "mdi:undo-variant", w: 48, onPress: () => setView("remote") })}</HStack>
      <ScrollView maxHeight={260} spacing={gap}>
        {sourceList.map((src) => (
          <Pressable key={src} accessibilityLabel={src} disabled={dead} height={44} cornerRadius={10} background={currentSource === src ? "accent" : "secondary"} backgroundOpacity={currentSource === src ? 0.35 : 0.15}
            onPress={() => { send("media_player", "select_source", { source: src }, [id]); setView("remote"); }}>
            <HStack align="center" height={44} padding={10}><Text color={text} lineLimit={1}>{src}</Text><Spacer /></HStack>
          </Pressable>
        ))}
      </ScrollView>
    </VStack>
  ) : view === "sound" ? (
    <VStack spacing={gap} align="leading" width={W - 2 * pad}>
      <HStack spacing={gap} align="center"><Text weight="bold" color={text}>{s.sound}</Text><Spacer />{Btn({ label: s.back, icon: "mdi:undo-variant", w: 48, onPress: () => setView("remote") })}</HStack>
      {[SOUND_OUTPUTS.slice(0, 4), SOUND_OUTPUTS.slice(4)].map((row, ri) => (
        <HStack key={ri} spacing={gap} align="top">
          {row.map((o) => (
            <Pressable key={o.id} accessibilityLabel={s.soundLabels[o.id]} disabled={dead} width={Math.floor((W - 2 * pad - 3 * gap) / 4)} height={58} cornerRadius={10}
              background={soundOut === o.id ? "accent" : "secondary"} backgroundOpacity={soundOut === o.id ? 0.35 : 0.15}
              onPress={() => { send("webostv", "select_sound_output", { sound_output: o.id }, [id]); setView("remote"); }}>
              <VStack spacing={2} align="center" height={58}><Spacer /><Icon name={o.icon} size={20} color={text} /><Text size={9} color={text} lineLimit={1}>{s.soundLabels[o.id]}</Text><Spacer /></VStack>
            </Pressable>
          ))}
        </HStack>
      ))}
    </VStack>
  ) : (
    <VStack spacing={gap} align="center">
      {rowOf(
        Btn({ label: s.sound, icon: "mdi:speaker", onPress: () => setView("sound") }),
        key("UP", "mdi:chevron-up"),
        Btn({ label: s.inputs, icon: "mdi:import", onPress: () => setView("inputs") }),
      )}
      {rowOf(key("LEFT", "mdi:chevron-left"), Btn({ k: "ENTER", label: s.key.ENTER!, fallbackText: "OK", icon: undefined, onPress: () => button("ENTER"), round: 24, tint: text }), key("RIGHT", "mdi:chevron-right"))}
      {rowOf(key("BACK", "mdi:undo-variant"), key("DOWN", "mdi:chevron-down"), Btn({ k: "EXIT", label: s.key.EXIT!, fallbackText: "EXIT", onPress: () => button("EXIT") }))}
    </VStack>
  );

  return (
    <VStack align="center" fillWidth>
      <VStack spacing={gap} align="center" width={W} padding={pad} cornerRadius={24} background={bg} backgroundOpacity={1} borderColor={frame} borderWidth={border}>
        {hasTitle ? (typeof c.name === "string"
          ? <Text weight="semibold" color={titleColor} lineLimit={1}>{c.name}</Text>
          : <ComposedTitle c={c} entityName={entityName} color={titleColor} />) : null}
        {rowOf(
          Btn({ label: s.channels, icon: "mdi:format-list-numbered", onPress: () => setChannels(true) }),
          Btn({ k: "POWER", label: s.key.POWER!, icon: "mdi:power", onPress: power, tint: off ? text : "#ff3b30" }),
          Btn({ label: s.keypad, fallbackText: "123", onPress: () => setView(view === "keypad" ? "remote" : "keypad") }),
        )}
        {mainView}
        {view === "remote" || view === "keypad" ? (
          <>
            <HStack spacing={gap} align="center">
              {sources.map((src, i) => {
                const name = String(src.name ?? "");
                const logo = typeof src.icon === "string" ? LOGO_ICONS[src.icon] : undefined;
                const icon = logo ?? (typeof src.icon === "string" && src.icon !== "" ? src.icon : "mdi:application");
                const w = Math.max(40, Math.floor((W - 2 * pad - (sources.length - 1) * gap) / Math.max(1, sources.length)));
                return (
                  <Pressable key={i} accessibilityLabel={name || String(i)} disabled={dead} width={w} height={54} cornerRadius={12} background={btnBg ?? "secondary"} backgroundOpacity={btnBg ? 1 : 0.15}
                    onPress={() => send("media_player", "select_source", { source: name }, [id])}>
                    <VStack spacing={2} align="center" width={w} height={54}><Spacer /><Icon name={icon} size={22} color={text} /><Text size={9} color={text}>{name.length > 9 ? `${name.slice(0, 8)}…` : name}</Text><Spacer /></VStack>
                  </Pressable>
                );
              })}
            </HStack>
            {showColors ? rowOf(...(["RED", "GREEN", "YELLOW", "BLUE"] as const).map((k, i) => Btn({ k, label: s.key[k]!, fill: ["#ff3b30", "#34c759", "#ffcc00", "#007aff"][i], tint: "#ffffff", w: Math.floor((W - 2 * pad - 3 * gap) / 4), h: 40, onPress: () => button(k), icon: override(c, k).icon, fallbackText: " " }))) : null}
            <HStack spacing={gap} align="top">
              <VStack spacing={gap} align="center">
                {key("VOLUME_UP", "mdi:plus", { onPress: () => run("VOLUME_UP", "media_player", "volume_up", {}, vol.id), repeat: { key: "up", delay: 500, every: vol.id === c.ampli_entity ? 250 : 150 } })}
                <VStack align="center" width={col} height={rowH}><Spacer /><Text weight="semibold" size={16} color={text} monospacedDigit>{Number.isFinite(vol.level) ? `${vol.level}` : "–"}</Text><Spacer /></VStack>
                {key("VOLUME_DOWN", "mdi:minus", { onPress: () => run("VOLUME_DOWN", "media_player", "volume_down", {}, vol.id), repeat: { key: "down", delay: 400, every: vol.id === c.ampli_entity ? 250 : 150 } })}
              </VStack>
              <VStack spacing={gap} align="center">
                {key("HOME", "mdi:home", { onLongPress: () => button("MENU") })}
                {key("MUTE", muted ? "mdi:volume-off" : "mdi:volume-high", { tint: muted ? "#ff3b30" : undefined })}
                {key("INFO", "mdi:information-variant")}
              </VStack>
              <VStack spacing={gap} align="center">
                {key("CHANNELUP", "mdi:chevron-up")}
                <VStack align="center" width={col} height={rowH}><Spacer /><Text weight="semibold" size={16} color={text}>CH</Text><Spacer /></VStack>
                {key("CHANNELDOWN", "mdi:chevron-down")}
              </VStack>
            </HStack>
            <VStack spacing={gap} align="center">
              {rowOf(...(["PLAY", "PAUSE", "STOP"] as const).map((k) => key(k, { PLAY: "mdi:play", PAUSE: "mdi:pause", STOP: "mdi:stop" }[k], { onPress: () => command(k) })))}
              {rowOf(...(["REWIND", "RECORD", "FAST_FOWARD"] as const).map((k) => key(k, { REWIND: "mdi:rewind", RECORD: "mdi:record", FAST_FOWARD: "mdi:fast-forward" }[k], { onPress: () => command(k), tint: k === "RECORD" ? "#ff3b30" : undefined })))}
            </VStack>
          </>
        ) : null}
        {dead ? <Text size={12} color="warning">{s.unavailable}</Text> : null}
        {failed ? <Text size={12} color="error">{s.failed}</Text> : null}
      </VStack>
      <Modal presented={channels} title={s.channels} onDismiss={() => setChannels(false)}>
        {chans.length === 0 ? <Text>{s.noChannels}</Text> : (
          <ScrollView maxHeight={420} spacing={8}>
            {chans.map((ch, i) => {
              const num = String(ch.number ?? "");
              const img = localImage(ch.image);
              return (
                <Pressable key={i} accessibilityLabel={num} height={64} cornerRadius={10} background="secondary" backgroundOpacity={0.15}
                  onPress={() => { send("media_player", "play_media", { media_content_type: "channel", media_content_id: num }, [id]); setChannels(false); }}>
                  <HStack spacing={12} align="center" height={64} padding={8}>
                    {img ? <Image path={img} contentMode="fit" width={64} height={48} accessibilityLabel={num} /> : <Icon name="mdi:television-classic" size={28} color="secondary" width={64} />}
                    <Text weight="semibold">{num}</Text>
                    <Spacer />
                  </HStack>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </Modal>
    </VStack>
  );
}
