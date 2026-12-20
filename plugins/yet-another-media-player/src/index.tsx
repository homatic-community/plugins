import { useEffect, useRef, useState, type ReactNode } from "react";
import { HStack, Icon, Image, Modal, Pressable, Progress, ScrollView, Slider, Spacer, Swipe, Text, TextField, VStack, ZStack, useAction, useConfig, useEntities, useEntity, useLocale, useNow, useService, useServiceResponse, useStorage } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";
import {
  FEATURE, REMOTE_BUTTONS, actionsOf, applyTemplate, arr, artworkOverride, cardType, clock, collapseMode, colour, controlsFor, elapsed, entityList, followers, has, isObj, localPath,
  missing, missingArt, remoteCommand, shiftVolume, splitService, strs, volumePct, type Action, type EntityCfg, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Call = (domain: string, service: string, data: Record<string, JSONValue>, ids: string[]) => void;
type Menu = "none" | "source" | "group" | "main" | "remote" | "volume" | "search";
const CLASS_FOR: Record<string, string> = { artist: "artist", album: "album", track: "track", playlist: "playlist", podcast: "podcast", radio: "channel", audiobook: "book" };
const CLASS_ICON: Record<string, string> = { artist: "mdi:account-music", album: "mdi:album", track: "mdi:music-note", playlist: "mdi:playlist-music", podcast: "mdi:podcast", channel: "mdi:radio", music: "mdi:music", episode: "mdi:podcast", book: "mdi:book-music" };
const FILTERS = ["all", "artist", "album", "track", "playlist", "radio", "podcast", "audiobook"];
const SEARCH_MEDIA = 4194304;

/** Search through `media_player.search_media` (a service that answers with results), with filter chips and a list or card view. */
function SearchView({ c, s, player, hiddenFilters, onPlay, font }: { c: Obj; s: Strings; player: string; hiddenFilters: string[]; onPlay: () => void; font: string }) {
  const ask = useServiceResponse();
  const play = useService();
  const startFilter = FILTERS.includes(String(c.default_search_filter)) ? String(c.default_search_filter) : "all";
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(startFilter);
  const [results, setResults] = useState<Obj[] | undefined>(undefined);
  const [bad, setBad] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = (text: string, f: string) => {
    clearTimeout(timer.current);
    if (text.trim().length < 2) { setResults(undefined); return; }
    const data: Record<string, JSONValue> = { search_query: text.trim() };
    if (f !== "all" && CLASS_FOR[f]) data.media_filter_classes = [CLASS_FOR[f]!];
    ask("media_player", "search_media", data, { entity_id: player }).then((res) => {
      const entry = isObj(res) ? res[player] : undefined;
      const list = isObj(entry) && Array.isArray(entry.result) ? entry.result : Array.isArray(entry) ? entry : [];
      setResults(list.filter(isObj)); setBad(false);
    }).catch(() => setBad(true));
  };
  const limit = Number(c.search_results_limit ?? 20);
  const shown = (results ?? []).filter((r) => f_ok(r, filter)).slice(0, limit > 0 ? limit : 200);
  const view = String(c.search_view ?? "list");
  const cols = Math.min(4, Math.max(2, Number(c.search_card_columns ?? 4)));
  const item = (r: Obj, i: number) => {
    const title = String(r.title ?? r.name ?? "");
    const cls = String(r.media_class ?? "music");
    const icon = CLASS_ICON[cls] ?? "mdi:music-note";
    const go = () => {
      if (r.can_play === false || typeof r.media_content_id !== "string") return;
      play("media_player", "play_media", { media_content_id: r.media_content_id as string, media_content_type: String(r.media_content_type ?? "music") }, { entity_id: player }).catch(() => setBad(true));
      if (c.dismiss_search_on_play !== false) onPlay();
    };
    return view === "list"
      ? <Pressable key={i} accessibilityLabel={title} onPress={go} height={48} cornerRadius={10} background="secondary" backgroundOpacity={0.12}><HStack spacing={10} align="center" padding={8} height={48}><Icon name={icon} size={22} color="secondary" /><VStack spacing={0} align="leading" fillWidth><Text color={font} lineLimit={1}>{title}</Text>{typeof r.media_artist === "string" ? <Text size={11} color="secondary" lineLimit={1}>{r.media_artist}</Text> : null}</VStack></HStack></Pressable>
      : <Pressable key={i} accessibilityLabel={title} onPress={go} cornerRadius={12} background="secondary" backgroundOpacity={0.12} fillWidth><VStack spacing={4} align="center" padding={8} fillWidth><Icon name={icon} size={view === "card_minimal" ? 28 : 36} color="secondary" />{view === "card_minimal" ? null : <Text size={11} color={font} lineLimit={2} alignment="center">{title}</Text>}</VStack></Pressable>;
  };
  const rows: Obj[][] = [];
  if (view !== "list") for (let i = 0; i < shown.length; i += cols) rows.push(shown.slice(i, i + cols));
  return (
    <VStack spacing={8} align="leading" fillWidth>
      <TextField value={q} placeholder={s.searchHint} accessibilityLabel={s.search} maxLength={100}
        onChange={({ value }) => { setQ(value); clearTimeout(timer.current); timer.current = setTimeout(() => run(value, filter), 900); }} onSubmit={({ value }) => run(value, filter)} />
      <ScrollView axis="horizontal" spacing={6} showsIndicators={false}>
        {FILTERS.filter((f) => !hiddenFilters.includes(f)).map((f) => (
          <Pressable key={f} accessibilityLabel={s.filters[f]} onPress={() => { setFilter(f); run(q, f); }} height={40} cornerRadius={20} background={filter === f ? "accent" : "secondary"} backgroundOpacity={filter === f ? 0.35 : 0.15}><HStack padding={10} height={40} align="center"><Text size={12} color={font}>{s.filters[f]}</Text></HStack></Pressable>
        ))}
      </ScrollView>
      {bad ? <Text size={12} color="warning">{s.searchFailed}</Text> : null}
      {results && shown.length === 0 && !bad ? <Text color="secondary">{s.noResults}</Text> : null}
      {view === "list" ? shown.map(item) : rows.map((row, ri) => <HStack key={ri} spacing={6} align="top" fillWidth>{row.map((r, i) => item(r, ri * cols + i))}{row.length < cols ? Array.from({ length: cols - row.length }, (_, k) => <Spacer key={`f${k}`} />) : null}</HStack>)}
    </VStack>
  );
}
function f_ok(r: Obj, filter: string): boolean {
  if (filter === "all") return true;
  const want = CLASS_FOR[filter];
  const cls = String(r.media_class ?? "");
  return cls === "" || cls === want || cls === filter || (filter === "radio" && cls === "music");
}


export default function Yamp() {
  const raw = useConfig<Obj>();
  const c = applyTemplate(raw);
  const { language } = useLocale();
  const s = strings(language);
  const now = useNow(1000);
  const call0 = useService();
  const run = useAction();
  const players = useEntities({ domain: "media_player" });
  const remotes = useEntities({ domain: "remote" });
  const [stored, setStored] = useStorage<string>("selected", "");
  const [manual, setManual] = useState<string | undefined>(undefined);
  const [menu, setMenu] = useState<Menu>("none");
  const [quick, setQuick] = useState(c.always_show_quick_group === true);
  const [chips, setChips] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);

  const list = entityList(c.entities);
  const byId = new Map<string, HassEntity>([...players, ...remotes].map((e) => [e.entity_id, e] as const));
  const cfgOf = (id: string): EntityCfg | undefined => list.find((x) => x.id === id);
  const call: Call = (domain, service, data, ids) => { setFailed(false); call0(domain, service, data, { entity_id: ids.length === 1 ? ids[0]! : ids }).catch(() => setFailed(true)); };

  if (list.length === 0) return <Text color="error">{s.noEntities}</Text>;
  const type = cardType(c);
  const alive = list.filter((x) => byId.has(x.id) && !missing(byId.get(x.id)!));
  const playingFirst = alive.find((x) => byId.get(x.id)!.state === "playing" && x.raw.disable_auto_select !== true);
  const pick = (manual && alive.some((x) => x.id === manual) ? manual : undefined) ?? (stored && alive.some((x) => x.id === stored) && !playingFirst ? stored : undefined) ?? playingFirst?.id ?? alive[0]?.id;
  if (!pick) return <Text color="warning">{s.notFound(list[0]!.id)}</Text>;
  const e = byId.get(pick)!;
  const ecfg = cfgOf(pick)!;
  const name = (x: EntityCfg) => x.name ?? String(byId.get(x.id)?.attributes.friendly_name ?? x.id);
  const select = (id: string) => { setManual(id); void setStored(id).catch(() => {}); };

  const font = colour(c.font_color) ?? "primary";
  const idle = !["playing", "paused", "buffering"].includes(e.state);
  const mode = type === "tiny" ? "tiny" : collapseMode(c, idle && !expanded);
  const hidden = [...strs(ecfg.raw.hidden_controls)];
  const userActions = actionsOf(c.actions, ecfg.raw.actions);
  const volId = String(ecfg.raw.volume_entity ?? c.volume_entity ?? "");
  const followId = ecfg.raw.follow_active_volume === true ? (list.find((x) => byId.get(x.id)?.state === "playing")?.id ?? pick) : pick;
  const volEntity = byId.get(volId && !volId.includes("{{") && !volId.includes("{%") ? volId : followId) ?? e;
  const volMode = String(ecfg.raw.entity_volume_mode ?? c.volume_mode ?? "slider");
  const volStep = Number(ecfg.raw.entity_volume_step ?? c.volume_step ?? 0.05);
  const members = strs(e.attributes.group_members).filter((m) => byId.has(m));
  const optOut = list.filter((x) => x.raw.group_volume === false).map((x) => x.id);

  const setVolume = (target: HassEntity, pct: number) => {
    const v = Math.max(0, Math.min(100, Math.round(pct)));
    const before = volumePct(target);
    call("media_player", "volume_set", { volume_level: v / 100 }, [target.entity_id]);
    if (target.entity_id === e.entity_id && !optOut.includes(target.entity_id)) {
      for (const m of followers(target.entity_id, members, optOut)) call("media_player", "volume_set", { volume_level: shiftVolume(volumePct(byId.get(m)!), v - before) / 100 }, [m]);
    }
    if (ecfg.raw.sync_power === true && volEntity !== e && v > 0 && volEntity.state === "off") call("media_player", "turn_on", {}, [volEntity.entity_id]);
  };

  const runAction = (a: Action) => {
    if (a.menu_item) {
      const m: Record<string, Menu> = { search: "search", "search-recently-played": "search", "search-next-up": "search", source: "source", "group-players": "group", "more-info": "none", "main-menu": "main" };
      if (a.menu_item === "more-info") void run({ action: "more-info" } as never, pick).catch(() => setFailed(true));
      else if (m[a.menu_item]) setMenu(m[a.menu_item]!);
      return;
    }
    if (a.action === "navigate" && a.navigation_path?.startsWith("/")) { void run({ action: "navigate", navigation_path: a.navigation_path } as never).catch(() => setFailed(true)); return; }
    if (a.action === "prev_entity" || a.action === "next_entity") {
      const i = alive.findIndex((x) => x.id === pick); const d = a.action === "next_entity" ? 1 : -1;
      select(alive[(i + d + alive.length) % alive.length]!.id); return;
    }
    if (a.action === "sync_selected_entity" && a.sync_entity_helper) { call("input_text", "set_value", { value: pick }, [a.sync_entity_helper]); return; }
    const sv = splitService(a.service);
    if (!sv) return;
    const data: Record<string, JSONValue> = { ...(a.service_data ?? a.data ?? {}) };
    let ids: string[] = [];
    const take = (v: unknown) => { if (typeof v === "string") ids.push(v); else if (Array.isArray(v)) ids.push(...v.filter((x): x is string => typeof x === "string")); };
    take(data.entity_id); delete data.entity_id;
    if (a.target) take(a.target.entity_id);
    if (a.script_variable) data.yamp_entity = pick;
    ids = ids.length > 0 ? ids : [pick];
    call(sv[0], sv[1], data, ids);
  };
  const gesture = (t: string) => { const a = userActions.find((x) => x.placement === "hidden" && x.trigger === t); if (a) runAction(a); return !!a; };

  // ---------- parts ----------
  const iconBtn = (label: string, icon: string, on: () => void, o: { tint?: string; w?: number; h?: number } = {}) => (
    <Pressable key={label} accessibilityLabel={label} onPress={on} width={o.w ?? 44} height={o.h ?? 44}>
      <VStack align="center" width={o.w ?? 44} height={o.h ?? 44}><Spacer /><Icon name={icon} size={Math.min(64, 24)} color={o.tint ?? font} /><Spacer /></VStack>
    </Pressable>
  );
  const playing = e.state === "playing";
  const title = String(e.attributes.media_title ?? "") || (idle ? s.nothingPlaying : "");
  const artist = String(e.attributes.media_artist ?? ""); const album = c.show_album === false ? "" : String(e.attributes.media_album_name ?? "");
  const align = c.details_alignment === "center" ? "center" : c.details_alignment === "right" ? "trailing" : "leading";
  const pos = elapsed(e, now); const dur = Number(e.attributes.media_duration);
  const overrideArt = artworkOverride(e, c.media_artwork_overrides, pick);
  const idleImg = localPath(c.idle_image);
  const showIdle = idleImg && idle && (c.show_idle_artwork_when_not_playing === true || true);
  const hasPic = typeof e.attributes.entity_picture === "string" && !idle;
  const fit = String(c.artwork_object_fit ?? "cover");
  const art = fit === "no_artwork" ? null : overrideArt ? <Image path={overrideArt} contentMode={fit === "contain" || fit.startsWith("scaled") ? "fit" : "fill"} width={200} height={200} cornerRadius={12} accessibilityLabel={title} />
    : showIdle ? <Image path={idleImg} contentMode="fit" width={200} height={200} cornerRadius={12} accessibilityLabel="idle" />
    : hasPic ? <Image entity={pick} contentMode={fit === "contain" || fit.startsWith("scaled") ? "fit" : "fill"} width={200} height={200} cornerRadius={12} accessibilityLabel={title} />
    : (() => { const m = missingArt(c.media_artwork_overrides); return m ? <Image path={m} contentMode="fit" width={200} height={200} accessibilityLabel={title} /> : <Icon name="mdi:music-note" size={56} color="secondary" width={200} height={120} />; })();

  const controlList = controlsFor(e, hidden, { stopForPause: c.swap_pause_for_stop === true && c.control_layout === "modern" });
  const ctlBtn = (k: string) => {
    const ids = [pick];
    const L = s.controls;
    switch (k) {
      case "shuffle": return iconBtn(L.shuffle!, e.attributes.shuffle === true ? "mdi:shuffle-variant" : "mdi:shuffle-disabled", () => call("media_player", "shuffle_set", { shuffle: e.attributes.shuffle !== true }, ids), { tint: e.attributes.shuffle === true ? "accent" : undefined });
      case "previous": return iconBtn(L.previous!, "mdi:skip-previous", () => call("media_player", "media_previous_track", {}, ids));
      case "next": return iconBtn(L.next!, "mdi:skip-next", () => call("media_player", "media_next_track", {}, ids));
      case "play_pause": return iconBtn(playing ? L.pause! : L.play!, playing ? "mdi:pause-circle" : "mdi:play-circle", () => call("media_player", playing ? "media_pause" : "media_play", {}, ids), { tint: "accent" });
      case "stop": return iconBtn(L.stop!, "mdi:stop", () => call("media_player", "media_stop", {}, ids));
      case "skip_back": return iconBtn(L.skip_back!, "mdi:rewind-15", () => call("media_player", "media_seek", { seek_position: Math.max(0, Math.round(pos - 15)) }, ids));
      case "skip_forward": return iconBtn(L.skip_forward!, "mdi:fast-forward-15", () => call("media_player", "media_seek", { seek_position: Math.round(pos + 15) }, ids));
      case "repeat": { const r = String(e.attributes.repeat ?? "off"); return iconBtn(L.repeat!, r === "one" ? "mdi:repeat-once" : r === "all" ? "mdi:repeat" : "mdi:repeat-off", () => call("media_player", "repeat_set", { repeat: r === "off" ? "all" : r === "all" ? "one" : "off" }, ids), { tint: r !== "off" ? "accent" : undefined }); }
      case "power": return iconBtn(L.power!, "mdi:power", () => call("media_player", e.state === "off" ? "turn_on" : "turn_off", {}, ids), { tint: e.state === "off" ? "error" : "success" });
      default: return null;
    }
  };

  const vol = volumePct(volEntity);
  const volumeRow = volMode === "hidden" || (!has(volEntity, FEATURE.VOLUME_SET) && volEntity.entity_id === e.entity_id && !has(e, FEATURE.VOLUME_SET)) ? null : (
    <HStack spacing={6} align="center" fillWidth>
      {has(volEntity, FEATURE.VOLUME_MUTE) ? iconBtn("Mute", volEntity.attributes.is_volume_muted === true ? "mdi:volume-off" : "mdi:volume-high", () => call("media_player", "volume_mute", { is_volume_muted: volEntity.attributes.is_volume_muted !== true }, [volEntity.entity_id]), { tint: volEntity.attributes.is_volume_muted === true ? "error" : undefined, w: 40, h: 40 }) : null}
      {volMode === "stepper" ? (
        <>
          {iconBtn("Volume down", "mdi:minus", () => setVolume(volEntity, vol - volStep * 100), { w: 44 })}
          <Spacer /><Text weight="semibold" monospacedDigit color={font}>{`${vol}%`}</Text><Spacer />
          {iconBtn("Volume up", "mdi:plus", () => setVolume(volEntity, vol + volStep * 100), { w: 44 })}
        </>
      ) : (
        <>
          <Slider value={vol} min={0} max={100} step={1} color="accent" thickness={8} accessibilityLabel="volume" onChange={() => {}} onEnd={({ value }) => setVolume(volEntity, value)} />
          <Text size={12} color="secondary" monospacedDigit width={34} alignment="trailing">{`${vol}`}</Text>
        </>
      )}
    </HStack>
  );

  const chipAction = (a: Action, i: number) => (
    <Pressable key={`a${i}`} accessibilityLabel={a.name ?? a.icon ?? s.actionLabel} onPress={() => runAction(a)} height={40} cornerRadius={20} background="secondary" backgroundOpacity={0.15}>
      <HStack spacing={4} align="center" padding={10} height={40}>{a.icon ? <Icon name={a.icon} size={18} color={font} /> : null}{a.name ? <Text size={12} color={font} lineLimit={1}>{a.name}</Text> : null}</HStack>
    </Pressable>
  );
  const chipAct = userActions.filter((a) => a.placement === "chip");
  const menuAct = userActions.filter((a) => a.placement === "menu");
  const showChips = c.show_chip_row === "always" || (c.show_chip_row !== "in_menu" && !(c.show_chip_row === "in_menu_on_idle" && idle) && list.length > 1) || (c.show_chip_row === undefined && list.length > 1);
  const dim = c.dim_chips_on_idle !== false && idle;

  const chipRow = showChips || chipAct.length > 0 ? (
    <ScrollView axis="horizontal" spacing={6} showsIndicators={false}>
      {showChips ? list.map((x) => {
        const ent = byId.get(x.id); if (!ent) return null;
        const on = x.id === pick; const inGroup = quick && members.includes(x.id);
        return (
          <HStack key={x.id} spacing={2} align="center">
            <Pressable accessibilityLabel={name(x)} onPress={() => select(x.id)} onDoubleTap={() => setQuick(!quick)} height={40} cornerRadius={20} background={on ? "accent" : "secondary"} backgroundOpacity={on ? 0.35 : 0.15} opacity={dim && !on ? 0.6 : 1}>
              <HStack spacing={4} align="center" padding={10} height={40}>
                {quick && x.id === members[0] ? <Icon name="mdi:star" size={14} color="warning" /> : null}
                <Icon name={ent.state === "playing" ? "mdi:play" : "mdi:speaker"} size={16} color={font} /><Text size={12} color={font} lineLimit={1}>{name(x)}</Text>
              </HStack>
            </Pressable>
            {quick && x.id !== pick && has(ent, FEATURE.GROUPING) !== undefined ? iconBtn(inGroup ? s.leave : s.join, inGroup ? "mdi:minus-circle" : "mdi:plus-circle", () => (inGroup ? call("media_player", "unjoin", {}, [x.id]) : call("media_player", "join", { group_members: [x.id] }, [pick])), { w: 40, h: 40, tint: inGroup ? "error" : "success" }) : null}
          </HStack>
        );
      }) : null}
      {chipAct.map(chipAction)}
    </ScrollView>
  ) : null;

  const failedEl = failed ? <Text size={12} color="error">{s.failed}</Text> : null;

  // ---------- special card types ----------
  const searchId = String(ecfg.raw.music_assistant_entity ?? c.music_assistant_entity ?? "");
  const searchTarget = searchId && byId.has(searchId) ? searchId : pick;
  const canSearch = has(byId.get(searchTarget) ?? e, SEARCH_MEDIA) && !strs(c.hidden_menu_options).includes("search");
  const searchEl = (done: () => void) => <SearchView c={c} s={s} player={searchTarget} hiddenFilters={strs(ecfg.raw.hidden_filter_chips ?? c.hidden_filter_chips)} onPlay={done} font={font} />;
  if (type === "up_next") return <Text color="secondary">{s.unsupportedCard.up_next}</Text>;
  if (type === "search") return canSearch ? <VStack spacing={10} fillWidth>{searchEl(() => undefined)}{failedEl}</VStack> : <Text color="secondary">{s.searchFailed}</Text>;
  const groupMenu = (
    <VStack spacing={6} align="leading" fillWidth>
      {alive.map((x) => {
        const ent = byId.get(x.id)!; const inGroup = members.includes(x.id); const main = x.id === pick;
        return (
          <VStack key={x.id} spacing={2} align="leading" fillWidth>
            <Pressable accessibilityLabel={name(x)} disabled={main} onPress={() => (inGroup ? call("media_player", "unjoin", {}, [x.id]) : call("media_player", "join", { group_members: [x.id] }, [pick]))}>
              <HStack spacing={10} align="center" height={44} fillWidth><Icon name={inGroup ? "mdi:checkbox-marked-circle" : "mdi:checkbox-blank-circle-outline"} size={24} color={inGroup ? "accent" : "secondary"} /><Text lineLimit={1}>{name(x)}</Text><Spacer />{main ? <Text size={11} color="secondary">{s.master}</Text> : null}</HStack>
            </Pressable>
            {inGroup && has(ent, FEATURE.VOLUME_SET) ? <Slider value={volumePct(ent)} min={0} max={100} step={1} color="accent" thickness={6} accessibilityLabel={`volume ${name(x)}`} onChange={() => {}} onEnd={({ value }) => call("media_player", "volume_set", { volume_level: value / 100 }, [x.id])} /> : null}
          </VStack>
        );
      })}
    </VStack>
  );
  if (type === "players") return <VStack spacing={10} align="leading" fillWidth>{groupMenu}{failedEl}</VStack>;
  const remoteEntityId = String(ecfg.raw.remote_entity ?? c.remote_entity ?? "");
  const remoteMenu = (() => {
    const hiddenBtns = strs(ecfg.raw.hidden_remote_buttons);
    const platform = typeof (ecfg.raw.remote_platform ?? c.remote_platform) === "string" ? String(ecfg.raw.remote_platform ?? c.remote_platform) : undefined;
    const target = remoteEntityId && byId.has(remoteEntityId) ? remoteEntityId : undefined;
    const send = (b: string) => (target ? call("remote", "send_command", { command: remoteCommand(b, platform, ecfg.raw.remote_commands ?? c.remote_commands, pick) }, [target]) : undefined);
    const btn = (b: string, icon: string) => (hiddenBtns.includes(b) ? <VStack key={b} width={56} height={48} /> : iconBtn(s.remoteButtons[b]!, icon, () => send(b), { w: 56, h: 48 }));
    return (
      <VStack spacing={6} align="center" fillWidth>
        <HStack spacing={6}>{btn("power", "mdi:power")}{btn("menu", "mdi:menu")}{btn("home", "mdi:home")}</HStack>
        <HStack spacing={6}><VStack width={56} height={48} />{btn("up", "mdi:chevron-up")}<VStack width={56} height={48} /></HStack>
        <HStack spacing={6}>{btn("left", "mdi:chevron-left")}{btn("select", "mdi:checkbox-blank-circle-outline")}{btn("right", "mdi:chevron-right")}</HStack>
        <HStack spacing={6}>{btn("back", "mdi:undo-variant")}{btn("down", "mdi:chevron-down")}<VStack width={56} height={48} /></HStack>
      </VStack>
    );
  })();
  if (type === "remote") return <VStack spacing={10} fillWidth>{remoteMenu}{failedEl}</VStack>;

  // ---------- tiny ----------
  if (mode === "tiny") {
    return (
      <VStack spacing={4} fillWidth>
        <HStack spacing={10} align="center" height={56} fillWidth>
          <Pressable accessibilityLabel={title || s.nothingPlaying} onPress={() => (list.length > 1 ? setChips(!chips) : gesture("tap") || (void run({ action: "more-info" } as never, pick).catch(() => {}), undefined))}>
            <HStack spacing={10} align="center" height={56}>
              {hasPic ? <Image entity={pick} contentMode="fill" width={44} height={44} cornerRadius={8} accessibilityLabel={title} /> : <Icon name="mdi:music-note" size={24} color="secondary" width={44} height={44} />}
              <VStack spacing={0} align="leading"><Text weight="semibold" color={font} lineLimit={1}>{title || s.nothingPlaying}</Text><Text size={12} color="secondary" lineLimit={1}>{artist || album}</Text></VStack>
            </HStack>
          </Pressable>
          <Spacer />
          {list.length > 1 ? iconBtn("Players", "mdi:speaker-multiple", () => setChips(!chips)) : null}
          {controlList.includes("play_pause") || controlList.includes("stop") ? ctlBtn(controlList.includes("stop") && c.swap_pause_for_stop === true ? "stop" : "play_pause") : null}
          {controlList.includes("next") ? ctlBtn("next") : null}
        </HStack>
        {Number.isFinite(dur) && dur > 0 && !idle ? <Progress value={Math.min(1, pos / dur)} thickness={3} color="accent" /> : null}
        {chips ? <ScrollView axis="horizontal" spacing={6} showsIndicators={false}>{list.map((x) => (
          <Pressable key={x.id} accessibilityLabel={name(x)} onPress={() => { select(x.id); setChips(false); }} height={40} cornerRadius={20} background={x.id === pick ? "accent" : "secondary"} backgroundOpacity={0.25}><HStack padding={10} height={40} align="center"><Text size={12} color={font}>{name(x)}</Text></HStack></Pressable>
        ))}{iconBtn(s.close, "mdi:close", () => setChips(false))}</ScrollView> : null}
        {failedEl}
      </VStack>
    );
  }

  // ---------- default / mini ----------
  const mini = mode === "mini";
  const sourceList = strs(e.attributes.source_list);
  const mainMenu = (
    <VStack spacing={4} align="leading" fillWidth>
      {[
        canSearch ? { k: "search", icon: "mdi:magnify", label: s.search } : null,
        has(e, FEATURE.SELECT_SOURCE) && !strs(c.hidden_menu_options).includes("source") ? { k: "source", icon: "mdi:import", label: s.source } : null,
        alive.length > 1 && !strs(c.hidden_menu_options).includes("group-players") ? { k: "group", icon: "mdi:speaker-multiple", label: s.group } : null,
        remoteEntityId ? { k: "remote", icon: "mdi:remote", label: s.remote } : null,
        { k: "info", icon: "mdi:information-outline", label: s.moreInfo },
      ].filter((x): x is { k: string; icon: string; label: string } => !!x).map((m) => (
        <Pressable key={m.k} accessibilityLabel={m.label} onPress={() => (m.k === "info" ? void run({ action: "more-info" } as never, pick).catch(() => setFailed(true)) : setMenu(m.k as Menu))}>
          <HStack spacing={10} align="center" height={44} fillWidth><Icon name={m.icon} size={22} color="secondary" /><Text>{m.label}</Text><Spacer /></HStack>
        </Pressable>
      ))}
      {menuAct.map(chipAction)}
      {list.length > 1 && (c.show_chip_row === "in_menu" || (c.show_chip_row === "in_menu_on_idle" && idle)) ? list.map((x) => (
        <Pressable key={x.id} accessibilityLabel={name(x)} onPress={() => { select(x.id); setMenu("none"); }}><HStack spacing={10} align="center" height={44}><Icon name="mdi:speaker" size={22} color={x.id === pick ? "accent" : "secondary"} /><Text>{name(x)}</Text><Spacer /></HStack></Pressable>
      )) : null}
    </VStack>
  );
  const sheet = (
    <Modal presented={menu !== "none"} title={menu === "search" ? s.search : menu === "source" ? s.source : menu === "group" ? s.group : menu === "remote" ? s.remote : menu === "volume" ? s.volume : s.menu} onDismiss={() => setMenu("none")}>
      {menu === "search" ? searchEl(() => setMenu("none")) : menu === "source" ? (
        sourceList.length === 0 ? <Text color="secondary">{s.noSources}</Text> : (
          <ScrollView maxHeight={420} spacing={4}>{sourceList.map((src) => (
            <Pressable key={src} accessibilityLabel={src} onPress={() => { call("media_player", "select_source", { source: src }, [pick]); setMenu("none"); }} height={44} cornerRadius={10} background={e.attributes.source === src ? "accent" : "none"} backgroundOpacity={0.25}>
              <HStack align="center" height={44} padding={10}><Text lineLimit={1}>{src}</Text><Spacer /></HStack>
            </Pressable>))}</ScrollView>)
      ) : menu === "group" ? groupMenu : menu === "remote" ? remoteMenu : menu === "volume" ? (
        <VStack spacing={10} fillWidth><Text size={40} weight="bold" alignment="center">{`${vol}%`}</Text>
          <Slider value={vol} min={0} max={100} step={1} color="accent" thickness={40} accessibilityLabel="volume big" onChange={() => {}} onEnd={({ value }) => setVolume(volEntity, value)} /></VStack>
      ) : mainMenu}
    </Modal>
  );

  const background = localPath(c.background_image);
  const swipe = ({ direction }: { direction: string }) => { gesture(direction === "left" ? "swipe_left" : direction === "right" ? "swipe_right" : ""); };
  const hasSwipe = userActions.some((a) => a.placement === "hidden" && a.trigger.startsWith("swipe"));
  const artEl = art ? (
    <Pressable accessibilityLabel={title || "artwork"} onPress={() => { if (!gesture("tap")) void 0; }} onLongPress={userActions.some((a) => a.trigger === "hold") ? () => gesture("hold") : undefined} onDoubleTap={userActions.some((a) => a.trigger === "double_tap") ? () => gesture("double_tap") : undefined}>
      <HStack align="center" fillWidth><Spacer />{art}<Spacer /></HStack>
    </Pressable>
  ) : null;
  const details = c.details_alignment === "none" ? null : (
    <Pressable accessibilityLabel={title || s.nothingPlaying} onPress={() => undefined} onLongPress={c.hold_title_for_volume === true ? () => setMenu("volume") : undefined}>
      <VStack spacing={2} align={align === "trailing" ? "trailing" : align === "center" ? "center" : "leading"} fillWidth>
        <Text style="headline" color={font} lineLimit={2} alignment={align}>{title}</Text>
        {artist || album ? <Text size={13} color="secondary" lineLimit={1} alignment={align}>{[artist, album].filter((x) => x !== "").join(" · ")}</Text> : null}
      </VStack>
    </Pressable>
  );
  const progress = Number.isFinite(dur) && dur > 0 && !idle ? (
    <VStack spacing={2} fillWidth>
      <Slider value={Math.min(pos, dur)} min={0} max={dur} step={1} thumb={false} thickness={c.alternate_progress_bar === true ? 3 : 6} disabled={!has(e, FEATURE.SEEK)} accessibilityLabel="progress" onChange={() => {}} onEnd={({ value }) => call("media_player", "media_seek", { seek_position: Math.round(value) }, [pick])} />
      {c.display_timestamps === true ? <HStack fillWidth><Text size={11} color="secondary" monospacedDigit>{clock(pos)}</Text><Spacer /><Text size={11} color="secondary" monospacedDigit>{clock(dur)}</Text></HStack> : null}
    </VStack>
  ) : null;
  const modern = c.control_layout === "modern";
  const controlsEl = controlList.length === 0 ? null : (
    <HStack spacing={2} align="center" fillWidth><Spacer />{(modern ? controlList.filter((k) => k !== "power") : controlList).map(ctlBtn)}<Spacer /></HStack>
  );
  const body = (
    <VStack spacing={10} align="leading" fillWidth>
      {chipRow}
      {idle && c.idle_screen === "search" && canSearch ? searchEl(() => undefined) : null}
      {mini ? null : artEl}
      {details}
      {progress}
      {controlsEl}
      {volumeRow}
      <HStack spacing={6} align="center" fillWidth>
        {modern && controlList.includes("power") ? ctlBtn("power") : null}
        <Spacer />
        {mini && idle ? iconBtn("Expand", expanded ? "mdi:chevron-up" : "mdi:chevron-down", () => setExpanded(!expanded)) : null}
        {iconBtn(s.menu, "mdi:menu", () => setMenu("main"))}
      </HStack>
      {failedEl}
      {sheet}
    </VStack>
  );
  const wrapped = background ? <ZStack align="topLeading" fillWidth><Image path={background} contentMode={c.background_fit === "contain" ? "fit" : "fill"} fillWidth opacity={0.3} accessibilityLabel="" />{body}</ZStack> : body;
  return hasSwipe ? <Swipe onSwipe={swipe}>{wrapped}</Swipe> : wrapped;
}
