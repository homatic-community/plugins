import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import {
  HStack, Icon, Image, Path, Picker, Pressable, ScrollView, Spacer, Text, VStack, ZStack,
  useAction, useConfig, useEntities, useEntity, useLayout, useLocale, useRequest, useService,
  type HassEntity, type HomaticError, type JSONValue,
} from "@homatic/sdk";
import {
  IDENTITY, calibrate, calibrationPoints, centroid, clamp, inPolygon, isObj, num, polygonsPath, roomList, str, zoneOf,
  type Calibration, type Obj, type Pt,
} from "./map.ts";
import {
  buildCall, calibrationSource, conditionsMet, fill, iconFromSource, mergeById, platformTiles, presetsOf, resolveModes, tileValue, userIcons, userTiles,
  type IconDef, type Mode, type ModeSelection, type TileDef,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const PROFILE = "xiaomi_map";
const HIT = 24; // points around an icon, label or point that count as a tap on it
const SEL_FILL = "#2196f359", ZONE_FILL = "#2196f340", OUTLINE = "#2196f3";

const supports = (e: HassEntity, bit: number) => ((num(e.attributes.supported_features) ?? 0) & bit) !== 0;

/** The vacuum's own controls, as in the original (shown by supported features and state). */
function builtinIcons(e: HassEntity, s: Strings): IconDef[] {
  const st = e.state;
  const out: IconDef[] = [];
  const add = (id: string, icon: string, bit: number, show: boolean, service: string) => { if (supports(e, bit) && show) out.push({ id, icon, order: out.length, tooltip: s.icon[id], builtin: service }); };
  add("start_cleanup", "mdi:play", 8192, !["cleaning", "returning", "error"].includes(st), "start");
  add("pause", "mdi:pause", 4, st === "cleaning" || st === "returning", "pause");
  add("stop", "mdi:stop", 8, st === "cleaning" || st === "returning" || st === "paused", "stop");
  add("return_to_base", "mdi:home-map-marker", 16, st !== "returning", "return_to_base");
  add("clean_spot", "mdi:target-variant", 1024, st !== "cleaning", "clean_spot");
  add("locate", "mdi:map-marker", 512, true, "locate");
  return out;
}

function builtinTiles(e: HassEntity, entity: string, platform: unknown): TileDef[] {
  const a = e.attributes;
  const out: TileDef[] = [{ id: "status", entity, attribute: a.status !== undefined ? "status" : undefined, icon: "mdi:robot-vacuum", order: 0, builtin: "status" }];
  if (a.battery_level !== undefined) out.push({ id: "battery_level", entity, attribute: "battery_level", icon: str(a.battery_icon) ?? "mdi:battery", unit: "%", order: 1, builtin: "battery_level" });
  if (a.fan_speed !== undefined) out.push({ id: "fan_speed", entity, attribute: "fan_speed", icon: "mdi:fan", order: 2, builtin: "fan_speed" });
  for (const t of platformTiles(platform)) if (a[t.attr] !== undefined) out.push({ id: t.attr, entity, attribute: t.attr, icon: t.icon, unit: t.unit, order: out.length, builtin: t.attr });
  return out;
}

const emptySel = (): ModeSelection => ({ zones: [], points: [], picked: [] });

export default function XiaomiVacuumMapCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language, config.language);
  const { width } = useLayout();
  const all = useEntities();
  const byId = useMemo(() => new Map(all.map((e) => [e.entity_id, e])), [all]);
  const states = (id: string) => byId.get(id);
  const call = useService();
  const runAction = useAction();

  const presets = presetsOf(config);
  const [internal, setInternal] = useState<Obj>(() => ({ ...(isObj(presets[0]!.internal_variables) ? presets[0]!.internal_variables : {}) }));
  const visible = presets.map((p, i) => ({ p, i })).filter(({ p }) => conditionsMet(p.conditions, states, internal));
  const [presetIndex, setPresetIndex] = useState(0);
  const current = visible.find((v) => v.i === presetIndex) ?? visible[0] ?? { p: presets[0]!, i: 0 };
  const preset = current.p;
  const entity = str(preset.entity);
  const vac = useEntity(entity);
  const mapSource = isObj(preset.map_source) ? preset.map_source : {};
  const camera = str(mapSource.camera);
  const imagePath = str(mapSource.image);
  const cam = useEntity(camera);
  const calSrc = calibrationSource(preset);

  // The camera's calibration, rooms and image size (also for its size when the calibration comes from elsewhere).
  const calReq = useRequest<Obj>(PROFILE, camera ? { type: "xiaomi_map/calibration", entity_id: camera } : null);
  const calKey = JSON.stringify(cam.attributes.calibration_points ?? null);
  const lastKey = useRef(calKey);
  useEffect(() => { if (calKey !== lastKey.current) { lastKey.current = calKey; calReq.refresh(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [calKey]);
  const calEntity = calSrc.kind === "entity" ? states(calSrc.entity) : undefined;
  const pointsKey = JSON.stringify(
    calSrc.kind === "camera" ? calReq.data?.calibration_points ?? null
      : calSrc.kind === "points" ? calSrc.points
      : calSrc.kind === "entity" ? (calSrc.attribute ? calEntity?.attributes[calSrc.attribute] : calEntity?.state) ?? null
      : null,
  );
  const calibration: Calibration | undefined = useMemo(
    () => (calSrc.kind === "identity" ? IDENTITY : calibrate(calibrationPoints(JSON.parse(pointsKey) as unknown))),
    [pointsKey, calSrc.kind],
  );
  const cameraRooms = useMemo(() => roomList(calReq.data?.rooms), [calReq.data?.rooms]);
  const modes = useMemo(() => resolveModes(preset, cameraRooms), [preset, cameraRooms]);
  const usable = modes.filter((m) => !m.error);

  const [modeKey, setModeKey] = useState<string | undefined>(undefined);
  const mode: Mode | undefined = usable.find((m) => m.key === modeKey) ?? usable[0];
  const [sels, setSels] = useState<Record<string, ModeSelection>>({});
  const [repeats, setRepeats] = useState(1);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null);
  const dragRef = useRef<{ a: Pt; b: Pt } | null>(null);
  useEffect(() => { setMessage(null); }, [vac.state]);

  if (!entity) return <Text color="error">{s.noEntity}</Text>;
  if (vac.state === "unavailable" && Object.keys(vac.attributes).length === 0) return <Text color="warning">{s.notFound(entity)}</Text>;

  // A mode's selection; predefined ones start from `default_state` / an `on` `state_entity`.
  const selOf = (m: Mode): ModeSelection => sels[`${current.i}:${m.key}`] ?? {
    ...emptySel(),
    picked: m.predefined.flatMap((p, i) => (p.selected || (p.stateEntity && states(p.stateEntity)?.state === "on") ? [i] : [])),
  };
  const setSel = (m: Mode, next: ModeSelection) => setSels({ ...sels, [`${current.i}:${m.key}`]: next });
  const sel = mode ? selOf(mode) : emptySel();
  const maxRep = mode && mode.repeatsType !== "NONE" ? mode.maxRepeats : 1;
  const rep = clamp(repeats, 1, maxRep);

  const fail = () => setMessage({ text: s.failed, error: true });
  const start = (m: Mode | undefined = mode, chosen: ModeSelection = m ? selOf(m) : emptySel()) => {
    if (!m) return;
    const c = buildCall(m, chosen, clamp(repeats, 1, m.repeatsType !== "NONE" ? m.maxRepeats : 1), entity, internal);
    const size = chosen.zones.length + chosen.points.length + chosen.picked.length;
    if (!c || size === 0) { setMessage({ text: s.nothingSelected }); return; }
    setMessage(null);
    call(c.domain, c.service, c.data, c.target as never).then(() => {
      setMessage({ text: s.started });
      if (preset.clean_selection_on_start !== false) setSel(m, emptySel());
    }, fail);
  };

  // fire-dom-event actions addressed to this card (`action_handler_id`) are handled here, like the original.
  const handler = str(config.action_handler_id);
  const act = (a: Obj | undefined, ent: string | undefined, vars: Record<string, JSONValue | undefined> = {}) => {
    if (!a) return;
    const own = isObj(a.xiaomi_vacuum_map_card) ? a.xiaomi_vacuum_map_card : undefined;
    if (a.action === "fire-dom-event" && own && handler && own.action_handler_id === handler) {
      const data = isObj(own.data) ? own.data : {};
      const i = usable.findIndex((m) => m === mode);
      switch (own.action) {
        case "cleaning.start": start(); break;
        case "internal_variable.set": if (str(data.variable)) setInternal({ ...internal, [str(data.variable)!]: data.value }); break;
        case "map_mode.next": if (usable.length) setModeKey(usable[(i + 1) % usable.length]!.key); break;
        case "map_mode.previous": if (usable.length) setModeKey(usable[(i - 1 + usable.length) % usable.length]!.key); break;
        case "map_mode.set": { const m = usable[num(data.index) ?? -1]; if (m) setModeKey(m.key); break; }
        case "repeats.increment": setRepeats(clamp(rep + 1, 1, maxRep)); break;
        case "repeats.decrement": setRepeats(clamp(rep - 1, 1, maxRep)); break;
        case "repeats.set": setRepeats(clamp(num(data.value) ?? 1, 1, maxRep)); break;
        case "selection.clear": if (mode) setSel(mode, emptySel()); break;
      }
      return;
    }
    const filled = fill(a, { entity_id: ent ?? entity, vacuum_entity_id: entity, ...(internal as Record<string, JSONValue>), ...vars }) as Obj;
    runAction(filled as never, ent ?? entity).catch((e: HomaticError) => { if (e?.code !== "EUNAVAILABLE") fail(); });
  };

  // ---- map geometry ----
  const W = Math.max(200, Math.round(width) - 8);
  const camSize = isObj(calReq.data?.image) ? calReq.data!.image as Obj : undefined;
  const cfgSize = Array.isArray(mapSource.image_size) ? mapSource.image_size : undefined;
  const iw = num(camera ? camSize?.width : cfgSize?.[0]), ih = num(camera ? camSize?.height : cfgSize?.[1]);
  const localImage = imagePath && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(imagePath) ? imagePath : undefined;
  const Dw = W, Dh = iw && ih ? Math.round((W * ih) / iw) : 0;
  const kx = iw ? Dw / iw : 1, ky = ih && Dh ? Dh / ih : kx;
  const placed = !!(calibration && Dh);
  const toD = (p: Pt): Pt => { const m = calibration!.toMap(p); return { x: m.x * kx, y: m.y * ky }; };
  const fromD = (p: Pt): Pt => calibration!.toVacuum({ x: p.x / kx, y: p.y / ky });
  const cameraOk = !camera || !(cam.state === "unavailable" && Object.keys(cam.attributes).length === 0);
  const calError = calReq.error as HomaticError | undefined;
  const notice = !camera && !imagePath ? s.noMap
    : imagePath && !camera && (!localImage || !cfgSize) ? s.badImage
    : !cameraOk ? s.cameraMissing(camera!)
    : calSrc.kind === "platform" ? s.calPlatform
    : camera && calError ? (calError.code === "EDENIED" ? s.noProfile : s.noCalibration)
    : (camera ? calReq.data !== undefined : true) && !Dh ? s.noSize
    : (calSrc.kind === "camera" ? calReq.data !== undefined : true) && !calibration ? s.noCalibration
    : undefined;

  // ---- selections on the map ----
  const zonePoly = (z: number[]) => [{ x: z[0]!, y: z[1]! }, { x: z[2]!, y: z[1]! }, { x: z[2]!, y: z[3]! }, { x: z[0]!, y: z[3]! }].map(toD);
  const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) <= HIT;
  const hitPredefined = (m: Mode, p: Pt) => m.predefined.findIndex((d) =>
    (d.outline && d.outline.length > 2 && inPolygon(p, d.outline.map(toD)))
    || (d.zones ?? []).some((z) => inPolygon(p, zonePoly(z)))
    || (d.position && near(p, toD({ x: d.position[0], y: d.position[1] })))
    || (d.icon && near(p, toD(d.icon)))
    || (d.label && near(p, { x: toD(d.label).x + d.label.ox, y: toD(d.label).y + d.label.oy })));
  const select = (m: Mode, next: ModeSelection) => {
    setSel(m, next);
    if (m.runImmediately) start(m, next);
  };
  const tap = ({ x, y }: { x: number; y: number }) => {
    if (!mode || !placed) return;
    const p = { x: x * Dw, y: y * Dh };
    setMessage(null);
    switch (mode.selection) {
      case "MANUAL_RECTANGLE": { const i = sel.zones.findIndex((z) => inPolygon(p, zonePoly(z))); if (i >= 0) setSel(mode, { ...sel, zones: sel.zones.filter((_, j) => j !== i) }); break; }
      case "MANUAL_POINT": select(mode, { ...sel, points: [fromD(p)] }); break;
      case "MANUAL_PATH": if (sel.points.length < mode.maxSelections) setSel(mode, { ...sel, points: [...sel.points, fromD(p)] }); else setMessage({ text: s.tooMany(mode.maxSelections) }); break;
      default: {
        const i = hitPredefined(mode, p);
        if (i < 0) return;
        if (sel.picked.includes(i)) { setSel(mode, { ...sel, picked: sel.picked.filter((j) => j !== i) }); return; }
        if (mode.maxSelections === 1) { select(mode, { ...sel, picked: [i] }); return; }
        if (sel.picked.length >= mode.maxSelections) { setMessage({ text: s.tooMany(mode.maxSelections) }); return; }
        select(mode, { ...sel, picked: [...sel.picked, i] });
      }
    }
  };
  const drag = ({ x, y, phase }: { x: number; y: number; phase: "changed" | "ended" }) => {
    if (!mode) return;
    const p = { x: clamp(x, 0, 1) * Dw, y: clamp(y, 0, 1) * Dh };
    if (phase === "changed") { dragRef.current = { a: dragRef.current?.a ?? p, b: p }; setDraft(dragRef.current); return; }
    const d = dragRef.current ? { a: dragRef.current.a, b: p } : null;
    dragRef.current = null;
    setDraft(null);
    if (!d || Math.abs(d.a.x - d.b.x) < 12 || Math.abs(d.a.y - d.b.y) < 12) return;
    if (sel.zones.length >= mode.maxSelections) { setMessage({ text: s.tooMany(mode.maxSelections) }); return; }
    select(mode, { ...sel, zones: [...sel.zones, zoneOf(fromD(d.a), fromD(d.b))] });
  };

  const common = { viewBox: `0 0 ${Dw} ${Dh}`, width: Dw, height: Dh } as const;
  const at = (p: Pt) => ({ offsetX: Math.round(p.x - Dw / 2), offsetY: Math.round(p.y - Dh / 2) });
  const layers: ReactElement[] = [];
  if (placed && mode) {
    const picked = new Set(sel.picked);
    const outlines = mode.predefined.map((d, i) => ({ i, polys: [...(d.outline && d.outline.length > 2 ? [d.outline.map(toD)] : []), ...(d.zones ?? []).map(zonePoly)] }));
    const off = outlines.filter((o) => !picked.has(o.i)).flatMap((o) => o.polys), on = outlines.filter((o) => picked.has(o.i)).flatMap((o) => o.polys);
    if (off.length) layers.push(<Path key="off" d={polygonsPath(off)} stroke={OUTLINE} strokeWidth={1.5} dash={mode.selection === "ROOM" ? undefined : [5, 4]} {...common} />);
    if (on.length) layers.push(<Path key="on" d={polygonsPath(on)} fill={SEL_FILL} stroke={OUTLINE} strokeWidth={2.5} {...common} />);
    if (sel.zones.length) layers.push(<Path key="zones" d={polygonsPath(sel.zones.map(zonePoly))} fill={ZONE_FILL} stroke={OUTLINE} strokeWidth={2} {...common} />);
    if (mode.selection === "MANUAL_PATH" && sel.points.length > 1) layers.push(<Path key="path" d={sel.points.map(toD).map((p, i) => `${i ? "L" : "M"}${Math.round(p.x * 10) / 10} ${Math.round(p.y * 10) / 10}`).join("")} stroke={OUTLINE} strokeWidth={3} lineCap="round" lineJoin="round" {...common} />);
    if (mode.selection === "MANUAL_POINT" || mode.selection === "MANUAL_PATH") sel.points.forEach((p, i) => layers.push(<Icon key={`p${i}`} name="mdi:map-marker" size={24} color={OUTLINE} {...at({ x: toD(p).x, y: toD(p).y - 10 })} />));
    mode.predefined.forEach((d, i) => {
      const chosen = picked.has(i);
      if (d.position) layers.push(<Icon key={`pp${i}`} name={chosen ? "mdi:map-marker-check" : "mdi:map-marker-outline"} size={22} color={chosen ? OUTLINE : "#455a64"} {...at(toD({ x: d.position[0], y: d.position[1] - 0 }))} />);
      if (d.icon) layers.push(<Icon key={`pi${i}`} name={d.icon.name} size={18} color={chosen ? "#ffffff" : "#1c1c1e"} padding={4} background={chosen ? OUTLINE : "#ffffff"} backgroundOpacity={0.9} cornerRadius={14} {...at(toD(d.icon))} />);
      if (d.label) { const c = toD(d.label); layers.push(<Text key={`pl${i}`} size={11} weight="semibold" color="#1c1c1e" lineLimit={1} padding={2} background="#ffffff" backgroundOpacity={0.75} cornerRadius={5} {...at({ x: c.x + d.label.ox, y: c.y + d.label.oy })}>{d.label.text}</Text>); }
      else if (d.outline && d.outline.length > 2 && d.id !== undefined && !d.icon) layers.push(<Text key={`pid${i}`} size={11} color="#1c1c1e" lineLimit={1} padding={2} background="#ffffff" backgroundOpacity={0.75} cornerRadius={5} {...at(centroid(d.outline.map(toD)))}>{String(d.id)}</Text>);
    });
    if (draft) layers.push(<Path key="draft" d={polygonsPath([[draft.a, { x: draft.b.x, y: draft.a.y }, draft.b, { x: draft.a.x, y: draft.b.y }]])} fill="#2196f326" stroke={OUTLINE} strokeWidth={2} dash={[6, 4]} {...common} />);
  }
  const active = vac.state === "cleaning" || vac.state === "returning";
  const mapView = Dh && cameraOk && (camera || localImage) ? (
    <Pressable accessibilityLabel={s.map} width={Dw} height={Dh} disabled={!placed || !mode}
      onTapLocation={mode ? tap : undefined}
      onDragLocation={mode?.selection === "MANUAL_RECTANGLE" && placed ? drag : undefined}>
      <ZStack width={Dw} height={Dh}>
        {camera ? <Image entity={camera} contentMode="fill" refreshSeconds={active ? 5 : 30} width={Dw} height={Dh} accessibilityLabel={s.map} />
          : <Image path={localImage} contentMode="fill" width={Dw} height={Dh} accessibilityLabel={s.map} />}
        {layers}
      </ZStack>
    </Pressable>
  ) : null;

  // ---- map modes and run controls ----
  const modeName = (m: Mode) => (m.template ? s.mode[m.template] ?? m.name : m.name);
  const modeChips = usable.length > 1 ? (
    <ScrollView axis="horizontal" spacing={6} fillWidth>
      {usable.map((m) => (
        <Pressable key={m.key} accessibilityLabel={modeName(m)} height={40} onPress={() => { setModeKey(m.key); setMessage(null); }}>
          <HStack spacing={4} height={40} padding={8} cornerRadius={20} background={m === mode ? "accent" : "secondary"} backgroundOpacity={m === mode ? 0.25 : 0.1} align="center">
            <Icon name={m.icon} size={18} color={m === mode ? "accent" : "secondary"} /><Text style="subheadline" lineLimit={1}>{modeName(m)}</Text>
          </HStack>
        </Pressable>
      ))}
    </ScrollView>
  ) : null;
  const selected = sel.zones.length + sel.points.length + sel.picked.length;
  const runRow = mode ? (
    <HStack spacing={8} fillWidth align="center">
      {mode.repeatsType !== "NONE" && mode.maxRepeats > 1 ? (
        <Pressable accessibilityLabel={`${s.repeats(rep)}`} width={56} height={44} onPress={() => setRepeats(rep >= maxRep ? 1 : rep + 1)}>
          <HStack width={56} height={44} cornerRadius={12} background="secondary" backgroundOpacity={0.12} align="center"><Spacer /><Text weight="semibold" monospacedDigit>{s.repeats(rep)}</Text><Spacer /></HStack>
        </Pressable>
      ) : null}
      {selected ? (
        <Pressable accessibilityLabel={s.clear} width={44} height={44} onPress={() => setSel(mode, emptySel())}>
          <HStack width={44} height={44} cornerRadius={12} background="secondary" backgroundOpacity={0.12} align="center"><Spacer /><Icon name="mdi:close" size={20} color="secondary" /><Spacer /></HStack>
        </Pressable>
      ) : null}
      <Pressable accessibilityLabel={selected ? `${s.start} (${selected})` : s.start} fillWidth disabled={!placed} onPress={() => start()}>
        <HStack spacing={6} fillWidth height={44} cornerRadius={12} background="accent" backgroundOpacity={0.2} align="center">
          <Spacer /><Icon name="mdi:play" size={18} color="accent" /><Text weight="semibold" lineLimit={1}>{selected ? `${s.start} (${selected})` : s.start}</Text><Spacer />
        </HStack>
      </Pressable>
    </HStack>
  ) : null;

  // ---- icons and tiles ----
  const icons = mergeById(builtinIcons(vac, s), userIcons(preset.icons), preset.append_icons === true).filter((i) => conditionsMet(i.conditions, states, internal));
  const menus = icons.filter((i) => i.menu);
  const menuIds = new Set(menus.map((m) => str(m.menu!.menu_id)).filter(Boolean));
  const plain = icons.filter((i) => !i.menu && !(i.menuId && menuIds.has(i.menuId)));
  const runIcon = (i: IconDef, which: "tap" | "hold" | "double") => {
    if (i.builtin) { if (which === "tap") call("vacuum", i.builtin, { entity_id: entity }).then(() => undefined, fail); return; }
    const a = which === "tap" ? i.tap ?? { action: "more-info" } : which === "hold" ? i.hold : i.double;
    act(a, entity, (i.variables ?? {}) as Record<string, JSONValue>);
  };
  const iconRow = plain.length ? (
    <ScrollView axis="horizontal" spacing={6} fillWidth>
      {plain.map((i, n) => (
        <Pressable key={i.id ?? `i${n}`} accessibilityLabel={i.tooltip ?? i.id ?? i.icon} width={44} height={44} onPress={() => runIcon(i, "tap")}
          onLongPress={i.hold ? () => runIcon(i, "hold") : undefined} onDoubleTap={i.double ? () => runIcon(i, "double") : undefined}>
          <HStack width={44} height={44} cornerRadius={22} background="secondary" backgroundOpacity={0.12} align="center"><Spacer /><Icon name={i.icon || "mdi:help-circle-outline"} size={22} color="primary" /><Spacer /></HStack>
        </Pressable>
      ))}
    </ScrollView>
  ) : null;

  const fanList = Array.isArray(vac.attributes.fan_speed_list) ? vac.attributes.fan_speed_list.map(String) : [];
  const menuRows: ReactElement[] = [];
  if (supports(vac, 32) && fanList.length && (preset.append_icons === true || !userIcons(preset.icons).length)) {
    menuRows.push(
      <HStack key="fan" spacing={8} align="center" fillWidth>
        <Icon name="mdi:fan" size={20} color="secondary" /><Text style="subheadline">{s.fanSpeed}</Text><Spacer />
        <Picker value={String(vac.attributes.fan_speed ?? "")} options={fanList.slice(0, 50).map((f) => ({ value: f, label: f }))} accessibilityLabel={s.fanSpeed}
          onChange={({ value }) => { call("vacuum", "set_fan_speed", { entity_id: entity, fan_speed: value }).then(() => undefined, fail); }} />
      </HStack>,
    );
  }
  for (const m of menus) {
    const cfg = m.menu!;
    const ent = str(cfg.entity);
    const e = ent ? states(ent) : undefined;
    const values = e && str(cfg.available_values_attribute) && Array.isArray(e.attributes[str(cfg.available_values_attribute)!]) ? (e.attributes[str(cfg.available_values_attribute)!] as JSONValue[]).map(String) : [];
    const currentValue = e ? String(str(cfg.current_value_attribute) ? e.attributes[str(cfg.current_value_attribute)!] ?? "" : e.state) : "";
    const tr = isObj(cfg.value_translation_keys) ? cfg.value_translation_keys : {};
    const mapping = isObj(cfg.icon_mapping) ? cfg.icon_mapping : {};
    const extra = icons.filter((i) => !i.menu && i.menuId === str(cfg.menu_id));
    const options = [...values.map((v) => ({ value: `v:${v}`, label: str(tr[v]) ?? v })), ...extra.map((i, n) => ({ value: `i:${n}`, label: i.label ?? i.tooltip ?? i.icon }))].slice(0, 50);
    if (!options.length) continue;
    menuRows.push(
      <HStack key={`m${str(cfg.menu_id) ?? menuRows.length}`} spacing={8} align="center" fillWidth>
        <Icon name={str(mapping[currentValue]) ?? (m.icon || "mdi:menu")} size={20} color="secondary" /><Text style="subheadline" lineLimit={1}>{m.tooltip ?? m.label ?? ent ?? ""}</Text><Spacer />
        <Picker value={values.includes(currentValue) ? `v:${currentValue}` : options[0]!.value} options={options} accessibilityLabel={m.tooltip ?? m.label ?? ent ?? "menu"}
          onChange={({ value }) => {
            if (value.startsWith("i:")) { const i = extra[Number(value.slice(2))]; if (i) runIcon(i, "tap"); return; }
            act(m.tap, ent, { value: value.slice(2), entity_id: ent });
          }} />
      </HStack>,
    );
  }

  const tiles = mergeById(builtinTiles(vac, entity, preset.vacuum_platform), userTiles(preset.tiles), preset.append_tiles === true)
    .filter((t) => conditionsMet(t.conditions, states, internal))
    .map((t) => ({ t, value: tileValue(t, states, internal) }))
    .filter((x) => x.value !== undefined);
  const tileLabel = (t: TileDef) => t.label ?? (t.builtin ? s.tile[t.builtin] : undefined) ?? t.attribute ?? t.entity ?? t.internal ?? "";
  const stateText = (v: string, t: TileDef) => (t.builtin === "status" && !t.attribute ? s.state[v] ?? v : v);
  const rows: (typeof tiles)[] = [];
  // Long values (a status like "Zoned cleaning") get a 2-column grid and may wrap to 2 lines.
  const perRow = tiles.some(({ t, value }) => stateText(value!, t).length > 9) ? 2 : 3;
  for (let i = 0; i < tiles.length; i += perRow) rows.push(tiles.slice(i, i + perRow));
  const tileGrid = rows.length ? (
    <VStack spacing={6} fillWidth>
      {rows.map((row, r) => (
        <HStack key={r} spacing={6} fillWidth>
          {row.map(({ t, value }, n) => (
            <Pressable key={t.id ?? `${r}-${n}`} accessibilityLabel={t.tooltip ?? tileLabel(t)} fillWidth
              onPress={() => act(t.tap ?? (t.entity ? { action: "more-info", entity: t.entity } : undefined), t.entity, (t.variables ?? {}) as Record<string, JSONValue>)}
              onLongPress={t.hold ? () => act(t.hold, t.entity, (t.variables ?? {}) as Record<string, JSONValue>) : undefined}
              onDoubleTap={t.double ? () => act(t.double, t.entity, (t.variables ?? {}) as Record<string, JSONValue>) : undefined}>
              <VStack spacing={2} align="leading" fillWidth padding={8} cornerRadius={10} background="secondary" backgroundOpacity={0.08}>
                <HStack spacing={4} align="center">
                  <Icon name={iconFromSource(t.iconSource, states) ?? t.icon ?? "mdi:information-outline"} size={14} color="secondary" />
                  <Text style="caption" color="secondary" lineLimit={1}>{tileLabel(t)}</Text>
                </HStack>
                <Text weight="semibold" lineLimit={2}>{stateText(value!, t)}</Text>
              </VStack>
            </Pressable>
          ))}
        </HStack>
      ))}
    </VStack>
  ) : null;

  // ---- presets ----
  const presetName = (p: Obj, i: number) => str(p.preset_name) ?? `${s.preset} ${i + 1}`;
  const activate = isObj(preset.activate) ? preset.activate : undefined;
  const runActivate = (p: Obj) => {
    const a = isObj(p.activate) ? p.activate : undefined;
    const svc = str(a?.service)?.split(".");
    if (!a || !svc || svc.length !== 2) return;
    const vars = { entity_id: str(p.entity) ?? entity, ...(internal as Record<string, JSONValue>) };
    call(svc[0]!, svc[1]!, fill(a.service_data ?? a.data ?? {}, vars) as Record<string, JSONValue>, isObj(a.target) ? fill(a.target, vars) as never : undefined).then(() => undefined, fail);
  };
  const presetRow = visible.length > 1 || activate ? (
    <HStack spacing={8} align="center" fillWidth>
      {visible.length > 1 ? (
        <Picker value={String(current.i)} options={visible.map(({ p, i }) => ({ value: String(i), label: presetName(p, i) }))} accessibilityLabel={s.preset}
          onChange={({ value }) => {
            const i = Number(value);
            const p = presets[i];
            setPresetIndex(i); setModeKey(undefined); setRepeats(1); setMessage(null);
            if (p && isObj(p.internal_variables)) setInternal({ ...internal, ...p.internal_variables });
            if (p && p.activate_on_switch === true) runActivate(p);
          }} />
      ) : <Text weight="medium">{presetName(preset, current.i)}</Text>}
      <Spacer />
      {activate ? (
        <Pressable accessibilityLabel={s.activate} width={44} height={44} onPress={() => runActivate(preset)}>
          <HStack width={44} height={44} cornerRadius={12} background="accent" backgroundOpacity={0.15} align="center"><Spacer /><Icon name="mdi:check-circle-outline" size={20} color="accent" /><Spacer /></HStack>
        </Pressable>
      ) : null}
    </HStack>
  ) : null;

  const broken = modes.filter((m) => m.error);
  return (
    <VStack spacing={10} align="leading" fillWidth>
      {str(config.title) ? <Text style="headline">{str(config.title)}</Text> : null}
      {presetRow}
      {notice ? <Text style="caption" color="warning">{notice}</Text> : null}
      {mapView}
      {modeChips}
      {mode ? <Text style="caption" color="secondary">{s.hint[mode.selection]}</Text> : null}
      {broken.map((m) => <Text key={`e${m.key}`} style="caption" color="warning">{s.modeUnsupported(modeName(m), m.error!)}</Text>)}
      {runRow}
      {message ? <Text style="subheadline" color={message.error ? "error" : "secondary"}>{message.text}</Text> : null}
      {iconRow}
      {menuRows}
      {tileGrid}
    </VStack>
  );
}
