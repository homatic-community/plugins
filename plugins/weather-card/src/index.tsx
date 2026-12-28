import { useState } from "react";
import { HStack, Icon, Pressable, ScrollView, Spacer, Text, VStack, useAction, useConfig, useEntity, useForecast, useLocale, type ForecastItem } from "@homatic/sdk";
import { compassPoint, conditionColor, conditionIcon, conditionLabel, fmtNumber, isGone, isObj, numOf, str, type Obj } from "./weather.ts";

const T = {
  en: { noEntity: "Please define a weather entity.", gone: (id: string) => `Entity not available: ${id}`, failed: "The action failed.", noForecast: "No forecast available." },
  hu: { noEntity: "Add meg az időjárás entitást.", gone: (id: string) => `Az entitás nem elérhető: ${id}`, failed: "A művelet nem sikerült.", noForecast: "Nincs elérhető előrejelzés." },
};

/** The unit text the original prints: attribute units are HA's own, `km/h` stays `km/h`. */
const unitOf = (a: Record<string, unknown>, key: string, fallback: string) => str(a[key]) ?? fallback;
const num = (v: unknown, language: string, max = 1) => { const n = numOf(v); return n === undefined ? "–" : fmtNumber(n, language, max); };

const clock = (iso: unknown, language: string, hour12: boolean) => {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? new Date(t).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hour12 }) : undefined;
};

function Detail({ icon, children }: { icon: string; children: string }) {
  return (
    <HStack spacing={4}>
      <Icon name={icon} size={16} color="secondary" />
      <Text style="subheadline" lineLimit={1}>{children}</Text>
    </HStack>
  );
}

export default function Card() {
  const config = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const id = str(config.entity);
  const w = useEntity(id);
  const sun = useEntity("sun.sun");
  const run = useAction();
  const [error, setError] = useState(false);
  const type = config.forecast_type === "hourly" || config.hourly_forecast === true ? "hourly" : "daily";
  const showForecast = config.forecast !== false;
  const legacy = config.forecast_type === "legacy";
  const f = useForecast(showForecast && !legacy ? id : undefined, type);
  if (!id) return <Text color="error">{t.noEntity}</Text>;
  if (isGone(w.state) && !Object.keys(w.attributes).length) return <Text color="error">{t.gone(id)}</Text>;

  const a = w.attributes as Record<string, unknown>;
  const night = sun.state === "below_horizon";
  const tempUnit = unitOf(a, "temperature_unit", "°C");
  const windUnit = unitOf(a, "wind_speed_unit", "km/h");
  const pressureUnit = unitOf(a, "pressure_unit", "hPa");
  const visUnit = unitOf(a, "visibility_unit", "km");
  const precipUnit = unitOf(a, "precipitation_unit", "mm");
  const hour12 = !uses24h;
  const name = str(config.name);
  const count = Math.max(1, Math.min(24, numOf(config.number_of_forecasts) ?? 5));
  const tapRun = () => { setError(false); run({ action: "more-info" }, id).catch(() => setError(true)); };
  const cond = isGone(w.state) ? undefined : w.state.toLowerCase();

  const rising = clock(sun.attributes.next_rising, language, hour12);
  const setting = clock(sun.attributes.next_setting, language, hour12);
  const bearing = numOf(a.wind_bearing);
  const details: { icon: string; text: string }[] = [];
  if (a.humidity !== undefined) details.push({ icon: "mdi:water-percent", text: `${num(a.humidity, language, 0)} %` });
  details.push({ icon: "mdi:weather-windy", text: `${bearing !== undefined ? `${compassPoint(bearing, language)} ` : ""}${num(a.wind_speed, language)} ${windUnit}` });
  if (a.pressure !== undefined) details.push({ icon: "mdi:gauge", text: `${num(a.pressure, language, 1)} ${pressureUnit}` });
  if (a.visibility !== undefined) details.push({ icon: "mdi:weather-fog", text: `${num(a.visibility, language)} ${visUnit}` });
  if (rising) details.push({ icon: "mdi:weather-sunset-up", text: rising });
  if (setting) details.push({ icon: "mdi:weather-sunset-down", text: setting });
  const rows: (typeof details)[] = [];
  for (let i = 0; i < details.length; i += 3) rows.push(details.slice(i, i + 3));

  const items: ForecastItem[] = (showForecast ? (legacy ? (Array.isArray(a.forecast) ? (a.forecast as ForecastItem[]) : []) : f.forecast ?? []) : []).slice(0, count);
  const hidePrecip = config.hide_precipitation === true;
  const label = (x: ForecastItem) => {
    const d = new Date(x.datetime);
    return type === "hourly" ? d.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit", hour12 }) : d.toLocaleDateString(language, { weekday: "short" });
  };
  const col = (x: ForecastItem, i: number) => {
    const c = typeof x.condition === "string" ? x.condition.toLowerCase() : undefined;
    return (
      <VStack key={i} spacing={2} align="center" width={items.length > 6 ? 52 : undefined}>
        <Text style="caption" color="secondary" lineLimit={1}>{label(x)}</Text>
        <Icon name={conditionIcon(c)} size={28} color={conditionColor(c)} />
        <Text style="subheadline" weight="medium">{`${num(x.temperature, language, 1)}${tempUnit}`}</Text>
        {x.templow !== undefined && x.templow !== null ? <Text style="caption" color="secondary">{`${num(x.templow, language, 1)}${tempUnit}`}</Text> : null}
        {!hidePrecip && x.precipitation !== undefined && x.precipitation !== null ? <Text style="caption" color="accent">{`${num(x.precipitation, language, 1)} ${precipUnit}`}</Text> : null}
        {!hidePrecip && x.precipitation_probability !== undefined && x.precipitation_probability !== null ? <Text style="caption" color="accent">{`${Math.round(Number(x.precipitation_probability))} %`}</Text> : null}
      </VStack>
    );
  };

  return (
    <Pressable onPress={tapRun} accessibilityLabel={name ?? String(a.friendly_name ?? id)}>
      <VStack spacing={12} align="leading">
        {config.current !== false ? (
          <HStack spacing={10}>
            <Icon name={conditionIcon(cond, night)} size={48} color={conditionColor(cond, night)} />
            <VStack spacing={0} align="leading">
              {name ? <Text style="title" weight="medium" lineLimit={1}>{name}</Text> : null}
              <Text style="subheadline" color="secondary" lineLimit={2}>{conditionLabel(cond, language)}</Text>
            </VStack>
            <Spacer />
            <Text size={40} weight="medium" lineLimit={1}>{`${num(a.temperature, language, tempUnit.includes("F") ? 0 : 1)}${tempUnit}`}</Text>
          </HStack>
        ) : null}
        {config.details !== false ? (
          <VStack spacing={4} align="leading">
            {rows.map((r, i) => <HStack key={i} spacing={14}>{r.map((d, j) => <Detail key={j} icon={d.icon}>{d.text}</Detail>)}</HStack>)}
          </VStack>
        ) : null}
        {showForecast && items.length > 0 ? (
          items.length > 6 ? <ScrollView axis="horizontal" spacing={8} showsIndicators={false}>{items.map(col)}</ScrollView> : <HStack spacing={4}>{items.flatMap((x, i) => (i > 0 ? [<Spacer key={`s${i}`} />, col(x, i)] : [col(x, i)]))}</HStack>
        ) : null}
        {showForecast && !items.length && f.error ? <Text style="caption" color="secondary">{t.noForecast}</Text> : null}
        {error ? <Text style="caption" color="error">{t.failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
