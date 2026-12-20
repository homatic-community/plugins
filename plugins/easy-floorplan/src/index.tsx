import { useState, type ReactElement } from "react";
import {
  HStack, Icon, Image, Path, Picker, Pressable, Text, VStack, ZStack,
  entityIcon, stateActive, useAction, useConfig, useEntities, useLayout, useLocale, useTheme,
  type HassEntity, type HomaticError, type JSONValue,
} from "@homatic/sdk";
import {
  TINTS, arcD, centroid, clamp, colorOf, display, floorTarget, floorsOf, inPolygon, isObj, lineD, list, name, num, offline, openFraction,
  paletteOf, polyD, pt, ptsOf, rectPoly, rotator, ruleFor, str, toggles, type Obj, type Pt,
} from "./model.ts";
import { strings } from "./strings.ts";

const MIN_TAP = 40;

export default function EasyFloorplan() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width, viewportWidth, viewportHeight } = useLayout();
  const { colorScheme } = useTheme();
  const all = useEntities();
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const ent = (id: unknown) => (str(id) ? byId.get(str(id)!) : undefined);
  const run = useAction();
  const floors = floorsOf(config);
  const defaultIndex = Math.max(0, floors.findIndex((f) => f.id === str(config.defaultFloor)));
  const [floorIndex, setFloorIndex] = useState(defaultIndex);
  const [error, setError] = useState<string | null>(null);
  const floor = floors[clamp(floorIndex, 0, floors.length - 1)]!;
  const palette = paletteOf(config.palette);
  const col = (v: unknown) => colorOf(v, palette);

  const W = clamp(num(config.width) ?? 1000, 10, 100000), H = clamp(num(config.height) ?? 600, 10, 100000);
  const portrait = viewportHeight >= viewportWidth;
  const rotation = num(portrait ? config.rotationPortrait : config.rotationLandscape) ?? num(config.rotation) ?? 0;
  const rot = rotator(rotation, W, H);
  const D = Math.max(160, Math.round(width) - 8);
  const k = D / rot.w;
  const Dh = Math.round(rot.h * k);
  const P = (p: Pt): Pt => { const q = rot.f(p); return { x: q.x * k, y: q.y * k }; };
  const at = (p: Pt) => ({ offsetX: Math.round(p.x - D / 2), offsetY: Math.round(p.y - Dh / 2) });
  const common = { viewBox: `0 0 ${D} ${Dh}`, width: D, height: Dh } as const;
  // Overlay sizes: `plan` scales with the drawing (canvas units), `fixed` (the default) are points.
  const planScale = config.overlayScale === "plan";
  const sz = (v: number) => (planScale ? v * k : v);

  const dark = colorScheme === "dark";
  const paper = col(config.background) ?? (dark ? "#1e1f22" : "#f7f6f2");
  const wallColor = dark ? "#c9c9c9" : "#3c3c3c";
  const dim = config.offlineStyle === "none" ? 1 : 0.4;

  const act = (a: unknown, entityId: string | undefined) => {
    if (!isObj(a) && typeof a !== "string") return;
    const action = (typeof a === "string" ? { action: a } : a) as Record<string, JSONValue>;
    setError(null);
    run(action, entityId).catch((e: HomaticError) => { if (e?.code !== "EUNAVAILABLE") setError(s.failed); });
  };
  const gestures = (o: Obj, entityId: string | undefined, fallback?: Record<string, JSONValue>) => ({
    onPress: () => act(o.tap_action ?? fallback, entityId),
    onLongPress: o.hold_action ? () => act(o.hold_action, entityId) : undefined,
    onDoubleTap: o.double_tap_action ? () => act(o.double_tap_action, entityId) : undefined,
  });

  const back: ReactElement[] = [], front: ReactElement[] = [];

  // Background image of the floor.
  const img = floor.image && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(floor.image) ? floor.image : undefined;
  if (img) back.push(<Image key="img" path={img} contentMode={floor.imageFit === "contain" ? "fit" : "fill"} width={D} height={Dh} opacity={clamp(floor.imageOpacity ?? 1, 0, 1)} />);

  // Areas (rooms): fill, outline and name.
  const areaPolys = floor.areas.map((a, i) => ({ a, i, poly: ptsOf(a.points) })).filter((x) => x.poly.length > 2);
  areaPolys.forEach(({ a, i, poly }) => {
    const e = ent(a.entity);
    const active = !!e && stateActive(e);
    const rule = ruleFor(a.stateColor, e, e?.state);
    const base = col(a.color) ?? (config.roomTints === "auto" ? TINTS[i % TINTS.length]! : "accent");
    const fill = rule?.color ? col(rule.color) ?? base : active ? col(a.activeColor) ?? base : base;
    const opacity = clamp(num(active || rule ? a.activeOpacity ?? a.opacity : a.opacity) ?? (active ? 0.35 : 0.25), 0, 1);
    const d = polyD([poly.map(P)]);
    back.push(<Path key={`a${i}`} d={d} fill={fill} opacity={opacity} {...common} />);
    const border = col(a.borderColor);
    if (border || num(a.borderWidth)) back.push(<Path key={`ab${i}`} d={d} stroke={border ?? fill} strokeWidth={clamp((num(a.borderWidth) ?? 4) * k, 0.5, 12)} {...common} />);
  });

  // Furniture: plain boxes (the symbol drawings are SVG art the app can't load), coloured by state.
  floor.furniture.forEach((f, i) => {
    const c = pt(f), w = num(f.w), h = num(f.h);
    if (!c || !w || !h) return;
    const e = ent(f.entity);
    const rule = ruleFor(f.stateColor, e, e?.state);
    const color = col(rule?.color) ?? (e && stateActive(e) ? col(f.activeColor) : undefined) ?? col(f.color) ?? "#9e9e9e";
    const poly = rectPoly(c.x, c.y, w, h, num(f.angle) ?? 0).map(P);
    back.push(<Path key={`f${i}`} d={polyD([poly])} fill={color} stroke={color} strokeWidth={1} opacity={0.55} {...common} />);
  });

  // Walls, grouped by stroke width.
  const groups = new Map<number, [Pt, Pt][]>();
  for (const w of floor.walls) {
    const x1 = num(w.x1), y1 = num(w.y1), x2 = num(w.x2), y2 = num(w.y2);
    if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) continue;
    const t = Math.round(clamp(num(w.thickness) ?? 8, 1, 10) * (w.kind === "railing" ? 0.4 : 1) * 10) / 10;
    groups.set(t, [...(groups.get(t) ?? []), [P({ x: x1, y: y1 }), P({ x: x2, y: y2 })]]);
  }
  for (const [t, segs] of groups) back.push(<Path key={`w${t}`} d={lineD(segs)} stroke={wallColor} strokeWidth={Math.max(1, t * k)} lineCap="square" {...common} />);

  // Openings: the gap in the wall, then the leaf/sash by state.
  floor.openings.forEach((o, i) => {
    const c = pt(o), L = num(o.length);
    if (!c || !L) return;
    const type = str(o.type) ?? "door";
    const ang = ((num(o.angle) ?? 0) * Math.PI) / 180;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const e = ent(o.entity), e2 = ent(o.secondaryEntity);
    const f = type === "passage" ? 1 : openFraction(e, o.invert === true);
    const color = f > 0 ? col(o.activeColor) ?? "accent" : col(o.inactiveColor) ?? wallColor;
    const a = { x: c.x - (ux * L) / 2, y: c.y - (uy * L) / 2 }, b = { x: c.x + (ux * L) / 2, y: c.y + (uy * L) / 2 };
    const thick = Math.max(2, 10 * k);
    if (type === "skylight") {
      const poly = rectPoly(c.x, c.y, L, num(o.width) ?? L * 0.62, num(o.angle) ?? 0).map(P);
      back.push(<Path key={`o${i}`} d={polyD([poly])} fill={f > 0 ? color : "#90caf9"} stroke={wallColor} strokeWidth={1} opacity={0.8} {...common} />);
    } else {
      back.push(<Path key={`og${i}`} d={lineD([[P(a), P(b)]])} stroke={paper} strokeWidth={thick} lineCap="butt" {...common} />);
      const motion = str(o.motion) ?? "swing";
      if (type !== "passage" && motion !== "fixed") {
        const side = o.flipV === true ? -1 : 1;
        const leaves = (o.sash === "double" ? [[a, 0.5, 1], [b, 0.5, -1]] : [[o.flipH === true ? b : a, 1, o.flipH === true ? -1 : 1]]) as [Pt, number, number][];
        leaves.forEach(([hinge, share, dir], n) => {
          const fr = n === 1 && e2 ? openFraction(e2, o.invert === true) : f;
          const len = L * share;
          if (motion === "swing" || motion === "awning") {
            const base = Math.atan2(uy * dir, ux * dir);
            const swing = base - side * dir * fr * (Math.PI / 2) * (type === "window" ? 0.6 : 1);
            const tip = { x: hinge.x + len * Math.cos(swing), y: hinge.y + len * Math.sin(swing) };
            front.push(<Path key={`ol${i}-${n}`} d={lineD([[P(hinge), P(tip)]])} stroke={fr > 0 ? color : col(o.inactiveColor) ?? wallColor} strokeWidth={Math.max(1.5, 3 * k)} lineCap="round" {...common} />);
            if (fr > 0 && rot.deg === 0) front.push(<Path key={`oa${i}-${n}`} d={arcD(P(hinge), len * k, Math.min(base, swing), Math.max(base, swing))} stroke={color} strokeWidth={1} dash={[3, 3]} {...common} />);
          } else {
            // slide / roll: the leaf shrinks towards its hinge as it opens.
            const tip = { x: hinge.x + dir * ux * len * (1 - fr), y: hinge.y + dir * uy * len * (1 - fr) };
            if (fr < 1) front.push(<Path key={`ol${i}-${n}`} d={lineD([[P(hinge), P(tip)]])} stroke={col(o.inactiveColor) ?? wallColor} strokeWidth={Math.max(1.5, 3 * k)} {...common} />);
          }
        });
        if (type === "window" && f === 0) front.push(<Path key={`ow${i}`} d={lineD([[P(a), P(b)]])} stroke="#64b5f6" strokeWidth={Math.max(1, 1.5 * k)} {...common} />);
      }
    }
    // Tapping an opening: its own icon when shown, else a small target in its middle.
    const entityId = str(o.entity) ?? str(o.shutterEntity);
    const fallback: Record<string, JSONValue> | undefined = entityId?.startsWith("cover.") ? { action: "toggle" } : entityId ? { action: "more-info" } : undefined;
    if (entityId && (o.showIcon === true || o.tap_action || o.hold_action)) {
      const icon = str(o.icon) ?? (e ? entityIcon(e) : "mdi:door");
      const p = P(c);
      front.push(
        <Pressable key={`ot${i}`} accessibilityLabel={name(e, entityId)} width={MIN_TAP} height={MIN_TAP} {...at(p)} {...gestures(o, entityId, fallback)}>
          <VStack width={MIN_TAP} height={MIN_TAP} align="center">
            {o.showIcon === true ? <Icon name={icon} size={18} color={f > 0 ? color : "secondary"} padding={4} background={paper} backgroundOpacity={0.9} cornerRadius={12} /> : null}
          </VStack>
        </Pressable>,
      );
    }
  });

  // Area names on top of walls.
  areaPolys.forEach(({ a, i, poly }) => {
    const label = str(a.name);
    if (!label || a.showName === false) return;
    front.push(<Text key={`an${i}`} size={Math.round(clamp(sz(num(a.labelSize) ?? 14), 8, 40))} weight="medium" color={dark ? "#e0e0e0" : "#37474f"} lineLimit={1} {...at(P(centroid(poly)))}>{label}</Text>);
  });

  // Trackers: a dot (two sensors) or a line (one) inside their rectangle.
  floor.trackers.forEach((t, i) => {
    const x0 = num(t.x), y0 = num(t.y), w = num(t.w), h = num(t.h);
    if (x0 === undefined || y0 === undefined || !w || !h) return;
    const axis = (sn: unknown): number | undefined => {
      if (!isObj(sn)) return undefined;
      const e = ent(sn.entity);
      const v = num(e?.state), lo = num(sn.min) ?? 0, hi = num(sn.max) ?? 1;
      if (v === undefined || offline(e) || hi === lo) return undefined;
      const pres = isObj(sn.presence) ? ent(sn.presence.entity) : undefined;
      if (isObj(sn.presence) && (!pres || offline(pres) || (pres.state === "on") === (sn.presence.invert === true))) return undefined;
      const fr = clamp((v - lo) / (hi - lo), 0, 1);
      return sn.invert === true ? 1 - fr : fr;
    };
    const fx = axis(t.xSensor), fy = axis(t.ySensor);
    if (fx === undefined && fy === undefined) return;
    const color = col(t.color) ?? "accent";
    if (fx !== undefined && fy !== undefined) {
      const dot = Math.round(clamp(sz(num(t.dotSize) ?? 16), 8, 40));
      front.push(<VStack key={`t${i}`} width={dot} height={dot} cornerRadius={Math.min(24, dot / 2)} background={color} backgroundOpacity={0.9} borderColor="#ffffff" borderWidth={2} {...at(P({ x: x0 + fx * w, y: y0 + fy * h }))} />);
    } else {
      const seg: [Pt, Pt] = fx !== undefined ? [{ x: x0 + fx * w, y: y0 }, { x: x0 + fx * w, y: y0 + h }] : [{ x: x0, y: y0 + fy! * h }, { x: x0 + w, y: y0 + fy! * h }];
      front.push(<Path key={`t${i}`} d={lineD([[P(seg[0]), P(seg[1])]])} stroke={color} strokeWidth={3} opacity={0.6} lineCap="round" {...common} />);
    }
  });

  // Free texts, optionally with an entity's value.
  floor.texts.forEach((t, i) => {
    const p = pt(t);
    if (!p) return;
    const e = ent(t.entity);
    const prefix = str(t.text) ?? "";
    const text = t.entity ? [prefix, display(e, str(t.attribute))].filter(Boolean).join(" ") : prefix;
    if (!text) return;
    front.push(<Text key={`x${i}`} size={Math.round(clamp(sz(num(t.size) ?? 16), 8, 96))} color={col(t.color) ?? (dark ? "#eeeeee" : "#212121")} lineLimit={2} {...at(P(p))}>{text}</Text>);
  });

  // Furniture that changes floor or has actions: a round icon in its middle.
  floor.furniture.forEach((f, i) => {
    const c = pt(f);
    if (!c || f.showIcon === false) return;
    const target = f.goToFloor !== undefined ? floorTarget(f.goToFloor, floorIndex, floors, config.defaultFloor) : undefined;
    if (target === undefined && !f.tap_action && !f.hold_action && !f.double_tap_action) return;
    const entityId = str(f.entity);
    const label = target !== undefined ? s.goTo(floors[target]!.name) : str(f.type) ?? s.furniture;
    const g = gestures(f, entityId);
    front.push(
      <Pressable key={`fi${i}`} accessibilityLabel={label} width={MIN_TAP} height={MIN_TAP} {...at(P(c))} {...g}
        onPress={f.tap_action || target === undefined ? g.onPress : () => setFloorIndex(target)}>
        <VStack width={MIN_TAP} height={MIN_TAP} align="center">
          <Icon name={target !== undefined ? (target > floorIndex ? "mdi:stairs-up" : "mdi:stairs-down") : "mdi:gesture-tap"} size={18} color="primary" padding={5} background={paper} backgroundOpacity={0.95} cornerRadius={14} />
        </VStack>
      </Pressable>,
    );
  });

  // Devices: badge + label line, with the original's default actions.
  floor.items.forEach((it, i) => {
    const p = pt(it);
    if (!p) return;
    const id = str(it.entity);
    const e = ent(it.entity);
    const off = !!id && offline(e);
    const active = !!e && !off && stateActive(e);
    if (it.hideWhenInactive === true && !active) return;
    const value = e ? (str(it.attribute) ? e.attributes[str(it.attribute)!] : e.state) : undefined;
    const rule = ruleFor(it.stateColor, e, value);
    const color = col(rule?.color) ?? (active ? col(it.activeColor) ?? "accent" : col(it.inactiveColor) ?? "secondary");
    const size = Math.round(clamp(sz(num(it.size) ?? 34), 16, 64));
    const content = str(it.badgeContent) ?? (it.showIcon === false ? "none" : "icon");
    const icon = rule?.icon ?? str(it.icon) ?? (e ? entityIcon(e) : "mdi:map-marker");
    const n = num(value);
    const decimals = num(it.badgeDecimals);
    const valueText = n !== undefined ? (decimals !== undefined ? n.toFixed(clamp(Math.round(decimals), 0, 4)) : size < 28 ? String(Math.round(n)) : String(Math.round(n * 10) / 10)) : undefined;
    const picture = content === "picture" && !off ? (str(it.picture) && /^\/local\//.test(str(it.picture)!) ? { path: str(it.picture)! } : e?.attributes.entity_picture ? { entity: id! } : undefined) : undefined;
    const badge = content === "none" ? null
      : picture ? <Image {...picture} width={size} height={size} contentMode="fill" cornerRadius={Math.min(24, size / 2)} />
      : content === "value" && valueText !== undefined ? <Text size={Math.max(8, Math.round(size * 0.36))} weight="bold" color={active || rule ? "#ffffff" : "primary"} width={size} height={size} alignment="center" background={color} backgroundOpacity={active || rule ? 0.95 : 0.2} cornerRadius={Math.min(24, size / 2)} lineLimit={1} padding={2}>{valueText}</Text>
      : <Icon name={icon} size={Math.max(8, Math.round(size * 0.55))} color={active || rule ? "#ffffff" : color} width={size} height={size} background={color} backgroundOpacity={active || rule ? 0.95 : 0.2} cornerRadius={Math.min(24, size / 2)} />;
    const showState = it.showState ?? (!!id && /^(sensor|binary_sensor)\./.test(id));
    const line = [it.showName === true ? str(it.name) ?? (id ? name(e, id) : undefined) : undefined, showState && id ? display(e, str(it.attribute)) : undefined].filter(Boolean).join(" · ");
    const readings = [...(str(it.secondaryEntity) ? [{ entity: it.secondaryEntity, attribute: it.secondaryAttribute }] : []), ...list(it.readings)]
      .slice(0, 4).map((r) => display(ent(r.entity), str(r.attribute)));
    const labelSize = Math.round(clamp(sz(num(it.labelSize) ?? 12), 8, 24));
    const labels = [line, ...readings].filter(Boolean);
    const pos = str(it.labelPosition) ?? "below";
    const c = P(p);
    const label = labels.length ? (
      <VStack key={`il${i}`} spacing={0} align="center" opacity={off ? dim : 1}
        {...at({ x: c.x + (pos === "left" ? -(size / 2 + 6 + labelSize * 2) : pos === "right" ? size / 2 + 6 + labelSize * 2 : 0), y: c.y + (pos === "above" ? -(size / 2 + labelSize * labels.length * 0.7) : pos === "below" || pos === "auto" ? size / 2 + labelSize * labels.length * 0.7 : 0) })}>
        {labels.map((t, j) => <Text key={j} size={j ? Math.max(8, labelSize - 1) : labelSize} color={dark ? "#eeeeee" : "#212121"} lineLimit={1} padding={1} background={paper} backgroundOpacity={0.7} cornerRadius={4}>{t}</Text>)}
      </VStack>
    ) : null;
    const fallback: Record<string, JSONValue> | undefined = toggles(id) ? { action: "toggle" } : id ? { action: "more-info" } : undefined;
    if (it.glow === true && active && id?.startsWith("light.")) {
      const r = clamp((num(it.glowRadius) ?? 140) * k * ((num(e!.attributes.brightness) ?? 255) / 255), 8, 400);
      const rgb = Array.isArray(e!.attributes.rgb_color) ? (e!.attributes.rgb_color as number[]) : undefined;
      const glow = rgb ? `#${rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("")}` : col(it.glowColor) ?? "#ffd9a0";
      back.push(<Path key={`g${i}`} d={arcD(c, r, 0, Math.PI * 1.999) + "Z"} fill={glow} opacity={0.3} {...common} />);
    }
    if (badge) {
      const tap = Math.max(MIN_TAP, size);
      front.push(
        <Pressable key={`i${i}`} accessibilityLabel={str(it.name) ?? (id ? name(e, id) : s.device)} width={tap} height={tap} opacity={off ? dim : 1} {...at(c)} {...gestures(it, id, fallback)}>
          <VStack width={tap} height={tap} align="center">{badge}</VStack>
        </Pressable>,
      );
    }
    if (label) front.push(label);
  });

  // Rooms, and furniture without an icon, run their tap action where they are tapped.
  const tappable = [
    ...areaPolys.filter(({ a }) => a.tap_action).map(({ a, poly }) => ({ o: a, poly })),
    ...floor.furniture.filter((f) => f.tap_action && f.showIcon === false && pt(f) && num(f.w) && num(f.h)).map((f) => ({ o: f, poly: rectPoly(pt(f)!.x, pt(f)!.y, num(f.w)!, num(f.h)!, num(f.angle) ?? 0) })),
  ];
  const tapPlan = ({ x, y }: { x: number; y: number }) => {
    const p = { x: x * D, y: y * Dh };
    // Furniture lies on top of rooms: test it first.
    const hit = [...tappable].reverse().find((t) => inPolygon(p, t.poly.map(P)));
    if (hit) act(hit.o.tap_action, str(hit.o.entity));
  };

  const switcher = floors.length > 1 ? (
    <Picker style={floors.length <= 4 ? "segmented" : "menu"} fillWidth={floors.length <= 4} value={floor.id} accessibilityLabel={s.floor}
      options={floors.map((f) => ({ value: f.id, label: (floors.length > 3 ? f.short : undefined) ?? f.name }))}
      onChange={({ value }) => { const i = floors.findIndex((f) => f.id === value); if (i >= 0) setFloorIndex(i); }} />
  ) : null;
  const title = str(config.title);

  if (!floors.some((f) => f.walls.length || f.items.length || f.areas.length || f.image)) {
    return (
      <VStack spacing={8} align="leading" fillWidth>
        {title ? <Text style="headline">{title}</Text> : null}
        <Text color="secondary">{s.empty}</Text>
      </VStack>
    );
  }

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {title || switcher ? (
        <HStack spacing={8} align="center" fillWidth>
          {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
          {switcher}
        </HStack>
      ) : null}
      <ZStack width={D} height={Dh} background={paper} backgroundOpacity={1} cornerRadius={10}>
        {tappable.length ? (
          <Pressable accessibilityLabel={s.plan} width={D} height={Dh} onTapLocation={tapPlan}>
            <ZStack width={D} height={Dh}>{back}</ZStack>
          </Pressable>
        ) : back}
        {front}
      </ZStack>
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
