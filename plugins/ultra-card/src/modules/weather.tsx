/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// weather: current conditions and a daily or hourly forecast.
import { HStack, Spacer, VStack, useEntity, useForecast } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, fmtNumber, nameOf, num, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

const ICONS: Record<string, string> = {
  "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", exceptional: "mdi:alert-circle-outline", fog: "mdi:weather-fog",
  hail: "mdi:weather-hail", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", partlycloudy: "mdi:weather-partly-cloudy",
  pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy", snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny", windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant",
};
export const weatherIcon = (c: string | undefined) => ICONS[c ?? ""] ?? "mdi:weather-cloudy";

export function WeatherModule({ m }: ModuleProps) {
  const env = useEnv();
  const id = str(m.weather_entity) ?? str(m.entity);
  const e = useEntity(id);
  const type = m.forecast_type === "hourly" ? "hourly" : "daily";
  const f = useForecast(m.show_forecast !== false && id ? id : null, type);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const tu = String(a.temperature_unit ?? "°");
  const sec = fg(m.secondary_text_color) ?? "secondary";
  const iconColor = fg(m.icon_color) ?? "accent";
  const details: string[] = [];
  if (m.show_humidity !== false && num(a.humidity) !== undefined) details.push(`${env.s.humidity} ${fmtNumber(num(a.humidity)!)} %`);
  if (m.show_wind !== false && num(a.wind_speed) !== undefined) details.push(`${env.s.wind} ${fmtNumber(num(a.wind_speed)!)} ${String(a.wind_speed_unit ?? "")}`.trim());
  if (m.show_feels_like === true && num(a.apparent_temperature) !== undefined) details.push(`${env.s.feelsLike} ${fmtNumber(num(a.apparent_temperature)!)}${tu}`);
  if (m.show_pressure === true && num(a.pressure) !== undefined) details.push(`${env.s.pressure} ${fmtNumber(num(a.pressure)!)} ${String(a.pressure_unit ?? "")}`.trim());
  if (m.show_uv_index === true && num(a.uv_index) !== undefined) details.push(`UV ${fmtNumber(num(a.uv_index)!)}`);
  const count = clamp(num(m.forecast_count) ?? 5, 1, 8);
  const items = (f.forecast ?? []).slice(0, Math.min(count, Math.max(1, Math.floor(env.width / 56))));
  const label = (dt: string) => {
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? dt : type === "hourly" ? d.toLocaleTimeString(env.language, { hour: "2-digit", minute: "2-digit", hour12: !env.uses24h }) : d.toLocaleDateString(env.language, { weekday: "short" });
  };
  return (
    <VStack spacing={10} fillWidth={env.fill} opacity={e.state === "unavailable" ? 0.6 : 1}>
      {m.show_current !== false ? (
        <HStack spacing={12} fillWidth>
          <Ic name={weatherIcon(e.state)} size={44} color={iconColor} />
          <VStack spacing={0} align="leading">
            <T size={30} weight="semibold" color={fg(m.temp_color) ?? fg(m.text_color)} mono>{num(a.temperature) !== undefined ? `${fmtNumber(num(a.temperature)!)}${tu}` : "–"}</T>
            {m.show_condition_label !== false ? <T style="caption" color={sec} lines={1}>{env.s.state[e.state] ?? e.state}</T> : null}
          </VStack>
          <Spacer minLength={4} />
          <VStack spacing={1} align="trailing">
            {str(m.name) ? <T weight="semibold" lines={1}>{str(m.name)!}</T> : <T weight="semibold" lines={1}>{nameOf(e, id)}</T>}
            {details.slice(0, 3).map((d, i) => <T key={i} style="caption" color={sec} lines={1}>{d}</T>)}
          </VStack>
        </HStack>
      ) : null}
      {m.show_forecast !== false && items.length ? (
        <HStack spacing={0} fillWidth>
          {items.map((it, i) => (
            <VStack key={i} spacing={2} align="center" width={Math.floor(env.width / items.length)}>
              <T style="caption" color={sec} lines={1}>{label(it.datetime)}</T>
              <Ic name={weatherIcon(it.condition)} size={24} color={iconColor} />
              <T size={13} weight="medium" lines={1}>{num(it.temperature) !== undefined ? `${fmtNumber(num(it.temperature)!)}°` : "–"}</T>
              {num(it.templow) !== undefined ? <T style="caption" color={sec} lines={1}>{`${fmtNumber(num(it.templow)!)}°`}</T> : null}
            </VStack>
          ))}
        </HStack>
      ) : null}
    </VStack>
  );
}
