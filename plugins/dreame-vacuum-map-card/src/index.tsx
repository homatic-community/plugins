import { useEffect, useMemo, useRef, useState } from "react";
import {
  HStack, Icon, Image, Path, Picker, Pressable, Spacer, Text, VStack, ZStack,
  useConfig, useEntity, useLayout, useLocale, useRequest, useService,
} from "@homatic/sdk";
import type { HomaticError, JSONValue } from "@homatic/sdk";
import {
  calibrate, calibrationPoints, centroid, clamp, hasBox, inPolygon, isObj, num, polygonsPath, roomCorners, roomList, str, zoneOf,
  type Obj, type Pt, type Room,
} from "./map.ts";
import { strings, type Strings } from "./strings.ts";

const PROFILE = "dreame_map";
type Mode = "all" | "room" | "zone";
type Zone = [number, number, number, number];
interface Calib { calibration_points?: unknown; rooms?: unknown; image?: { width?: number; height?: number } }

const MAX_ZONES = 5; // the profile's limit per call
const ACTIVE = new Set(["cleaning", "returning"]);

function mapHeightCap(v: unknown, viewportHeight: number): number | undefined {
  if (typeof v === "number") return v > 0 ? v : undefined;
  const t = str(v);
  if (!t) return undefined;
  const vh = /^([\d.]+)\s*vh$/.exec(t);
  if (vh) return (Number(vh[1]) / 100) * viewportHeight;
  return num(t.replace(/px$/, ""));
}

/** A big round tappable button (≥ 44 pt). */
function Action({ label, icon, color = "accent", disabled, onPress }: { label: string; icon: string; color?: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} disabled={disabled} fillWidth onPress={onPress}>
      <HStack spacing={6} fillWidth height={44} cornerRadius={12} background={color} backgroundOpacity={0.15} align="center">
        <Spacer /><Icon name={icon} size={18} color={disabled ? "off" : color} /><Text weight="medium" lineLimit={1}>{label}</Text><Spacer />
      </HStack>
    </Pressable>
  );
}

export default function DreameVacuumMapCard() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s: Strings = strings(language, config.language);
  const { width, viewportHeight } = useLayout();
  const id = str(config.entity);
  const cam = str(config.map_entity);
  const vac = useEntity(id);
  const camera = useEntity(cam);
  const call = useService();

  const calReq = useRequest<Calib>(PROFILE, cam ? { type: "dreame_map/calibration", entity_id: cam } : null);
  // A new map (another floor, edited rooms) changes the camera's calibration: ask again.
  const calKey = JSON.stringify([camera.attributes.calibration_points ?? null, Object.keys(isObj(camera.attributes.rooms) ? camera.attributes.rooms : {})]);
  const firstKey = useRef(calKey);
  useEffect(() => { if (calKey !== firstKey.current) { firstKey.current = calKey; calReq.refresh(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [calKey]);

  const defaultMode: Mode = config.default_mode === "room" || config.default_mode === "zone" ? config.default_mode : "all";
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [view, setView] = useState<"map" | "list">(config.default_room_view === "list" ? "list" : "map");
  const [rooms, setRooms] = useState<string[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null);
  const dragRef = useRef<{ a: Pt; b: Pt } | null>(null);
  const [repeats, setRepeats] = useState(1);
  const [suction, setSuction] = useState("default");
  const [water, setWater] = useState("default");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  useEffect(() => { setMessage(null); }, [vac.state]);

  const cal = calReq.data;
  const points = calibrationPoints(cal?.calibration_points);
  const calibration = useMemo(() => calibrate(points), [JSON.stringify(points)]); // eslint-disable-line react-hooks/exhaustive-deps
  const allRooms = useMemo(() => roomList(cal?.rooms ?? vac.attributes.rooms), [cal?.rooms, vac.attributes.rooms]);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("vacuum.")) return <Text color="error">{s.notVacuum}</Text>;
  if (vac.state === "unavailable" && Object.keys(vac.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const unavailable = vac.state === "unavailable";
  const a = vac.attributes;
  const name = str(config.title) ?? str(a.friendly_name) ?? "Dreame Vacuum";
  const roomNames = isObj(config.room_names) ? config.room_names : {};
  const roomName = (r: Room) => str(roomNames[r.id]) ?? (r.name ? str(roomNames[r.name]) : undefined) ?? r.name ?? s.room(r.id);
  const overlays = new Set(Array.isArray(config.map_overlays) ? config.map_overlays.map(String) : []);
  const labelScale = clamp(num(config.room_label_scale) ?? 1, 0.1, 3);
  const stopCfg = (Array.isArray(config.buttons) ? config.buttons : []).find((b) => isObj(b) && b.type === "stop") as Obj | undefined;
  const stopAndDock = stopCfg?.action === "stop_and_dock";

  // Map geometry: the image's pixel size scaled to the card (capped by map_height), calibration → display points.
  const landscape = width >= 768;
  const W = Math.max(200, Math.round(width) - 8 - (landscape ? 332 : 0));
  const iw = num(cal?.image?.width), ih = num(cal?.image?.height);
  const cap = mapHeightCap(config.map_height, viewportHeight);
  let Dw = W, Dh = iw && ih ? Math.round((W * ih) / iw) : 0;
  if (cap && Dh > cap) { Dw = Math.round((Dw * cap) / Dh); Dh = Math.round(cap); }
  const kx = iw ? Dw / iw : 1, ky = ih && Dh ? Dh / ih : kx;
  const toD = (p: Pt): Pt => { const m = calibration!.toMap(p); return { x: m.x * kx, y: m.y * ky }; };
  const fromD = (p: Pt): Pt => calibration!.toVacuum({ x: p.x / kx, y: p.y / ky });
  const placed = !!(calibration && iw && ih);
  const boxed = allRooms.filter(hasBox);
  const polys = placed ? new Map(boxed.map((r) => [r.id, roomCorners(r).map(toD)])) : new Map<string, Pt[]>();

  const cameraOk = !!cam && !(camera.state === "unavailable" && Object.keys(camera.attributes).length === 0);
  const calError = calReq.error as HomaticError | undefined;
  const notice = !cam ? s.noMapEntity
    : !cameraOk ? s.cameraMissing(cam)
    : calError ? (calError.code === "EDENIED" ? s.noProfile : s.noCalibration)
    : cal && !calibration ? s.noCalibration
    : cal && calibration && !(iw && ih) ? s.noSize
    : undefined;

  const state = vac.state;
  const cleaning = state === "cleaning";
  const paused = state === "paused";
  const busy = cleaning || paused || state === "returning";

  const run = (domain: string, service: string, data: Record<string, JSONValue>, ok: string) => {
    setMessage(null);
    return call(domain, service, { entity_id: id, ...data }).then(() => { setMessage({ text: ok }); return true; }, () => { setMessage({ text: s.toast.failed, error: true }); return false; });
  };
  const clean = () => {
    if (mode === "all") { void run("vacuum", "start", {}, s.toast.all); return; }
    if (mode === "room") {
      if (!rooms.length) { setMessage({ text: s.selectRoomsFirst }); return; }
      const segments = rooms.map(Number).filter(Number.isInteger).slice(0, 32);
      const data: Record<string, JSONValue> = { segments, repeats };
      if (suction !== "default") data.suction_level = Number(suction);
      if (water !== "default") data.water_volume = Number(water);
      void run("dreame_vacuum", "vacuum_clean_segment", data, s.toast.room(segments.length)).then((ok) => { if (ok) setRooms([]); });
      return;
    }
    if (!zones.length) { setMessage({ text: s.selectZoneFirst }); return; }
    void run("dreame_vacuum", "vacuum_clean_zone", { zone: zones, repeats }, s.toast.zone).then((ok) => { if (ok) setZones([]); });
  };
  const stop = () => {
    if (!stopAndDock) { void run("vacuum", "stop", {}, s.toast.stop); return; }
    void run("vacuum", "stop", {}, s.toast.stop).then((ok) => { if (ok) void run("vacuum", "return_to_base", {}, s.toast.stopDock); });
  };

  const toggleRoom = (rid: string) => setRooms(rooms.includes(rid) ? rooms.filter((x) => x !== rid) : [...rooms, rid]);
  const tap = ({ x, y }: { x: number; y: number }) => {
    const p = { x: x * Dw, y: y * Dh };
    if (mode === "room") {
      const hit = boxed.find((r) => inPolygon(p, polys.get(r.id)!));
      if (hit) toggleRoom(hit.id);
    } else if (mode === "zone") {
      const i = zones.findIndex((z) => inPolygon(p, zonePoly(z)));
      if (i >= 0) setZones(zones.filter((_, k) => k !== i));
    }
  };
  const zonePoly = (z: Zone) => [{ x: z[0], y: z[1] }, { x: z[2], y: z[1] }, { x: z[2], y: z[3] }, { x: z[0], y: z[3] }].map(toD);
  const drag = ({ x, y, phase }: { x: number; y: number; phase: "changed" | "ended" }) => {
    const p = { x: clamp(x, 0, 1) * Dw, y: clamp(y, 0, 1) * Dh };
    // A ref, not the state: several drag events can arrive before the next render.
    if (phase === "changed") { dragRef.current = { a: dragRef.current?.a ?? p, b: p }; setDraft(dragRef.current); return; }
    const d = dragRef.current ? { a: dragRef.current.a, b: p } : null;
    dragRef.current = null;
    setDraft(null);
    if (!d || Math.abs(d.a.x - d.b.x) < 12 || Math.abs(d.a.y - d.b.y) < 12) return;
    if (zones.length >= MAX_ZONES) { setMessage({ text: s.hintZoneMax }); return; }
    setZones([...zones, zoneOf(fromD(d.a), fromD(d.b))]);
  };

  // ---- map ----
  const common = { viewBox: `0 0 ${Dw} ${Dh}`, width: Dw, height: Dh } as const;
  const at = (p: Pt) => ({ offsetX: Math.round(p.x - Dw / 2), offsetY: Math.round(p.y - Dh / 2) });
  const marker = (pos: unknown, icon: string, color: string, key: string) => {
    if (!placed || !isObj(pos)) return null;
    const x = num(pos.x), y = num(pos.y);
    if (x === undefined || y === undefined) return null;
    return <Icon key={key} name={icon} size={16} color={color} padding={3} background="#ffffff" backgroundOpacity={0.9} cornerRadius={12} {...at(toD({ x, y }))} />;
  };
  const showRoomsOnMap = mode === "room" && view === "map" && placed;
  const selectedPolys = rooms.map((r) => polys.get(r)).filter((p): p is Pt[] => !!p);
  const mapView = cameraOk && Dh > 0 ? (
    <Pressable accessibilityLabel={s.map} width={Dw} height={Dh} disabled={unavailable || !placed}
      onTapLocation={mode === "all" ? undefined : tap} onDragLocation={mode === "zone" && placed ? drag : undefined}>
      <ZStack width={Dw} height={Dh}>
        <Image entity={cam} contentMode="fill" refreshSeconds={ACTIVE.has(state) ? 5 : 60} width={Dw} height={Dh} accessibilityLabel={s.map} />
        {showRoomsOnMap && boxed.length ? <Path d={polygonsPath([...polys.values()])} stroke="accent" strokeWidth={1.5} {...common} /> : null}
        {showRoomsOnMap && selectedPolys.length ? <Path d={polygonsPath(selectedPolys)} fill="#2196f366" stroke="accent" strokeWidth={2.5} {...common} /> : null}
        {mode === "zone" && placed && zones.length ? <Path d={polygonsPath(zones.map(zonePoly))} fill="#2196f340" stroke="accent" strokeWidth={2} {...common} /> : null}
        {draft ? <Path d={polygonsPath([[draft.a, { x: draft.b.x, y: draft.a.y }, draft.b, { x: draft.a.x, y: draft.b.y }]])} fill="#2196f326" stroke="accent" strokeWidth={2} dash={[6, 4]} {...common} /> : null}
        {placed && (overlays.has("room_labels") || showRoomsOnMap) ? boxed.map((r) => {
          const c = r.x !== undefined && r.y !== undefined ? toD({ x: r.x, y: r.y }) : centroid(polys.get(r.id)!);
          const order = rooms.indexOf(r.id);
          return (
            <Text key={`l${r.id}`} size={Math.round(clamp(12 * labelScale, 8, 30))} weight="semibold" color="#1c1c1e" lineLimit={1} padding={3} background="#ffffff" backgroundOpacity={0.75} cornerRadius={6} {...at(c)}>
              {order >= 0 && showRoomsOnMap ? `${order + 1}. ${roomName(r)}` : roomName(r)}
            </Text>
          );
        }) : null}
        {overlays.has("charger") ? marker(camera.attributes.charger_position, "mdi:lightning-bolt", "#2e7d32", "charger") : null}
        {overlays.has("vacuum") ? marker(camera.attributes.vacuum_position, "mdi:robot-vacuum", cleaning ? "#1e88e5" : "#37474f", "vacuum") : null}
      </ZStack>
    </Pressable>
  ) : null;

  const roomRows = (
    <VStack spacing={6} fillWidth>
      {allRooms.length ? allRooms.map((r) => {
        const order = rooms.indexOf(r.id);
        return (
          <Pressable key={r.id} accessibilityLabel={roomName(r)} disabled={unavailable} fillWidth onPress={() => toggleRoom(r.id)}>
            <HStack spacing={10} fillWidth height={44} padding={8} cornerRadius={10} background={order >= 0 ? "accent" : "secondary"} backgroundOpacity={order >= 0 ? 0.2 : 0.08} align="center">
              <Icon name={order >= 0 ? "mdi:checkbox-marked-circle" : "mdi:checkbox-blank-circle-outline"} size={20} color={order >= 0 ? "accent" : "secondary"} />
              <Text lineLimit={1}>{roomName(r)}</Text>
              <Spacer />
              {order >= 0 ? <Text style="caption" color="accent">{`${order + 1}`}</Text> : null}
            </HStack>
          </Pressable>
        );
      }) : <Text style="caption" color="secondary">{s.noRooms}</Text>}
    </VStack>
  );

  const levelOptions = (labels: string[], first: number) => [{ value: "default", label: s.standard }, ...labels.map((l, i) => ({ value: String(first + i), label: l }))];
  const selection = mode === "room" ? (
    <VStack spacing={8} fillWidth>
      {placed ? <Picker style="segmented" fillWidth value={view} options={[{ value: "map", label: s.view.map }, { value: "list", label: s.view.list }]} onChange={({ value }) => setView(value === "list" ? "list" : "map")} accessibilityLabel={s.view.list} /> : null}
      {view === "list" || !placed ? roomRows : <Text style="caption" color="secondary">{s.hintRoom}</Text>}
      <HStack spacing={8} align="center" fillWidth><Text style="subheadline">{s.suction}</Text><Spacer /><Picker value={suction} options={levelOptions(s.suctionLevels, 0)} onChange={({ value }) => setSuction(value)} accessibilityLabel={s.suction} /></HStack>
      <HStack spacing={8} align="center" fillWidth><Text style="subheadline">{s.water}</Text><Spacer /><Picker value={water} options={levelOptions(s.waterLevels, 1)} onChange={({ value }) => setWater(value)} accessibilityLabel={s.water} /></HStack>
    </VStack>
  ) : mode === "zone" ? <Text style="caption" color="secondary">{s.hintZone}</Text> : null;

  const repeatsRow = mode !== "all" ? (
    <HStack spacing={8} align="center" fillWidth>
      <Text style="subheadline">{s.repeats}</Text><Spacer />
      <Picker style="segmented" value={String(repeats)} options={[1, 2, 3].map((n) => ({ value: String(n), label: `${n}×` }))} onChange={({ value }) => setRepeats(Number(value))} accessibilityLabel={s.repeats} width={150} />
    </HStack>
  ) : null;

  const cleanLabel = mode === "room" && rooms.length ? s.cleanRooms(rooms.length) : mode === "zone" && zones.length ? s.cleanZones(zones.length) : s.clean[mode];
  const actions = (
    <VStack spacing={8} fillWidth>
      {busy ? (
        <VStack spacing={8} fillWidth>
          <HStack fillWidth>
            {cleaning ? <Action label={s.pause} icon="mdi:pause" onPress={() => void run("vacuum", "pause", {}, s.toast.pause)} />
              : <Action label={s.resume} icon="mdi:play" onPress={() => void run("vacuum", "start", {}, s.toast.resume)} />}
          </HStack>
          <HStack spacing={8} fillWidth>
            <Action label={stopAndDock ? s.stopDock : s.stop} icon="mdi:stop" color="error" onPress={stop} />
            <Action label={s.dock} icon="mdi:home-import-outline" color="secondary" onPress={() => void run("vacuum", "return_to_base", {}, s.toast.dock)} />
          </HStack>
        </VStack>
      ) : (
        <VStack spacing={8} fillWidth>
          <HStack fillWidth><Action label={cleanLabel} icon="mdi:play" disabled={unavailable} onPress={clean} /></HStack>
          <HStack spacing={8} fillWidth>
            {(mode === "room" && rooms.length) || (mode === "zone" && zones.length) ? <Action label={s.clear} icon="mdi:close" color="secondary" onPress={() => (mode === "room" ? setRooms([]) : setZones([]))} /> : null}
            <Action label={s.dock} icon="mdi:home-import-outline" color="secondary" disabled={unavailable || state === "docked"} onPress={() => void run("vacuum", "return_to_base", {}, s.toast.dock)} />
          </HStack>
        </VStack>
      )}
    </VStack>
  );

  const battery = num(a.battery_level);
  const header = (
    <HStack spacing={10} align="center" fillWidth>
      <Icon name="mdi:robot-vacuum" size={24} color={cleaning ? "accent" : unavailable ? "off" : "primary"} padding={8} background={cleaning ? "accent" : "secondary"} backgroundOpacity={0.15} cornerRadius={20} />
      <VStack spacing={2} align="leading">
        <Text weight="semibold" lineLimit={1}>{name}</Text>
        <Text style="subheadline" color="secondary" lineLimit={1}>{unavailable ? s.unavailable : str(a.status) ?? s.state[state] ?? state}</Text>
      </VStack>
      <Spacer />
      {battery !== undefined ? <HStack spacing={2} align="center"><Icon name={battery > 80 ? "mdi:battery" : battery > 30 ? "mdi:battery-60" : "mdi:battery-20"} size={18} color={battery > 20 ? "success" : "error"} /><Text style="subheadline" monospacedDigit>{`${Math.round(battery)}%`}</Text></HStack> : null}
    </HStack>
  );

  const controls = (
    <VStack spacing={10} fillWidth>
      <Picker style="segmented" fillWidth value={mode} options={(["all", "room", "zone"] as const).filter((m) => m !== "zone" || placed).map((m) => ({ value: m, label: s.mode[m] }))}
        onChange={({ value }) => { setMode(value as Mode); setMessage(null); }} accessibilityLabel={s.mode.all} disabled={unavailable || busy} />
      {selection}
      {repeatsRow}
      {message ? <Text style="subheadline" color={message.error ? "error" : "secondary"}>{message.text}</Text> : null}
      {actions}
    </VStack>
  );

  const mapBlock = (
    <VStack spacing={6} fillWidth align="center">
      {notice ? <Text style="caption" color="warning">{notice}</Text> : null}
      {mapView}
    </VStack>
  );

  return landscape ? (
    <VStack spacing={10} align="leading" fillWidth>
      {header}
      <HStack spacing={12} align="top" fillWidth>
        <VStack width={320} spacing={10}>{controls}</VStack>
        {mapBlock}
      </HStack>
    </VStack>
  ) : (
    <VStack spacing={10} align="leading" fillWidth>
      {header}
      {mapBlock}
      {controls}
    </VStack>
  );
}
