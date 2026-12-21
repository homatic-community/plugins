/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// media_player: artwork, track, progress, transport controls, volume, source, shuffle / repeat.
import { HStack, Image, Picker, Progress, Spacer, VStack, entityIcon, useEntity, useNow } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, duration, list, nameOf, num, str } from "../model.ts";
import { Ic, T, fmtState, type ModuleProps } from "./common.tsx";
import { IconButton, LiveSlider } from "./controls.tsx";

/** Position now: `media_position` plus the time since `media_position_updated_at` while playing. */
export function livePosition(attrs: Record<string, unknown>, playing: boolean, now: number): number | undefined {
  const p = num(attrs.media_position);
  if (p === undefined) return undefined;
  const at = typeof attrs.media_position_updated_at === "string" ? Date.parse(attrs.media_position_updated_at) : NaN;
  const d = num(attrs.media_duration);
  const v = playing && !Number.isNaN(at) ? p + (now - at) / 1000 : p;
  return d !== undefined ? clamp(v, 0, d) : v;
}

export function MediaPlayerModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const playing = e.state === "playing";
  const now = useNow(playing && m.show_progress !== false ? 1000 : 3_600_000);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const off = e.state === "off" || e.state === "unavailable" || e.state === "standby";
  if (m.auto_hide_when_off === true && off) return null;
  const down = e.state === "unavailable" || env.inert;
  const svc = (service: string, data: Record<string, string | number | boolean> = {}) => run.go({ action: "perform-action", perform_action: `media_player.${service}`, ...(Object.keys(data).length ? { data } : {}), target: { entity_id: id } })();
  const title = str(a.media_title) ?? (off ? fmtState(e, env.s) : nameOf(e, id));
  const artist = str(a.media_artist) ?? str(a.app_name) ?? "";
  const mini = m.layout === "mini";
  const card = m.layout === "card";
  const artSize = mini ? 40 : card ? clamp(env.width, 80, 400) : 64;
  const radius = clamp(num(m.album_art_border_radius) ?? 8, 0, 24);
  const art = m.show_album_art !== false ? (
    typeof a.entity_picture === "string" && !off
      ? <Image entity={id} width={artSize} height={artSize} cornerRadius={radius} contentMode="fill" />
      : <VStack width={artSize} height={artSize} cornerRadius={radius} background="secondary" align="center"><Spacer minLength={0} /><Ic name={str(m.fallback_icon) ?? entityIcon(e)} size={Math.min(64, artSize / 2)} color="secondary" /><Spacer minLength={0} /></VStack>
  ) : null;
  const info = m.show_track_info !== false ? (
    <VStack spacing={1} align="leading">
      {m.show_name === true ? <T style="caption" color="secondary" lines={1}>{nameOf(e, id)}</T> : null}
      <T weight="semibold" lines={1} color={fg(m.text_color)}>{title}</T>
      {artist ? <T style="caption" color="secondary" lines={1}>{artist}</T> : null}
      {m.show_album_name === true && str(a.media_album_name) ? <T style="caption" color="secondary" lines={1}>{str(a.media_album_name)!}</T> : null}
    </VStack>
  ) : null;
  const pos = livePosition(a, playing, now);
  const dur = num(a.media_duration);
  const progress = m.show_progress !== false && pos !== undefined && dur ? (
    <VStack spacing={2} fillWidth>
      {m.enable_seek === true
        ? <LiveSlider value={pos} min={0} max={dur} step={1} onEnd={(value) => svc("media_seek", { seek_position: Math.round(value) })} disabled={down} accessibilityLabel="seek" fillWidth color={fg(m.progress_color) ?? "accent"} />
        : <Progress value={clamp(pos / dur, 0, 1)} color={fg(m.progress_color) ?? "accent"} {...(fg(m.progress_background) ? { trackColor: fg(m.progress_background)! } : {})} fillWidth />}
      {m.show_duration !== false ? <HStack fillWidth><T style="caption" color="secondary" mono>{duration(pos)}</T><Spacer minLength={0} /><T style="caption" color="secondary" mono>{duration(dur)}</T></HStack> : null}
    </VStack>
  ) : null;
  const btn = fg(m.button_active_color) ?? "accent";
  const controls = m.show_controls !== false ? (
    <HStack spacing={8}>
      {m.show_shuffle === true ? <IconButton icon={str(m.shuffle_icon) ?? "mdi:shuffle"} label="shuffle" active={a.shuffle === true} color={btn} onPress={() => svc("shuffle_set", { shuffle: a.shuffle !== true })} disabled={down} /> : null}
      <IconButton icon={str(m.previous_icon) ?? "mdi:skip-previous"} label={env.s.previous} onPress={() => svc("media_previous_track")} disabled={down} />
      <IconButton icon={playing ? str(m.pause_icon) ?? "mdi:pause" : str(m.play_icon) ?? "mdi:play"} label={playing ? env.s.pause : env.s.play} active color={btn} onPress={() => svc("media_play_pause")} disabled={down} />
      {m.show_stop_button === true ? <IconButton icon={str(m.stop_icon) ?? "mdi:stop"} label={env.s.stop} onPress={() => svc("media_stop")} disabled={down} /> : null}
      <IconButton icon={str(m.next_icon) ?? "mdi:skip-next"} label={env.s.next} onPress={() => svc("media_next_track")} disabled={down} />
      {m.show_repeat === true ? <IconButton icon={a.repeat === "one" ? str(m.repeat_one_icon) ?? "mdi:repeat-once" : str(m.repeat_icon) ?? "mdi:repeat"} label="repeat" active={a.repeat !== "off" && a.repeat !== undefined} color={btn} onPress={() => svc("repeat_set", { repeat: a.repeat === "off" ? "all" : a.repeat === "all" ? "one" : "off" })} disabled={down} /> : null}
    </HStack>
  ) : null;
  const vol = num(a.volume_level);
  const volume = m.show_volume !== false && vol !== undefined && !mini ? (
    <HStack spacing={6} fillWidth>
      <IconButton icon={a.is_volume_muted === true ? str(m.volume_muted_icon) ?? "mdi:volume-off" : vol < 0.34 ? str(m.volume_low_icon) ?? "mdi:volume-low" : vol < 0.67 ? str(m.volume_medium_icon) ?? "mdi:volume-medium" : str(m.volume_high_icon) ?? "mdi:volume-high"} label={env.s.mute} onPress={() => svc("volume_mute", { is_volume_muted: a.is_volume_muted !== true })} disabled={down} />
      <LiveSlider value={vol * 100} min={0} max={100} step={1} onEnd={(value) => svc("volume_set", { volume_level: Math.round(value) / 100 })} disabled={down} accessibilityLabel={env.s.volume} fillWidth />
    </HStack>
  ) : null;
  const sources = list(a.source_list).map(String).slice(0, 50);
  const source = m.show_source === true && sources.length ? <Picker value={String(a.source ?? sources[0]).slice(0, 64)} options={sources.map((x) => ({ value: x.slice(0, 64), label: x.slice(0, 64) }))} onChange={({ value }) => svc("select_source", { source: value })} disabled={down} accessibilityLabel="source" /> : null;
  const powerBtn = <IconButton icon="mdi:power" label={env.s.power} onPress={() => svc(off ? "turn_on" : "turn_off")} disabled={down} />;
  if (mini) return <HStack spacing={10} fillWidth={env.fill}>{art}{info}<Spacer minLength={4} />{controls}</HStack>;
  return (
    <VStack spacing={10} fillWidth={env.fill} align={card ? "center" : "leading"}>
      {card ? art : null}
      <HStack spacing={12} fillWidth>{card ? null : art}{info}<Spacer minLength={4} />{powerBtn}</HStack>
      {progress}
      <HStack fillWidth><Spacer minLength={0} />{controls}<Spacer minLength={0} /></HStack>
      {volume}
      {source}
    </VStack>
  );
}
