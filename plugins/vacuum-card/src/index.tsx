import { useState } from "react";
import { HStack, Icon, Image, Picker, Pressable, Spacer, Text, VStack, entityIcon, useConfig, useEntity, useLocale, useService, useTemplate } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { ACTION_ICON, ACTION_SERVICE, asText, batteryIcon, isTemplate, splitService, splitTarget, statsFor, toolbarFor, type ActionName, type Config, type ServiceAction, type Stat } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

/** One stat: an attribute or entity state, optionally run through the stat's `value_template`. */
function StatView({ stat, path, vacuum, subtitleFallback }: { stat: Stat; path: string; vacuum: ReturnType<typeof useEntity>; subtitleFallback: string }) {
  const src = useEntity(typeof stat.entity_id === "string" ? stat.entity_id : undefined);
  const base = typeof stat.entity_id === "string" ? src : vacuum;
  const raw = typeof stat.attribute === "string" && stat.attribute !== "" ? base.attributes[stat.attribute] : base.state;
  const tpl = isTemplate(stat.value_template);
  const t = useTemplate(tpl ? `${path}.value_template` : null, { variables: { value: (raw ?? null) as JSONValue } });
  const value = tpl ? (t.error ? "?" : t.result) : raw;
  const text = asText(value);
  if (text === "" || (!tpl && (raw === undefined || raw === null))) return null;
  const subtitle = stat.subtitle ?? (stat.attribute ? subtitleFallback : "");
  return (
    <VStack spacing={2} align="center">
      <HStack spacing={3} align="bottom">
        <Text weight="semibold" size={20} lineLimit={1}>{text}</Text>
        {stat.unit ? <Text style="caption" color="secondary" lineLimit={1}>{stat.unit}</Text> : null}
      </HStack>
      {subtitle ? <Text style="caption" color="secondary" lineLimit={1}>{subtitle}</Text> : null}
    </VStack>
  );
}

const statTitle = (stat: Stat, s: Strings) => (stat.attribute === "cleaned_area" ? s.cleanedArea : stat.attribute === "cleaning_time" ? s.cleaningTime : "");

export default function VacuumCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const batteryEntity = useEntity(typeof config.battery_entity === "string" ? config.battery_entity : undefined);
  const call = useService();
  const [failed, setFailed] = useState(false);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("vacuum.")) return <Text color="error">{s.notVacuum(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const unavailable = e.state === "unavailable";
  const state = e.state;
  const showName = config.show_name !== false;
  const showStatus = config.show_status !== false;
  const showToolbar = config.show_toolbar !== false;
  const compact = config.compact_view === true;
  const name = String(e.attributes.friendly_name ?? id);
  const statusRaw = e.attributes.status;
  const status = typeof statusRaw === "string" && statusRaw !== "" ? statusRaw : (s.state[state] ?? state.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

  const send = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => {
    setFailed(false);
    call(domain, service, data, { entity_id: ids.length === 1 ? ids[0]! : ids }).catch(() => setFailed(true));
  };
  const runAction = (a: ActionName) => {
    const o: ServiceAction | undefined = config.actions?.[a];
    const svc = splitService(o?.service);
    if (o && svc) { const t = splitTarget(o, id); send(svc[0], svc[1], t.data, t.ids); return; }
    send("vacuum", ACTION_SERVICE[a], {}, [id]);
  };

  // Battery: the battery entity if configured and readable, else the vacuum's own attribute.
  const batteryState = typeof config.battery_entity === "string" && batteryEntity.state !== "unavailable" ? Number(batteryEntity.state) : Number(e.attributes.battery_level);
  const hasBattery = Number.isFinite(batteryState) && !unavailable;
  const charging = state === "docked" || state === "charging" || e.attributes.battery_icon === "mdi:battery-charging";
  const batteryName = typeof config.battery_entity === "string" && batteryEntity.state !== "unavailable" && typeof batteryEntity.attributes.icon === "string" && !charging
    ? entityIcon(batteryEntity) : batteryIcon(batteryState, charging);

  const stats = statsFor(state, config.stats);
  const shown = stats.list.slice(0, 4);
  const image = typeof config.image === "string" && /^\/local\/[A-Za-z0-9._~/-]+$/.test(config.image) && !config.image.includes("..") ? config.image : undefined;
  const speeds = Array.isArray(e.attributes.fan_speed_list) ? (e.attributes.fan_speed_list as unknown[]).map(String) : [];
  const speed = typeof e.attributes.fan_speed === "string" ? e.attributes.fan_speed : "";
  const shortcuts = Array.isArray(config.shortcuts) ? config.shortcuts.slice(0, 8) : [];
  const buttons = toolbarFor(state);
  const active = state === "cleaning" || state === "returning";

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {showName || showStatus || hasBattery ? (
        <HStack spacing={8} align="top">
          <VStack spacing={2} align="leading">
            {showName ? <Text style="headline" lineLimit={1}>{name}</Text> : null}
            {showStatus ? <Text style="subheadline" color="secondary" lineLimit={1}>{status}</Text> : null}
          </VStack>
          <Spacer />
          {hasBattery ? (
            <HStack spacing={4} align="center">
              <Icon name={batteryName} size={18} color="secondary" />
              <Text style="subheadline" color="secondary">{`${Math.round(batteryState)}%`}</Text>
            </HStack>
          ) : null}
        </HStack>
      ) : null}

      {!compact ? (
        <HStack align="center" fillWidth>
          <Spacer />
          {image
            ? <Image path={image} width={140} height={110} contentMode="fit" accessibilityLabel={name} />
            : <Icon name="mdi:robot-vacuum" size={64} color={unavailable ? "off" : active ? "accent" : "secondary"} padding={8} />}
          <Spacer />
        </HStack>
      ) : null}

      {shown.length > 0 && !unavailable ? (
        <HStack spacing={12} align="top" fillWidth>
          <Spacer />
          {shown.map((st, i) => <StatView key={`${stats.key}${i}`} stat={st} path={`stats.${stats.key}[${i}]`} vacuum={e} subtitleFallback={statTitle(st, s)} />)}
          <Spacer />
        </HStack>
      ) : null}

      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}

      {showToolbar ? (
        <VStack spacing={6} align="leading" fillWidth>
          <HStack spacing={4} align="center" fillWidth>
            {buttons.map((b) => (
              <Pressable key={b} disabled={unavailable} accessibilityLabel={s.action[b]} onPress={() => runAction(b)} padding={4}>
                <VStack spacing={1} align="center">
                  <Icon name={ACTION_ICON[b]} size={22} color={unavailable ? "off" : "primary"} />
                  <Text style="caption" color="secondary" lineLimit={1}>{s.action[b]}</Text>
                </VStack>
              </Pressable>
            ))}
            <Spacer />
            {shortcuts.map((sc, i) => (
              <Pressable key={i} disabled={unavailable} accessibilityLabel={asText(sc.name) || asText(sc.service)} padding={4}
                onPress={() => { const svc = splitService(sc.service); if (!svc) return; const t = splitTarget(sc, id); send(svc[0], svc[1], t.data, t.ids); }}>
                <Icon name={typeof sc.icon === "string" && sc.icon !== "" ? sc.icon : "mdi:play-circle-outline"} size={24} color={unavailable ? "off" : "secondary"} />
              </Pressable>
            ))}
          </HStack>
          {speeds.length > 0 ? (
            <Picker value={speed} options={speeds.slice(0, 50).map((v) => ({ value: v.slice(0, 64), label: v.replace(/_/g, " ") }))} style="menu" disabled={unavailable} accessibilityLabel={s.fanSpeed}
              onChange={({ value }) => send("vacuum", "set_fan_speed", { fan_speed: value }, [id])} />
          ) : null}
        </VStack>
      ) : null}
    </VStack>
  );
}
