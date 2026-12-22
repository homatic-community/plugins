import { useEffect, useState, type ReactNode } from "react";
import { HStack, Icon, Image, Pressable, Slider, Spacer, Text, VStack, useAreas, useConfig, useEntities, useLocale, useNow, useService, useServiceResponse, useStorage } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import {
  FEATURE, ICON_KEYS, SECTION_ICONS, SECTION_IDS, arr, artworkOverride, clock, elapsed, favoritesFor, groupVolumes, groupsOf, has, isMissing, isObj, isPlaying, localThumb,
  mediaTitle, membersOf, missingArtworkOverride, pickPlayers, playerName, sliderMax, strs, volumeOf, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Call = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => void;
interface Ctx { c: Obj; s: Strings; call: Call; name: (e: HassEntity) => string; byId: Map<string, HassEntity>; ids: string[]; select: (id: string) => void; now: number }
const cobj = (c: Obj, k: string): Obj => (isObj(c[k]) ? (c[k] as Obj) : {});

function Row({ onPress, label, selected, children }: { onPress: () => void; label: string; selected?: boolean; children: ReactNode }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} cornerRadius={12} background={selected ? "accent" : "secondary"} backgroundOpacity={selected ? 0.25 : 0.12}>
      <HStack spacing={10} align="center" padding={10} fillWidth>{children}</HStack>
    </Pressable>
  );
}

function Player({ ctx, e }: { ctx: Ctx; e: HassEntity }) {
  const { c, s, call, now } = ctx;
  const p = cobj(c, "player");
  const art = cobj(p, "artwork");
  const playing = isPlaying(e);
  const title = mediaTitle(e, c) || (e.state === "playing" || e.state === "paused" ? "" : s.nothingPlaying);
  const artist = String(e.attributes.media_artist ?? ""); const album = String(e.attributes.media_album_name ?? "");
  const sf = (f: number) => has(e, f);
  const ids = [e.entity_id];
  const volTarget = typeof p.volumeEntityId === "string" && ctx.byId.has(p.volumeEntityId) && (membersOf(e, ctx.ids).includes(p.volumeEntityId) || c.allowPlayerVolumeEntityOutsideOfGroup === true) ? ctx.byId.get(p.volumeEntityId)! : e;
  const vol = volumeOf(volTarget);
  const ignoreVol = strs(c.entitiesToIgnoreVolumeLevelFor).includes(volTarget.entity_id);
  const pos = elapsed(e, now); const dur = Number(e.attributes.media_duration);
  const override = artworkOverride(e, art.overrides);
  const fallback = missingArtworkOverride(art.overrides) ?? localThumb(art.fallback);
  const hasPicture = typeof e.attributes.entity_picture === "string";
  const step = Number(p.fastForwardAndRewindStepSizeSeconds ?? 15);
  const size = (n: number) => (p.controlsLargeIcons === true ? n + 6 : n);
  // Shrink the transport buttons when many are shown, so the row fits a 358 pt card.
  const nCtl = 1 + [p.hideControlShuffleButton !== true && sf(FEATURE.SHUFFLE), p.hideControlPrevTrackButton !== true, p.showFastForwardAndRewindButtons === true, p.showFastForwardAndRewindButtons === true, p.hideControlNextTrackButton !== true, p.hideControlRepeatButton !== true && sf(FEATURE.REPEAT), p.hideControlPowerButton !== true && sf(FEATURE.TURN_ON)].filter(Boolean).length;
  const cw = nCtl > 7 ? 36 : nCtl > 6 ? 40 : 44;
  const ctl = (label: string, icon: string, on: () => void, opt: { tint?: string; w?: number } = {}) => (
    <Pressable key={label} accessibilityLabel={label} onPress={on} width={opt.w ?? cw} height={44}>
      <VStack align="center" width={opt.w ?? cw} height={44}><Spacer /><Icon name={icon} size={size(nCtl > 7 ? 20 : 24)} color={opt.tint ?? (typeof p.controlsColor === "string" ? (p.controlsColor as string) : "secondary")} /><Spacer /></VStack>
    </Pressable>
  );
  const shuffle = e.attributes.shuffle === true; const repeat = String(e.attributes.repeat ?? "off");
  const nextRepeat = repeat === "off" ? "all" : repeat === "all" ? "one" : "off";
  const title2 = typeof e.attributes.media_playlist === "string" && p.hidePlaylist !== true ? e.attributes.media_playlist : "";
  const picSize = Math.max(120, Number(art.minHeight ?? 5) * 16);
  return (
    <VStack spacing={10} align="leading" fillWidth>
      {p.hideHeader === true ? null : (
        <VStack spacing={2} align="leading" fillWidth>
          {p.hideEntityName === true ? null : <Text size={12} color="secondary" lineLimit={1}>{ctx.name(e)}</Text>}
          <Text style="headline" lineLimit={2}>{title || s.noMedia}</Text>
          {p.hideArtistAlbum === true ? null : <Text size={13} color="secondary" lineLimit={1}>{[artist, album].filter((x) => x !== "").join(" · ")}</Text>}
          {title2 !== "" ? <Text size={12} color="secondary" lineLimit={1}>{String(title2)}</Text> : null}
          {p.showChannel === true && e.attributes.media_channel ? <Text size={12} color="secondary" lineLimit={1}>{String(e.attributes.media_channel)}</Text> : null}
          {p.showSource === true && e.attributes.source ? <Text size={12} color="secondary" lineLimit={1}>{String(e.attributes.source)}</Text> : null}
        </VStack>
      )}
      {art.hide === true ? null : (
        <HStack align="center" fillWidth><Spacer />
          {override ? <Image path={override.path} contentMode="fit" width={picSize} height={picSize} cornerRadius={Math.min(24, Number(art.borderRadius ?? 0))} accessibilityLabel={title} />
            : hasPicture ? <Image entity={e.entity_id} contentMode="fit" width={picSize} height={picSize} cornerRadius={Math.min(24, Number(art.borderRadius ?? 0))} accessibilityLabel={title} />
            : fallback ? <Image path={fallback} contentMode="fit" width={picSize} height={picSize} accessibilityLabel={title} />
            : <Icon name="mdi:music-note" size={56} color="secondary" width={picSize} height={Math.min(picSize, 120)} />}
          <Spacer /></HStack>
      )}
      {Number.isFinite(dur) && dur > 0 ? (
        <VStack spacing={2} fillWidth>
          <Slider value={Math.min(pos, dur)} min={0} max={dur} step={1} thumb={false} thickness={6} disabled={!sf(FEATURE.SEEK)} accessibilityLabel="progress" onChange={() => {}}
            onEnd={({ value }) => call("media_player", "media_seek", { seek_position: Math.round(value) }, ids)} />
          <HStack fillWidth><Text size={11} color="secondary" monospacedDigit>{clock(pos)}</Text><Spacer /><Text size={11} color="secondary" monospacedDigit>{clock(dur)}</Text></HStack>
        </VStack>
      ) : null}
      {p.hideControls === true ? null : (
        <HStack spacing={2} align="center" fillWidth><Spacer />
          {p.hideControlShuffleButton === true || !sf(FEATURE.SHUFFLE) ? null : ctl("Shuffle", shuffle ? "mdi:shuffle-variant" : "mdi:shuffle-disabled", () => call("media_player", "shuffle_set", { shuffle: !shuffle }, ids), { tint: shuffle ? "accent" : undefined })}
          {p.hideControlPrevTrackButton === true ? null : ctl("Previous", "mdi:skip-previous", () => call("media_player", "media_previous_track", {}, ids))}
          {p.showFastForwardAndRewindButtons === true ? ctl("Rewind", "mdi:rewind", () => call("media_player", "media_seek", { seek_position: Math.max(0, Math.round(pos - step)) }, ids)) : null}
          {ctl(playing ? (p.stopInsteadOfPause === true ? "Stop" : "Pause") : "Play", playing ? (p.stopInsteadOfPause === true ? "mdi:stop" : "mdi:pause") : "mdi:play", () => call("media_player", playing ? (p.stopInsteadOfPause === true ? "media_stop" : "media_pause") : "media_play", {}, ids), { tint: typeof p.controlsColor === "string" ? (p.controlsColor as string) : "accent" })}
          {p.showFastForwardAndRewindButtons === true ? ctl("Fast forward", "mdi:fast-forward", () => call("media_player", "media_seek", { seek_position: Math.round(pos + step) }, ids)) : null}
          {p.hideControlNextTrackButton === true ? null : ctl("Next", "mdi:skip-next", () => call("media_player", "media_next_track", {}, ids))}
          {p.hideControlRepeatButton === true || !sf(FEATURE.REPEAT) ? null : ctl("Repeat", repeat === "one" ? "mdi:repeat-once" : repeat === "all" ? "mdi:repeat" : "mdi:repeat-off", () => call("media_player", "repeat_set", { repeat: nextRepeat }, ids), { tint: repeat !== "off" ? "accent" : undefined })}
          {p.hideControlPowerButton === true || !sf(FEATURE.TURN_ON) ? null : ctl("Power", "mdi:power", () => call("media_player", e.state === "off" ? "turn_on" : "turn_off", {}, ids), { tint: e.state === "off" ? "error" : "success" })}
          <Spacer /></HStack>
      )}
      {p.hideVolume === true || ignoreVol ? null : <VolumeBar ctx={ctx} e={volTarget} showUpDown={p.showVolumeUpAndDownButtons === true} hidePct={p.hideVolumePercentage === true} hideMute={p.hideVolumeMuteButton === true} />}
    </VStack>
  );
}

function VolumeBar({ ctx, e, showUpDown, hidePct, hideMute, onChange, label }: { ctx: Ctx; e: HassEntity; showUpDown?: boolean; hidePct?: boolean; hideMute?: boolean; onChange?: (v: number) => void; label?: string }) {
  const { c, call } = ctx;
  const vol = volumeOf(e);
  const [local, setLocal] = useState<number | undefined>(undefined);
  const shown = local ?? vol;
  const muted = e.attributes.is_volume_muted === true;
  const max = sliderMax(c as never, shown);
  const set = (v: number) => (onChange ? onChange(v) : call("media_player", "volume_set", { volume_level: Math.round(v) / 100 }, [e.entity_id]));
  const stepSize = Number(c.volumeStepSize);
  return (
    <HStack spacing={6} align="center" fillWidth>
      {hideMute ? null : <Pressable accessibilityLabel={`mute ${label ?? ""}`.trim()} onPress={() => call("media_player", "volume_mute", { is_volume_muted: !muted }, [e.entity_id])} width={40} height={40}><VStack align="center" width={40} height={40}><Spacer /><Icon name={muted ? "mdi:volume-off" : "mdi:volume-high"} size={22} color={muted ? "error" : "secondary"} /><Spacer /></VStack></Pressable>}
      {showUpDown ? <Pressable accessibilityLabel="Volume down" onPress={() => (Number.isFinite(stepSize) && stepSize > 0 ? set(Math.max(0, vol - stepSize)) : call("media_player", "volume_down", {}, [e.entity_id]))} width={40} height={40}><VStack align="center" width={40} height={40}><Spacer /><Icon name="mdi:volume-minus" size={22} color="secondary" /><Spacer /></VStack></Pressable> : null}
      <Slider value={Math.min(shown, max)} min={0} max={max} step={1} color="accent" thickness={8} accessibilityLabel={label ? `volume ${label}` : "volume"}
        onChange={({ value }) => { setLocal(value); if (c.changeVolumeOnSlide === true) set(value); }} onEnd={({ value }) => { setLocal(undefined); set(value); }} />
      {showUpDown ? <Pressable accessibilityLabel="Volume up" onPress={() => (Number.isFinite(stepSize) && stepSize > 0 ? set(Math.min(100, vol + stepSize)) : call("media_player", "volume_up", {}, [e.entity_id]))} width={40} height={40}><VStack align="center" width={40} height={40}><Spacer /><Icon name="mdi:volume-plus" size={22} color="secondary" /><Spacer /></VStack></Pressable> : null}
      {hidePct ? null : <Text size={12} color="secondary" monospacedDigit width={34} alignment="trailing">{`${Math.round(shown)}`}</Text>}
    </HStack>
  );
}

function Groups({ ctx, players, selected }: { ctx: Ctx; players: HassEntity[]; selected: string }) {
  const g = cobj(ctx.c, "groups");
  const list = groupsOf(players, ctx.ids);
  return (
    <VStack spacing={g.compact === true ? 4 : 8} align="leading" fillWidth>
      {typeof g.title === "string" && g.title !== "" ? <Text weight="semibold">{g.title}</Text> : null}
      {list.map((grp) => {
        const lead = ctx.byId.get(grp.leader);
        if (!lead) return null;
        const names = grp.members.map((m) => (ctx.byId.get(m) ? ctx.name(ctx.byId.get(m)!) : m)).join(" + ");
        const isSel = grp.members.includes(selected);
        const bg = typeof g.backgroundColor === "string" ? g.backgroundColor : undefined;
        return (
          <Pressable key={grp.leader} accessibilityLabel={names} onPress={() => ctx.select(grp.leader)} cornerRadius={12}
            background={isSel && typeof g.selectedBackgroundColor === "string" ? (g.selectedBackgroundColor as string) : isSel ? "accent" : bg ?? "secondary"} backgroundOpacity={isSel ? 0.3 : bg ? 1 : 0.12}>
            <HStack spacing={10} align="center" padding={g.compact === true ? 6 : 10} fillWidth>
              <Icon name={isPlaying(lead) ? "mdi:play-circle" : "mdi:speaker"} size={24} color={isPlaying(lead) ? "accent" : "secondary"} />
              <VStack spacing={1} align="leading" fillWidth>
                <Text weight="semibold" lineLimit={2}>{names}</Text>
                {g.hideCurrentTrack === true ? null : <Text size={12} color="secondary" lineLimit={1}>{mediaTitle(lead, ctx.c) || (isPlaying(lead) ? "" : "–")}</Text>}
              </VStack>
            </HStack>
          </Pressable>
        );
      })}
    </VStack>
  );
}

function Grouping({ ctx, players, selected }: { ctx: Ctx; players: HassEntity[]; selected: string }) {
  const { c, s, call } = ctx;
  const g = cobj(c, "grouping");
  const main = ctx.byId.get(selected);
  const current = main ? membersOf(main, ctx.ids) : [selected];
  const [pending, setPending] = useState<string[] | undefined>(undefined);
  const checked = pending ?? current;
  const sorted = g.dontSortMembersOnTop === true ? players : [...players].sort((a, b) => Number(checked.includes(b.entity_id)) - Number(checked.includes(a.entity_id)));
  const instant = g.skipApplyButton === true;
  const apply = (next: string[]) => {
    const add = next.filter((id) => !current.includes(id) && id !== selected);
    const remove = current.filter((id) => !next.includes(id) && id !== selected);
    if (add.length > 0) call("media_player", "join", { group_members: add }, [selected]);
    for (const id of remove) call("media_player", "unjoin", {}, [id]);
    setPending(undefined);
  };
  const setNext = (next: string[]) => { if (instant) apply(next); else setPending(next); };
  const toggle = (id: string) => { if (id === selected) return; setNext(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id]); };
  const icons = cobj(g, "buttonIcons");
  const colorOf = (d: string) => (typeof g.buttonColor === "string" ? (g.buttonColor as string) : d);
  const predefined = arr(c.predefinedGroups);
  const runPredefined = (pg: Obj) => {
    const entries = (Array.isArray(pg.entities) ? pg.entities : []).map((x) => (isObj(x) ? { id: String(x.player ?? ""), volume: typeof x.volume === "number" ? x.volume : undefined } : { id: String(x), volume: undefined }));
    const wanted = pg.excludeItemsInEntitiesList === true ? ctx.ids.filter((id) => !entries.some((x) => x.id === id)).map((id) => ({ id, volume: undefined as number | undefined })) : entries.filter((x) => ctx.ids.includes(x.id));
    if (wanted.length === 0) return;
    const leader = wanted[0]!.id;
    if (wanted.length > 1) call("media_player", "join", { group_members: wanted.slice(1).map((x) => x.id) }, [leader]);
    for (const w of wanted) {
      const v = w.volume ?? (typeof pg.volume === "number" ? pg.volume : undefined);
      if (v !== undefined) call("media_player", "volume_set", { volume_level: Math.max(0, Math.min(100, v)) / 100 }, [w.id]);
      if (pg.unmuteWhenGrouped === true) call("media_player", "volume_mute", { is_volume_muted: false }, [w.id]);
    }
    if (typeof pg.media === "string") call("media_player", "select_source", { source: pg.media }, [leader]);
    ctx.select(leader);
  };
  return (
    <VStack spacing={g.compact === true ? 4 : 8} align="leading" fillWidth>
      {typeof g.title === "string" && g.title !== "" ? <Text weight="semibold">{g.title}</Text> : null}
      <HStack spacing={6} fillWidth>
        {g.hideUngroupAllButtons === true ? null : (
          <>
            <Pressable accessibilityLabel={s.selectAll} onPress={() => setNext(players.map((p) => p.entity_id))} height={44} cornerRadius={12} background={colorOf("primary")} backgroundOpacity={0.2}><HStack spacing={4} align="center" padding={10} height={44}><Icon name={String(icons.joinAll ?? "mdi:checkbox-multiple-marked-outline")} size={20} color={colorOf("primary")} /><Text size={12} lineLimit={1}>{s.selectAll}</Text></HStack></Pressable>
            <Pressable accessibilityLabel={s.selectNone} onPress={() => setNext([selected])} height={44} cornerRadius={12} background={colorOf("error")} backgroundOpacity={0.2}><HStack spacing={4} align="center" padding={10} height={44}><Icon name={String(icons.unJoinAll ?? "mdi:minus-box-multiple-outline")} size={20} color={colorOf("error")} /><Text size={12} lineLimit={1}>{s.selectNone}</Text></HStack></Pressable>
          </>
        )}
      </HStack>
      {predefined.length > 0 ? (
        <HStack spacing={6} fillWidth>
          {predefined.map((pg, i) => (
            <Pressable key={i} accessibilityLabel={String(pg.name ?? i)} onPress={() => runPredefined(pg)} height={44} cornerRadius={12} background={colorOf("accent")} backgroundOpacity={0.2}>
              <HStack spacing={4} align="center" padding={10} height={44}><Icon name={String(icons.predefinedGroup ?? "mdi:speaker-multiple")} size={20} color={colorOf("accent")} /><Text size={12} lineLimit={1}>{String(pg.name ?? "")}</Text></HStack>
            </Pressable>
          ))}
        </HStack>
      ) : null}
      {sorted.map((p) => {
        const on = checked.includes(p.entity_id); const main2 = p.entity_id === selected;
        const lock = main2 || (g.disableMainSpeakers === true && membersOf(p, ctx.ids)[0] === p.entity_id && membersOf(p, ctx.ids).length > 1);
        return (
          <VStack key={p.entity_id} spacing={2} align="leading" fillWidth>
            <Pressable accessibilityLabel={ctx.name(p)} disabled={lock} onPress={() => toggle(p.entity_id)}>
              <HStack spacing={10} align="center" height={44} fillWidth>
                <Icon name={on ? "mdi:checkbox-marked-circle" : "mdi:checkbox-blank-circle-outline"} size={24} color={on ? "accent" : "secondary"} />
                {g.showCustomIcons === false || typeof p.attributes.icon !== "string" ? null : <Icon name={p.attributes.icon as string} size={20} color="secondary" />}
                <Text lineLimit={1} opacity={lock && !main2 ? 0.5 : 1}>{ctx.name(p)}</Text><Spacer />
              </HStack>
            </Pressable>
            {g.hideVolumes === true || !on ? null : <VolumeBar ctx={ctx} e={p} hideMute hidePct label={ctx.name(p)} />}
          </VStack>
        );
      })}
      {instant || pending === undefined ? null : <Pressable accessibilityLabel={s.apply} onPress={() => apply(checked)} height={44} cornerRadius={12} background="accent" backgroundOpacity={0.35}><HStack align="center" height={44}><Spacer /><Text weight="semibold">{s.apply}</Text><Spacer /></HStack></Pressable>}
    </VStack>
  );
}

function Volumes({ ctx, selected }: { ctx: Ctx; selected: string }) {
  const { c, s, call } = ctx;
  const v = cobj(c, "volumes");
  const main = ctx.byId.get(selected);
  if (!main) return null;
  const memberIds = membersOf(main, ctx.ids);
  const members = memberIds.map((m) => ctx.byId.get(m)).filter((x): x is HassEntity => !!x && !strs(c.entitiesToIgnoreVolumeLevelFor).includes(x.entity_id));
  const volumes = members.map((m) => ({ id: m.entity_id, volume: volumeOf(m) }));
  const avg = volumes.length ? Math.round(volumes.reduce((a, b) => a + b.volume, 0) / volumes.length) : 0;
  const mainVol = volumeOf(main);
  const muted = members.length > 0 && (c.inverseGroupMuteState === true ? members.some((m) => m.attributes.is_volume_muted === true) : members.every((m) => m.attributes.is_volume_muted === true));
  const setAll = (target: number) => {
    for (const nv of groupVolumes(volumes, mainVol, target, c.adjustVolumeRelativeToMainPlayer === true)) call("media_player", "volume_set", { volume_level: nv.volume / 100 }, [nv.id]);
  };
  const allEntity = { ...main, attributes: { ...main.attributes, volume_level: avg / 100, is_volume_muted: muted } } as HassEntity;
  return (
    <VStack spacing={10} align="leading" fillWidth>
      {typeof v.title === "string" && v.title !== "" ? <Text weight="semibold">{v.title}</Text> : null}
      <VStack spacing={2} align="leading" fillWidth>
        <Text size={12} color="secondary" lineLimit={1}>{`${typeof v.labelForAllSlider === "string" ? v.labelForAllSlider : s.all}${v.hideActivePlayerName === true ? "" : ` · ${ctx.name(main)}`}`}</Text>
        <HStack spacing={6} align="center" fillWidth>
          <Pressable accessibilityLabel="mute all" onPress={() => { for (const m of members) call("media_player", "volume_mute", { is_volume_muted: !muted }, [m.entity_id]); }} width={40} height={40}><VStack align="center" width={40} height={40}><Spacer /><Icon name={muted ? "mdi:volume-off" : "mdi:volume-high"} size={22} color={muted ? "error" : "secondary"} /><Spacer /></VStack></Pressable>
          <VolumeBar ctx={ctx} e={allEntity} hideMute onChange={setAll} label="all" />
        </HStack>
      </VStack>
      {members.map((m) => (
        <VStack key={m.entity_id} spacing={2} align="leading" fillWidth>
          <Text size={12} color="secondary" lineLimit={1}>{ctx.name(m)}</Text>
          <VolumeBar ctx={ctx} e={m} showUpDown={cobj(c, "player").showVolumeUpAndDownButtons === true} label={ctx.name(m)} />
        </VStack>
      ))}
    </VStack>
  );
}

function Queue({ ctx, e }: { ctx: Ctx; e: HassEntity }) {
  const { c, s, call } = ctx;
  const q = cobj(c, "queue");
  const ask = useServiceResponse();
  const [items, setItems] = useState<Obj[] | undefined>(undefined);
  const [bad, setBad] = useState(false);
  const [bump, setBump] = useState(0);
  const pos = Number(e.attributes.queue_position);
  useEffect(() => {
    let off = false;
    ask("sonos", "get_queue", {}, { entity_id: e.entity_id }).then((res) => {
      if (off) return;
      const list = isObj(res) ? res[e.entity_id] : undefined;
      setItems(Array.isArray(list) ? list.filter(isObj) : []); setBad(false);
    }).catch(() => { if (!off) setBad(true); });
    return () => { off = true; };
  }, [e.entity_id, e.attributes.media_title, e.attributes.queue_position, bump]);
  const cur = Number.isFinite(pos) ? pos - 1 : -1;
  const controls = q.showItemControls !== false;
  const bg = (on: boolean) => colourOf(on ? q.selectedItemBackgroundColor : q.itemBackgroundColor);
  const fg = (on: boolean) => colourOf(on ? q.selectedItemTextColor : q.itemTextColor) ?? "primary";
  return (
    <VStack spacing={6} align="leading" fillWidth>
      <Text weight="semibold">{typeof q.title === "string" ? q.title : s.queueTitle}{q.hideActivePlayerName === true ? "" : ` · ${ctx.name(e)}`}</Text>
      {bad ? <Text color="warning" size={12}>{s.queueFailed}</Text> : null}
      {items && items.length === 0 && !bad ? <Text color="secondary">{s.queueEmpty}</Text> : null}
      {(items ?? []).slice(0, 100).map((it, i) => {
        const on = i === cur;
        const title = String(it.media_title ?? it.title ?? it.media_content_id ?? "");
        const artist = String(it.media_artist ?? "");
        return (
          <HStack key={i} spacing={4} align="center" fillWidth cornerRadius={10} background={bg(on) ?? (on ? "accent" : "secondary")} backgroundOpacity={bg(on) ? 1 : on ? 0.3 : 0.1}>
            <Pressable accessibilityLabel={title} onPress={() => call("sonos", "play_queue", { queue_position: i }, [e.entity_id])} fillWidth>
              <HStack spacing={8} align="center" padding={8} fillWidth>
                <Icon name={on ? "mdi:volume-high" : "mdi:music-note"} size={18} color={on ? "accent" : "secondary"} />
                <VStack spacing={0} align="leading" fillWidth>
                  <Text size={14} weight={on ? "semibold" : "regular"} color={fg(on)} lineLimit={1}>{title}</Text>
                  {q.twoLineItems === false || artist === "" ? null : <Text size={12} color={on ? fg(on) : "secondary"} lineLimit={1}>{artist}</Text>}
                </VStack>
              </HStack>
            </Pressable>
            {controls && q.showDeleteButton !== false && i > cur ? (
              <Pressable accessibilityLabel={`${s.remove} ${title}`} width={44} height={44} onPress={() => { call("sonos", "remove_from_queue", { queue_position: i }, [e.entity_id]); setBump(bump + 1); }}>
                <VStack align="center" width={44} height={44}><Spacer /><Icon name="mdi:delete-outline" size={20} color="secondary" /><Spacer /></VStack>
              </Pressable>
            ) : null}
          </HStack>
        );
      })}
    </VStack>
  );
}
const NAMED_COLOURS: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", pink: "#ffc0cb" };
function colourOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t;
  const h3 = t.match(/^#([0-9a-f]{3})$/); if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  const rgb = t.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/); if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED_COLOURS[t];
}

function Favorites({ ctx, e }: { ctx: Ctx; e: HassEntity }) {
  const { c, s, call } = ctx;
  const mb = cobj(c, "mediaBrowser"); const fav = cobj(mb, "favorites");
  const sources = strs(e.attributes.source_list);
  const list = favoritesFor(e.entity_id, sources, fav);
  const per = Math.max(1, Math.min(6, Number(mb.itemsPerRow ?? 4)));
  const rows: (typeof list)[] = [];
  for (let i = 0; i < list.length; i += per) rows.push(list.slice(i, i + per));
  const play = (f: (typeof list)[number]) => (f.contentId ? call("media_player", "play_media", { media_content_id: f.contentId, media_content_type: f.contentType ?? "music" }, [e.entity_id]) : call("media_player", "select_source", { source: f.title }, [e.entity_id]));
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {mb.hideHeader === true ? null : <Text weight="semibold">{typeof fav.title === "string" ? fav.title : s.favorites}</Text>}
      {list.length === 0 ? <Text color="secondary">{s.noFavorites}</Text> : null}
      {rows.map((r, ri) => (
        <HStack key={ri} spacing={8} align="top" fillWidth>
          {r.map((f) => {
            const th = localThumb(f.thumbnail);
            return per === 1 ? (
              <Row key={f.title} label={f.title} onPress={() => play(f)}>{th ? <Image path={th} width={40} height={40} contentMode="fit" accessibilityLabel={f.title} /> : <Icon name="mdi:music-note" size={24} color="secondary" />}<Text lineLimit={1}>{f.title}</Text><Spacer /></Row>
            ) : (
              <Pressable key={f.title} accessibilityLabel={f.title} onPress={() => play(f)} fillWidth cornerRadius={12} background="secondary" backgroundOpacity={0.12}>
                <VStack spacing={4} align="center" padding={8} fillWidth>
                  {th ? <Image path={th} width={56} height={56} contentMode="fit" accessibilityLabel={f.title} /> : <Icon name="mdi:music-note" size={32} color="secondary" width={56} height={56} />}
                  {fav.hideTitleForThumbnailIcons === true && th ? null : <Text size={11} lineLimit={2} alignment="center">{f.title}</Text>}
                </VStack>
              </Pressable>
            );
          })}
          {r.length < per ? Array.from({ length: per - r.length }, (_, k) => <Spacer key={`f${k}`} />) : null}
        </HStack>
      ))}
    </VStack>
  );
}

export default function SonosCard() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const s = strings(language);
  const now = useNow(1000);
  const call0 = useService();
  const all = useEntities({ domain: "media_player" });
  const areas = useAreas();
  const [stored, setStored] = useStorage<string>("selected", "");
  const [section, setSection] = useState<string | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [local, setLocal] = useState<string | undefined>(undefined);

  const ids = pickPlayers(all.map((e) => e.entity_id), c as never);
  const byId = new Map(all.map((e) => [e.entity_id, e] as const));
  const players = ids.map((id) => byId.get(id)).filter((e): e is HassEntity => !!e && !isMissing(e));
  const configured = typeof c.entityId === "string" ? c.entityId : undefined;
  const remember = c.doNotRememberSelectedPlayer !== true;
  const wanted = local ?? configured ?? (remember && stored !== "" ? stored : undefined);
  const selected = (wanted && players.find((p) => p.entity_id === wanted)?.entity_id) ?? players.find(isPlaying)?.entity_id ?? players[0]?.entity_id;
  const call: Call = (domain, service, data, tids) => { setFailed(false); call0(domain, service, data, { entity_id: tids.length === 1 ? tids[0]! : tids }).catch(() => setFailed(true)); };
  const select = (id: string) => { setLocal(id); if (remember) void setStored(id).catch(() => {}); };

  const composed = (e: HassEntity): string | undefined => {
    const en = c.entityName;
    if (typeof en === "string") return en;
    const parts = Array.isArray(en) ? en : isObj(en) ? [en] : [];
    if (parts.length === 0) return undefined;
    const area = areas.data?.areas.find((a) => a.entities.includes(e.entity_id));
    const floor = area ? areas.data?.floors.find((f) => f.floor_id === area.floor_id) : undefined;
    return parts.map((p) => (isObj(p) ? (p.type === "entity" ? String(e.attributes.friendly_name ?? e.entity_id) : p.type === "area" ? area?.name ?? "" : p.type === "floor" ? floor?.name ?? "" : p.type === "text" ? String(p.text ?? "") : "") : "")).filter((x) => x !== "").join(" ");
  };
  const ctx: Ctx = { c, s, call, name: (e) => playerName(e, c, composed(e)), byId, ids, select, now };

  const wantedSections = strs(c.sections).filter((x) => (SECTION_IDS as readonly string[]).includes(x));
  const sections = wantedSections.length > 0 ? wantedSections : ["player", "groups", "grouping", "volumes", "media browser", "queue"];
  const start = typeof c.startSection === "string" && sections.includes(c.startSection) ? c.startSection : sections.includes("player") ? "player" : sections[0]!;
  const active = section && sections.includes(section) ? section : start;

  if (players.length === 0) return <Text color="warning">{configured ? s.notFound(configured) : s.noPlayers}</Text>;
  const sel = byId.get(selected!)!;
  const title = typeof c.title === "string" && c.title !== "" ? c.title : undefined;
  const icons = cobj(c, "sectionButtonIcons");

  return (
    <VStack spacing={12} align="leading" fillWidth>
      {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
      {active === "player" ? <Player ctx={ctx} e={sel} />
        : active === "groups" ? <Groups ctx={ctx} players={players} selected={selected!} />
        : active === "grouping" ? <Grouping ctx={ctx} players={players} selected={selected!} />
        : active === "volumes" ? <Volumes ctx={ctx} selected={selected!} />
        : active === "media browser" ? <Favorites ctx={ctx} e={sel} />
        : active === "queue" ? <Queue ctx={ctx} e={sel} />
        : <Text color="secondary">{s.unsupported[active] ?? ""}</Text>}
      {failed ? <Text size={12} color="error">{s.failed}</Text> : null}
      {sections.length > 1 ? (
        <HStack spacing={4} align="center" fillWidth>
          {sections.map((id) => {
            const on = id === active;
            return (
              <Pressable key={id} accessibilityLabel={s.sections[id] ?? id} onPress={() => setSection(id)} fillWidth height={58} cornerRadius={12} background={on ? "accent" : "none"} backgroundOpacity={0.2}>
                <VStack spacing={2} align="center" fillWidth height={58}><Spacer /><Icon name={String(icons[ICON_KEYS[id] ?? id] ?? SECTION_ICONS[id] ?? "mdi:help-circle-outline")} size={Number(c.sectionButtonIconSize) > 0 ? Math.min(32, Number(c.sectionButtonIconSize) * 4) : 22} color={on ? "accent" : "secondary"} /><Text size={9} color={on ? "accent" : "secondary"} lineLimit={1}>{s.sections[id] ?? id}</Text><Spacer /></VStack>
              </Pressable>
            );
          })}
        </HStack>
      ) : null}
    </VStack>
  );
}
