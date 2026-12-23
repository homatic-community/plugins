import { Button, HStack, Icon, Image, Modal, Pressable, ScrollView, Spacer, Swipe, Text, VStack, ZStack, entityIcon, stateActive, useAction, useConfig, useEntities, useLayout, useLocale, useRequest, useService } from "@homatic/sdk";
import type { ColorValue, HassEntity, JSONValue } from "@homatic/sdk";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import {
  PTZ_DIRS, at, bool, clamp, conditionsMet, defaultView, elementPosition, eventScore, eventTitle, eventsMediaType, eventsQuery, isEvent, isMenuElement,
  isObj, isStateMenuElement, mediaHeight, menuButtons, menuPosition, menuStyle, num, parseCameras, ptzActions, ptzMode, ptzPresets, str, thumbnailsMode,
  type Camera, type FrigateEvent, type MenuButton, type Obj, type PtzDir, type View,
} from "./model.ts";
import { strings } from "./strings.ts";

const PROFILE = "frigate";
const SHADE: ColorValue = "#000000";
const WHITE: ColorValue = "#ffffff";
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 23, 14:05" / "dec. 23. 14:05" from Frigate's epoch seconds. */
export function eventTime(t: number, language: string, uses24h: boolean): string {
  const d = new Date(t * 1000);
  const h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
  const clock = uses24h ? `${String(h).padStart(2, "0")}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
  return language.toLowerCase().startsWith("hu")
    ? `${MONTHS_EN[d.getMonth()]!.toLowerCase()}. ${d.getDate()}. ${clock}`
    : `${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${clock}`;
}

/** A fire-dom-event / custom action addressed to the card (`advanced_camera_card_action`, or the old `frigate_card_action`). */
const cardAction = (a: unknown): Obj | undefined => {
  if (!isObj(a)) return undefined;
  const name = str(a.advanced_camera_card_action) ?? str(a.frigate_card_action);
  return name && (a.action === "fire-dom-event" || a.action === "custom:advanced-camera-card-action" || a.action === "custom:frigate-card-action") ? { ...a, name } : undefined;
};

export default function AdvancedCameraCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const locale = useLocale();
  const s = strings(locale.language);
  const { width: W, viewportWidth } = useLayout();
  const run = useAction();
  const call = useService();
  const all = useEntities();
  const byId = useMemo(() => new Map(all.map((e) => [e.entity_id, e])), [all]);
  const entity = (id: string | undefined): HassEntity | undefined => (id ? byId.get(id) : undefined);
  const cameras = useMemo(() => parseCameras(cfg, entity).filter((c) => !c.hidden), [cfg, byId]); // eslint-disable-line react-hooks/exhaustive-deps

  const [camIndex, setCamIndex] = useState(0);
  const [view, setView] = useState<View>(() => defaultView(cfg, !!cameras[0]?.frigate));
  const [viewerKind, setViewerKind] = useState<"clips" | "snapshots">("clips");
  const [viewerIndex, setViewerIndex] = useState(0);
  const [backTo, setBackTo] = useState<View>("live");
  const [grid, setGrid] = useState(str(at(cfg, "live", "display", "mode")) === "grid");
  const [menuOpen, setMenuOpen] = useState(false);
  const [ptzToggle, setPtzToggle] = useState<boolean | undefined>(undefined);
  const [sheet, setSheet] = useState<"cameras" | "expand" | null>(null);
  const [failed, setFailed] = useState(false);
  const [retain, setRetain] = useState<Record<string, JSONValue> | null>(null);

  const cam: Camera | undefined = cameras[clamp(camIndex, 0, Math.max(0, cameras.length - 1))];
  const fail = () => setFailed(true);
  useEffect(() => { setFailed(false); }, [camIndex, view]);

  // Frigate events of the current camera for the gallery, the viewer and the live thumbnail strip.
  const liveThumbs = thumbnailsMode(cfg, ["live"]);
  const evKind = view === "clips" || view === "snapshots" ? view : view === "viewer" ? viewerKind : eventsMediaType(cfg);
  const wantEvents = view === "clips" || view === "snapshots" || view === "viewer" || (view === "live" && !grid && liveThumbs !== "none");
  const limit = clamp(num(at(cfg, "media_gallery", "controls", "thumbnails", "limit")) ?? 50, 1, 100);
  const events = useRequest<JSONValue>(PROFILE, wantEvents ? eventsQuery(cam, evKind, limit) : null);
  const list: FrigateEvent[] = Array.isArray(events.data) ? (events.data as unknown[]).filter(isEvent) : [];

  // Favourites: frigate/event/retain, then the list again.
  const retained = useRequest<JSONValue>(PROFILE, retain);
  useEffect(() => { if (retain && !retained.loading) { if (retained.error) fail(); events.refresh(); } }, [retained.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // PTZ: config actions, else Frigate's where frigate/ptz/info reports pan/tilt or zoom (with its presets).
  const ptzInfo = useRequest<JSONValue>(PROFILE, view === "live" && !grid && cam?.frigate ? { type: "frigate/ptz/info", instance_id: cam.frigate.instance, camera: cam.frigate.name } : null);
  const listOf = (k: string) => (isObj(ptzInfo.data) && Array.isArray(ptzInfo.data[k]) ? (ptzInfo.data[k] as unknown[]).map(str).filter((x): x is string => !!x) : []);
  const features = listOf("features");
  const ptzOf = (dir: PtzDir) => (cam ? ptzActions(cam, dir, features) : undefined);
  const ptzAvail = PTZ_DIRS.some((d) => ptzOf(d));
  // `live.controls.ptz.mode`: on/auto show the pad for PTZ cameras, off hides it; the ptz_controls button flips it.
  const ptzVisible = ptzAvail && view === "live" && !grid && (ptzToggle ?? ptzMode(cfg) !== "off");
  const frigatePresets = ptzVisible && features.length ? listOf("presets") : [];

  // Triggers: a camera whose trigger entity turns on is selected (view.triggers.actions.trigger: live / default).
  const triggered = cameras.map((c) => c.triggers.some((id) => entity(id)?.state === "on"));
  const trigKey = triggered.map((t) => (t ? 1 : 0)).join("");
  const lastTrig = useRef(trigKey);
  useEffect(() => {
    const before = lastTrig.current;
    lastTrig.current = trigKey;
    const action = str(at(cfg, "view", "triggers", "actions", "trigger")) ?? "default";
    const untrigger = str(at(cfg, "view", "triggers", "actions", "untrigger")) ?? "none";
    const fresh = triggered.findIndex((t, i) => t && before[i] !== "1");
    if (fresh >= 0 && (action === "live" || action === "default")) {
      setCamIndex(fresh); setGrid(false);
      setView(action === "live" ? "live" : defaultView(cfg, !!cameras[fresh]?.frigate));
    } else if (fresh < 0 && before.includes("1") && !trigKey.includes("1") && untrigger === "default") {
      setView(defaultView(cfg, !!cam?.frigate));
    }
  }, [trigKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cameras.length || !cam) return <Text color="warning">{s.noCameras}</Text>;

  const H = mediaHeight(cfg, W);
  const fit = str(at(cfg, "dimensions", "layout", "fit")) === "contain" ? "fit" : "fill";
  const radius = 12;
  const showTrigger = bool(at(cfg, "view", "triggers", "show_trigger_status"), false) && triggered[camIndex];
  const state = (id: string) => entity(id)?.state;
  const ctxView: View = view === "viewer" ? (viewerKind === "clips" ? "clips" : "snapshots") : view;

  const selectCamera = (i: number) => { setCamIndex(((i % cameras.length) + cameras.length) % cameras.length); setViewerIndex(0); };
  const openViewer = (kind: "clips" | "snapshots", index: number, from: View) => { setViewerKind(kind); setViewerIndex(index); setBackTo(from); setView("viewer"); };
  const goDefault = () => { setGrid(str(at(cfg, "live", "display", "mode")) === "grid"); setView(defaultView(cfg, !!cam.frigate)); };

  // Card actions (menu elements, fire-dom-event) and Lovelace actions.
  const act = (a: unknown, entityId?: string) => {
    const own = cardAction(a);
    if (own) {
      switch (own.name) {
        case "default": goDefault(); break;
        case "live": case "clips": case "snapshots": case "image":
          if ((own.name === "clips" || own.name === "snapshots") && !cam.frigate) break;
          setGrid(false); setView(own.name as View); break;
        case "clip": case "snapshot": if (cam.frigate) openViewer(own.name === "clip" ? "clips" : "snapshots", 0, view); break;
        case "camera_select": {
          const i = cameras.findIndex((c) => c.key === str(own.camera) || c.entity === str(own.camera));
          if (i >= 0) { selectCamera(i); setGrid(false); }
          break;
        }
        case "menu_toggle": setMenuOpen(!menuOpen); break;
        case "fullscreen": case "expand": setSheet("expand"); break;
        case "display_mode_select": setGrid(str(own.display_mode) === "grid"); break;
        case "ptz_controls": setPtzToggle(own.enabled === undefined ? !ptzVisible : own.enabled === true); break;
        default: break;
      }
      return;
    }
    if (isObj(a) && str(a.action) && a.action !== "none") run(a as never, str(a.entity) ?? entityId).catch(fail);
  };

  const ptzRun = (dir: PtzDir, phase: "tap" | "start" | "stop") => {
    const p = ptzOf(dir);
    if (!p) return;
    if (p.frigate) {
      const data = phase === "stop" ? p.frigate.stop : phase === "start" ? p.frigate.start : undefined;
      if (data && cam.entity) call("frigate", "ptz", data, { entity_id: cam.entity }).catch(fail);
      return;
    }
    const a = phase === "tap" ? p.tap : phase === "start" ? p.start : p.stop;
    if (a) act(a, cam.entity);
  };

  // ----- media -----
  const cameraMedia = (c: Camera, h: number, w?: number): ReactElement => {
    const e = entity(c.entity);
    if (!c.entity || !e || e.state === "unavailable") {
      return (
        <VStack key={`m-${c.key}`} fillWidth={w === undefined} width={w} height={h} cornerRadius={radius} background={SHADE} backgroundOpacity={0.85} align="center" spacing={6}>
          <Spacer />
          <Icon name="mdi:video-off" size={28} color="secondary" />
          <Text size={12} color="secondary" alignment="center">{s.cameraMissing(c.entity ?? c.title)}</Text>
          <Spacer />
        </VStack>
      );
    }
    return c.snapshot
      ? <Image key={`m-${c.key}`} entity={c.entity} refreshSeconds={c.refreshSeconds} contentMode={fit} fillWidth={w === undefined} width={w} height={h} cornerRadius={radius} background={SHADE} backgroundOpacity={1} accessibilityLabel={c.title} />
      : <Image key={`m-${c.key}`} entity={c.entity} live contentMode={fit} fillWidth={w === undefined} width={w} height={h} cornerRadius={radius} background={SHADE} backgroundOpacity={1} accessibilityLabel={`${c.title}, ${s.live}`} />;
  };

  const roundIcon = (icon: string, label: string, onPress: () => void, size = 22, color: ColorValue = WHITE, extra: { onPressStart?: () => void; onPressEnd?: () => void; onLongPress?: () => void; onDoubleTap?: () => void } = {}) => (
    <Pressable key={label} onPress={onPress} {...extra} accessibilityLabel={label}>
      <Icon name={icon} size={size} color={color} padding={6} background={SHADE} backgroundOpacity={0.45} cornerRadius={clamp(size, 8, 24)} />
    </Pressable>
  );

  // ----- menu -----
  const mStyle = menuStyle(cfg);
  const mPos = menuPosition(cfg);
  const elements = Array.isArray(cfg.elements) ? cfg.elements.filter(isObj) : [];
  const menuEls = elements.filter((e) => isMenuElement(e) && conditionsMet(e.conditions, { view: ctxView, camera: cam.key, state }));
  const buttons = menuButtons(cfg, { cameras: cameras.length, frigate: !!cam.frigate, ptz: ptzAvail }, menuEls);
  const iconSize = clamp(Math.round((num(at(cfg, "menu", "button_size")) ?? 40) * 0.55), 14, 36);
  const buttonView = (b: MenuButton): ReactElement | null => {
    const active = (on: boolean): ColorValue => (on ? "accent" : WHITE);
    switch (b.id) {
      case "frigate": return roundIcon(b.icon, s.button.frigate, () => (mStyle === "hidden" ? setMenuOpen(!menuOpen) : goDefault()), iconSize);
      case "cameras": return roundIcon(b.icon, s.button.cameras, () => setSheet("cameras"), iconSize);
      case "display_mode": return roundIcon(grid ? "mdi:grid-off" : b.icon, s.button.display_mode, () => { setGrid(!grid); setView("live"); }, iconSize, active(grid));
      case "live": case "clips": case "snapshots": case "image": {
        const id = b.id;
        return roundIcon(b.icon, s.button[id], () => { setView(id); if (id !== "live") setGrid(false); }, iconSize, active(ctxView === id && view !== "viewer"));
      }
      case "ptz_controls": return roundIcon(b.icon, s.button.ptz_controls, () => setPtzToggle(!ptzVisible), iconSize, active(ptzVisible));
      case "ptz_home": return ptzOf("home") ? roundIcon(b.icon, s.button.ptz_home, () => ptzRun("home", "tap"), iconSize) : null;
      case "fullscreen": case "expand": return roundIcon(b.icon, s.button[b.id], () => setSheet("expand"), iconSize);
      default: {
        const e = b.element!;
        const ent = str(e.entity);
        const on = ent && entity(ent) ? stateActive(entity(ent)!) : false;
        const icon = str(e.icon) ?? (ent && entity(ent) ? entityIcon(entity(ent)!) : b.icon);
        const tap = e.tap_action ?? (isStateMenuElement(e) ? { action: "toggle" } : undefined);
        return roundIcon(icon, str(e.title) ?? ent ?? icon, () => act(tap, ent), iconSize, isStateMenuElement(e) && bool(e.state_color, true) && on ? "on" : WHITE,
          { onLongPress: e.hold_action ? () => act(e.hold_action, ent) : undefined, onDoubleTap: e.double_tap_action ? () => act(e.double_tap_action, ent) : undefined });
      }
    }
  };
  const shown = mStyle === "none" ? [] : mStyle === "hidden" && !menuOpen ? buttons.filter((b) => b.id === "frigate") : buttons;
  const menuItems = shown.map(buttonView).filter((x): x is ReactElement => !!x);
  const vertical = mPos === "left" || mPos === "right";
  const alignEnd = str(at(cfg, "menu", "alignment")) === (vertical ? "bottom" : "right");
  // A menu longer than the card scrolls.
  const fits = menuItems.length * (iconSize + 16) <= (vertical ? mediaHeight(cfg, W) : W) - 12;
  const menuBar = !menuItems.length ? null : !fits ? (
    vertical
      ? <VStack padding={6}><ScrollView axis="vertical" spacing={4} maxHeight={mediaHeight(cfg, W) - 12}>{menuItems}</ScrollView></VStack>
      : <HStack padding={6} fillWidth><ScrollView axis="horizontal" spacing={4}>{menuItems}</ScrollView></HStack>
  ) : (
    vertical
      ? <VStack spacing={4} padding={6}>{alignEnd ? <Spacer /> : null}{menuItems}{alignEnd ? null : <Spacer />}</VStack>
      : <HStack spacing={4} padding={6} fillWidth>{alignEnd ? <Spacer /> : null}{menuItems}{alignEnd ? null : <Spacer />}</HStack>
  );

  // ----- overlays -----
  const layer = (children: ReactNode, key: string, h = H) => <VStack key={key} fillWidth height={h} align="leading">{children}</VStack>;
  const corner = (pos: string, node: ReactElement, key: string, h = H) => {
    const top = pos.startsWith("top"), right = pos.endsWith("right");
    return layer(<>{top ? null : <Spacer />}<HStack fillWidth padding={8}>{right ? <Spacer /> : null}{node}{right ? null : <Spacer />}</HStack>{top ? <Spacer /> : null}</>, key, h);
  };
  const chevrons = (onPrev: (() => void) | undefined, onNext: (() => void) | undefined, key: string, h = H, shift = 0) => layer(
    <><Spacer /><HStack fillWidth padding={4} offsetY={shift || undefined}>
      {onPrev ? roundIcon("mdi:chevron-left", s.previous, onPrev, 26) : null}
      <Spacer />
      {onNext ? roundIcon("mdi:chevron-right", s.next, onNext, 26) : null}
    </HStack><Spacer /></>, key, h);

  const ptzPad = (): ReactElement => {
    const conf = isObj(at(cfg, "live", "controls", "ptz")) ? (at(cfg, "live", "controls", "ptz") as Obj) : {};
    const btn = (dir: PtzDir, icon: string) => {
      const p = ptzOf(dir);
      if (!p) return <VStack key={dir} width={28} height={28} />;
      const continuous = !!p.frigate || !!p.start;
      return roundIcon(icon, s.ptz[dir]!, () => (continuous ? undefined : ptzRun(dir, "tap")), 16, WHITE,
        continuous ? { onPressStart: () => ptzRun(dir, "start"), onPressEnd: () => ptzRun(dir, "stop") } : {});
    };
    const panTilt = !bool(conf.hide_pan_tilt, false), zoom = !bool(conf.hide_zoom, false), home = !bool(conf.hide_home, false) && !!ptzOf("home");
    const horizontal = str(conf.orientation) !== "vertical";
    const pad = panTilt ? (
      <VStack key="pt" spacing={2} align="center">
        {btn("up", "mdi:chevron-up")}
        <HStack spacing={2}>{btn("left", "mdi:chevron-left")}{home ? btn("home", "mdi:home") : <VStack width={28} height={28} />}{btn("right", "mdi:chevron-right")}</HStack>
        {btn("down", "mdi:chevron-down")}
      </VStack>
    ) : home ? btn("home", "mdi:home") : null;
    const z = zoom && (ptzOf("zoom_in") || ptzOf("zoom_out"))
      ? <VStack key="z" spacing={2}>{btn("zoom_in", "mdi:plus")}{btn("zoom_out", "mdi:minus")}</VStack> : null;
    return horizontal ? <HStack spacing={6} align="center">{pad}{z}</HStack> : <VStack spacing={6} align="center">{pad}{z}</VStack>;
  };

  const pictureElements = (h: number): ReactElement[] => elements
    .filter((e) => !isMenuElement(e))
    .flatMap((e, i) => renderElement(e, `el-${i}`, h));
  function renderElement(e: Obj, key: string, h: number): ReactElement[] {
    const type = String(e.type ?? "");
    if (type === "conditional" || type.endsWith("-conditional")) {
      if (!conditionsMet(e.conditions, { view: ctxView, camera: cam!.key, state })) return [];
      return (Array.isArray(e.elements) ? e.elements.filter(isObj) : []).flatMap((c, j) => renderElement(c, `${key}-${j}`, h));
    }
    const ent = str(e.entity);
    const en = entity(ent);
    let node: ReactElement | null = null;
    const label = str(e.title) ?? (en ? String(en.attributes.friendly_name ?? ent) : str(e.icon) ?? type);
    const tap = e.tap_action ?? (ent ? { action: "more-info" } : undefined);
    const hold = e.hold_action;
    switch (type) {
      case "state-icon": case "icon":
        node = <Icon name={str(e.icon) ?? (en ? entityIcon(en) : "mdi:help-circle")} size={24} color={type === "state-icon" && en && stateActive(en) ? "on" : WHITE} />;
        break;
      case "state-label": case "state-badge": {
        const unit = en ? String(en.attributes.unit_of_measurement ?? "") : "";
        const text = en ? `${str(e.prefix) ?? ""}${str(e.attribute) ? String(en.attributes[String(e.attribute)] ?? "") : en.state}${unit && !e.attribute ? ` ${unit}` : ""}${str(e.suffix) ?? ""}` : "";
        node = <Text size={13} weight="semibold" color={WHITE} padding={4} background={SHADE} backgroundOpacity={0.45} cornerRadius={6}>{text}</Text>;
        break;
      }
      case "service-button":
        node = <Text size={13} weight="semibold" color={WHITE} padding={6} background={SHADE} backgroundOpacity={0.45} cornerRadius={8}>{str(e.title) ?? String(e.service ?? "")}</Text>;
        break;
      default: return [];
    }
    const pos = elementPosition(e);
    const onPress = type === "service-button"
      ? () => act({ action: "perform-action", perform_action: e.service, data: isObj(e.service_data) ? e.service_data : isObj(e.data) ? e.data : {} })
      : () => act(tap, ent);
    return [
      <VStack key={key} offsetX={clamp(pos.x * W - 18, 0, W - 36)} offsetY={clamp(pos.y * h - 14, 0, h - 28)}>
        <Pressable onPress={onPress} onLongPress={hold ? () => act(hold, ent) : undefined} accessibilityLabel={label}>{node}</Pressable>
      </VStack>,
    ];
  }

  // ----- views -----
  const titleMode = str(at(cfg, "live", "controls", "title", "mode")) ?? "popup-bottom-right";
  const titleTag = (text: string) => <Text size={12} weight="semibold" color={WHITE} padding={4} background={SHADE} backgroundOpacity={0.5} cornerRadius={6} lineLimit={1}>{text}</Text>;
  const nextPrev = str(at(cfg, "live", "controls", "next_previous", "style")) ?? "chevrons";
  const overlayMenu = mStyle === "hidden" || mStyle === "overlay";
  const menuLayer = (h: number) => (overlayMenu && menuBar
    ? (vertical
      ? layer(<HStack fillWidth height={h}>{mPos === "right" ? <Spacer /> : null}{menuBar}{mPos === "right" ? null : <Spacer />}</HStack>, "menu", h)
      : layer(<>{mPos === "bottom" ? <Spacer /> : null}{menuBar}{mPos === "bottom" ? null : <Spacer />}</>, "menu", h))
    : null);

  const thumbSize = clamp(num(at(cfg, "live", "controls", "thumbnails", "size")) ?? 100, 75, 175);
  const thumb = (e: FrigateEvent, i: number, w: number, from: View, kind: "clips" | "snapshots") => (
    <Pressable key={e.id} onPress={() => openViewer(kind, i, from)} accessibilityLabel={`${eventTitle(e)}, ${eventTime(e.start_time, locale.language, locale.uses24h)}`}>
      <VStack spacing={2} align="leading" width={w}>
        <ZStack align="topTrailing">
          <Image frigateEvent={`${cam.frigate!.instance}/${e.id}`} frigateMedia="thumbnail" contentMode="fill" width={w} height={Math.round(w * 0.75)} cornerRadius={8} background={SHADE} backgroundOpacity={0.85} />
          {e.retain_indefinitely ? <Icon name="mdi:star" size={14} color="warning" padding={4} /> : null}
          {e.has_clip ? <VStack width={w} height={Math.round(w * 0.75)} align="leading"><Spacer /><Icon name="mdi:play-circle" size={16} color={WHITE} padding={4} /></VStack> : null}
        </ZStack>
        <Text size={11} weight="semibold" lineLimit={1}>{eventTitle(e)}</Text>
        <Text size={10} color="secondary" lineLimit={1}>{eventTime(e.start_time, locale.language, locale.uses24h)}</Text>
      </VStack>
    </Pressable>
  );
  const status = (text: string, color: ColorValue = "secondary") => (
    <VStack fillWidth height={Math.min(H, 160)} align="center"><Spacer /><Text size={13} color={color} alignment="center">{text}</Text><Spacer /></VStack>
  );
  const eventsStatus = (): ReactElement | null => {
    if (!cam.frigate) return status(s.noFrigate, "warning");
    if (events.error) return status(s.eventsFailed, "warning");
    if (events.loading && !list.length) return status(s.loading);
    if (!list.length) return status(s.noEvents);
    return null;
  };

  let body: ReactElement;
  if (view === "live" && grid && cameras.length > 1) {
    const cols = clamp(num(at(cfg, "live", "display", "grid_columns")) ?? (W >= 600 ? 3 : 2), 1, Math.min(4, cameras.length));
    const gap = 4;
    const cw = Math.floor((W - gap * (cols - 1)) / cols);
    const ch = mediaHeight(cfg, cw);
    const rows: Camera[][] = [];
    for (let i = 0; i < cameras.length; i += cols) rows.push(cameras.slice(i, i + cols));
    body = (
      <ZStack align="topLeading">
        <VStack spacing={gap} align="leading" fillWidth>
          {rows.map((r, ri) => (
            <HStack key={ri} spacing={gap} align="top">
              {r.map((c) => (
                <Pressable key={c.key} onPress={() => { selectCamera(cameras.indexOf(c)); setGrid(false); }} accessibilityLabel={c.title}>
                  <ZStack align="bottomLeading">
                    {cameraMedia(c, ch, cw)}
                    {titleMode !== "none" ? <VStack padding={4}>{titleTag(c.title)}</VStack> : null}
                    {bool(at(cfg, "view", "triggers", "show_trigger_status"), false) && triggered[cameras.indexOf(c)] ? <VStack width={cw} height={ch} cornerRadius={radius} borderColor="error" borderWidth={3} /> : null}
                  </ZStack>
                </Pressable>
              ))}
            </HStack>
          ))}
        </VStack>
        {menuLayer(rows.length * ch + gap * (rows.length - 1))}
      </ZStack>
    );
  } else if (view === "live") {
    // The PTZ pad takes its corner (the chevrons move away from it); a bottom menu pushes the title up.
    const menuAt = overlayMenu && menuBar ? mPos : undefined;
    let ptzPos = str(at(cfg, "live", "controls", "ptz", "position")) ?? "bottom-right";
    if (menuAt === "bottom" && ptzPos.startsWith("bottom")) ptzPos = ptzPos.replace("bottom", "top");
    if (menuAt === "top" && ptzPos.startsWith("top")) ptzPos = ptzPos.replace("top", "bottom");
    let titlePos = titleMode.replace(/^popup-/, "");
    if (overlayMenu && mPos === "bottom" && titlePos.startsWith("bottom")) titlePos = titlePos.replace("bottom", "top");
    if (ptzVisible && titlePos === ptzPos) titlePos = titlePos.endsWith("right") ? titlePos.replace("right", "left") : titlePos.replace("left", "right");
    const thumbs = liveThumbs !== "none" && cam.frigate && list.length
      ? list.slice(0, 20).map((e, i) => thumb(e, i, thumbSize, "live", evKind === "snapshots" ? "snapshots" : "clips")) : [];
    const camLayers = (
      <ZStack align="topLeading">
        {cameraMedia(cam, H)}
        {titleMode !== "none" ? corner(titlePos, titleTag(cam.title), "title") : null}
        {nextPrev !== "none" && cameras.length > 1
          ? chevrons(() => selectCamera(camIndex - 1), () => selectCamera(camIndex + 1), "chev", H, ptzVisible ? (ptzPos.startsWith("bottom") ? -28 : 28) : 0) : null}
        {pictureElements(H)}
        {ptzVisible ? corner(ptzPos, ptzPad(), "ptz") : null}
        {showTrigger ? <VStack key="trig" fillWidth height={H} cornerRadius={radius} borderColor="error" borderWidth={3} /> : null}
        {menuLayer(H)}
      </ZStack>
    );
    const media = cameras.length > 1
      ? <Swipe onSwipe={({ direction }) => { if (direction === "left") selectCamera(camIndex + 1); else if (direction === "right") selectCamera(camIndex - 1); }} accessibilityLabel={cam.title}>{camLayers}</Swipe>
      : camLayers;
    const presets = ptzVisible ? [...ptzPresets(cam).map((p) => ({ name: p.name, run: () => act(p.action, cam.entity) })),
      ...frigatePresets.map((name) => ({ name, run: () => { if (cam.entity) call("frigate", "ptz", { action: "preset", argument: name }, { entity_id: cam.entity }).catch(fail); } }))] : [];
    const presetRow = presets.length ? (
      <ScrollView axis="horizontal" spacing={6}>
        {presets.slice(0, 20).map((p) => <Button key={p.name} variant="bordered" onPress={p.run} accessibilityLabel={`${s.presets}: ${p.name}`}>{p.name}</Button>)}
      </ScrollView>
    ) : null;
    const strip = thumbs.length
      ? (liveThumbs === "left" || liveThumbs === "right"
        ? <ScrollView axis="vertical" spacing={6} maxHeight={H}>{thumbs}</ScrollView>
        : <ScrollView axis="horizontal" spacing={6}>{thumbs}</ScrollView>)
      : null;
    body = liveThumbs === "left" || liveThumbs === "right"
      ? <VStack spacing={6} align="leading" fillWidth><HStack spacing={6} align="top" fillWidth>{liveThumbs === "left" ? strip : null}{media}{liveThumbs === "right" ? strip : null}</HStack>{presetRow}</VStack>
      : <VStack spacing={6} align="leading" fillWidth>{liveThumbs === "above" ? strip : null}{media}{liveThumbs === "below" ? strip : null}{presetRow}</VStack>;
  } else if (view === "clips" || view === "snapshots") {
    const size = clamp(num(at(cfg, "media_gallery", "controls", "thumbnails", "size")) ?? 100, 75, 175);
    const gap = 6;
    const cols = Math.max(2, Math.floor((W + gap) / (size + gap)));
    const tw = Math.floor((W - gap * (cols - 1)) / cols);
    const rows: FrigateEvent[][] = [];
    for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));
    const empty = eventsStatus();
    body = (
      <VStack spacing={6} align="leading" fillWidth>
        {mStyle === "none" ? null : <HStack fillWidth spacing={6}>{menuItems}<Spacer /></HStack>}
        <HStack fillWidth spacing={6}>
          <Icon name={view === "clips" ? "mdi:filmstrip" : "mdi:camera"} size={18} color="secondary" />
          <Text style="headline" lineLimit={1}>{`${cam.title} · ${s.button[view]}`}</Text>
          <Spacer />
        </HStack>
        {empty ?? (
          <ScrollView maxHeight={Math.max(H, 260)} spacing={gap}>
            {rows.map((r, ri) => <HStack key={ri} spacing={gap} align="top">{r.map((e, j) => thumb(e, ri * cols + j, tw, view, view))}</HStack>)}
          </ScrollView>
        )}
      </VStack>
    );
  } else if (view === "viewer") {
    const i = clamp(viewerIndex, 0, Math.max(0, list.length - 1));
    const e = list[i];
    const empty = eventsStatus();
    if (empty || !e) {
      body = <VStack spacing={6} fillWidth align="leading">{roundIcon("mdi:arrow-left", s.back, () => setView(backTo), 20, "primary")}{empty ?? status(s.noEvents)}</VStack>;
    } else {
      const media = viewerKind === "clips" && e.has_clip ? "clip" : e.has_snapshot ? "snapshot" : "thumbnail";
      const fav = e.retain_indefinitely === true;
      const score = eventScore(e);
      body = (
        <ZStack align="topLeading">
          <Image key={`v-${e.id}-${media}`} frigateEvent={`${cam.frigate!.instance}/${e.id}`} frigateMedia={media} contentMode="fit" fillWidth height={H} cornerRadius={radius} background={SHADE} backgroundOpacity={1}
            accessibilityLabel={`${eventTitle(e)}, ${media === "clip" ? s.clip : s.snapshot}`} />
          {chevrons(i > 0 ? () => setViewerIndex(i - 1) : undefined, i < list.length - 1 ? () => setViewerIndex(i + 1) : undefined, "vchev")}
          {layer(
            <>
              <HStack fillWidth padding={8} spacing={6}>
                {roundIcon("mdi:arrow-left", s.back, () => setView(backTo), 20)}
                <Spacer />
                {roundIcon(fav ? "mdi:star" : "mdi:star-outline", fav ? s.unfavourite : s.favourite,
                  () => setRetain({ type: "frigate/event/retain", instance_id: cam.frigate!.instance, event_id: e.id, retain: !fav }), 20, fav ? "warning" : WHITE)}
              </HStack>
              <Spacer />
              {media === "clip" ? null : (
                <HStack fillWidth padding={8}>
                  {titleTag(`${eventTitle(e)}${score !== undefined ? ` ${score}%` : ""} · ${eventTime(e.start_time, locale.language, locale.uses24h)}`)}
                  <Spacer />
                </HStack>
              )}
            </>, "vtop")}
        </ZStack>
      );
    }
  } else {
    // Image view: image.mode camera / url (only /local/ files) / screensaver.
    const mode = str(at(cfg, "image", "mode")) ?? (str(at(cfg, "image", "url")) ? "url" : "camera");
    const url = str(at(cfg, "image", "url"));
    const path = url && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(url) ? url : undefined;
    const ent = str(at(cfg, "image", "entity")) ?? (mode === "camera" ? cam.entity : undefined);
    const refresh = Math.max(5, num(at(cfg, "image", "refresh_seconds")) ?? 5);
    const img = mode === "url" && path ? <Image path={path} contentMode={fit} fillWidth height={H} cornerRadius={radius} background={SHADE} backgroundOpacity={1} />
      : mode !== "screensaver" && ent ? <Image entity={ent} refreshSeconds={refresh} contentMode={fit} fillWidth height={H} cornerRadius={radius} background={SHADE} backgroundOpacity={1} accessibilityLabel={cam.title} />
      : <VStack fillWidth height={H} cornerRadius={radius} background={SHADE} backgroundOpacity={0.9} align="center"><Spacer /><Icon name="mdi:cctv" size={48} color="secondary" /><Spacer /></VStack>;
    body = <ZStack align="topLeading">{img}{pictureElements(H)}{menuLayer(H)}</ZStack>;
  }

  const outside = mStyle === "outside" && menuBar && view !== "clips" && view !== "snapshots";
  const sheetMediaW = Math.max(200, viewportWidth - 32);
  return (
    <VStack spacing={6} align="leading" fillWidth>
      {outside && mPos !== "bottom" && !vertical ? menuBar : null}
      {outside && vertical ? <HStack spacing={4} align="top" fillWidth>{mPos === "left" ? menuBar : null}{body}{mPos === "right" ? menuBar : null}</HStack> : body}
      {outside && mPos === "bottom" ? menuBar : null}
      {failed ? <Text size={12} color="error">{s.failed}</Text> : null}
      <Modal presented={sheet === "cameras"} title={s.cameras} onDismiss={() => setSheet(null)}>
        {cameras.map((c, i) => (
          <Pressable key={c.key} onPress={() => { selectCamera(i); setGrid(false); setView("live"); setSheet(null); }} accessibilityLabel={c.title}>
            <HStack spacing={10} padding={8} fillWidth>
              <Icon name={c.icon} size={22} color={i === camIndex ? "accent" : "secondary"} />
              <Text weight={i === camIndex ? "semibold" : "regular"}>{c.title}</Text>
              <Spacer />
              {triggered[i] ? <Text size={12} color="error">{s.triggered}</Text> : null}
              {i === camIndex ? <Icon name="mdi:check" size={18} color="accent" /> : null}
            </HStack>
          </Pressable>
        ))}
      </Modal>
      <Modal presented={sheet === "expand"} title={cam.title} onDismiss={() => setSheet(null)}>
        {sheet === "expand" ? cameraMedia(cam, mediaHeight(cfg, sheetMediaW)) : null}
      </Modal>
    </VStack>
  );
}

