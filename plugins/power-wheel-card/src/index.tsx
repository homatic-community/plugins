import { useEffect, useState } from "react";
import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import { colourOf } from "./colors.ts";
import { arrowsOf, fmt, moneyOf, netGrid, numOf, str, valuesOf, type Inputs, type Obj, type Values, type View } from "./model.ts";

const T = {
  en: { noEntities: "Set `solar_power_entity` and a grid power entity (`grid_power_entity`, or `grid_power_consumption_entity` and `grid_power_production_entity`).", unavailable: "Unavailable", view: { power: "Power", energy: "Energy", money: "Money" }, auto: "Auto toggle", switchView: "Switch view", solar: "Solar", grid: "Grid", home: "Home", battery: "Battery" },
  hu: { noEntities: "Add meg a `solar_power_entity` értékét és egy hálózati teljesítmény entitást (`grid_power_entity`, vagy `grid_power_consumption_entity` és `grid_power_production_entity`).", unavailable: "Nem elérhető", view: { power: "Teljesítmény", energy: "Energia", money: "Pénz" }, auto: "Automatikus váltás", switchView: "Nézet váltása", solar: "Napelem", grid: "Hálózat", home: "Otthon", battery: "Akkumulátor" },
};

const asNumber = (e: HassEntity | undefined) => (e && e.state !== "unavailable" && e.state !== "unknown" ? numOf(e.state) : undefined);

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const solarP = useEntity(str(c.solar_power_entity));
  const gridP = useEntity(str(c.grid_power_entity));
  const gridPc = useEntity(str(c.grid_power_consumption_entity));
  const gridPp = useEntity(str(c.grid_power_production_entity));
  const batP = useEntity(str(c.battery_power_entity));
  const batSoc = useEntity(str(c.battery_soc_entity));
  const solarE = useEntity(str(c.solar_energy_entity));
  const gridEc = useEntity(str(c.grid_energy_consumption_entity));
  const gridEp = useEntity(str(c.grid_energy_production_entity));
  const gridE = useEntity(str(c.grid_energy_entity));
  const homeE = useEntity(str(c.home_energy_entity));
  const homeP = useEntity(str(c.home_power_entity));

  const prodPositive = c.production_is_positive !== false;
  const powerIn: Inputs = {
    solar: asNumber(solarP),
    grid: str(c.grid_power_entity) ? netGrid(asNumber(gridP), prodPositive) : undefined,
    consumed: str(c.grid_power_consumption_entity) ? asNumber(gridPc) : undefined,
    produced: str(c.grid_power_production_entity) ? asNumber(gridPp) : undefined,
    battery: str(c.battery_power_entity) ? (asNumber(batP) !== undefined ? asNumber(batP)! * (c.charging_is_positive === false ? -1 : 1) : undefined) : undefined,
    soc: str(c.battery_soc_entity) ? asNumber(batSoc) : undefined,
  };
  const energyIn: Inputs = {
    solar: str(c.solar_energy_entity) ? asNumber(solarE) : undefined,
    grid: str(c.grid_energy_entity) ? netGrid(asNumber(gridE), prodPositive) : undefined,
    consumed: str(c.grid_energy_consumption_entity) ? asNumber(gridEc) : undefined,
    produced: str(c.grid_energy_production_entity) ? asNumber(gridEp) : undefined,
    home: str(c.home_energy_entity) ? (asNumber(homeE) !== undefined ? asNumber(homeE)! : undefined) : undefined,
  };
  const power = valuesOf(powerIn);
  const hasEnergy = !!str(c.solar_energy_entity) && ((!!str(c.grid_energy_consumption_entity) && !!str(c.grid_energy_production_entity)) || (!!str(c.grid_energy_entity) && !!str(c.home_energy_entity)));
  const energy = hasEnergy ? valuesOf(energyIn) : undefined;
  const rateC = numOf(c.energy_consumption_rate);
  const rateP = numOf(c.energy_production_rate) ?? rateC;
  const money = energy && rateC !== undefined && rateP !== undefined ? moneyOf(energy, rateC, rateP) : undefined;
  const views: View[] = ["power", ...(hasEnergy ? (["energy"] as View[]) : []), ...(hasEnergy && money ? (["money"] as View[]) : [])];
  const initial = (c.initial_view === "energy" || c.initial_view === "money") && views.includes(c.initial_view) ? c.initial_view : "power";
  const [view, setView] = useState<View>(initial);
  const [auto, setAuto] = useState(c.initial_auto_toggle_view === true);
  const period = Math.max(1, numOf(c.auto_toggle_view_period) ?? 10);
  useEffect(() => {
    if (!auto || views.length < 2) return;
    const id = setInterval(() => setView((v) => views[(views.indexOf(v) + 1) % views.length]!), period * 1000);
    return () => clearInterval(id);
  }, [auto, period, views.length]);

  if (!str(c.solar_power_entity) || !(str(c.grid_power_entity) || (str(c.grid_power_consumption_entity) && str(c.grid_power_production_entity)))) return <Text color="error">{t.noEntities}</Text>;
  const shown = views.includes(view) ? view : "power";
  const vals: Values | undefined = shown === "power" ? power : shown === "energy" ? energy : money;
  const decimals = shown === "power" ? numOf(c.power_decimals) ?? 0 : shown === "energy" ? numOf(c.energy_decimals) ?? 3 : numOf(c.money_decimals) ?? 2;
  const unit = shown === "power" ? str(solarP.attributes.unit_of_measurement) ?? "W" : shown === "energy" ? str(solarE.attributes.unit_of_measurement) ?? "kWh" : str(c.money_unit) ?? "€";
  const title = str(c[`title_${shown}`]) ?? str(c.title);

  // Colours and icons.
  const consuming = colourOf(c.consuming_color) ?? "#f4b400";
  const producing = colourOf(c.producing_color) ?? "#0da035";
  const arrowColour = colourOf(c.active_arrow_color) ?? "#fdd835";
  const colour = (positive: boolean) => (c.color_icons === false ? "secondary" : positive ? producing : consuming);
  const solarIcon = str(c.solar_icon) ?? str(solarP.attributes.icon) ?? "mdi:weather-sunny";
  const gridIcon = str(c.grid_icon) ?? str(gridP.attributes.icon) ?? "mdi:transmission-tower";
  const homeIcon = str(c.home_icon) ?? str(homeP.attributes.icon) ?? str(homeE.attributes.icon) ?? "mdi:home";
  const batteryIcon = str(c.battery_icon) ?? str(batP.attributes.icon) ?? "mdi:car-battery";

  const W = Math.floor(width);
  const cx = W / 2;
  const bat = shown === "power" && vals?.battery !== undefined && Math.abs(vals.battery) > 0;
  const H = bat ? 300 : 240;
  const solarPos = { x: cx, y: 52 };
  const homePos = { x: Math.round(W * 0.2), y: 170 };
  const gridPos = { x: Math.round(W * 0.8), y: 170 };
  const batPos = { x: cx, y: 262 };
  const ar = vals ? arrowsOf(vals) : undefined;
  const speed = (v: number) => (v > 0 ? 24 : 0);
  const line = (d: string, v: number, key: string) => (
    <Path key={key} d={d} viewBox={`0 0 ${W} ${H}`} width={W} height={H} stroke={(v > 0 ? arrowColour : "#94a3b8") as never} strokeWidth={3} lineCap="round" dash={[6, 6]} flowSpeed={speed(v)} opacity={v > 0 ? 1 : 0.35} />
  );
  const label = (x: number, y: number, v: number | undefined, key: string) =>
    v !== undefined && v > 0 ? <Text key={key} size={11} weight="semibold" monospacedDigit color="secondary" offsetX={x - 28} offsetY={y - 7} width={56} alignment="center">{fmt(v, decimals, language)}</Text> : null;
  const node = (pos: { x: number; y: number }, icon: string, color: string, value: number | undefined, name: string, key: string) => (
    <VStack key={key} spacing={2} align="center" width={96} height={78} offsetX={pos.x - 48} offsetY={pos.y - 30}>
      <Icon name={icon} size={36} color={color as never} />
      <Text size={16} weight="semibold" monospacedDigit lineLimit={1}>{value === undefined ? "–" : fmt(Math.abs(value), decimals, language)}</Text>
      <Text size={10} color="secondary">{name}</Text>
    </VStack>
  );
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  return (
    <VStack spacing={6} align="leading">
      <HStack spacing={8}>
        {title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
        <Spacer />
        {views.length > 1 ? (
          <Pressable onPress={() => setAuto(!auto)} accessibilityLabel={t.auto} padding={4}><Icon name="mdi:sync" size={20} color={auto ? "accent" : "secondary"} /></Pressable>
        ) : null}
      </HStack>
      {!vals ? <Text color="warning" style="subheadline">{t.unavailable}</Text> : (
        <ZStack align="topLeading" width={W} height={H}>
          {ar ? line(`M${solarPos.x - 18} ${solarPos.y + 38}L${homePos.x + 22} ${homePos.y - 34}`, ar.solarHome, "sh") : null}
          {ar ? line(`M${solarPos.x + 18} ${solarPos.y + 38}L${gridPos.x - 22} ${gridPos.y - 34}`, ar.solarGrid, "sg") : null}
          {ar ? line(`M${gridPos.x - 48} ${gridPos.y + 4}L${homePos.x + 48} ${homePos.y + 4}`, ar.gridHome, "gh") : null}
          {bat && ar ? line(`M${solarPos.x} ${solarPos.y + 40}L${batPos.x} ${batPos.y - 34}`, ar.solarBattery, "sb") : null}
          {bat && ar ? line(`M${batPos.x - 30} ${batPos.y - 12}L${homePos.x + 20} ${homePos.y + 40}`, ar.batteryHome, "bh") : null}
          {ar ? label(mid(solarPos, homePos).x - 34, mid(solarPos, homePos).y, ar.solarHome, "lsh") : null}
          {ar ? label(mid(solarPos, gridPos).x + 34, mid(solarPos, gridPos).y, ar.solarGrid, "lsg") : null}
          {ar ? label(mid(homePos, gridPos).x, homePos.y - 12, ar.gridHome, "lgh") : null}
          {node(solarPos, solarIcon, colour(vals.solar > 0), vals.solar, t.solar, "solar")}
          {node(homePos, homeIcon, colour(false), vals.home, t.home, "home")}
          {node(gridPos, gridIcon, colour(c.invert_grid_colors === true ? vals.grid >= 0 : vals.grid < 0), vals.grid, t.grid, "grid")}
          {bat && vals.battery !== undefined ? node(batPos, batteryIcon, colour(vals.battery < 0), vals.battery, vals.soc !== undefined ? `${t.battery} ${Math.round(vals.soc)} %` : t.battery, "battery") : null}
          <Pressable onPress={() => { const i = views.indexOf(shown); setView(views[(i + 1) % views.length]!); }} accessibilityLabel={t.switchView} disabled={views.length < 2} offsetX={cx - 40} offsetY={Math.round(homePos.y - 40)} width={80} height={52}>
            <VStack spacing={0} align="center" width={80}>
              <Text size={16} weight="semibold" color="accent">{unit}</Text>
              <Text size={10} color="secondary">{t.view[shown]}</Text>
            </VStack>
          </Pressable>
        </ZStack>
      )}
    </VStack>
  );
}
