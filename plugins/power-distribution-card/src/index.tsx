import { useState, type ReactNode } from "react";
import { ChildCard, HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale, useNow, type HomaticError } from "@homatic/sdk";
import { PRESETS, batteryIcon, compareColor, formatValue, readValue, totals, type Item } from "./model.ts";
import { strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, numOf, objs, round2, str, type Obj } from "./util.ts";

export default function PowerDistributionCard() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const animation = str(cfg.animation) ?? "flash";
  const tick = useNow(animation === "flash" ? 1000 : 3_600_000);
  const [failed, setFailed] = useState<string | null>(null);
  const ents = Object.fromEntries(all.map((e) => [e.entity_id, e]));
  const go = (action: unknown, entity: string | undefined) => {
    setFailed(null);
    if (!isObj(action) || action.action === "none") return;
    void run(action, entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };

  const items: Item[] = (Array.isArray(cfg.entities) ? cfg.entities : []).map((d, idx) => {
    const def: Obj = typeof d === "string" ? { entity: d } : isObj(d) ? d : {};
    const entity = str(def.entity), presetKey = str(def.preset);
    const preset = presetKey ? PRESETS[presetKey] : undefined;
    const placeholder = (!entity && !presetKey) || presetKey === "placeholder";
    const e = entity ? ents[entity] : undefined;
    let v = readValue(e, def);
    const threshold = numOf(def.threshold);
    if (v !== undefined && threshold !== undefined && Math.abs(v) < threshold) v = 0;
    const isUnit = e ? String(e.attributes.unit_of_measurement ?? "W") : "W";
    return {
      idx, def, entity, placeholder, preset: presetKey, value: v, raw: v,
      name: str(def.name) ?? (preset ? s[preset.name] : String(e?.attributes.friendly_name ?? entity ?? "")),
      icon: str(def.icon) ?? preset?.icon ?? str(e?.attributes.icon) ?? "mdi:flash",
      producer: def.producer !== undefined ? boolOf(def.producer, false) : preset?.producer ?? false,
      consumer: def.consumer !== undefined ? boolOf(def.consumer, false) : preset?.consumer ?? false,
      excluded: boolOf(def.calc_excluded, false), unit: isUnit,
    };
  });
  if (!items.length) return <Text color="error">{s.noEntities}</Text>;
  const tot = totals(items);

  const center = isObj(cfg.center) ? cfg.center : {};
  const centerType = str(center.type) ?? "none";
  const W = Math.round(width);
  const colW = centerType === "none" ? Math.floor((W - 8) / 2) : Math.floor((W - 16) * 0.32);
  const centerW = W - 2 * colW - 32; // three 8 pt gaps and the 8 pt spacer beside the centre
  const flash = animation === "flash" && Math.floor(tick / 1000) % 2 === 0;

  const arrow = (it: Item, left: boolean): ReactNode => {
    if (boolOf(it.def.hide_arrows, false) || it.value === undefined) return null;
    const th = numOf(it.def.color_threshold) ?? 0;
    const active = Math.abs(it.value) > 0 && it.value !== th;
    if (!active) return <Icon name="mdi:minus" size={14} color="secondary" />;
    // positive = production flows towards the centre
    let towardsCenter = it.value > 0;
    if (boolOf(it.def.invert_arrow, false)) towardsCenter = !towardsCenter;
    const pointsRight = left ? towardsCenter : !towardsCenter;
    const color = compareColor(it.def.arrow_color, it.value, th) ?? "primary";
    if (animation === "slide") {
      return (
        <ZStack width={26} height={14}>
          <Path d={pointsRight ? "M2 7H24" : "M24 7H2"} stroke={color} strokeWidth={2} dash={[3, 5]} flowSpeed={pointsRight ? 14 : -14} lineCap="round" viewBox="0 0 26 14" width={26} height={14} />
          <Icon name={pointsRight ? "mdi:chevron-right" : "mdi:chevron-left"} size={12} color={color} offsetX={pointsRight ? 7 : -7} />
        </ZStack>
      );
    }
    return <Icon name={pointsRight ? "mdi:arrow-right" : "mdi:arrow-left"} size={16} color={color} opacity={animation === "flash" && flash ? 0.35 : 1} />;
  };

  const itemNode = (it: Item, left: boolean): ReactNode => {
    if (it.placeholder) return <VStack key={`p${it.idx}`} spacing={0} width={colW} height={72} />;
    const d = it.def;
    const th = numOf(d.color_threshold) ?? 0;
    const abs = d.display_abs !== undefined ? boolOf(d.display_abs, true) : !!it.preset;
    const missing = it.entity !== undefined && !ents[it.entity];
    const fv = it.value === undefined ? undefined : formatValue(it.value, d, language, { abs });
    const iconColor = it.value !== undefined ? compareColor(d.icon_color, it.value, th) : undefined;
    // battery: level icon + percentage; grid: bought / sold readouts
    const pct = numOf(ents[str(d.battery_percentage_entity) ?? ""]?.state);
    const icon = it.preset === "battery" && pct !== undefined && !str(d.icon) ? batteryIcon(pct) : it.icon;
    const buy = numOf(ents[str(d.grid_buy_entity) ?? ""]?.state), sell = numOf(ents[str(d.grid_sell_entity) ?? ""]?.state);
    const secE = ents[str(d.secondary_info_entity) ?? ""];
    const secAttr = str(d.secondary_info_attribute);
    const secRaw = secE ? (secAttr ? secE.attributes[secAttr] : secE.state) : undefined;
    const secN = numOf(secRaw);
    const sec = secE && secRaw !== undefined ? (secN !== undefined ? `${new Intl.NumberFormat(language, { maximumFractionDigits: clamp(numOf(d.secondary_info_decimals) ?? 1, 0, 6) }).format(secN)}${secAttr ? "" : secE.attributes.unit_of_measurement ? ` ${secE.attributes.unit_of_measurement}` : ""}` : String(secRaw)) : undefined;
    const name = boolOf(d.secondary_info_replace_name, false) && sec ? sec : it.name;
    const body = (
      <VStack spacing={2} align="center" width={colW}>
        <HStack spacing={4} align="center">{left ? null : arrow(it, left)}<Icon name={icon} size={26} color={iconColor ?? "primary"} />{left ? arrow(it, left) : null}</HStack>
        <Text size={11} color="secondary" lineLimit={2}>{missing ? s.missing(it.entity!) : name}</Text>
        <Text size={13} weight="semibold" monospacedDigit lineLimit={1}>{fv ? `${fv.text} ${fv.unit}` : "–"}</Text>
        {sec && !boolOf(d.secondary_info_replace_name, false) ? <Text size={10} color="secondary" lineLimit={1}>{sec}</Text> : null}
        {it.preset === "battery" && pct !== undefined ? <Text size={10} color="secondary">{`${Math.round(pct)} %`}</Text> : null}
        {it.preset === "grid" && (buy !== undefined || sell !== undefined) ? <HStack spacing={4} align="center">{buy !== undefined ? <Text size={10} color="secondary">{`↓ ${buy}`}</Text> : null}{sell !== undefined ? <Text size={10} color="secondary">{`↑ ${sell}`}</Text> : null}</HStack> : null}
      </VStack>
    );
    return (
      <Pressable key={`i${it.idx}`} onPress={() => go(d.tap_action ?? (it.entity ? { action: "more-info" } : undefined), it.entity)} onDoubleTap={d.double_tap_action ? () => go(d.double_tap_action, it.entity) : undefined}>
        {body}
      </Pressable>
    );
  };

  const leftItems = items.filter((_, i) => i % 2 === 0), rightItems = items.filter((_, i) => i % 2 === 1);

  // ---- centre ----
  const bars = (): ReactNode => {
    const list = objs(center.bars);
    const bw = clamp(Math.floor((centerW - 8) / Math.max(list.length, 1)) - 6, 14, 30), bh = 76;
    const cw = Math.max(bw + 8, Math.floor((centerW - 2 * (list.length - 1)) / Math.max(list.length, 1)));
    const cells = list.map((b, i) => {
      const preset = str(b.preset);
      const e = str(b.entity) ? ents[str(b.entity)!] : undefined;
      let v: number | undefined;
      if (preset === "autarky") v = tot.autarky; else if (preset === "ratio") v = tot.ratio;
      else { const n = readValue(e, b); v = n === undefined ? undefined : n; }
      const lo = numOf(b.lower_bound) ?? 0, hi = numOf(b.upper_bound) ?? 100;
      const f = v === undefined ? 0 : clamp((v - lo) / (hi - lo || 1), 0, 1);
      const color = colourOf(b.bar_color) ?? "accent", bg = colourOf(b.bar_bg_color) ?? "secondary";
      const unit = str(b.unit_of_measurement) ?? (preset === "autarky" || preset === "ratio" || !preset ? "%" : "");
      const name = str(b.name) ?? (preset === "autarky" ? s.autarky : preset === "ratio" ? s.ratio : String(e?.attributes.friendly_name ?? ""));
      const valueText = v === undefined ? "–" : `${Math.round(v)}${unit ? ` ${unit}` : ""}`;
      const fill = f > 0 ? `M0 ${round2(bh * (1 - f))}H${bw}V${bh}H0Z` : "";
      return (
        <Pressable key={i} onPress={() => go(b.tap_action ?? (e ? { action: "more-info" } : undefined), str(b.entity))} onDoubleTap={b.double_tap_action ? () => go(b.double_tap_action, str(b.entity)) : undefined}>
          <VStack spacing={2} align="center" width={cw}>
            <Text size={clamp(Math.floor(cw / (0.64 * valueText.length)), 8, 11)} weight="semibold" monospacedDigit lineLimit={1}>{valueText}</Text>
            <ZStack width={bw} height={bh} cornerRadius={4}>
              <Path d={`M0 0H${bw}V${bh}H0Z`} fill={bg} opacity={0.25} viewBox={`0 0 ${bw} ${bh}`} width={bw} height={bh} />
              {fill ? <Path d={fill} fill={color} viewBox={`0 0 ${bw} ${bh}`} width={bw} height={bh} /> : null}
            </ZStack>
            <Text size={10} color="secondary" lineLimit={1}>{name}</Text>
          </VStack>
        </Pressable>
      );
    });
    return <HStack spacing={2} align="bottom">{cells}</HStack>;
  };
  const centerNode: ReactNode = centerType === "bars" ? <VStack key="c" spacing={0} align="center" width={centerW}>{bars()}</VStack> : centerType === "card" && isObj(center.card) ? <VStack key="c" spacing={0} width={centerW}><ChildCard configPath="center.card" /></VStack> : null;

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline">{str(cfg.title)!}</Text> : null}
      <HStack spacing={8} align="center">
        <VStack spacing={12} align="center" width={colW}>{leftItems.map((it) => itemNode(it, true))}</VStack>
        {centerNode}
        {centerType === "none" ? null : <Spacer />}
        <VStack spacing={12} align="center" width={colW}>{rightItems.map((it) => itemNode(it, false))}</VStack>
      </HStack>
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
