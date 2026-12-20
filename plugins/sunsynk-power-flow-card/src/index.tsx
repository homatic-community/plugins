import { useState, type ReactNode } from "react";
import { HStack, Icon, Pressable, Text, VStack, ZStack, useAction, useConfig, useEntities, useLayout, useLocale, type HomaticError } from "@homatic/sdk";
import { flowLine, ring, type Canvas, type Pt } from "./flowkit.tsx";
import { autarkyRatio, batteryIcon, compute, fmtDuration, fmtPower, fmtValue, inverterStatus, numOrEntity, reading, runtime, rw, shares, textOrEntity, truthy, type Ents, type Reading } from "./model.ts";
import { strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, mix, numOf, str, type Obj } from "./util.ts";

const COLORS = { solar: "#ff9800", battery: "#ffc0cb", load: "#5fb6ad", grid: "#5490c2", inverter: "#9e9e9e", off: "#808080" };
const PRESET_ICONS: Record<string, string> = { default: "mdi:home-lightning-bolt-outline", gen: "mdi:generator-stationary", inverter: "mdi:current-ac", oven: "mdi:stove", pump: "mdi:pump", aircon: "mdi:air-conditioner", boiler: "mdi:water-boiler" };
const iconOf = (v: unknown, ents: Ents, fallback: string): string => {
  const t = str(v);
  if (!t) return fallback;
  const fromEntity = ents[t];
  const name = fromEntity ? fromEntity.state : t;
  return PRESET_ICONS[name] ?? (name.includes(":") ? name : fallback);
};

interface NodeSpec { extraRows?: number; key: string; col: number; row: number; icon: string; color: string; lines: ReactNode[]; onPress?: () => void; w?: number; extra?: ReactNode }

export default function SunsynkPowerFlowCard() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);
  const ents: Ents = Object.fromEntries(all.map((e) => [e.entity_id, e]));
  const go = (action: unknown, entity: string | undefined) => {
    setFailed(null);
    if (!isObj(action)) return;
    void run(action, entity).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };
  const toggle = (entity: string | undefined) => { if (entity && ents[entity]) go({ action: "toggle" }, entity); };
  const nav = (path: unknown, entity?: string) => () => (str(path) ? go({ action: "navigate", navigation_path: str(path) }, undefined) : entity ? go({ action: "more-info" }, entity) : undefined);

  if (!isObj(cfg.entities)) return <Text color="error">{s.noEntities}</Text>;
  const style = ["compact", "lite", "full"].includes(String(cfg.cardstyle)) ? String(cfg.cardstyle) : "lite";
  const full = style === "full", compact = style === "compact", wide = boolOf(cfg.wide, false), large = boolOf(cfg.large_font, false);
  const inv = isObj(cfg.inverter) ? cfg.inverter : {}, sol = isObj(cfg.solar) ? cfg.solar : {}, bat = isObj(cfg.battery) ? cfg.battery : {}, load = isObj(cfg.load) ? cfg.load : {}, grd = isObj(cfg.grid) ? cfg.grid : {};
  const showSolar = boolOf(cfg.show_solar, true), showBattery = boolOf(cfg.show_battery, true), showGrid = boolOf(cfg.show_grid, true);
  const c = compute(cfg, ents);
  const fs = large ? 13 : compact ? 10 : 11;
  const minW = clamp(numOf(cfg.min_line_width) ?? 1, 0.5, 8), maxW = clamp(numOf(cfg.max_line_width) ?? 4, 0.5, 8), dynW = boolOf(cfg.dynamic_line_width, false);
  const noAnim = boolOf(cfg.disable_animations, false);
  const dec = clamp(numOf(cfg.decimal_places) ?? 2, 0, 4), decE = clamp(numOf(cfg.decimal_places_energy) ?? 1, 0, 4);
  const pw = (w: number, sec: Obj, abs = false) => fmtPower(w, { autoScale: boolOf(sec.auto_scale, true), decimals: dec, language, abs });
  const col = (v: unknown, def: string) => colourOf(v) ?? def;

  // ---- readings ----
  const sh = shares(c);
  const solarOn = c.solar > (numOf(sol.off_threshold) ?? 10);
  const solarColor = boolOf(sol.dynamic_colour, true) && !solarOn ? COLORS.off : col(sol.colour, COLORS.solar);
  const batColorBase = col(bat.colour, COLORS.battery);
  const gridColorBase = col(grd.colour, COLORS.grid), loadColorBase = col(load.colour, COLORS.load);
  const src = { solar: solarColor, battery: batColorBase, grid: gridColorBase };
  const dominant = (thr: number): string | undefined => { const e = (Object.entries(sh) as ["solar" | "battery" | "grid", number][]).find(([, v]) => v >= thr); return e ? src[e[0]] : undefined; };
  const loadPathThr = numOf(load.path_threshold) ?? 100, batPathThr = numOf(bat.path_threshold) ?? 100;
  const gridExport = c.gridW < -10, gridOn = (() => { const t = truthy(reading(cfg, ents, "grid_connected_status_194")?.state); return t !== false; })();
  const gridColor = !gridOn ? col(grd.grid_off_colour, COLORS.off) : gridExport ? col(grd.export_colour, gridColorBase) : Math.abs(c.gridW) <= (numOf(grd.off_threshold) ?? 0) && !gridOn ? col(grd.no_grid_colour, gridColorBase) : gridColorBase;

  const autarkyMode = str(inv.autarky) ?? "power";
  const ar = autarkyRatio(c, cfg, ents, autarkyMode);
  const model = str(inv.model) ?? "sunsynk";

  // ---- node specs ----
  const T = (key: string, text: string, o: { color?: string; bold?: boolean; size?: number } = {}) => <Text key={key} size={o.size ?? fs} weight={o.bold ? "semibold" : undefined} color={o.color} lineLimit={1} monospacedDigit>{text}</Text>;
  const small = (key: string, text: string, color?: string) => T(key, text, { size: fs - 2, color: color ?? "secondary" });
  const nodes: NodeSpec[] = [];

  // Solar
  if (showSolar) {
    const lines: ReactNode[] = [T("p", pw(c.solar, sol), { color: solarColor, bold: true })];
    const dm = Math.round(numOf(sol.display_mode) ?? 1);
    if (boolOf(sol.show_daily, false)) {
      const daily = reading(cfg, ents, "day_pv_energy_108");
      const label = str(sol.custom_label) ?? (dm === 2 ? s.dailyLeft : dm === 3 ? s.dailyTotal : s.dailySolar);
      const extraR = dm === 2 ? reading(cfg, ents, "remaining_solar") : dm === 3 ? reading(cfg, ents, "total_pv_generation") : undefined;
      lines.push(small("dl", label), T("dv", `${fmtValue(daily, decE, language, "0 kWh")}${extraR ? ` / ${fmtValue(extraR, decE, language)}` : ""}`, { color: solarColor }));
    }
    const eff = numOf(sol.efficiency) ?? 0;
    const maxP = numOrEntity(sol.max_power, ents) ?? 8000;
    if (eff >= 2) lines.push(small("ef", `${s.efficiency} ${Math.round(clamp((c.solar / maxP) * 100, 0, 100))}%`));
    if (!compact) for (const p of c.pv) {
      const pe = eff >= 1 && p.max ? ` ${Math.round(clamp((p.w / p.max) * 100, 0, 100))}%` : "";
      lines.push(small(`pv${p.i}`, `${p.name} ${pw(p.w, sol)}${eff >= 2 && p.max ? pe : ""}`, solarOn ? undefined : COLORS.off));
      if (full && (p.v || p.a)) lines.push(small(`pva${p.i}`, `${p.v ? fmtValue(p.v, 0, language) : ""} ${p.a ? fmtValue(p.a, 1, language) : ""}`.trim()));
    }
    const env = reading(cfg, ents, "environment_temp");
    if (env) lines.push(small("env", fmtValue(env, 1, language)));
    const sell = reading(cfg, ents, "solar_sell_247");
    const sellOn = truthy(sell?.state);
    nodes.push({ key: "solar", col: 0, row: 0, icon: "mdi:white-balance-sunny", color: solarColor, lines, onPress: nav(sol.navigate, reading(cfg, ents, "pv1_power_186")?.id),
      extra: sell && sellOn !== undefined ? <Pressable key="sell" onPress={() => toggle(sell.id)} accessibilityLabel={sellOn ? s.sell : s.noSell}><Icon name={sellOn ? "mdi:currency-usd" : "mdi:currency-usd-off"} size={14} color={sellOn ? "success" : "secondary"} /></Pressable> : undefined });
  }

  // Inverter
  const statusR = reading(cfg, ents, "inverter_status_59");
  const invColor = col(inv.colour, COLORS.inverter);
  {
    const lines: ReactNode[] = [];
    if (statusR) lines.push(T("st", inverterStatus(model, statusR.state), { color: invColor, bold: true }));
    if (ar) lines.push(small("au", `${str(inv.label_autarky) ?? s.autarky} ${ar.autarky}%`), small("ra", `${str(inv.label_ratio) ?? s.ratio} ${ar.ratio}%`));
    if (full) {
      const ac = reading(cfg, ents, "radiator_temp_91"), dc = reading(cfg, ents, "dc_transformer_temp_90");
      if (ac || dc) lines.push(small("tmp", `${ac ? fmtValue(ac, 0, language) : ""} ${dc ? fmtValue(dc, 0, language) : ""}`.trim()));
      const v = reading(cfg, ents, "inverter_voltage_154"), a = reading(cfg, ents, "inverter_current_164"), f = reading(cfg, ents, "load_frequency_192");
      if (v || a || f) lines.push(small("vaf", [v, a, f].filter(Boolean).map((r) => fmtValue(r, 1, language)).join(" ")));
      if (boolOf(inv.three_phase, false)) {
        for (const ph of ["L2", "L3"]) { const pv = reading(cfg, ents, `inverter_voltage_${ph}`), pa = reading(cfg, ents, `inverter_current_${ph}`); if (pv || pa) lines.push(small(`ph${ph}`, `${ph} ${pv ? fmtValue(pv, 1, language) : ""} ${pa ? fmtValue(pa, 1, language) : ""}`.trim())); }
      }
      for (let i = 1; i <= 6; i++) {
        const t = reading(cfg, ents, `prog${i}_time`), cap = reading(cfg, ents, `prog${i}_capacity`), ch = reading(cfg, ents, `prog${i}_charge`);
        if (t || cap || ch) lines.push(small(`pr${i}`, `${t ? t.state : ""} ${cap ? `${cap.state}%` : ""} ${ch ? (truthy(ch.state) === true || /grid|gen/i.test(ch.state) && !/no/i.test(ch.state) ? "⚡" : "") : ""}`.trim()));
      }
    }
    const timer = reading(cfg, ents, "use_timer_248"), prio = reading(cfg, ents, "priority_load_243");
    const badges: ReactNode[] = [];
    if (timer && truthy(timer.state) !== undefined) badges.push(<Pressable key="timer" onPress={() => toggle(timer.id)} accessibilityLabel={s.timer}><Icon name={truthy(timer.state) ? "mdi:timer-outline" : "mdi:timer-off-outline"} size={14} color={truthy(timer.state) ? "primary" : "secondary"} /></Pressable>);
    if (prio && truthy(prio.state) !== undefined) badges.push(<Pressable key="prio" onPress={() => toggle(prio.id)} accessibilityLabel={truthy(prio.state) ? s.priorityLoad : s.priorityBattery}><Icon name={truthy(prio.state) ? "mdi:home-battery-outline" : "mdi:battery-heart-variant"} size={14} color="primary" /></Pressable>);
    nodes.push({ key: "inverter", col: 1, row: 1, icon: boolOf(inv.modern, true) ? "mdi:current-ac" : `mdi:solar-power-variant`, color: invColor, lines, onPress: nav(inv.navigate, statusR?.id), extra: badges.length ? <HStack key="badges" spacing={6}>{badges}</HStack> : undefined });
  }

  // Batteries
  const batNodes: NodeSpec[] = [];
  if (showBattery) c.bat.forEach((b, idx) => {
    const sec: Obj = { ...bat, ...(isObj(idx === 0 ? bat.battery_one : bat.battery_two) ? (idx === 0 ? bat.battery_one : bat.battery_two) as Obj : {}) };
    const chg = b.w < -10;
    const base = col(sec.colour, COLORS.battery);
    const color = chg && sec.charge_colour ? col(sec.charge_colour, base) : boolOf(sec.dynamic_colour, true) && chg ? (dominant(batPathThr) ?? mix(src.solar, src.grid, sh.grid / 100)) : base;
    const absP = boolOf(sec.show_absolute, false);
    const lines: ReactNode[] = [];
    const socR = reading(cfg, ents, idx === 0 ? "battery_soc_184" : "battery2_soc_184");
    const socText = b.soc === undefined ? "–" : `${new Intl.NumberFormat(language, { maximumFractionDigits: numOf(sec.soc_decimal_places) ?? 0 }).format(b.soc)}%`;
    lines.push(T("soc", boolOf(sec.hide_soc, false) ? pw(b.w, sec, absP) : `${socText}`, { color, bold: true }));
    if (!boolOf(sec.hide_soc, false)) lines.push(T("pw", pw(b.w, sec, absP), { color }));
    else lines.push(T("sc", socText, { color }));
    const rt = runtime(b, boolOf(sec.remaining_energy_to_shutdown, false));
    if (!compact && rt.kwh !== undefined && boolOf(sec.show_remaining_energy, true) && b.energyWh > 0) lines.push(small("re", `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(rt.kwh)} kWh`));
    if (!compact && rt.hours !== undefined && rt.hours > 0 && rt.hours < 9999) lines.push(small("rt", `${rt.charging ? s.toFull : s.runtime} ${fmtDuration(rt.hours)}`));
    if (boolOf(bat.show_daily, false) && idx === 0) {
      lines.push(small("dc", str(bat.label_daily_chrg) ?? s.dailyCharge), T("dcv", fmtValue(reading(cfg, ents, "day_battery_charge_70"), decE, language, "0 kWh")), small("dd", str(bat.label_daily_dischrg) ?? s.dailyDischarge), T("ddv", fmtValue(reading(cfg, ents, "day_battery_discharge_71"), decE, language, "0 kWh")));
    }
    if (full) {
      const k = idx === 0 ? "" : "2";
      const v = reading(cfg, ents, `battery${k}_voltage_183`), a = reading(cfg, ents, `battery${k}_current_191`), t = reading(cfg, ents, `battery${k}_temp_182`), soh = reading(cfg, ents, `battery${k}_soh`) ?? (idx === 0 ? reading(cfg, ents, "battery_soh") : undefined);
      if (v || a) lines.push(small("va", `${v ? fmtValue(v, 1, language) : ""} ${a ? fmtValue(a, 1, language) : ""}`.trim()));
      if (soh) lines.push(small("soh", `${s.soh} ${fmtValue(soh, 0, language)}`)); else if (t) lines.push(small("tp", fmtValue(t, 1, language)));
    }
    void socR;
    batNodes.push({ key: `bat${idx + 1}`, col: idx === 0 ? 0 : 1, row: 2, icon: batteryIcon(b.soc, chg), color, lines, onPress: nav(sec.navigate, socR?.id) });
  });
  nodes.push(...batNodes);

  // Grid + non-essential
  const dailyBuy = reading(cfg, ents, "day_grid_import_76"), dailySell = reading(cfg, ents, "day_grid_export_77");
  if (showGrid) {
    const lines: ReactNode[] = [];
    const name = str(grd.grid_name);
    if (name) lines.push(small("nm", name));
    lines.push(T("pw", gridOn ? pw(c.gridW, grd, boolOf(grd.show_absolute, false)) : s.gridOff, { color: gridColor, bold: true }));
    if (boolOf(grd.show_daily_buy, false)) lines.push(small("bl", str(grd.label_daily_grid_buy) ?? s.dailyBuy), T("bv", fmtValue(dailyBuy, decE, language, "0 kWh"), { color: gridColor }));
    if (boolOf(grd.show_daily_sell, false)) lines.push(small("sl", str(grd.label_daily_grid_sell) ?? s.dailySell), T("sv", fmtValue(dailySell, decE, language, "0 kWh"), { color: gridColor }));
    const dp = clamp(numOf(grd.energy_cost_decimals) ?? 2, 0, 4);
    const cb = reading(cfg, ents, "energy_cost_buy"), cs = reading(cfg, ents, "energy_cost_sell"), pre = reading(cfg, ents, "prepaid_units"), ms = reading(cfg, ents, "max_sell_power");
    const money = (r: Reading | undefined) => (r?.num === undefined ? "" : `${r.num.toFixed(dp)}${r.unit ? ` ${r.unit}` : ""}`);
    if (cb || cs) lines.push(small("cost", `${cb ? `↓ ${money(cb)}` : ""} ${cs ? `↑ ${money(cs)}` : ""}`.trim()));
    if (pre) lines.push(small("pre", `${s.prepaid} ${fmtValue(pre, 1, language)}`));
    if (ms && full) lines.push(small("ms", `${s.maxSell} ${pw(rw(ms), grd)}`));
    if (full && boolOf(inv.three_phase, false)) for (const ph of ["L2", "L3"]) { const r = reading(cfg, ents, `grid_ct_power_${ph}`); if (r) lines.push(small(`ct${ph}`, `${ph} ${pw(rw(r), grd)}`)); }
    const importIcon = str(grd.import_icon) ? iconOf(grd.import_icon, ents, "mdi:transmission-tower-import") : "mdi:transmission-tower-import";
    const exportIcon = str(grd.export_icon) ? iconOf(grd.export_icon, ents, "mdi:transmission-tower-export") : "mdi:transmission-tower-export";
    const offIcon = str(grd.disconnected_icon) ? iconOf(grd.disconnected_icon, ents, "mdi:transmission-tower-off") : "mdi:transmission-tower-off";
    nodes.push({ key: "grid", col: 2, row: 0, icon: !gridOn ? offIcon : gridExport ? exportIcon : importIcon, color: gridColor, lines, onPress: nav(grd.navigate, reading(cfg, ents, "grid_power_169")?.id) });
  }
  if (showGrid && boolOf(grd.show_nonessential, true) && !(isObj(cfg.entities) && ["no", "none"].includes(String(cfg.entities.nonessential_power ?? "").toLowerCase()) && !grd.show_nonessential)) {
    const lines: ReactNode[] = [T("pw", pw(c.nonEssential, grd), { color: gridColor, bold: true })];
    const n = clamp(Math.round(numOf(grd.additional_loads) ?? 0), 0, 3);
    for (let i = 1; i <= n; i++) {
      const r = reading(cfg, ents, `non_essential_load${i}`), x = reading(cfg, ents, `non_essential_load${i}_extra`);
      if (!r) continue;
      const nm = textOrEntity(grd[`load${i}_name`], ents) ?? `${s.load} ${i}`;
      lines.push(small(`l${i}`, `${nm} ${pw(rw(r), grd)}${x ? ` · ${fmtValue(x, 1, language)}` : ""}`, rw(r) > 0 ? gridColor : COLORS.off));
    }
    nodes.push({ key: "nonessential", col: 1, row: 0, icon: iconOf(grd.nonessential_icon, ents, PRESET_ICONS.default!), color: gridColor, lines: [small("nn", textOrEntity(grd.nonessential_name, ents) ?? s.nonEssential), ...lines] });
  }

  // Essential load
  {
    const off = numOf(load.off_threshold) ?? 0;
    const active = c.essential > Math.max(off, 0);
    const dyn = boolOf(load.dynamic_colour, true);
    const color = dyn && !active ? col(load.off_colour, COLORS.off) : (dyn ? dominant(loadPathThr) : undefined) ?? loadColorBase;
    const dynIcon = boolOf(load.dynamic_icon, true) && active ? (sh.solar >= 100 ? "mdi:solar-power" : sh.battery >= 100 ? "mdi:battery" : sh.grid >= 100 ? "mdi:transmission-tower" : undefined) : undefined;
    const lines: ReactNode[] = [small("nm", textOrEntity(load.essential_name, ents) ?? s.essential), T("pw", pw(c.essential, load), { color, bold: true })];
    if (boolOf(load.show_daily, false)) lines.push(small("dl", str(load.label_daily_load) ?? s.dailyLoad), T("dv", fmtValue(reading(cfg, ents, "day_load_energy_84"), decE, language, "0 kWh"), { color }));
    if (full && boolOf(inv.three_phase, false)) for (const ph of ["L1", "L2", "L3"]) { const r = reading(cfg, ents, `load_power_${ph}`); if (r) lines.push(small(`lp${ph}`, `${ph} ${pw(rw(r), load)}`)); }
    const n = clamp(Math.round(numOf(load.additional_loads) ?? 0), 0, full || wide ? 6 : 3);
    const items: ReactNode[] = [];
    for (let i = 1; i <= n; i++) {
      const r = reading(cfg, ents, `essential_load${i}`), x = reading(cfg, ents, `essential_load${i}_extra`);
      if (!r) continue;
      const w = rw(r), thr = numOrEntity(load[`load${i}_max_threshold`], ents), sw = str(load[`load${i}_switch`]);
      const lc = w <= off && dyn ? col(load.off_colour, COLORS.off) : thr !== undefined && w >= thr && load.max_colour ? col(load.max_colour, "#e53935") : loadColorBase;
      const nm = textOrEntity(load[`load${i}_name`], ents) ?? `${s.load} ${i}`;
      const ico = iconOf(load[`load${i}_icon`], ents, "mdi:lightning-bolt");
      items.push(
        <Pressable key={`al${i}`} onPress={sw ? () => toggle(sw) : r.id ? () => go({ action: "more-info" }, r.id) : undefined}>
          <VStack spacing={0} align="center" width={64}><Icon name={ico} size={18} color={lc} /><Text size={fs - 3} color="secondary" lineLimit={1}>{nm}</Text><Text size={fs - 2} color={lc} lineLimit={1} monospacedDigit>{boolOf(load.auto_scale, true) ? pw(w, load) : fmtValue(r, 1, language)}</Text>{x ? <Text size={fs - 3} color="secondary" lineLimit={1}>{fmtValue(x, 1, language)}</Text> : null}</VStack>
        </Pressable>,
      );
    }
    nodes.push({ key: "load", col: 2, row: 2, icon: dynIcon ?? "mdi:home-lightning-bolt", color, lines, onPress: nav(load.navigate, reading(cfg, ents, "inverter_power_175")?.id), extra: items.length ? <VStack key="al" spacing={4} align="center">{Array.from({ length: Math.ceil(items.length / 2) }, (_, k) => <HStack key={k} spacing={2} align="top">{items.slice(k * 2, k * 2 + 2)}</HStack>)}</VStack> : undefined,
      w: undefined, extraRows: Math.ceil(items.length / 2) });
  }

  // Aux
  if (boolOf(load.show_aux, false)) {
    const auxColor = boolOf(load.aux_dynamic_colour, true) && Math.abs(c.aux) < 1 ? col(load.aux_off_colour, col(load.colour, loadColorBase)) : col(load.aux_colour, loadColorBase);
    const connected = truthy(reading(cfg, ents, "aux_connected_status")?.state);
    const lines: ReactNode[] = [small("nm", textOrEntity(load.aux_name, ents) ?? s.aux), T("pw", pw(c.aux, load, boolOf(load.show_absolute_aux, false)), { color: connected === false ? col(load.aux_off_colour, COLORS.off) : auxColor, bold: true })];
    if (boolOf(load.show_daily_aux, false)) lines.push(small("dl", str(load.aux_daily_name) ?? s.dailyAux), T("dv", fmtValue(reading(cfg, ents, "day_aux_energy"), decE, language, "0 kWh"), { color: auxColor }));
    const extraTop = reading(cfg, ents, "aux_load1_extra");
    if (extraTop && (numOf(load.aux_loads) ?? 0) === 0) lines.push(small("ex", fmtValue(extraTop, 1, language)));
    const n = clamp(Math.round(numOf(load.aux_loads) ?? 0), 0, 2);
    for (let i = 1; i <= n; i++) {
      const r = reading(cfg, ents, `aux_load${i}`), x = reading(cfg, ents, `aux_load${i}_extra`);
      if (r) lines.push(small(`al${i}`, `${textOrEntity(load[`aux_load${i}_name`], ents) ?? `${s.aux} ${i}`} ${pw(rw(r), load)}${x ? ` · ${fmtValue(x, 1, language)}` : ""}`));
    }
    const auxIcon = str(load.aux_type)?.includes(":") ? str(load.aux_type)! : PRESET_ICONS[str(load.aux_type) ?? "default"] ?? PRESET_ICONS.default!;
    nodes.push({ key: "aux", col: 1, row: c.bat.length > 1 && wide ? 3 : 2, icon: auxIcon, color: connected === false ? col(load.aux_off_colour, COLORS.off) : auxColor, lines });
  }

  // ---- geometry ----
  const W = Math.round(width - 8);
  const wScale = boolOf(cfg.center_no_grid, false) && !showGrid ? 0.78 : 1;
  const colX = [0.18, 0.5, 0.82].map((x) => Math.round(W * (0.5 + (x - 0.5) * wScale)));
  const nodeW = Math.round(W * 0.31);
  const lineH = fs + 3;
  const heightOf = (n: NodeSpec) => 46 + n.lines.length * lineH + (n.extraRows ? n.extraRows * 52 : n.extra ? 22 : 0);
  const rows = [0, 1, 2, 3];
  const present = rows.filter((r) => nodes.some((n) => n.row === r));
  const rowTop = new Map<number, number>();
  let y = 6;
  for (const r of present) { rowTop.set(r, y); y += Math.max(...nodes.filter((n) => n.row === r).map(heightOf)) + 14; }
  const rawH = y;
  const ch = str(cfg.card_height);
  const cardH = ch ? (ch.endsWith("px") ? numOf(ch.slice(0, -2)) : numOrEntity(ch, ents)) : undefined;
  const H = Math.round(cardH && cardH > 120 ? Math.max(cardH, 120) : rawH);
  const stretch = H / rawH;
  const topOf = (n: NodeSpec) => Math.round((rowTop.get(n.row) ?? 0) * (stretch > 1 ? stretch : 1));
  const cw = str(cfg.card_width);
  const wPct = cw?.endsWith("%") ? clamp(numOf(cw.slice(0, -1)) ?? 100, 30, 100) : numOf(numOrEntity(cw, ents)) ?? 100;
  const canvas: Canvas = { W, H };
  const anchor = (n: NodeSpec): Pt => [colX[n.col]!, topOf(n) + 24];
  const by = (k: string) => nodes.find((n) => n.key === k);
  const A = (k: string): Pt | undefined => { const n = by(k); return n ? anchor(n) : undefined; };
  const I = A("inverter")!;
  const r = 22;
  const sdur = (slowest: number, power: number, maxP: number) => clamp(slowest * (1 - 0.85 * clamp(Math.abs(power) / (maxP || 1), 0, 1)), 0.5, slowest);
  const lines: ReactNode[] = [];
  const addLine = (key: string, pts: Pt[], power: number, color: string, o: { slowest: number; max: number; invert?: boolean; sec: Obj; active?: boolean }) => {
    const active = (o.active ?? true) && Math.abs(power) > 1;
    const dur = sdur(o.slowest, power, o.max);
    const width2 = dynW ? minW + (maxW - minW) * clamp(Math.abs(power) / (o.max || 1), 0, 1) : minW;
    lines.push(...flowLine(canvas, { key, points: pts, color, active, speed: (boolOf(o.sec.invert_flow, false) ? -1 : 1) * Math.round(120 / dur) * (o.invert ? -1 : 1) / 3, width: width2, dots: !noAnim, idleColor: COLORS.off, idleOpacity: 0.35 }));
  };
  const sSolar = A("solar"), sGrid = A("grid"), sLoad = A("load"), sAux = A("aux"), sNon = A("nonessential");
  const below = (k: string): Pt => { const n = by(k)!; return [colX[n.col]!, topOf(n) + heightOf(n) - (n.extraRows ? n.extraRows * 52 : 0)]; };
  const ov = (p: Pt, side: "t" | "b" | "l" | "r"): Pt => (side === "t" ? [p[0], p[1] - r] : side === "b" ? [p[0], p[1] + r] : side === "l" ? [p[0] - r, p[1]] : [p[0] + r, p[1]]);
  if (sSolar) addLine("solar", [below("solar"), [sSolar[0], I[1]], ov(I, "l")], c.solar, solarColor, { slowest: numOf(sol.animation_speed) ?? 9, max: numOrEntity(sol.max_power, ents) ?? 8000, sec: sol, active: solarOn });
  c.bat.forEach((b, i) => {
    const n = by(`bat${i + 1}`); if (!n) return;
    const p = anchor(n), sec: Obj = { ...bat, ...(isObj(i === 0 ? bat.battery_one : bat.battery_two) ? (i === 0 ? bat.battery_one : bat.battery_two) as Obj : {}) };
    const pts: Pt[] = i === 0 ? [ov(p, "t"), [p[0], I[1]], ov(I, "l")] : [below("inverter"), ov(p, "t")];
    // dots run from the battery to the inverter while discharging
    addLine(`bat${i}`, pts, b.w, n.color, { slowest: numOf(bat.animation_speed) ?? 6, max: numOrEntity(bat.max_power, ents) ?? 4500, sec, invert: b.w < 0 });
  });
  if (sGrid) {
    addLine("grid", [below("grid"), [sGrid[0], I[1]], ov(I, "r")], c.gridW, gridColor, { slowest: numOf(grd.animation_speed) ?? 8, max: numOrEntity(grd.max_power, ents) ?? 8000, sec: grd, invert: c.gridW < 0, active: gridOn });
    if (sNon) addLine("non", [ov(sGrid, "l"), ov(sNon, "r")], c.nonEssential, gridColor, { slowest: numOf(grd.animation_speed) ?? 8, max: numOrEntity(grd.max_power, ents) ?? 8000, sec: grd, invert: true });
  }
  if (sLoad) addLine("load", [ov(I, "r"), [sLoad[0], I[1]], ov(sLoad, "t")], c.essential, by("load")!.color, { slowest: numOf(load.animation_speed) ?? 8, max: numOrEntity(load.max_power, ents) ?? 8000, sec: load, invert: false });
  const hasBat2 = c.bat.length > 1 && !!by("bat2");
  const iBelow = below("inverter");
  if (sAux) addLine("aux", hasBat2 ? [[I[0] + 36, iBelow[1]], [I[0] + 36, sAux[1] - r - 6], [sAux[0] + 10, sAux[1] - r]] : [iBelow, ov(sAux, "t")], c.aux, by("aux")!.color, { slowest: numOf(load.animation_speed) ?? 8, max: numOrEntity(load.max_power, ents) ?? 8000, sec: load, invert: false });

  const nodeEls: ReactNode[] = nodes.map((n) => {
    const a = anchor(n), top = topOf(n), h = heightOf(n);
    const circ = <ZStack key="c" width={48} height={48}>{ring({ W: 48, H: 48 }, "r", 24, 24, 22, n.color, 2)}<Icon name={n.icon} size={26} color={n.color} /></ZStack>;
    const wrap = (child: ReactNode, key: string) => (n.onPress ? <Pressable key={key} onPress={n.onPress}>{child}</Pressable> : child);
    return (
      <VStack key={n.key} spacing={1} align="center" width={nodeW} height={h} offsetX={Math.round(a[0] - W / 2)} offsetY={Math.round(top + h / 2 - H / 2)}>
        <HStack spacing={4} align="center">{wrap(circ, "pc")}{n.extra && n.key !== "load" ? n.extra : null}</HStack>
        {wrap(<VStack key="lines" spacing={1} align="center" width={nodeW}>{n.lines}</VStack>, "pl")}
        {n.key === "load" ? n.extra : null}
      </VStack>
    );
  });

  const title = str(cfg.title);
  const tsize = parseFloat(String(cfg.title_size ?? "")) || undefined;
  return (
    <VStack spacing={6} align="leading" fillWidth>
      {title ? <Text style="headline" size={tsize ? clamp(tsize, 8, 96) : undefined} color={colourOf(cfg.title_colour)}>{title}</Text> : null}
      <ZStack width={Math.round((W * wPct) / 100)} height={H} align="center">
        <ZStack width={W} height={H} align="center" offsetX={0}>{lines}{nodeEls}</ZStack>
      </ZStack>
      {failed ? <Text style="caption" color="error">{failed}</Text> : null}
    </VStack>
  );
}
