import { useState } from "react";
import { HStack, Icon, Image, Modal, Path, Pressable, Spacer, Text, VStack, ZStack, useConfig, useEntity, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";
import { SIZES, collapseItems, colour, filterItems, keywordValues, localImage, parseData, renderLine, sortItems, toNum, type Config, type Item } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

type Cfg = Config & Record<string, JSONValue>;
const MIN_COLUMN = 280;

function ItemCard({ item, defaults, c, now, s, onTip }: { item: Item; defaults: Item; c: Cfg; now: number; s: Strings; onTip: (it: Item) => void }) {
  const fanart = c.image_style === "fanart";
  const vals = keywordValues(item, c, now, s);
  const texts = [c.title_text || defaults.title_default, c.line1_text || defaults.line1_default, c.line2_text || defaults.line2_default, c.line3_text || defaults.line3_default, c.line4_text || defaults.line4_default] as (string | undefined)[];
  const sizes = [c.title_size || "large", c.line1_size || c.line_size || "medium", c.line2_size || c.line_size || "small", c.line3_size || c.line_size || "small", c.line4_size || c.line_size || "small"];
  const base = fanart ? "#ffffff" : "primary";
  const colors = [colour(c.title_color, base), colour(c.line1_color ?? c.line_color, base), colour(c.line2_color ?? c.line_color, base), colour(c.line3_color ?? c.line_color, base), colour(c.line4_color ?? c.line_color, base)];
  const lines = texts.map((t, i) => ({ text: typeof t === "string" ? renderLine(t, vals) : null, size: SIZES[String(sizes[i])] ?? 12, color: colors[i]!, bold: i === 0 }));
  const image = localImage(fanart ? (item.fanart || item.poster) : item.poster);
  const icon = typeof c.icon === "string" && c.icon !== "" ? c.icon : typeof defaults.icon === "string" ? defaults.icon : "mdi:movie-open";
  const flagged = !!item.flag && c.flag !== false;
  const accent = colour(c.accent_color, fanart ? "#000000" : "accent");
  const radius = Math.min(24, Math.max(0, toNum(c.corner_radius, 0)));
  const border = colour(c.border_color, fanart ? "#000000" : "#ffffff");
  const tip = c.enable_tooltips === true && typeof item.summary === "string" && item.summary !== "";
  const showIcon = c.icon !== "none";
  const w = fanart ? 130 : 78;
  const h = fanart ? 76 : 112;

  const art = (
    <ZStack align="topTrailing" width={w} height={h} cornerRadius={Math.min(radius, 12)} background={image ? "none" : "secondary"} backgroundOpacity={0.2}>
      {image
        ? <Image path={image} contentMode="fill" width={w} height={h} accessibilityLabel={String(item.title ?? "")} />
        : <VStack width={w} height={h} align="center"><Spacer /><Icon name="mdi:image-off-outline" size={26} color="secondary" /><Spacer /></VStack>}
      {flagged ? <Path d="M0 0 L22 0 L22 22 Z" viewBox="0 0 22 22" fill={colour(c.flag_color, "accent")} width={22} height={22} /> : null}
      {showIcon ? <Icon name={icon} size={16} color={colour(c.icon_color, image ? "#ffffff" : "secondary")} offsetX={-3} offsetY={3} /> : null}
    </ZStack>
  );
  const body = (
    <VStack spacing={2} align="leading" fillWidth>
      {lines.map((l, i) => (l.text === null ? null : l.text === "" ? <Text key={i} size={l.size} lineLimit={1}>{" "}</Text> : (
        <Text key={i} size={l.size} weight={l.bold ? "semibold" : "regular"} color={l.color} lineLimit={i === 0 ? 2 : 1}>{l.text}</Text>
      )))}
    </VStack>
  );
  const row = (
    <HStack spacing={10} align="top" fillWidth padding={fanart ? 6 : 4} cornerRadius={radius}
      background={fanart ? accent : "none"} backgroundOpacity={c.enable_transparency ? 0.55 : 1}
      borderColor={fanart ? border : undefined} borderWidth={fanart ? 1 : undefined}>
      {fanart ? <>{body}{art}</> : <>{art}{body}</>}
    </HStack>
  );
  return tip ? <Pressable onLongPress={() => onTip(item)} accessibilityLabel={String(item.title ?? "")} fillWidth>{row}</Pressable> : row;
}

export default function UpcomingMediaCard() {
  const c = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const now = useNow(60_000);
  const id = typeof c.entity === "string" && c.entity !== "" ? c.entity : undefined;
  const e = useEntity(id);
  const [expanded, setExpanded] = useState(false);
  const [tip, setTip] = useState<Item | undefined>(undefined);

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (!id.startsWith("sensor.")) return <Text color="error">{s.notSensor(id)}</Text>;
  if (e.state === "unavailable" && Object.keys(e.attributes).length === 0) return <Text color="warning">{s.notFound(id)}</Text>;
  const title = typeof c.title === "string" && c.title !== "" ? <Text style="headline" lineLimit={1}>{c.title}</Text> : null;
  if (e.state === "unavailable") return <VStack spacing={6} align="leading">{title}<Text color="warning">{s.unavailable}</Text></VStack>;
  const data = parseData(e.attributes.data);
  if (!data) return <VStack spacing={6} align="leading">{title}<Text color="error">{s.noData(id)}</Text></VStack>;

  let items = filterItems(data.items, c);
  items = sortItems(items, typeof c.sort_by === "string" && c.sort_by !== "" ? c.sort_by : undefined, c.sort_ascending !== false);
  const col = collapseItems(items, c);
  items = col.items;
  const max = toNum(c.max, items.length);
  if (max > 0) items = items.slice(0, Math.max(1, Math.floor(max)));
  if (items.length === 0 && c.hide_empty) return <Spacer minLength={0} />;

  const overflow = c.overflow === true;
  const keep = Number.isFinite(col.keep) ? col.keep : items.length;
  const shown = overflow || expanded ? items : items.slice(0, keep);
  const hidden = !overflow && items.length > keep;
  const maxCols = Math.min(6, Math.max(1, Math.floor(toNum(c.max_columns, 0)) || 6));
  const cols = overflow ? Math.max(1, Math.min(maxCols, Math.floor(width / MIN_COLUMN))) : 1;
  const per = Math.ceil(shown.length / cols);
  const columns = Array.from({ length: cols }, (_, i) => shown.slice(i * per, (i + 1) * per)).filter((x) => x.length > 0);

  return (
    <VStack spacing={10} align="leading" fillWidth>
      {title}
      {items.length === 0 ? <Text color="secondary">{s.noItems}</Text> : null}
      <HStack spacing={10} align="top" fillWidth>
        {columns.map((list, ci) => (
          <VStack key={ci} spacing={10} fillWidth>
            {list.map((it, i) => <ItemCard key={`${ci}-${i}`} item={it} defaults={data.defaults} c={c} now={now} s={s} onTip={setTip} />)}
          </VStack>
        ))}
      </HStack>
      {hidden ? (
        <VStack spacing={2} align="center" fillWidth>
          {col.noMatch && !expanded ? <Text style="caption" color="secondary">{s.noUncollapsed}</Text> : null}
          <Pressable onPress={() => setExpanded(!expanded)} accessibilityLabel={expanded ? s.collapse : s.expand} width={44} height={44}>
            <Icon name={expanded ? "mdi:chevron-up" : "mdi:chevron-down"} size={24} color="secondary" width={44} height={44} />
          </Pressable>
        </VStack>
      ) : null}
      <Modal presented={tip !== undefined} title={tip ? String(tip.title ?? "") : ""} onDismiss={() => setTip(undefined)}>
        <Text>{tip && typeof tip.summary === "string" ? tip.summary : s.noSummary}</Text>
      </Modal>
    </VStack>
  );
}
