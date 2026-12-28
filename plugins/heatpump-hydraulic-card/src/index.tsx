import { HStack, Icon, Path, Text, VStack, ZStack, useConfig, useEntities, useLayout, useLocale } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { flowColour, flowsOf, idsOf, isObj, modeOf, numOf, readNumber, readPower, readTemp, returnColour, speedOf, str, sumOf, tankColour, type Mode, type Obj } from "./model.ts";
import { strings } from "./strings.ts";

const MODE_ICON: Record<Mode, [string, string]> = {
  heating: ["mdi:radiator", "#f97316"], dhw: ["mdi:water-boiler", "#dc2626"], cooling: ["mdi:snowflake", "#0ea5e9"], defrost: ["mdi:snowflake-melt", "#7dd3fc"],
  idle: ["mdi:pause-circle-outline", "#94a3b8"], blocked: ["mdi:lock-outline", "#94a3b8"], frost: ["mdi:snowflake-alert", "#7dd3fc"], circulate: ["mdi:sync", "#38bdf8"], off: ["mdi:power", "#94a3b8"],
};
const SRC_ICON = { air: "mdi:fan", brine: "mdi:shovel", water: "mdi:water-pump", exhaust: "mdi:air-filter" } as const;
const EMITTER = { underfloor: "mdi:heating-coil", radiator: "mdi:radiator", column: "mdi:radiator" } as const;
const SOURCE_ICON: Record<string, string> = { pv: "mdi:solar-power", battery: "mdi:battery-charging", grid: "mdi:transmission-tower" };
const SOURCE_COLOUR: Record<string, string> = { pv: "#f59e0b", battery: "#10b981", grid: "#94a3b8" };

const fmtW = (w: number | undefined) => (w === undefined ? "–" : Math.abs(w) >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`);
const fmtT = (t: number | undefined) => (t === undefined ? "–" : `${t.toFixed(1)}°`);

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const s = strings(language);
  const all = useEntities();
  const byId = new Map(all.map((e) => [e.entity_id, e]));
  const map = isObj(c.entities) ? c.entities : {};
  const ent = (k: string): HassEntity | undefined => { const id = idsOf(map[k])[0]; return id ? byId.get(id) : undefined; };
  const sum = (k: string) => sumOf(idsOf(map[k]).map((id) => readPower(byId.get(id))));
  const temp = (k: string) => readTemp(ent(k));
  const any = ["mode", "compressor", "power", "heat", "flow", "return", "dhw_top", "hc_flow", "pv", "grid", "battery", "outdoor"].some((k) => idsOf(map[k]).length);
  if (!any) return <Text color="error">{s.noEntities}</Text>;

  const power = sum("power"), heat = sum("heat");
  const threshold = numOf(c.power_threshold) ?? 100;
  const compressor = ent("compressor");
  const compSpeed = readNumber(compressor);
  const compOn = compressor ? (["on", "running", "starting"].includes(compressor.state.toLowerCase()) || (compSpeed !== undefined && compSpeed > 0)) : undefined;
  const running = compOn ?? (power !== undefined ? power > threshold : false);
  const modeE = ent("mode");
  let mode: Mode | undefined = modeOf(modeE?.state, c.mode_map);
  const valveE = ent("valve");
  const valveMap = isObj(c.valve_map) ? c.valve_map : {};
  const valveState = valveE ? valveE.state.toLowerCase() : undefined;
  const valveDhw = valveE ? (typeof valveMap[valveE.state] === "string" ? valveMap[valveE.state] === "dhw" : valveState === "on" || valveState === "dhw") : undefined;
  const defrostE = ent("defrost");
  if (defrostE && ["on", "defrost", "defrosting"].includes(defrostE.state.toLowerCase())) mode = "defrost";
  if (!mode) mode = running ? (valveDhw ? "dhw" : "heating") : (modeE || compressor || power !== undefined) ? "idle" : undefined;
  const dhwActive = mode === "dhw" || (valveDhw === true && running);
  const heatingActive = mode === "heating" || mode === "cooling" || (valveDhw === false && running);
  const cop = power !== undefined && heat !== undefined && power > threshold && heat > 0 ? heat / power : undefined;
  const flowT = temp("flow"), returnT = temp("return"), outdoor = temp("outdoor");
  const sourceType = (["air", "brine", "water", "exhaust"] as const).find((x) => x === c.source_type) ?? "air";
  const sIn = temp("source_in"), sOut = temp("source_out");

  const flows = flowsOf(sum("pv"), sum("battery"), sum("grid"));

  // Heating circuits.
  const hcCount = Math.max(1, Math.min(6, Math.round(numOf(c.hc_count) ?? (Array.isArray(c.circuits) ? c.circuits.length : 1))));
  const circuits = Array.from({ length: hcCount }, (_, i) => {
    const p = i === 0 ? "hc_" : `hc${i + 1}_`;
    const cfgC = Array.isArray(c.circuits) && isObj(c.circuits[i]) ? (c.circuits[i] as Obj) : {};
    const typeRaw = str(cfgC.type) ?? str(c[i === 0 ? "hc_type" : `hc${i + 1}_type`]) ?? "underfloor";
    const type = (typeRaw === "radiator" || typeRaw === "column" ? typeRaw : "underfloor") as keyof typeof EMITTER;
    const name = str(cfgC.name) ?? str(c[i === 0 ? "hc_name" : `hc${i + 1}_name`]) ?? s.circuit(i + 1);
    const flowC = temp(`${p}flow`) ?? (i === 0 && !idsOf(map.buffer_top).length ? flowT : undefined);
    const retC = temp(`${p}return`) ?? (i === 0 && !idsOf(map.buffer_top).length ? returnT : undefined);
    const pumpE = ent(`${p}pump`);
    const roomIds = idsOf(map[i === 0 ? "room" : `hc${i + 1}_room`]);
    const rooms = roomIds.map((id) => readTemp(byId.get(id))).filter((x): x is number => x !== undefined);
    const room = rooms.length ? rooms.reduce((a, b) => a + b, 0) / rooms.length : undefined;
    const roomTarget = temp(i === 0 ? "room_target" : `hc${i + 1}_room_target`);
    const pumpOn = pumpE ? ["on", "running"].includes(pumpE.state.toLowerCase()) || (numOf(pumpE.state) ?? 0) > 0 : heatingActive;
    return { name, type, flowC, retC, pumpOn, room, roomTarget, setpoint: temp(`${p}setpoint`) };
  });

  // Geometry (points, top-left origin).
  const W = Math.floor(width);
  const cardsTop = 252;
  const tankH = 134;
  const H = cardsTop + Math.max(tankH, circuits.length * 62) + 6;
  const hpW = Math.min(196, W - 24), hpX = (W - hpW) / 2, hpY = 98, hpH = 84;
  const cx = W / 2;
  const at = (x: number, y: number, w: number, h: number, props: Record<string, unknown> = {}) => ({ width: w, height: h, offsetX: x, offsetY: y, ...props });
  const pipe = (d: string, color: string, active: boolean, speed = 30, key?: string) => (
    <Path key={key ?? d} d={d} viewBox={`0 0 ${W} ${H}`} width={W} height={H} stroke={color as never} strokeWidth={3} lineCap="round" lineJoin="round" dash={[6, 6]} flowSpeed={active ? speed : 0} opacity={active ? 1 : 0.4} />
  );
  const columnX = 124, columnW = W - columnX - 8;
  const tankX = 8, tankW = 96;
  const branchColour = flowColour(flowT);

  const hpIcon = MODE_ICON[mode ?? "off"];
  const modeLabel = mode ? s.mode(mode) : s.unknown;
  const dhwTemps = [temp("dhw_top"), temp("dhw_middle"), temp("dhw_bottom")];
  const dhwAny = dhwTemps.some((t) => t !== undefined);
  const dhwScale: [number, number] = Array.isArray(c.dhw_scale) && numOf(c.dhw_scale[0]) !== undefined && numOf(c.dhw_scale[1]) !== undefined ? [numOf(c.dhw_scale[0])!, numOf(c.dhw_scale[1])!] : [20, 58];
  const dhwTarget = temp("dhw_target");

  return (
    <VStack spacing={6} align="leading">
      <HStack spacing={8}>
        <Text style="headline" lineLimit={1}>{str(c.title) ?? s.title}</Text>
        {outdoor !== undefined ? <HStack spacing={3}><Icon name="mdi:thermometer" size={16} color="secondary" /><Text size={13} color="secondary">{fmtT(outdoor)}</Text></HStack> : null}
      </HStack>
      <ZStack align="topLeading" width={W} height={H}>
        {/* pipes first, so the boxes sit on top */}
        {flows.map((f, i) => {
          const x = f.key === "pv" ? 8 + 52 : f.key === "battery" ? cx : W - 8 - 52;
          const hx = cx + (f.key === "pv" ? -hpW / 4 : f.key === "battery" ? 0 : hpW / 4);
          return pipe(`M${x} 46L${x} 72L${hx} 72L${hx} ${hpY}`, SOURCE_COLOUR[f.key]!, Math.abs(f.watts) >= 10, Math.sign(f.watts || 1) * Math.abs(speedOf(f.watts)) || 0, `src${i}`);
        })}
        {pipe(`M${cx - 14} ${hpY + hpH}L${cx - 14} 206`, flowColour(flowT), running && mode !== "idle", 30, "flow")}
        {pipe(`M${cx + 14} ${hpY + hpH}L${cx + 14} 206`, returnColour(returnT), running && mode !== "idle", -30, "ret")}
        {idsOf(map.dhw_top).length || dhwAny ? pipe(`M${cx - 14} 222L${tankX + tankW / 2} 222L${tankX + tankW / 2} ${cardsTop}`, branchColour, dhwActive, 30, "dhw") : null}
        {pipe(`M${cx + 14} 222L${columnX + columnW / 2} 222L${columnX + columnW / 2} ${cardsTop}`, branchColour, heatingActive, 30, "hc")}

        {/* power sources */}
        {flows.map((f) => {
          const x = f.key === "pv" ? 8 : f.key === "battery" ? cx - 52 : W - 8 - 104;
          return (
            <HStack key={f.key} spacing={6} {...at(x, 0, 104, 46, { background: SOURCE_COLOUR[f.key], backgroundOpacity: 0.16, cornerRadius: 10, padding: 6, align: "center" })}>
              <Icon name={SOURCE_ICON[f.key]!} size={22} color={SOURCE_COLOUR[f.key] as never} />
              <VStack spacing={0} align="leading">
                <Text size={10} color="secondary">{s.source(f.key)}</Text>
                <Text size={14} weight="semibold" monospacedDigit>{fmtW(f.watts)}</Text>
              </VStack>
            </HStack>
          );
        })}

        {/* heat pump */}
        <VStack spacing={2} align="leading" {...at(hpX, hpY, hpW, hpH, { background: hpIcon[1], backgroundOpacity: 0.14, cornerRadius: 14, padding: 8, borderColor: hpIcon[1], borderWidth: 1 })}>
          <HStack spacing={6}>
            <Icon name={hpIcon[0]} size={20} color={hpIcon[1] as never} />
            <Text size={14} weight="semibold" lineLimit={1}>{modeLabel}</Text>
            <Icon name={SRC_ICON[sourceType]} size={16} color="secondary" />
            {sIn !== undefined || sOut !== undefined ? <Text size={11} color="secondary">{`${fmtT(sIn)} / ${fmtT(sOut)}`}</Text> : null}
          </HStack>
          <HStack spacing={10}>
            <HStack spacing={2}><Icon name="mdi:flash" size={14} color="secondary" /><Text size={12} monospacedDigit>{fmtW(power)}</Text></HStack>
            <HStack spacing={2}><Icon name="mdi:fire" size={14} color="#f97316" /><Text size={12} monospacedDigit>{fmtW(heat)}</Text></HStack>
            {cop !== undefined ? <Text size={12} weight="semibold" color="success" monospacedDigit>{`COP ${cop.toFixed(1)}`}</Text> : null}
          </HStack>
          <HStack spacing={10}>
            <Text size={12} color={flowColour(flowT) as never} monospacedDigit>{`${s.flow} ${fmtT(flowT)}`}</Text>
            <Text size={12} color={returnColour(returnT) as never} monospacedDigit>{`${s.ret} ${fmtT(returnT)}`}</Text>
          </HStack>
        </VStack>

        {/* diverter valve */}
        <HStack {...at(cx - 16, 206, 32, 32, { background: dhwActive ? "#dc2626" : heatingActive ? "#f97316" : "#94a3b8", backgroundOpacity: 0.25, cornerRadius: 16, align: "center" })}>
          <Icon name="mdi:valve" size={22} color={(dhwActive ? "#dc2626" : heatingActive ? "#f97316" : "#94a3b8") as never} />
        </HStack>

        {/* hot water tank */}
        {dhwAny ? (
          <VStack spacing={0} {...at(tankX, cardsTop, tankW, tankH, { cornerRadius: 12, borderColor: "secondary", borderWidth: 1 })}>
            {dhwTemps.map((t, i) => (
              <HStack key={i} width={tankW} height={Math.floor(tankH / 3)} background={tankColour(t, dhwScale) as never} backgroundOpacity={t === undefined ? 0.1 : 0.55} align="center">
                <Text size={14} weight="semibold" monospacedDigit>{t === undefined ? "" : fmtT(t)}</Text>
              </HStack>
            ))}
          </VStack>
        ) : null}
        {dhwAny ? <Text size={11} color="secondary" {...at(tankX, cardsTop + tankH + 2, tankW, 14)}>{dhwTarget !== undefined ? `${s.hotWater} · ${fmtT(dhwTarget)}` : s.hotWater}</Text> : null}

        {/* heating circuits */}
        {circuits.map((cc, i) => (
          <VStack key={i} spacing={2} align="leading" {...at(columnX, cardsTop + i * 62, columnW, 56, { background: "off", backgroundOpacity: 0.14, cornerRadius: 12, padding: 6 })}>
            <HStack spacing={6}>
              <Icon name={EMITTER[cc.type]} size={18} color={cc.pumpOn ? "#f97316" : "secondary"} />
              <Text size={13} weight="semibold" lineLimit={1}>{cc.name}</Text>
              {cc.pumpOn ? <Icon name="mdi:pump" size={14} color="#38bdf8" /> : null}
            </HStack>
            <HStack spacing={8}>
              <Text size={12} color={flowColour(cc.flowC) as never} monospacedDigit>{`${s.flow} ${fmtT(cc.flowC)}`}</Text>
              {c.hc_return_label === true || cc.retC !== undefined ? <Text size={12} color={returnColour(cc.retC) as never} monospacedDigit>{`${s.ret} ${fmtT(cc.retC)}`}</Text> : null}
            </HStack>
            {cc.room !== undefined ? <HStack spacing={4}><Icon name="mdi:home-thermometer-outline" size={14} color="secondary" /><Text size={12} color="secondary" monospacedDigit>{`${fmtT(cc.room)}${cc.roomTarget !== undefined ? ` → ${fmtT(cc.roomTarget)}` : ""}`}</Text></HStack> : null}
          </VStack>
        ))}
      </ZStack>
    </VStack>
  );
}
