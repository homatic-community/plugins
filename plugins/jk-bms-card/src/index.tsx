import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Path, Pressable, Progress, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntities, useHistory, useLayout, useLocale, type HassEntity } from "@homatic/sdk";
import { MAX_PACKS, cellCountOf, cellOrder, convert, flag, isBalancingCell, isGone, isObj, maskOf, numOf, resolve, str, tempCountOf, presetOf, type Domain, type Obj, type States } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const GREEN = "#41cd52";
const BLUE = "#3090c7";
const RED = "#e53935";
const ORANGE = "#ffa500";
const GREY = "#808080";
const PILL = "#195569";
const PILL_TEXT = "#e4f3f8";

interface Cx {
  c: Obj; states: States; s: Strings; locale: string; width: number; history: boolean;
  more: (id: string | undefined) => void;
  get: (key: string, d?: Domain) => { id: string | undefined; e: HassEntity | undefined };
}

const fmt = (v: number | undefined, digits: number, locale: string) =>
  v === undefined ? "–" : new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
const digitsOf = (v: unknown, dflt: number) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 4 ? n : dflt; };

/** A key's value as text: numbers with `digits` decimals, other states as they are, missing as "–". */
function val(x: Cx, key: string, digits = 2, d: Domain = "sensor"): string {
  const { e } = x.get(key, d);
  if (!e || isGone(e.state)) return "–";
  const n = numOf(e);
  return n === undefined ? e.state : fmt(n, digits, x.locale);
}
const unit = (x: Cx, key: string) => String(x.get(key).e?.attributes.unit_of_measurement ?? "");
const has = (x: Cx, key: string, d: Domain = "sensor") => { const e = x.get(key, d).e; return !!e && !isGone(e.state); };

function Tap({ id, x, children, fill }: { id: string | undefined; x: Cx; children: ReactNode; fill?: boolean }) {
  return <Pressable onPress={() => x.more(id)} fillWidth={fill}>{children}</Pressable>;
}

/** min/max cell and delta: from the BMS sensors, else computed from the cell voltages. */
function cellStats(x: Cx) {
  const count = cellCountOf(x.c);
  const volts = Array.from({ length: count }, (_, i) => numOf(x.get(`cell_voltage_${i + 1}`).e));
  let minId = Number(x.get("min_voltage_cell").e?.state), maxId = Number(x.get("max_voltage_cell").e?.state);
  let delta = numOf(x.get("delta_cell_voltage").e);
  const known = volts.map((v, i) => ({ v, i: i + 1 })).filter((p): p is { v: number; i: number } => p.v !== undefined);
  if (!(Number.isInteger(minId) && minId > 0 && Number.isInteger(maxId) && maxId > 0 && delta !== undefined && delta > 0) && known.length) {
    const lo = known.reduce((a, b) => (b.v < a.v ? b : a)), hi = known.reduce((a, b) => (b.v > a.v ? b : a));
    minId = lo.i; maxId = hi.i; delta = Number((hi.v - lo.v).toFixed(3));
    return { count, volts, minId, maxId, delta, deltaUnit: "V" };
  }
  return { count, volts, minId, maxId, delta, deltaUnit: unit(x, "delta_cell_voltage") || "V" };
}

function deltaText(x: Cx, delta: number | undefined, from: string): string {
  if (delta === undefined) return "–";
  const r = convert(delta, from, str(x.c.deltaVoltageUnit) ?? "V");
  return `${fmt(r.v, r.digits, x.locale)} ${r.unit}`;
}

// --- cells ------------------------------------------------------------------------------------------------

const ROW_H = 26;

function Cells({ x, compactPack }: { x: Cx; compactPack?: boolean }) {
  const st = cellStats(x);
  const columns = Math.min(8, Math.max(1, Math.round(Number(x.c.cellColumns ?? 2)) || 2));
  const bank = str(x.c.cellLayout) !== "incremental";
  const order = cellOrder(st.count, columns, bank);
  const showRes = flag(x.c.showResistances, true) && !compactPack;
  const mask = maskOf(x.get("balancer_status_bitmask").e?.state, st.count);
  const balanceCurrent = numOf(x.get("balancing_current").e) ?? 0;
  const resUnit = str(x.c.resistanceUnit);
  const colW = (x.width - (columns - 1) * 4) / columns;
  const multi = columns > 4 || (columns > 3 && showRes);
  const rowH = multi ? (showRes ? 56 : 42) : ROW_H;
  const rows: number[][] = [];
  for (let i = 0; i < order.length; i += columns) rows.push(order.slice(i, i + columns));
  const at = (n: number) => { const k = order.indexOf(n); return { cx: (k % columns) * (colW + 4) + colW / 2, cy: Math.floor(k / columns) * (rowH + 4) + rowH / 2 }; };
  const gridH = rows.length * (rowH + 4) - 4;
  const showFlow = balanceCurrent !== 0 && st.minId > 0 && st.maxId > 0 && st.minId !== st.maxId && order.includes(st.minId) && order.includes(st.maxId);
  const cell = (n: number) => {
    const v = st.volts[n - 1];
    const balancing = isBalancingCell(mask, n);
    const colour = balancing ? GREEN : n === st.minId ? RED : n === st.maxId ? BLUE : "primary";
    const r = x.get(`cell_resistance_${n}`);
    const rv = numOf(r.e);
    const res = showRes && rv !== undefined ? convert(rv, String(r.e?.attributes.unit_of_measurement ?? "Ω"), resUnit ?? String(r.e?.attributes.unit_of_measurement ?? "Ω")) : undefined;
    const pill = <Text size={12} weight="medium" color={PILL_TEXT as never} background={PILL as never} backgroundOpacity={1} cornerRadius={9} padding={3} monospacedDigit>{String(n).padStart(2, "0")}</Text>;
    const volt = <Text size={13} weight={balancing ? "bold" : "regular"} color={colour as never} monospacedDigit lineLimit={1}>{v === undefined ? "–" : `${fmt(v, 3, x.locale)}${res ? "V" : ""}`}</Text>;
    const resText = res ? <Text size={11} color="secondary" monospacedDigit lineLimit={1}>{`${columns <= 3 ? "/ " : ""}${fmt(res.v, res.unit.startsWith("m") ? 2 : 3, x.locale)}${res.unit}`}</Text> : null;
    return (
      <Pressable key={n} onPress={() => x.more(x.get(`cell_voltage_${n}`).id)} width={Math.max(0, Math.floor(colW))} height={rowH}>
        {multi
          ? <VStack spacing={1} align="center" fillWidth>{pill}{volt}{resText}</VStack>
          : <HStack spacing={5} align="center"><Spacer />{pill}{volt}{resText}<Spacer /></HStack>}
      </Pressable>
    );
  };
  const grid = (
    <VStack spacing={4} align="leading" fillWidth>
      {rows.map((r, i) => <HStack key={i} spacing={4} align="center">{r.map(cell)}</HStack>)}
    </VStack>
  );
  if (!showFlow) return grid;
  const a = at(st.maxId), b = at(st.minId);
  // Same column: bow out to the right of the cells; otherwise arc over them.
  const same = Math.abs(a.cx - b.cx) < 1;
  const mx = same ? Math.min(x.width - 4, a.cx + colW * 0.45) : (a.cx + b.cx) / 2, my = same ? (a.cy + b.cy) / 2 + rowH : Math.min(a.cy, b.cy) - rowH;
  return (
    <ZStack align="topLeading">
      {grid}
      <Path d={`M${a.cx.toFixed(1)} ${a.cy.toFixed(1)} Q${mx.toFixed(1)} ${Math.max(0, my).toFixed(1)} ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`} viewBox={`0 0 ${Math.max(1, Math.round(x.width))} ${Math.max(1, Math.round(gridH))}`}
        width={Math.max(1, Math.round(x.width))} height={Math.max(1, Math.round(gridH))} stroke={BLUE} strokeWidth={2.5} lineCap="round" dash={[8, 8]} flowSpeed={balanceCurrent > 0 ? 24 : -24} opacity={0.8}
        accessibilityLabel={`${x.s.balancing} ${st.maxId} → ${st.minId}`} />
    </ZStack>
  );
}

// --- default layout -----------------------------------------------------------------------------------------

function titleNode(x: Cx): ReactNode {
  if (!flag(x.c.showTitle, true)) return null;
  const custom = str(x.c.title);
  const runtime = x.get("total_runtime_formatted");
  const target = runtime.id;
  if (custom) return <Tap id={target} x={x} fill><Text style="headline" alignment="center" fillWidth>{custom}</Text></Tap>;
  const name = str(x.c.batteryName);
  const line1 = `${name ? `${name} | ` : ""}${x.s.capacity}: ${val(x, "total_battery_capacity_setting", 0)} Ah`;
  const raw = (k: string) => { const e = x.get(k).e; return e && !isGone(e.state) ? e.state : "–"; };
  const hw = raw("hardware_version"), sw = raw("software_version");
  const rt = has(x, "total_runtime_formatted") ? ` | ${x.s.time}: ${runtime.e!.state.toUpperCase()}` : "";
  return (
    <Tap id={target} x={x} fill>
      <VStack spacing={2} align="center" fillWidth>
        <Text weight="semibold" alignment="center" lineLimit={1}>{line1}</Text>
        <Text size={12} color="secondary" alignment="center" lineLimit={2}>{`HW: ${hw} | SW: ${sw}${rt}`}</Text>
      </VStack>
    </Tap>
  );
}

function SwitchBox({ x, k, label }: { x: Cx; k: string; label: string }) {
  const sw = x.get(k, "switch");
  const r = sw.e ? sw : x.get(k, "binary_sensor");
  const on = r.e?.state === "on";
  return (
    <Pressable onPress={() => x.more(r.id)} fillWidth>
      <VStack spacing={1} align="center" padding={6} borderColor="secondary" borderWidth={1} cornerRadius={8} fillWidth>
        <Text size={11} color="secondary" lineLimit={1}>{label}</Text>
        <Text size={13} weight="bold" color={(r.e && !isGone(r.e.state) ? (on ? GREEN : RED) : GREY) as never}>{r.e && !isGone(r.e.state) ? (on ? x.s.on : x.s.off) : "–"}</Text>
      </VStack>
    </Pressable>
  );
}

function Switches({ x }: { x: Cx }) {
  if (!flag(x.c.showButtons, presetOf(x.c).buttons ?? true)) return null;
  const heater = flag(x.c.hasHeater, false);
  return (
    <HStack spacing={4} fillWidth>
      <SwitchBox x={x} k="charging" label={x.s.charge} />
      <SwitchBox x={x} k="discharging" label={x.s.discharge} />
      <SwitchBox x={x} k="balancer" label={x.s.balance} />
      {heater ? <SwitchBox x={x} k="heater" label={x.s.heater} /> : null}
    </HStack>
  );
}

function ErrorLine({ x }: { x: Cx }) {
  const e = x.get("errors").e;
  const t = e?.state?.trim() ?? "";
  if (!e || isGone(t) || t.length <= 1 || t === "0") return null;
  return <Text color={RED} alignment="center" fillWidth lineLimit={3}>{t}</Text>;
}

function Stat({ x, label, k, text, color }: { x: Cx; label: string; k?: string; text: string; color?: string }) {
  const condensed = flag(x.c.showCondensed, true);
  const value = <Text size={13} weight="medium" color={(color ?? "primary") as never} lineLimit={1} monospacedDigit>{text}</Text>;
  return (
    <Pressable onPress={() => k && x.more(x.get(k).id)} fillWidth>
      <HStack spacing={4} align="center" fillWidth>
        <Text size={13} color="secondary" lineLimit={1}>{label}</Text>
        {condensed ? null : <Spacer />}
        {value}
        {condensed ? <Spacer /> : null}
      </HStack>
    </Pressable>
  );
}

function temps(x: Cx, from: number) {
  const out: ReactNode[] = [];
  for (let i = from; i <= tempCountOf(x.c); i += 2) {
    const k = `temperature_sensor_${i}`;
    out.push(<Stat key={k} x={x} label={x.s.temp(i)} k={k} text={`${val(x, k, 1)} ${unit(x, k)}`.trim()} />);
  }
  return out;
}

function Main({ x }: { x: Cx }) {
  if (!flag(x.c.showMain, true)) return null;
  const cd = digitsOf(x.c.customDecimals, 0), sd = digitsOf(x.c.socDecimals, 0);
  const power = numOf(x.get("power").e) ?? 0;
  const bal = numOf(x.get("balancing_current").e) ?? 0;
  const st = cellStats(x);
  const panel = (big: ReactNode, rows: ReactNode) => (
    <VStack spacing={3} align="leading" padding={8} borderColor="secondary" borderWidth={1} cornerRadius={8} fillWidth>
      {big}
      {rows}
    </VStack>
  );
  const bigVal = (k: string, text: string) => <Tap id={x.get(k).id} x={x} fill><Text size={24} weight="bold" color={GREEN} alignment="center" fillWidth lineLimit={1} monospacedDigit>{text}</Text></Tap>;
  return (
    <HStack spacing={6} align="top" fillWidth>
      {panel(bigVal("total_voltage", `${val(x, "total_voltage")} V`), <>
        <Stat x={x} label={x.s.power} k="power" text={`${val(x, "power", cd)} W`} color={power > 0 ? GREEN : power < 0 ? RED : GREY} />
        <Stat x={x} label={x.s.capacity} k="total_battery_capacity_setting" text={`${val(x, "total_battery_capacity_setting", cd)} Ah`} />
        <Stat x={x} label={x.s.cycleCapacity} k="total_charging_cycle_capacity" text={`${val(x, "total_charging_cycle_capacity", cd)} Ah`} />
        <Stat x={x} label={x.s.avgCell} k="average_cell_voltage" text={`${val(x, "average_cell_voltage", 3)} V`} />
        {has(x, "min_cell_voltage") ? <Stat x={x} label={x.s.minCell} k="min_cell_voltage" text={`${val(x, "min_cell_voltage", 3)} V`} /> : null}
        <Stat x={x} label={x.s.balanceCurrent} k="balancing_current" text={`${fmt(bal, 1, x.locale)} A`} color={bal > 0 ? RED : bal < 0 ? BLUE : GREY} />
        {temps(x, 1)}
      </>)}
      {panel(bigVal("current", `${val(x, "current")} A`), <>
        <Stat x={x} label={x.s.soc} k="state_of_charge" text={`${val(x, "state_of_charge", sd)} %`} />
        <Stat x={x} label={x.s.remaining} k="capacity_remaining" text={`${val(x, "capacity_remaining", cd)} Ah`} />
        <Stat x={x} label={x.s.cycles} k="charging_cycles" text={val(x, "charging_cycles", cd)} />
        <Stat x={x} label={x.s.delta} k="delta_cell_voltage" text={deltaText(x, st.delta, st.deltaUnit)} color={bal !== 0 ? ORANGE : GREEN} />
        {has(x, "max_cell_voltage") ? <Stat x={x} label={x.s.maxCell} k="max_cell_voltage" text={`${val(x, "max_cell_voltage", 3)} V`} /> : null}
        <Stat x={x} label={x.s.mosTemp} k="power_tube_temperature" text={`${val(x, "power_tube_temperature", 1)} ${unit(x, "power_tube_temperature")}`.trim()} />
        {temps(x, 2)}
      </>)}
    </HStack>
  );
}

function DefaultLayout({ x }: { x: Cx }) {
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {titleNode(x)}
      <Switches x={x} />
      <ErrorLine x={x} />
      <Main x={x} />
      {flag(x.c.showCells, true) ? <Cells x={x} /> : null}
    </VStack>
  );
}

// --- core reactor ------------------------------------------------------------------------------------------

function Spark({ x, k, color }: { x: Cx; k: string; color: string }) {
  const id = x.get(k).id;
  const h = useHistory(x.history && id && x.get(k).e ? id : null, { hours: 6, maxPoints: 60 });
  const pts = (id && h.data?.[id]) || [];
  const ys = pts.map((p) => (typeof p.v === "number" && Number.isFinite(p.v) ? p.v : null));
  if (ys.filter((v) => v !== null).length < 2) return null;
  return <Chart kind="area" series={[{ y: ys, color }]} axes="none" smooth lineWidth={1.5} height={26} fillWidth />;
}

function Metric({ x, k, label, text, color, spark }: { x: Cx; k: string; label: string; text: string; color?: string; spark?: string }) {
  return (
    <Pressable onPress={() => x.more(x.get(k).id)} fillWidth>
      <VStack spacing={2} align="leading" padding={8} background="secondary" backgroundOpacity={0.12} cornerRadius={10} fillWidth>
        {spark ? <Spark x={x} k={k} color={spark} /> : null}
        <Text size={12} color="secondary" lineLimit={1}>{label}</Text>
        <Text size={16} weight="semibold" color={(color ?? "primary") as never} lineLimit={1} monospacedDigit>{text}</Text>
      </VStack>
    </Pressable>
  );
}

function FlowNode({ x, icon, active, activeColor, label, swKey, powerKey }: { x: Cx; icon: string; active: boolean; activeColor: string; label: string; swKey: string; powerKey: string }) {
  const buttons = flag(x.c.showButtons, presetOf(x.c).buttons ?? true);
  const sw = x.get(swKey, "switch").e ? x.get(swKey, "switch") : x.get(swKey, "binary_sensor");
  const on = sw.e?.state === "on";
  return (
    <VStack spacing={3} align="center" width={84}>
      <Pressable onPress={() => buttons && x.more(sw.id)}>
        <Icon name={icon} size={26} color={(active ? activeColor : GREY) as never} padding={10} background={(active ? activeColor : GREY) as never} backgroundOpacity={0.15} cornerRadius={23} />
      </Pressable>
      <Text size={11} color="secondary" lineLimit={1}>{label}</Text>
      {buttons ? <Text size={11} lineLimit={1} color={(on ? GREEN : RED) as never}>{on ? x.s.on : x.s.off}</Text> : null}
      <Tap id={x.get(powerKey).id} x={x}><Text size={12} weight="medium" monospacedDigit lineLimit={1}>{`${val(x, powerKey, digitsOf(x.c.customDecimals, 0))} W`}</Text></Tap>
    </VStack>
  );
}

function Control({ x, k, icon, label }: { x: Cx; k: string; icon: string; label: string }) {
  const sw = x.get(k, "switch").e ? x.get(k, "switch") : x.get(k, "binary_sensor");
  const on = sw.e?.state === "on";
  return (
    <Pressable onPress={() => x.more(sw.id)}>
      <HStack spacing={4} align="center" padding={6} background={(on ? GREEN : GREY) as never} backgroundOpacity={0.18} cornerRadius={12}>
        <Icon name={icon} size={14} color={(on ? GREEN : "secondary") as never} />
        <Text size={11} lineLimit={1}>{`${label}: ${on ? x.s.on : x.s.off}`}</Text>
      </HStack>
    </Pressable>
  );
}

function Reactor({ x }: { x: Cx }) {
  const sd = digitsOf(x.c.socDecimals, 0), cd = digitsOf(x.c.customDecimals, 0);
  const soc = numOf(x.get("state_of_charge").e);
  const current = numOf(x.get("current").e) ?? 0;
  const bal = numOf(x.get("balancing_current").e) ?? 0;
  const balancing = x.get("balancing", "binary_sensor").e?.state === "on" && bal !== 0;
  const st = cellStats(x);
  const buttons = flag(x.c.showButtons, presetOf(x.c).buttons ?? true);
  const ring = 112;
  const main = flag(x.c.showMain, true);
  const centre = (
    <VStack spacing={6} align="center">
      <Pressable onPress={() => x.more(x.get("state_of_charge").id)}>
        <ZStack align="center" width={ring} height={ring}>
          <Progress kind="circular" value={Math.min(1, Math.max(0, (soc ?? 0) / 100))} color={(balancing ? ORANGE : GREEN) as never} thickness={9} width={ring} height={ring} accessibilityLabel={`SoC ${soc ?? "–"}%`} />
          <VStack spacing={0} align="center">
            <Text size={11} color="secondary">SoC</Text>
            <Text size={24} weight="bold" monospacedDigit>{soc === undefined ? "–" : `${fmt(soc, sd, x.locale)}%`}</Text>
            <Text size={10} color={(balancing ? ORANGE : "secondary") as never} alignment="center" lineLimit={2}>
              {balancing ? `${x.s.balancing}\n${val(x, "balancing_current")} A` : `${x.s.remaining}\n${val(x, "capacity_remaining", cd)} Ah`}
            </Text>
          </VStack>
        </ZStack>
      </Pressable>
      {buttons ? (
        <VStack spacing={4} align="center">
          <Control x={x} k="balancer" icon="mdi:scale-balance" label={x.s.balance} />
          {flag(x.c.hasHeater, false) ? <Control x={x} k="heater" icon="mdi:radiator" label={x.s.heater} /> : null}
        </VStack>
      ) : null}
    </VStack>
  );
  const flow = (on: boolean, color: string, reverse: boolean) => (
    <Path d="M0 20 Q 30 20 40 40" viewBox="0 0 40 50" width={28} height={34} stroke={(on ? color : GREY) as never} strokeWidth={3} lineCap="round" dash={on ? [6, 6] : undefined} flowSpeed={on ? (reverse ? -18 : 18) : undefined} opacity={on ? 1 : 0.4} />
  );
  const temps: ReactNode[] = [];
  for (let i = 1; i <= tempCountOf(x.c); i++) {
    const k = `temperature_sensor_${i}`;
    temps.push(<Metric key={k} x={x} k={k} label={x.s.temp(i)} text={`${val(x, k, 1)} ${unit(x, k)}`.trim()} />);
  }
  const pairs = (items: ReactNode[]) => {
    const out: ReactNode[] = [];
    for (let i = 0; i < items.length; i += 2) out.push(<HStack key={i} spacing={6} fillWidth>{items[i]}{items[i + 1] ?? <Spacer />}</HStack>);
    return out;
  };
  const chargingFlow = current > 0, dischargingFlow = current < 0;
  return (
    <VStack spacing={10} align="leading" fillWidth>
      {titleNode(x)}
      {main ? (
        <HStack spacing={0} align="center" fillWidth>
          <FlowNode x={x} icon="mdi:solar-power" active={chargingFlow} activeColor="#ffb300" label={x.s.gridSolar} swKey="charging" powerKey="charging_power" />
          {flow(chargingFlow, "#ffb300", false)}
          <Spacer />
          {centre}
          <Spacer />
          {flow(dischargingFlow, BLUE, false)}
          <FlowNode x={x} icon="mdi:power-plug" active={dischargingFlow} activeColor={BLUE} label={x.s.load} swKey="discharging" powerKey="discharging_power" />
        </HStack>
      ) : null}
      {main && flag(x.c.showMainStats, true) ? (
        <VStack spacing={6} align="leading" fillWidth>
          {pairs([
            <Metric key="v" x={x} k="total_voltage" label={x.s.totalVoltage} text={`${val(x, "total_voltage")} V`} spark={GREEN} />,
            <Metric key="a" x={x} k="current" label={x.s.current} text={`${val(x, "current")} A`} spark={BLUE} />,
            <Metric key="t" x={x} k="power_tube_temperature" label={x.s.mosTemp} text={`${val(x, "power_tube_temperature", 1)} ${unit(x, "power_tube_temperature")}`.trim()} spark={ORANGE} />,
            <Metric key="d" x={x} k="delta_cell_voltage" label={`${x.s.delta} ${str(x.c.deltaVoltageUnit) ?? "V"}`} text={deltaText(x, st.delta, st.deltaUnit)} color={GREEN} spark={GREEN} />,
            ...temps,
            <Metric key="cc" x={x} k="total_charging_cycle_capacity" label={x.s.cycleCapacity} text={`${val(x, "total_charging_cycle_capacity", cd)} Ah`} />,
            <Metric key="cy" x={x} k="charging_cycles" label={x.s.cycles} text={val(x, "charging_cycles", 0)} />,
          ])}
        </VStack>
      ) : null}
      <ErrorLine x={x} />
      {flag(x.c.showCells, true) ? <Cells x={x} /> : null}
    </VStack>
  );
}

// --- bank overview -----------------------------------------------------------------------------------------

interface PackView { key: string; name: string; cfg: Obj; x: Cx; soc?: number; capacity?: number; remaining?: number; volts?: number; amps?: number; watts?: number; delta?: number; deltaUnit: string; temp?: number; ids: Record<string, string | undefined> }

function packsOf(x: Cx, base: Omit<Cx, "c" | "get">): PackView[] {
  const list = Array.isArray(x.c.packs) && x.c.packs.length ? x.c.packs.filter(isObj).slice(0, MAX_PACKS) : [{}];
  const { packs: _p, ...root } = x.c;
  return list.map((p, i) => {
    const cfg: Obj = { ...root, ...p, entities: { ...(isObj(root.entities) && !Array.isArray(x.c.packs) ? root.entities : {}), ...(isObj(p.entities) ? p.entities : {}) } };
    if (Array.isArray(x.c.packs) && x.c.packs.length) { if (!p.cells) delete cfg.cells; if (!p.cellResistances) delete cfg.cellResistances; }
    const px: Cx = { ...base, c: cfg, get: (k, d) => resolve(base.states, cfg, k, d) };
    const st = cellStats(px);
    const n = (k: string) => numOf(px.get(k).e);
    const amps = n("current"), volts = n("total_voltage");
    const temps = [n("power_tube_temperature"), ...Array.from({ length: tempCountOf(cfg) }, (_, t) => n(`temperature_sensor_${t + 1}`))].filter((v): v is number => v !== undefined);
    return {
      key: str(p.id) ?? `p${i}`, name: str(p.name) ?? (list.length > 1 ? x.s.pack(i + 1) : str(x.c.title) ?? x.s.pack(1)), cfg, x: px,
      soc: n("state_of_charge"), capacity: n("total_battery_capacity_setting"), remaining: n("capacity_remaining"), volts, amps,
      watts: n("power") ?? (volts !== undefined && amps !== undefined ? volts * amps : undefined), delta: st.delta, deltaUnit: st.deltaUnit,
      temp: temps.length ? Math.max(...temps) : undefined,
      ids: { soc: px.get("state_of_charge").id, current: px.get("current").id, voltage: px.get("total_voltage").id, power: px.get("power").id, current_e: px.get("current").e ? "1" : undefined, power_e: px.get("power").e ? "1" : undefined },
    };
  });
}

function Summary({ label, text, color }: { label: string; text: string; color?: string }) {
  return (
    <VStack spacing={1} align="leading" padding={8} background="secondary" backgroundOpacity={0.12} cornerRadius={10} fillWidth>
      <Text size={11} color="secondary" lineLimit={1}>{label}</Text>
      <Text size={15} weight="semibold" color={(color ?? "primary") as never} lineLimit={1} monospacedDigit>{text}</Text>
    </VStack>
  );
}

function Bank({ x, base }: { x: Cx; base: Omit<Cx, "c" | "get"> }) {
  const [open, setOpen] = useState<string | undefined>(undefined);
  const run = useAction();
  const packs = packsOf(x, base);
  // Sums count each resolved entity once (packs sharing one current sensor are one reading).
  const seen = new Set<string>();
  const once = (id: string | undefined, v: number | undefined) => { if (v === undefined) return 0; if (id) { if (seen.has(id)) return 0; seen.add(id); } return v; };
  const power = packs.reduce((a, p) => a + once(p.ids.power_e ? p.ids.power : `${p.key}:w`, p.watts), 0);
  const current = packs.reduce((a, p) => a + once(p.ids.current, p.amps), 0);
  const capTotal = packs.reduce((a, p) => a + (p.capacity ?? 0), 0);
  const withSoc = packs.filter((p) => p.soc !== undefined);
  const soc = capTotal > 0 && withSoc.every((p) => p.capacity) ? withSoc.reduce((a, p) => a + p.soc! * p.capacity!, 0) / withSoc.reduce((a, p) => a + p.capacity!, 0)
    : withSoc.length ? withSoc.reduce((a, p) => a + p.soc!, 0) / withSoc.length : undefined;
  const remaining = packs.reduce((a, p) => a + (p.remaining ?? (p.capacity !== undefined && p.soc !== undefined ? (p.capacity * p.soc) / 100 : 0)), 0);
  const eta = current > 0.05 && capTotal > 0 ? (capTotal - remaining) / current : current < -0.05 ? remaining / -current : undefined;
  const volts = packs.map((p) => p.volts).filter((v): v is number => v !== undefined);
  const spread = volts.length > 1 ? Math.max(...volts) - Math.min(...volts) : undefined;
  const worst = packs.filter((p) => p.delta !== undefined).sort((a, b) => convert(b.delta!, b.deltaUnit, "V").v - convert(a.delta!, a.deltaUnit, "V").v)[0];
  const temps = packs.map((p) => p.temp).filter((v): v is number => v !== undefined);
  const warnMv = Number(x.c.deltaWarningMv ?? 30) || 30;
  const worstMv = worst ? convert(worst.delta!, worst.deltaUnit, "mV").v : undefined;
  const sd = digitsOf(x.c.socDecimals, 0);
  return (
    <VStack spacing={8} align="leading" fillWidth>
      {flag(x.c.showTitle, true) ? <Text style="headline">{str(x.c.title) ?? x.s.title}</Text> : null}
      <HStack spacing={6} fillWidth>
        <Summary label={x.s.bankSoc} text={soc === undefined ? "–" : `${fmt(soc, sd, x.locale)}%`} color={GREEN} />
        <Summary label={x.s.bankPower} text={`${fmt(power, 0, x.locale)} W`} color={power > 0 ? GREEN : power < 0 ? RED : GREY} />
        <Summary label={x.s.current} text={`${fmt(current, 1, x.locale)} A`} />
      </HStack>
      <HStack spacing={6} fillWidth>
        <Summary label={current > 0.05 ? x.s.toFull : current < -0.05 ? x.s.toEmpty : x.s.idle} text={eta === undefined ? "–" : x.s.duration(eta)} />
        <Summary label={x.s.spread} text={spread === undefined ? "–" : deltaText(x, spread, "V")} />
      </HStack>
      <HStack spacing={6} fillWidth>
        <Summary label={x.s.worstDelta} text={worst ? `${deltaText(x, worst.delta, worst.deltaUnit)}${packs.length > 1 ? ` · ${worst.name}` : ""}` : "–"} color={worstMv !== undefined && worstMv >= warnMv ? ORANGE : GREEN} />
        <Summary label={x.s.peakTemp} text={temps.length ? `${fmt(Math.max(...temps), 1, x.locale)} °C` : "–"} />
      </HStack>
      {packs.map((p) => {
        const expanded = open === p.key;
        const nav = str((p.cfg as Obj).navigationPath);
        const fet = (k: string, label: string) => {
          const sw = p.x.get(k, "switch").e ? p.x.get(k, "switch") : p.x.get(k, "binary_sensor");
          const on = sw.e?.state === "on";
          return <Pressable key={k} onPress={() => x.more(sw.id)}><Text size={10} weight="semibold" color={(sw.e ? (on ? GREEN : RED) : GREY) as never} background={(sw.e ? (on ? GREEN : RED) : GREY) as never} cornerRadius={6} padding={3}>{label}</Text></Pressable>;
        };
        const pDeltaMv = p.delta !== undefined ? convert(p.delta, p.deltaUnit, "mV").v : undefined;
        return (
          <VStack key={p.key} spacing={6} align="leading" padding={10} borderColor="secondary" borderWidth={1} cornerRadius={10} fillWidth>
            <Pressable onPress={() => setOpen(expanded ? undefined : p.key)} fillWidth>
              <VStack spacing={5} align="leading" fillWidth>
                <HStack spacing={6} align="center" fillWidth>
                  <Pressable onPress={() => (nav ? void run({ action: "navigate", navigation_path: nav }).catch(() => undefined) : x.more(p.ids.soc))}>
                    <Text weight="semibold" lineLimit={1}>{p.name}</Text>
                  </Pressable>
                  <Spacer />
                  {fet("charging", "CHG")}
                  {fet("discharging", "DSG")}
                  <Icon name={expanded ? "mdi:chevron-up" : "mdi:chevron-down"} size={16} color="secondary" />
                </HStack>
                <HStack spacing={6} align="center" fillWidth>
                  <Progress value={Math.min(1, Math.max(0, (p.soc ?? 0) / 100))} color={((p.soc ?? 0) <= 20 ? RED : (p.soc ?? 0) <= 50 ? ORANGE : GREEN) as never} thickness={6} fillWidth />
                  <Text size={13} weight="semibold" monospacedDigit>{p.soc === undefined ? "–" : `${fmt(p.soc, sd, x.locale)}%`}</Text>
                </HStack>
                <HStack spacing={8} fillWidth>
                  <Text size={12} color="secondary" monospacedDigit lineLimit={1}>{`${fmt(p.volts, 2, x.locale)} V`}</Text>
                  <Text size={12} color="secondary" monospacedDigit lineLimit={1}>{`${fmt(p.amps, 1, x.locale)} A`}</Text>
                  <Text size={12} color="secondary" monospacedDigit lineLimit={1}>{`${fmt(p.watts, 0, x.locale)} W`}</Text>
                  <Spacer />
                  <Text size={12} color={(pDeltaMv !== undefined && pDeltaMv >= warnMv ? ORANGE : "secondary") as never} monospacedDigit lineLimit={1}>{`Δ ${deltaText(x, p.delta, p.deltaUnit)}`}</Text>
                  {p.temp !== undefined ? <Text size={12} color="secondary" monospacedDigit lineLimit={1}>{`${fmt(p.temp, 0, x.locale)}°`}</Text> : null}
                </HStack>
              </VStack>
            </Pressable>
            {expanded ? <Cells x={{ ...p.x, width: x.width - 20 }} /> : null}
          </VStack>
        );
      })}
    </VStack>
  );
}

// --- card ----------------------------------------------------------------------------------------------------

export default function JkBmsCard() {
  const c = useConfig<Obj>();
  const all = useEntities();
  const { language } = useLocale();
  const { width } = useLayout();
  const run = useAction();
  const s = strings(str(c.language) && c.language !== "auto" ? String(c.language) : language);
  const states: States = {};
  for (const e of all) states[e.entity_id] = e;
  const more = (id: string | undefined) => { if (id && states[id]) void run({ action: "more-info" }, id).catch(() => undefined); };
  const base = { states, s, locale: language || "en", width: Math.max(160, width), more, history: true };
  const x: Cx = { ...base, c, get: (k, d) => resolve(states, c, k, d) };
  const layout = str(c.layout);
  if (layout === "bank-overview") return <Bank x={x} base={base} />;
  const anything = ["total_voltage", "current", "state_of_charge", "cell_voltage_1"].some((k) => x.get(k).e);
  if (!anything) {
    return (
      <VStack spacing={6} align="leading">
        {titleNode(x)}
        <HStack spacing={8}><Icon name="mdi:battery-alert-variant-outline" color="warning" /><Text color="secondary" lineLimit={3}>{s.noData}</Text></HStack>
      </VStack>
    );
  }
  return layout === "core-reactor" ? <Reactor x={x} /> : <DefaultLayout x={x} />;
}
