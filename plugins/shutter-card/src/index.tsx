import { useState } from "react";
import type { ReactNode } from "react";
import { HStack, Icon, Pressable, Slider, Spacer, Text, VStack, ZStack, useConfig, useEntity, useLocale, useService } from "@homatic/sdk";

type Cfg = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const isObj = (v: unknown): v is Cfg => typeof v === "object" && v !== null && !Array.isArray(v);
const pct = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(0, Math.min(100, Number(v))) : d);

interface Strings { open: string; closed: string; opening: string; closing: string; up: string; down: string; stop: string; partial: string; tiltOpen: string; tiltClose: string; notFound: (id: string) => string; failed: string; noEntities: string }
const en: Strings = { open: "Open", closed: "Closed", opening: "Opening", closing: "Closing", up: "Open", down: "Close", stop: "Stop", partial: "Partially closed", tiltOpen: "Tilt open", tiltClose: "Tilt close", notFound: (id) => `Not found: ${id}`, failed: "The shutter did not accept the command.", noEntities: "Set entities (covers)." };
const hu: Strings = { open: "Nyitva", closed: "Zárva", opening: "Nyílik", closing: "Zárul", up: "Nyitás", down: "Zárás", stop: "Megállítás", partial: "Részben zárva", tiltOpen: "Lamella nyit", tiltClose: "Lamella zár", notFound: (id) => `Nem található: ${id}`, failed: "A redőny nem fogadta el a parancsot.", noEntities: "Add meg az entities (redőnyök) beállítást." };

function Shutter({ item, s, call, onFail }: { item: Cfg; s: Strings; call: ReturnType<typeof useService>; onFail: () => void }) {
  const id = String(item.entity);
  const e = useEntity(id);
  const [drag, setDrag] = useState<number | null>(null);
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const invert = item.invert_percentage === true;
  const offset = pct(item.offset_closed_percentage, 0);
  const partial = pct(item.partial_close_percentage, 0);
  const width = Math.max(60, Math.min(240, Number(item.shutter_width_px) || 153));
  const raw = Number(e.attributes.current_position);
  const hasPos = Number.isFinite(raw);
  let open = hasPos ? (invert ? 100 - raw : raw) : e.state === "open" ? 100 : 0;
  if (open <= offset) open = 0;
  const shownOpen = drag ?? open;
  const moving = e.state === "opening" || e.state === "closing";
  const unavailable = e.state === "unavailable";
  const atTop = open >= 100 || (!hasPos && e.state === "open");
  const atBottom = open <= 0 && (hasPos || e.state === "closed");
  const name = str(item.name) ?? String(e.attributes.friendly_name ?? id);
  const label = e.state === "opening" ? s.opening : e.state === "closing" ? s.closing
    : item.always_percentage === true && hasPos ? `${Math.round(open)}%` : atTop ? s.open : atBottom ? s.closed : `${Math.round(open)}%`;

  const send = (service: string, data: Record<string, number> = {}) => call("cover", service, data, { entity_id: id }).catch(onFail);
  const setOpen = (v: number) => void send("set_cover_position", { position: Math.round(invert ? 100 - v : v) });
  const endBtns = item.disable_end_buttons === true;

  const btn = (key: string, icon: string, labelText: string, onPress: () => void, disabled = false) => (
    <Pressable key={key} accessibilityLabel={labelText} disabled={disabled || unavailable} onPress={onPress}>
      <VStack width={44} height={44} align="center" cornerRadius={22} background="secondary" backgroundOpacity={0.14}>
        <Spacer /><Icon name={icon} size={22} color={disabled || unavailable ? "off" : "primary"} /><Spacer />
      </VStack>
    </Pressable>
  );
  const buttons: ReactNode[] = [
    btn("up", "mdi:arrow-up", s.up, () => void send("open_cover"), endBtns && atTop),
    btn("stop", "mdi:stop", s.stop, () => void send("stop_cover")),
    btn("down", "mdi:arrow-down", s.down, () => void send("close_cover"), endBtns && atBottom),
  ];
  if (partial > 0) buttons.push(btn("partial", "mdi:blinds-horizontal", `${s.partial} ${partial}%`, () => setOpen(100 - partial)));
  if (item.can_tilt === true) buttons.push(btn("tilt-open", "mdi:rotate-left", s.tiltOpen, () => void send("open_cover_tilt")), btn("tilt-close", "mdi:rotate-right", s.tiltClose, () => void send("close_cover_tilt")));

  const window = (
    <ZStack align="center" width={width + 12} height={150} cornerRadius={8} background="secondary" backgroundOpacity={0.3} padding={6}>
      <Slider orientation="vertical" thumb={false} thickness={width} cornerRadius={4} height={138} value={shownOpen} min={0} max={100} step={1} color="#9ad4f5" disabled={unavailable}
        accessibilityLabel={name} onChange={({ value }) => setDrag(value)} onEnd={({ value }) => { setDrag(null); setOpen(value); }} />
    </ZStack>
  );
  const header = (pos: "top" | "bottom") => ((str(item.title_position) === "bottom" ? "bottom" : "top") === pos ? (
    <VStack key={`h${pos}`} spacing={1} align="center">
      <Text weight="semibold" lineLimit={2}>{name}</Text>
      <Text style="caption" color={moving ? "accent" : "secondary"}>{unavailable ? "—" : label}</Text>
    </VStack>
  ) : null);
  const bp = str(item.buttons_position);
  const horizontal = bp === "top" || bp === "bottom";
  const col = <VStack spacing={8} align="center">{buttons}</VStack>;
  const row = <HStack spacing={8} align="center">{buttons}</HStack>;
  const body = bp === "right" ? <HStack spacing={12} align="center">{window}{col}</HStack>
    : bp === "top" ? <VStack spacing={8} align="center">{row}{window}</VStack>
    : bp === "bottom" ? <VStack spacing={8} align="center">{window}{row}</VStack>
    : <HStack spacing={12} align="center">{col}{window}</HStack>;
  void horizontal;
  return <VStack spacing={8} align="center" fillWidth>{header("top")}{body}{header("bottom")}</VStack>;
}

export default function ShutterCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const s = language.toLowerCase().startsWith("hu") ? hu : en;
  const call = useService();
  const [failed, setFailed] = useState(false);
  const items = (Array.isArray(cfg.entities) ? cfg.entities : [])
    .map((x) => (typeof x === "string" ? { entity: x } : isObj(x) && str(x.entity) ? x : undefined))
    .filter((x): x is Cfg => !!x);
  const single = str(cfg.entity) && items.length === 0 ? [{ entity: cfg.entity } as Cfg] : items;
  if (single.length === 0) return <Text color="error">{s.noEntities}</Text>;
  return (
    <VStack spacing={16} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline" lineLimit={1}>{String(cfg.title)}</Text> : null}
      {single.map((it) => <Shutter key={String(it.entity)} item={it} s={s} call={call} onFail={() => setFailed(true)} />)}
      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}
    </VStack>
  );
}
