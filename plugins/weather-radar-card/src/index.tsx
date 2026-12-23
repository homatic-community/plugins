import { Button, HStack, RadarMap, ScrollView, Spacer, Text, VStack, entityIcon, useConfig, useEntities, useLayout, useLocale } from "@homatic/sdk";
import type { ColorValue, JSONValue } from "@homatic/sdk";
import { useMemo, useState } from "react";
import { COLOR_BAR, SNOW_BAR, bool, center, clamp, dataSource, frameCount, mapHeight, mapStyle, markers, num, overlaysOn, presets, str, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

export default function WeatherRadarCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const s = strings(useLocale().language);
  const { width, viewportHeight } = useLayout();
  const all = useEntities();
  const byId = useMemo(() => new Map(all.map((e) => [e.entity_id, e])), [all]);
  const entity = (id: string) => byId.get(id);
  const [preset, setPreset] = useState(-1);

  const source = dataSource(cfg.data_source);
  const mk = markers(cfg, entity, entityIcon);
  const views = presets(cfg);
  const configured = mk.track ?? center(cfg, entity);
  const zoom = clamp(num(cfg.zoom_level) ?? 7, 3, 10);
  const view = preset >= 0 && views[preset] ? views[preset]! : undefined;
  const at = view ?? configured;
  const height = mapHeight(cfg, width, viewportHeight);
  const snow = bool(cfg.show_snow, false);
  const title = str(cfg.card_title) ?? str(cfg.title);
  const overlays = overlaysOn(cfg);
  const bar = (colors: ColorValue[], key: string) => (
    <HStack key={key} spacing={0} fillWidth>
      {colors.map((c, i) => <VStack key={i} fillWidth height={6} background={c} backgroundOpacity={1} />)}
    </HStack>
  );

  return (
    <VStack spacing={8} align="leading" fillWidth>
      {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
      <RadarMap
        latitude={at?.latitude}
        longitude={at?.longitude}
        zoom={clamp(view?.zoom ?? zoom, 1, 12)}
        mapStyle={mapStyle(cfg)}
        colorScheme={source.scheme}
        snow={snow}
        frames={frameCount(cfg)}
        frameMs={clamp(num(cfg.frame_delay) ?? 500, 100, 5000)}
        restartMs={clamp(num(cfg.restart_delay) ?? 1000, 0, 10000)}
        startPaused={bool(cfg.start_paused, false)}
        radarOpacity={clamp(num(cfg.radar_opacity) ?? 1, 0.1, 1)}
        interactive={!bool(cfg.static_map, false)}
        scroll={!bool(cfg.disable_scroll, false)}
        homeMarker={mk.home}
        markers={mk.list}
        showPlayback={bool(cfg.show_playback, false)}
        showProgress={bool(cfg.show_progress_bar, true)}
        showTimestamp
        showZoom={bool(cfg.show_zoom, false)}
        showRecenter={bool(cfg.show_recenter, views.length > 0)}
        showScale={bool(cfg.show_scale, false)}
        showRange={bool(cfg.show_range, false)}
        fillWidth
        height={height}
        cornerRadius={12}
        accessibilityLabel={title ?? s.radar}
      />
      {views.length ? (
        <ScrollView axis="horizontal" spacing={6}>
          <Button variant={preset < 0 ? "prominent" : "bordered"} onPress={() => setPreset(-1)}>{s.defaultView}</Button>
          {views.map((p, i) => <Button key={`${i}-${p.name}`} variant={preset === i ? "prominent" : "bordered"} onPress={() => setPreset(i)}>{p.name}</Button>)}
        </ScrollView>
      ) : null}
      {bool(cfg.show_color_bar, true) ? (
        <VStack spacing={2} align="leading" fillWidth>
          {bar(COLOR_BAR, "rain")}
          {snow ? bar(SNOW_BAR, "snow") : null}
          <HStack fillWidth>
            <Text size={10} color="secondary">{s.light}</Text>
            <Spacer />
            {snow ? <Text size={10} color="secondary">{s.snow}</Text> : null}
            <Spacer />
            <Text size={10} color="secondary">{s.heavy}</Text>
          </HStack>
        </VStack>
      ) : null}
      {source.unsupported ? <Text size={11} color="warning">{s.sourceFallback(source.unsupported)}</Text> : null}
      {overlays.length ? <Text size={11} color="secondary">{s.overlays(overlays.join(", "))}</Text> : null}
    </VStack>
  );
}
