import { useState } from "react";
import { HStack, Icon, Pressable, Slider, Spacer, Text, VStack, entityIcon, useConfig, useEntity, useLocale, useService, useTemplate } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { asText, isTemplate, shortcutActive, shortcutCall, splitTarget, type Config, type Stat } from "./model.ts";
import { strings } from "./strings.ts";

/** One stat: an attribute or entity state, optionally run through the stat's `value_template`. */
function StatView({ stat, index, fan }: { stat: Stat; index: number; fan: ReturnType<typeof useEntity> }) {
  const src = useEntity(typeof stat.entity_id === "string" ? stat.entity_id : undefined);
  const base = typeof stat.entity_id === "string" ? src : fan;
  const raw = typeof stat.attribute === "string" && stat.attribute !== "" ? base.attributes[stat.attribute] : base.state;
  const tpl = isTemplate(stat.value_template);
  const t = useTemplate(tpl ? `stats[${index}].value_template` : null, { variables: { value: (raw ?? null) as JSONValue } });
  const text = asText(tpl ? (t.error ? "?" : t.result) : raw);
  if (text === "" || (!tpl && (raw === undefined || raw === null))) return null;
  return (
    <VStack spacing={2} align="center">
      <HStack spacing={3} align="bottom">
        <Text weight="semibold" size={20} lineLimit={1}>{text}</Text>
        {stat.unit ? <Text style="caption" color="secondary" lineLimit={1}>{stat.unit}</Text> : null}
      </HStack>
      {stat.subtitle ? <Text style="caption" color="secondary" lineLimit={1}>{stat.subtitle}</Text> : null}
    </VStack>
  );
}

export default function PurifierCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const { language } = useLocale();
  const s = strings(language);
  const id = typeof config.entity === "string" && config.entity !== "" ? config.entity : undefined;
  const e = useEntity(id);
  const aqiCfg = config.aqi && typeof config.aqi === "object" ? config.aqi : undefined;
  const aqiEntity = useEntity(typeof aqiCfg?.entity_id === "string" ? aqiCfg.entity_id : undefined);
  const call = useService();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<number | null>(null);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("fan.")) return <Text color="error">{s.notFan(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;

  const unavailable = e.state === "unavailable";
  const isOn = e.state === "on";
  const name = String(e.attributes.friendly_name ?? id);
  const showName = config.show_name !== false;
  const showState = config.show_state !== false;
  const showPreset = config.show_preset_mode !== false;
  const showToolbar = config.show_toolbar !== false;
  const compact = config.compact_view === true;
  const preset = typeof e.attributes.preset_mode === "string" ? e.attributes.preset_mode : "";
  const stateText = s.state[e.state] ?? e.state.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const headerLine = [showState ? stateText : "", showPreset ? preset : ""].filter((t) => t !== "").join(" · ");

  const send = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => {
    setFailed(false);
    return call(domain, service, data, { entity_id: ids.length === 1 ? ids[0]! : ids }).catch(() => setFailed(true));
  };

  // AQI: a custom entity (and attribute), else the fan's own `aqi` attribute.
  const aqiBase = typeof aqiCfg?.entity_id === "string" ? aqiEntity : e;
  const aqiRaw = typeof aqiCfg?.attribute === "string" && aqiCfg.attribute !== "" ? aqiBase.attributes[aqiCfg.attribute]
    : typeof aqiCfg?.entity_id === "string" ? aqiBase.state : e.attributes.aqi;
  const aqiText = aqiRaw === undefined || aqiRaw === null || aqiRaw === "unavailable" || aqiRaw === "unknown" ? "" : asText(aqiRaw);
  const aqiUnit = typeof aqiCfg?.unit === "string" ? aqiCfg.unit : "";

  const step = Math.max(1, Number(e.attributes.percentage_step) || 1);
  const percentage = Number(e.attributes.percentage);
  const hasSpeed = Number.isFinite(percentage) || e.attributes.percentage !== undefined;
  const shown = pending ?? (Number.isFinite(percentage) ? percentage : 0);
  const stats = Array.isArray(config.stats) ? config.stats.slice(0, 6) : [];
  const shortcuts = Array.isArray(config.shortcuts) ? config.shortcuts.slice(0, 10) : [];
  const power = isOn ? s.turnOff : s.turnOn;

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {showName || headerLine !== "" ? (
        <VStack spacing={2} align="leading">
          {showName ? <Text style="headline" lineLimit={1}>{name}</Text> : null}
          {headerLine !== "" ? <Text style="subheadline" color="secondary" lineLimit={1}>{headerLine}</Text> : null}
        </VStack>
      ) : null}

      {!compact ? (
        <HStack spacing={16} align="center" fillWidth>
          <Spacer />
          <Icon name={entityIcon(e)} size={56} color={unavailable ? "off" : isOn ? "accent" : "secondary"} padding={6} />
          {aqiText !== "" ? (
            <VStack spacing={0} align="center">
              <Text size={34} weight="semibold" lineLimit={1}>{aqiText}</Text>
              <Text style="caption" color="secondary" lineLimit={1}>{aqiUnit !== "" ? aqiUnit : s.aqi}</Text>
            </VStack>
          ) : null}
          <Spacer />
        </HStack>
      ) : aqiText !== "" ? (
        <Text style="subheadline" color="secondary">{`${s.aqi}: ${aqiText}${aqiUnit !== "" ? ` ${aqiUnit}` : ""}`}</Text>
      ) : null}

      {hasSpeed ? (
        <HStack spacing={10} align="center" fillWidth>
          <Slider fillWidth value={shown} min={step} max={100} step={step} disabled={unavailable || !isOn} accessibilityLabel={s.speed}
            onChange={({ value }) => setPending(value)}
            onEnd={({ value }) => { setPending(null); if (value !== percentage) void send("fan", "set_percentage", { percentage: Math.round(value) }, [id]); }} />
          <Text style="subheadline" color="secondary" monospacedDigit>{`${Math.round(shown)}%`}</Text>
        </HStack>
      ) : null}

      {stats.length > 0 && !unavailable ? (
        <HStack spacing={12} align="top" fillWidth>
          <Spacer />
          {stats.map((st, i) => <StatView key={i} stat={st} index={i} fan={e} />)}
          <Spacer />
        </HStack>
      ) : null}

      {failed ? <Text style="caption" color="error">{s.failed}</Text> : null}

      {showToolbar ? (
        <HStack spacing={6} align="center" fillWidth>
          <Pressable accessibilityLabel={power} disabled={unavailable} padding={4} onPress={() => { void send("fan", isOn ? "turn_off" : "turn_on", {}, [id]); }}>
            <Icon name="mdi:power" size={24} color={unavailable ? "off" : isOn ? "accent" : "secondary"} />
          </Pressable>
          <Spacer />
          {shortcuts.map((sc, i) => {
            const c = shortcutCall(sc, id);
            return (
              <Pressable key={i} disabled={unavailable || !c} padding={4} accessibilityLabel={asText(sc.name) || asText(sc.service) || `#${i + 1}`}
                onPress={() => { if (c) void send(c.domain, c.service, c.data, c.ids); }}>
                <Icon name={typeof sc.icon === "string" && sc.icon !== "" ? sc.icon : "mdi:play-circle-outline"} size={24}
                  color={unavailable ? "off" : shortcutActive(sc, e.attributes) ? "accent" : "secondary"} />
              </Pressable>
            );
          })}
        </HStack>
      ) : null}
    </VStack>
  );
}
