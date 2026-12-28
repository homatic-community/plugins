import { useState } from "react";
import { HStack, Icon, Pressable, Slider, Spacer, Text, VStack, useConfig, useEntities, useLocale, useService } from "@homatic/sdk";

type Cfg = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const isObj = (v: unknown): v is Cfg => typeof v === "object" && v !== null && !Array.isArray(v);
const DEFAULT_TYPE = "audio/mp4";

export default function RadioPickerCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const hu = language.toLowerCase().startsWith("hu");
  const t = (en: string, h: string) => (hu ? h : en);
  const call = useService();
  const players = useEntities({ domain: "media_player" });
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const speakers = (Array.isArray(cfg.entities) ? cfg.entities : []).map((e) => (typeof e === "string" ? { id: e, name: undefined } : isObj(e) && str(e.entity) ? { id: e.entity as string, name: str(e.name) } : undefined))
    .filter((s): s is { id: string; name: string | undefined } => !!s && s.id.startsWith("media_player."));
  const stations = (Array.isArray(cfg.links) ? cfg.links : Array.isArray(cfg.stations) ? cfg.stations : []).filter((l): l is Cfg => isObj(l) && !!str(l.url)).map((l) => ({
    name: str(l.name) ?? String(l.url), url: String(l.url), type: str(l.media_content_type),
  }));
  if (!speakers.length || !stations.length) return <Text color="error">{t("Set entities (media players) and links (stations).", "Add meg az entities (media player) és links (állomások) beállítást.")}</Text>;

  const known = speakers.filter((s) => players.some((p) => p.entity_id === s.id && !(p.state === "unavailable" && Object.keys(p.attributes).length === 0)));
  const hidden = speakers.length - known.length;
  if (!known.length) return <Text color="warning">{t("None of the speakers were found.", "Egyik hangszóró sem található.")}</Text>;
  const playingOne = known.find((s) => players.find((p) => p.entity_id === s.id)?.state === "playing");
  const sel = known.find((s) => s.id === picked) ?? playingOne ?? known[0]!;
  const player = players.find((p) => p.entity_id === sel.id)!;
  const playing = player.state === "playing";
  const unavailable = player.state === "unavailable";
  const vol = typeof player.attributes.volume_level === "number" ? player.attributes.volume_level : undefined;
  const muted = player.attributes.is_volume_muted === true;
  const current = String(player.attributes.media_content_id ?? "");
  const contentType = str(cfg.media_content_type) ?? DEFAULT_TYPE;

  const run = (service: string, data: Record<string, string | number | boolean>) => { setFailed(false); call("media_player", service, data, { entity_id: sel.id }).catch(() => setFailed(true)); };
  const shown = drag ?? (vol !== undefined ? Math.round(vol * 100) : 0);
  const name = (s: { id: string; name: string | undefined }) => s.name ?? String(players.find((p) => p.entity_id === s.id)?.attributes.friendly_name ?? s.id);

  return (
    <VStack spacing={12} align="leading" fillWidth>
      {str(cfg.title) ? <Text style="headline" lineLimit={1}>{String(cfg.title)}</Text> : null}
      {known.length > 1 ? (
        <HStack spacing={6} align="center" fillWidth>
          {known.map((s) => (
            <Pressable key={s.id} accessibilityLabel={name(s)} onPress={() => { setPicked(s.id); setDrag(null); }}>
              <HStack padding={8} cornerRadius={14} background={s.id === sel.id ? "accent" : "secondary"} backgroundOpacity={s.id === sel.id ? 0.25 : 0.1}>
                <Text size={13} weight={s.id === sel.id ? "semibold" : "regular"} lineLimit={1}>{name(s)}</Text>
              </HStack>
            </Pressable>
          ))}
        </HStack>
      ) : <Text style="subheadline" color="secondary">{name(sel)}</Text>}
      <VStack spacing={6} align="leading" fillWidth>
        {stations.map((st, i) => {
          const on = playing && current === st.url;
          return (
            <Pressable key={`${st.url}${i}`} fillWidth disabled={unavailable} accessibilityLabel={st.name}
              onPress={() => run("play_media", { media_content_id: st.url, media_content_type: st.type ?? contentType })}>
              <HStack spacing={10} align="center" fillWidth padding={10} cornerRadius={12} background={on ? "accent" : "secondary"} backgroundOpacity={on ? 0.25 : 0.08}>
                <Icon name={on ? "mdi:volume-high" : "mdi:radio"} size={20} color={on ? "accent" : "secondary"} />
                <Text weight={on ? "semibold" : "regular"} lineLimit={2}>{st.name}</Text>
                <Spacer />
              </HStack>
            </Pressable>
          );
        })}
      </VStack>
      {cfg.show_volume !== false && vol !== undefined || cfg.show_mute !== false && vol !== undefined || cfg.show_stop !== false ? (
        <HStack spacing={10} align="center" fillWidth>
          {cfg.show_mute !== false && vol !== undefined ? (
            <Pressable accessibilityLabel={t("Mute", "Némítás")} disabled={unavailable} onPress={() => run("volume_mute", { is_volume_muted: !muted })}>
              <Icon name={muted ? "mdi:volume-off" : "mdi:volume-high"} size={24} color={muted ? "warning" : "primary"} padding={4} />
            </Pressable>
          ) : null}
          {cfg.show_volume !== false && vol !== undefined ? (
            <Slider fillWidth thumb={false} thickness={28} cornerRadius={14} value={shown} min={0} max={100} step={1} color="accent" disabled={unavailable} accessibilityLabel={t("Volume", "Hangerő")}
              onChange={({ value }) => setDrag(value)} onEnd={({ value }) => { setDrag(null); run("volume_set", { volume_level: value / 100 }); }} />
          ) : <Spacer />}
          {cfg.show_stop !== false ? (
            <Pressable accessibilityLabel={t("Stop", "Leállítás")} disabled={!playing} onPress={() => run("media_stop", {})}>
              <Icon name="mdi:stop" size={26} color={playing ? "primary" : "off"} padding={4} />
            </Pressable>
          ) : null}
        </HStack>
      ) : null}
      {failed ? <Text style="caption" color="error">{t("The speaker did not accept the command.", "A hangszóró nem fogadta el a parancsot.")}</Text> : null}
      {hidden > 0 ? <Text style="caption" color="secondary">{t(`${hidden} speaker(s) not found and hidden.`, `${hidden} hangszóró nem található, elrejtve.`)}</Text> : null}
    </VStack>
  );
}
