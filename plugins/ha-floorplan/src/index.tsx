import { useState, type ReactElement } from "react";
import {
  Icon, Image, Pressable, Text, VStack, ZStack,
  entityIcon, stateActive, useAction, useConfig, useEntities, useLayout, useLocale,
  type HomaticError,
} from "@homatic/sdk";
import { actionFor, chooseImage, clamp, isObj, num, positionOf, steps, str, subjects, textSet, type Obj, type Subject, type Trigger } from "./model.ts";
import { strings } from "./strings.ts";

const MIN_TAP = 40;
const VALUE_DOMAINS = /^(sensor|input_number|number|counter|input_text|input_select|select|weather|climate)\./;

export default function Floorplan() {
  const config = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const { width, viewportWidth } = useLayout();
  const all = useEntities();
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const run = useAction();
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const title = str(config.title);

  const head = title ? <Text style="headline">{title}</Text> : null;
  if (typeof config.config === "string") return <VStack spacing={8} align="leading" fillWidth>{head}<Text color="warning">{s.configFile}</Text></VStack>;
  if (!isObj(config.config)) return <VStack spacing={8} align="leading" fillWidth>{head}<Text color="error">{s.noConfig}</Text></VStack>;
  const fp = config.config;
  const hm = isObj(fp.homatic) ? fp.homatic : {};
  const defaults = isObj(fp.defaults) ? fp.defaults : {};
  const rules = (Array.isArray(fp.rules) ? fp.rules : []).filter(isObj);

  // The picture and its shape (the app can't measure an image: homatic.aspect_ratio or homatic.image_size).
  const image = chooseImage(fp, viewportWidth);
  const size = Array.isArray(hm.image_size) ? hm.image_size : undefined;
  const ratio = num(hm.aspect_ratio) ?? (size && num(size[0]) && num(size[1]) ? num(size[0])! / num(size[1])! : undefined);
  const D = Math.max(160, Math.round(width) - 8);
  const Dh = Math.round(D / clamp(ratio ?? 1.5, 0.2, 5));
  const badge = Math.round(clamp(num(hm.size) ?? 32, 20, 64));

  const notices: string[] = [];
  if ("error" in image) notices.push(image.error === "svg" ? s.svg : image.error === "path" ? s.path(image.location ?? "") : s.noImage);
  if (!ratio) notices.push(s.noRatio);

  // Placed overlays: one per (entity, element) pair with a position.
  const placed: { key: string; sub: Subject; rule: Obj; x: number; y: number }[] = [];
  let unplaced = 0;
  const seen = new Set<string>();
  rules.forEach((rule, ri) => {
    for (const sub of subjects(rule)) {
      const pos = positionOf(hm.positions, sub);
      if (!pos) { unplaced++; continue; }
      const key = `${sub.element ?? ""}|${sub.entity ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      placed.push({ key: `${ri}:${key}`, sub, rule, ...pos });
    }
  });
  if (!rules.length) notices.push(s.noRules);
  else if (!placed.length) notices.push(s.noPositions);
  else if (unplaced) notices.push(s.unplaced(unplaced));

  const trigger = (rule: Obj, entity: string | undefined, t: Trigger) => {
    const list = steps(actionFor(rule, defaults, t), entity);
    const bad = list.find((x) => x.kind === "unsupported");
    setMessage(bad && bad.kind === "unsupported" ? { text: s.unsupported(bad.what), error: true } : null);
    (async () => {
      for (const st of list) if (st.kind === "run") await run(st.action, entity);
    })().catch((e: HomaticError) => { if (e?.code !== "EUNAVAILABLE") setMessage({ text: s.failed, error: true }); });
  };
  const has = (rule: Obj, t: Trigger) => actionFor(rule, defaults, t) !== undefined;

  const at = (x: number, y: number) => ({ offsetX: Math.round(x * D - D / 2), offsetY: Math.round(y * Dh - Dh / 2) });
  const overlays: ReactElement[] = placed.map(({ key, sub, rule, x, y }) => {
    const e = sub.entity ? byId.get(sub.entity) : undefined;
    const off = !!sub.entity && (!e || e.state === "unavailable" || e.state === "unknown");
    const active = !!e && !off && stateActive(e);
    const icon = str(isObj(hm.icons) ? hm.icons[sub.element ?? ""] ?? hm.icons[sub.entity ?? ""] : undefined) ?? (e ? entityIcon(e) : "mdi:gesture-tap");
    const name = str(e?.attributes.friendly_name) ?? sub.entity ?? sub.element ?? "";
    const tappable = has(rule, "tap_action") || has(rule, "hold_action") || has(rule, "double_tap_action");
    const tap = Math.max(MIN_TAP, badge);
    return (
      <Pressable key={key} accessibilityLabel={name} width={tap} height={tap} disabled={!tappable} opacity={off ? 0.45 : 1} {...at(x, y)}
        onPress={has(rule, "tap_action") ? () => trigger(rule, sub.entity, "tap_action") : undefined}
        onLongPress={has(rule, "hold_action") ? () => trigger(rule, sub.entity, "hold_action") : undefined}
        onDoubleTap={has(rule, "double_tap_action") ? () => trigger(rule, sub.entity, "double_tap_action") : undefined}>
        <VStack spacing={1} width={tap} height={tap} align="center">
          <Icon name={icon} size={Math.round(badge * 0.55)} color={active ? "#ffffff" : "primary"} width={badge} height={badge} background={active ? "accent" : "#ffffff"} backgroundOpacity={active ? 0.95 : 0.85} cornerRadius={Math.min(24, badge / 2)} />
        </VStack>
      </Pressable>
    );
  });
  const labels: ReactElement[] = placed.flatMap(({ key, sub, rule, x, y }) => {
    const e = sub.entity ? byId.get(sub.entity) : undefined;
    const unit = str(e?.attributes.unit_of_measurement);
    const text = textSet(rule) ?? (e && e.state !== "unavailable" && VALUE_DOMAINS.test(e.entity_id) ? `${e.state}${unit ? ` ${unit}` : ""}` : undefined);
    if (!text) return [];
    return [<Text key={`l${key}`} size={11} weight="semibold" color="#1c1c1e" lineLimit={1} padding={2} background="#ffffff" backgroundOpacity={0.85} cornerRadius={5}
      offsetX={Math.round(x * D - D / 2)} offsetY={Math.round(y * Dh - Dh / 2 + badge / 2 + 10)}>{text}</Text>];
  });

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {head}
      {notices.map((n, i) => <Text key={i} style="caption" color="warning">{n}</Text>)}
      <ZStack width={D} height={Dh} background="secondary" backgroundOpacity={"path" in image ? 0 : 0.1} cornerRadius={8}>
        {"path" in image ? <Image path={image.path} contentMode="fill" width={D} height={Dh} accessibilityLabel={title ?? s.plan} /> : null}
        {overlays}
        {labels}
      </ZStack>
      {message ? <Text style="caption" color={message.error ? "error" : "secondary"}>{message.text}</Text> : null}
    </VStack>
  );
}
