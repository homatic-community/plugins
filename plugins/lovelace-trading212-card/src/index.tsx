import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Pressable, Progress, ScrollView, Spacer, Text, VStack, useConfig, useEntities, useHistory, useLayout, useLocale, type HassEntity } from "@homatic/sdk";
import { DEFAULT_PREFIX, configured, discover, money, num, pct, tone, type Cfg, type Item } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const MAX_ROWS = 40;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const px = (v: unknown, d: number) => { const n = num(typeof v === "string" ? v.replace(/px$/, "") : v); return n !== undefined ? Math.max(80, Math.min(2000, n)) : d; };

interface Data { cfg: Cfg; s: Strings; language: string; get: (id?: string) => HassEntity | undefined; acc: (k: string) => HassEntity | undefined; positions: Item[]; pies: Item[]; discovered: boolean }

function useData(): Data {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const sensors = useEntities({ domain: "sensor" });
  const byId = new Map(sensors.map((e) => [e.entity_id, e]));
  const get = (id?: string) => (id ? byId.get(id) : undefined);
  const prefix = str(cfg.prefix) ?? DEFAULT_PREFIX;
  const hasLists = cfg.positions !== undefined || cfg.pies !== undefined;
  const d = hasLists ? { positions: configured(cfg.positions), pies: configured(cfg.pies) } : discover(prefix, sensors);
  const acc = (k: string) => (hasLists ? (k === "total_value" ? get(str(cfg.currency_sensor)) : undefined) : get(`${prefix}${k}`));
  return { cfg, s, language, get, acc, positions: d.positions, pies: d.pies, discovered: hasLists || !!str(cfg.prefix) || d.positions.length + d.pies.length > 0 };
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <VStack spacing={2} align="leading" fillWidth padding={10} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
      <Text size={11} color="secondary" lineLimit={1}>{label}</Text>
      <Text size={15} weight="semibold" color={color ?? "primary"} lineLimit={1}>{value}</Text>
    </VStack>
  );
}
const grid = (items: ReactNode[]) => {
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return <VStack spacing={8} fillWidth>{rows.map((r, i) => <HStack key={i} spacing={8} fillWidth>{r}</HStack>)}</VStack>;
};

function Mover({ d, k, up, label }: { d: Data; k: string; up: boolean; label?: string }) {
  const e = d.acc(k);
  if (!e || ["unavailable", "unknown", ""].includes(e.state)) return null;
  const p = num(e.attributes.change_pct);
  const v = num(e.attributes.change_value);
  const c = (v ?? p ?? (up ? 1 : -1)) >= 0 ? "success" : "error";
  return (
    <HStack spacing={6} align="center" fillWidth>
      {label ? <Text size={11} color="secondary" width={86} lineLimit={1}>{label}</Text> : null}
      <Icon name={up ? "mdi:triangle" : "mdi:triangle-down"} size={10} color={c} />
      <Text style="subheadline" weight="medium" color={c} lineLimit={1}>{e.state}</Text>
      <Spacer />
      {p !== undefined ? <Text style="subheadline" color={c}>{`${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(p).toFixed(2)}%`}</Text> : null}
    </HStack>
  );
}

function Health({ d }: { d: Data }) {
  const { s, language } = d;
  const total = d.acc("total_value");
  const pnl = d.acc("unrealized_pnl");
  const ret = d.acc("result_percent");
  const { data } = useHistory(total ? [total.entity_id] : [], { hours: 168, maxPoints: 200 });
  const pts = total ? data?.[total.entity_id] ?? [] : [];
  const ys = pts.map((p) => p.v ?? null);
  const up = (num(pnl?.state) ?? 0) >= 0;
  const daily = d.acc("daily_gain_loss");
  return (
    <VStack spacing={10} fillWidth>
      <VStack spacing={2} align="leading" fillWidth>
        <Text style="caption" color="secondary">{s.portfolio}</Text>
        <Text style="title" weight="bold">{money(total, language)}</Text>
        {pnl ? <Text style="subheadline" color={tone(pnl) ?? "secondary"}>{`${money(pnl, language, true)} · ${pct(ret)} ${s.allTime}`}</Text> : null}
      </VStack>
      {ys.filter((y) => y !== null).length > 1 ? <Chart kind="area" series={[{ y: ys, x: pts.map((p) => p.t), color: up ? "#22c55e" : "#ef4444" }]} xKind="time" axes="none" smooth height={72} fillWidth /> : null}
      <VStack spacing={4} align="leading" fillWidth>
        <Text style="caption" color="secondary">{s.today}</Text>
        <HStack spacing={8} align="center"><Text style="headline" color={tone(daily) ?? "primary"}>{money(daily, language, true)}</Text><Text style="subheadline" color={tone(daily) ?? "secondary"}>{pct(d.acc("daily_gain_loss_percent"))}</Text></HStack>
        <Mover d={d} k="top_daily_mover" up />
        <Mover d={d} k="bottom_daily_mover" up={false} />
      </VStack>
      <HStack spacing={8} fillWidth>
        <Stat label={s.invested} value={money(d.acc("invested"), language)} />
        <Stat label={s.cash} value={money(d.acc("cash_available"), language)} />
        <Stat label={s.dividends} value={money(d.acc("total_dividends"), language)} />
      </HStack>
    </VStack>
  );
}

function Overview({ d }: { d: Data }) {
  const { s, language: l } = d;
  const a = d.acc;
  return (
    <VStack spacing={10} fillWidth>
      {grid([
        <Stat key="t" label={s.total} value={money(a("total_value"), l)} />, <Stat key="i" label={s.invested} value={money(a("invested"), l)} />,
        <Stat key="p" label={s.pnl} value={money(a("unrealized_pnl"), l, true)} color={tone(a("unrealized_pnl"))} />, <Stat key="r" label={s.ret} value={pct(a("result_percent"))} color={tone(a("result_percent"))} />,
        <Stat key="d" label={s.todayPnl} value={money(a("daily_gain_loss"), l, true)} color={tone(a("daily_gain_loss"))} />, <Stat key="dp" label={s.todayPct} value={pct(a("daily_gain_loss_percent"))} color={tone(a("daily_gain_loss_percent"))} />,
        <Stat key="c" label={s.cash} value={money(a("cash_available"), l)} />, <Stat key="v" label={s.dividends} value={money(a("total_dividends"), l)} />,
      ])}
      <VStack spacing={6} fillWidth padding={10} background="secondary" backgroundOpacity={0.08} cornerRadius={10}>
        <Mover d={d} k="top_daily_mover" up label={s.top} />
        <Mover d={d} k="bottom_daily_mover" up={false} label={s.bottom} />
      </VStack>
    </VStack>
  );
}

function Rows({ d, items, pie }: { d: Data; items: Item[]; pie: boolean }) {
  const { s, language: l, get } = d;
  const [open, setOpen] = useState<string | undefined>();
  if (!d.discovered) return <Text style="caption" color="secondary">{s.needPrefix}</Text>;
  if (!items.length) return <Text style="caption" color="secondary">{s.none}</Text>;
  const val = (it: Item) => num(get(it.fields.value)?.state) ?? -Infinity;
  const sorted = [...items].sort((a, b) => val(b) - val(a));
  const shown = sorted.slice(0, MAX_ROWS);
  return (
    <ScrollView maxHeight={px(d.cfg.max_height, 400)} spacing={2} fillWidth>
      {shown.map((it) => {
        const f = it.fields;
        const pnlSrc = get(f.pnl) ?? get(f.pnl_percent);
        const isOpen = open === it.id;
        const goal = num(get(f.goal)?.state);
        const prog = num(get(f.progress)?.state);
        const details: [string, string][] = pie
          ? [[s.invested, money(get(f.invested), l)], [s.cash, money(get(f.cash), l)], [s.goal, money(get(f.goal), l)], [s.dividends, money(get(f.dividends_gained), l)], [s.reinvested, money(get(f.dividends_reinvested), l)]]
          : [[s.quantity, num(get(f.quantity)?.state)?.toLocaleString(l) ?? "—"], [s.avg, money(get(f.avg_price), l)], [s.price, money(get(f.current_price), l)], [s.daily, `${money(get(f.daily_gain_loss), l, true)} · ${pct(get(f.daily_gain_loss_percent))}`]];
        return (
          <Pressable key={it.id} fillWidth onPress={() => setOpen(isOpen ? undefined : it.id)} padding={8} cornerRadius={10} background={isOpen ? "secondary" : "none"} backgroundOpacity={0.08}>
            <VStack spacing={6} fillWidth>
              <HStack spacing={8} align="center" fillWidth>
                <VStack spacing={1} align="leading" fillWidth>
                  <Text style="subheadline" weight="medium" lineLimit={1}>{it.name}</Text>
                  {it.ticker ? <Text size={11} color="secondary" lineLimit={1}>{it.ticker}</Text> : null}
                </VStack>
                <VStack spacing={1} align="trailing">
                  {f.value ? <Text style="subheadline" weight="semibold" lineLimit={1}>{money(get(f.value), l)}</Text> : null}
                  {f.pnl || f.pnl_percent ? <Text size={12} color={tone(pnlSrc) ?? "secondary"} lineLimit={1}>{[f.pnl ? money(get(f.pnl), l, true) : undefined, f.pnl_percent ? pct(get(f.pnl_percent)) : undefined].filter(Boolean).join(" · ")}</Text> : null}
                </VStack>
              </HStack>
              {pie && prog !== undefined ? <Progress value={Math.max(0, Math.min(1, prog > 1 ? prog / 100 : prog))} color="accent" thickness={4} fillWidth /> : null}
              {isOpen ? grid(details.filter(([, v]) => v !== "—" && v !== "— · —").map(([k, v]) => <Stat key={k} label={k} value={v} />)) : null}
              {isOpen && pie && goal !== undefined && prog !== undefined ? <Text size={11} color="secondary">{`${s.progress}: ${Math.round(prog > 1 ? prog : prog * 100)}%`}</Text> : null}
            </VStack>
          </Pressable>
        );
      })}
      {sorted.length > MAX_ROWS ? <Text style="caption" color="secondary">{`+${sorted.length - MAX_ROWS}`}</Text> : null}
    </ScrollView>
  );
}

/** A strip treemap: rows of blocks sized by value, coloured by P&L %. */
function Allocation({ d }: { d: Data }) {
  const { cfg, s, get } = d;
  const { width } = useLayout();
  const H = px(cfg.treemap_height, 420);
  const byPies = cfg.mode === "pies";
  let items = byPies ? d.pies : d.positions;
  const pieSlug = str(cfg.pie);
  if (!byPies && pieSlug) {
    const pie = d.pies.find((p) => p.id === pieSlug);
    const tickers = (pie ? get(pie.fields.value)?.attributes.tickers : undefined) as unknown;
    if (Array.isArray(tickers)) { const set = new Set(tickers.map((t) => String(t).toLowerCase())); items = items.filter((i) => set.has(i.id.toLowerCase()) || set.has(String(i.ticker).toLowerCase())); }
  }
  if (!d.discovered) return <Text style="caption" color="secondary">{s.needPrefix}</Text>;
  const rows0 = items.map((i) => ({ i, v: num(get(i.fields.value)?.state) ?? 0, p: num(get(i.fields.pnl_percent)?.state) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 30);
  if (!rows0.length) return <Text style="caption" color="secondary">{s.none}</Text>;
  const total = rows0.reduce((a, b) => a + b.v, 0);
  const nRows = Math.max(1, Math.round(Math.sqrt(rows0.length / 2)));
  const rows: (typeof rows0)[] = [];
  let cur: typeof rows0 = [];
  let acc = 0;
  for (const x of rows0) { cur.push(x); acc += x.v; if (acc >= (total / nRows) * (rows.length + 1) && rows.length < nRows - 1) { rows.push(cur); cur = []; } }
  if (cur.length) rows.push(cur);
  const W = width;
  const color = (p?: number) => (p === undefined ? "#64748b" : p >= 0 ? (p > 20 ? "#15803d" : p > 5 ? "#16a34a" : "#4ade80") : p < -20 ? "#b91c1c" : p < -5 ? "#dc2626" : "#f87171");
  return (
    <VStack spacing={6} fillWidth>
      <Text size={11} color="secondary">{s.weighted}</Text>
      <VStack spacing={2} fillWidth>
        {rows.map((r, ri) => {
          const rs = r.reduce((a, b) => a + b.v, 0);
          const h = Math.max(28, Math.round((rs / total) * H));
          return (
            <HStack key={ri} spacing={2} fillWidth>
              {r.map((x) => {
                const w = Math.max(20, Math.floor((x.v / rs) * (W - 2 * (r.length - 1))));
                const label = cfg.label === "name" ? x.i.name : x.i.ticker ?? x.i.name;
                return (
                  <VStack key={x.i.id} width={w} height={h} background={color(x.p)} backgroundOpacity={1} cornerRadius={4} padding={4} align="leading">
                    {w > 34 && h > 26 ? <Text size={11} weight="bold" color="#ffffff" lineLimit={1}>{label}</Text> : null}
                    {w > 44 && h > 40 && x.p !== undefined ? <Text size={10} color="#ffffff" lineLimit={1}>{`${x.p > 0 ? "+" : ""}${x.p.toFixed(1)}%`}</Text> : null}
                  </VStack>
                );
              })}
            </HStack>
          );
        })}
      </VStack>
    </VStack>
  );
}

export default function Trading212Cards() {
  const d = useData();
  const type = String(d.cfg.type ?? "");
  const head = (t: string) => <Text style="headline">{t}</Text>;
  if (type.includes("overview")) return <Overview d={d} />;
  if (type.includes("positions")) return <VStack spacing={8} fillWidth>{head(d.s.positions)}<Rows d={d} items={d.positions} pie={false} /></VStack>;
  if (type.includes("pies")) return <VStack spacing={8} fillWidth>{head(d.s.pies)}<Rows d={d} items={d.pies} pie /></VStack>;
  if (type.includes("allocation")) return <Allocation d={d} />;
  if (type.includes("portfolio")) {
    return (
      <VStack spacing={14} fillWidth>
        {d.cfg.show_overview !== false ? <Overview d={d} /> : null}
        {d.cfg.show_positions !== false ? <VStack spacing={8} fillWidth>{head(d.s.positions)}<Rows d={d} items={d.positions} pie={false} /></VStack> : null}
        {d.cfg.show_pies !== false && d.pies.length ? <VStack spacing={8} fillWidth>{head(d.s.pies)}<Rows d={d} items={d.pies} pie /></VStack> : null}
      </VStack>
    );
  }
  return <Health d={d} />;
}
