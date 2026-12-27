import { HStack, Icon, Pressable, Spacer, Text, VStack, entityIcon, useAction, useEntity, type HassEntity } from "@homatic/sdk";

export type Cfg = Record<string, unknown>;
export const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
export const ok = (e: HassEntity) => !["unavailable", "unknown", ""].includes(String(e.state ?? ""));

/** Watts from a power entity in W / kW / VA / kVA. */
export function watts(e: HassEntity): number | undefined {
  const n = num(e.state);
  if (n === undefined) return undefined;
  return /^k/i.test(String(e.attributes.unit_of_measurement ?? "")) ? n * 1000 : n;
}
/** kWh from an energy entity in Wh / kWh / MWh. */
export function kwh(e: HassEntity): number | undefined {
  const n = num(e.state);
  if (n === undefined) return undefined;
  const u = String(e.attributes.unit_of_measurement ?? "kWh");
  return u === "Wh" ? n / 1000 : u === "MWh" ? n * 1000 : n;
}

export function locale(language: string) { return language.toLowerCase().startsWith("hu") ? "hu-HU" : "en-US"; }
export function fmtPower(w: number, language: string, unit = "W"): string {
  const l = locale(language);
  return Math.abs(w) >= 1000 ? `${(w / 1000).toLocaleString(l, { maximumFractionDigits: 2 })} k${unit}` : `${Math.round(w).toLocaleString(l)} ${unit}`;
}
export function fmtNum(n: number, language: string, digits = 1): string {
  return n.toLocaleString(locale(language), { maximumFractionDigits: digits, minimumFractionDigits: Number.isInteger(n) ? 0 : Math.min(digits, 1) });
}
/** A cost entity as it reads: a number with its unit, or text with its currency. */
export function fmtCost(e: HassEntity, language: string): string {
  const n = num(e.state);
  const u = String(e.attributes.unit_of_measurement ?? "");
  return n === undefined ? String(e.state) : `${n.toLocaleString(locale(language), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${u ? ` ${u}` : ""}`;
}

export interface Tile { key: string; icon: string; label: string; value: string; color?: string; entity?: string }

/** Value tiles on two columns, like the original cards. */
export function Tiles({ tiles, sort }: { tiles: Tile[]; sort?: unknown }) {
  const run = useAction();
  const order = arr(sort).map((x) => String(x).toLowerCase());
  const sorted = order.length ? [...tiles].sort((a, b) => {
    const ia = order.findIndex((o) => o === a.key || o === a.label.toLowerCase() || o === a.entity);
    const ib = order.findIndex((o) => o === b.key || o === b.label.toLowerCase() || o === b.entity);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  }) : tiles;
  const rows: Tile[][] = [];
  for (let i = 0; i < sorted.length; i += 2) rows.push(sorted.slice(i, i + 2));
  if (!rows.length) return null;
  return (
    <VStack spacing={8} fillWidth>
      {rows.map((r, i) => (
        <HStack key={i} spacing={8} align="top" fillWidth>
          {r.map((t) => (
            <Pressable key={t.key} fillWidth onPress={t.entity ? () => void run({ action: "more-info" }, t.entity).catch(() => {}) : undefined} padding={10} background="secondary" backgroundOpacity={0.08} cornerRadius={12}>
              <HStack spacing={8} align="center" fillWidth>
                <Icon name={t.icon} size={18} color={t.color ?? "secondary"} />
                <VStack spacing={1} align="leading" fillWidth>
                  <Text size={15} weight="semibold" color={t.color ?? "primary"} lineLimit={1}>{t.value}</Text>
                  <Text size={11} color="secondary" lineLimit={1}>{t.label}</Text>
                </VStack>
              </HStack>
            </Pressable>
          ))}
          {r.length === 1 ? <VStack fillWidth /> : null}
        </HStack>
      ))}
    </VStack>
  );
}

export function Header({ name, state, color }: { name: string; state?: string; color?: string }) {
  return (
    <HStack spacing={8} align="center" fillWidth>
      <Text style="headline" lineLimit={1}>{name}</Text>
      <Spacer />
      {state ? <HStack spacing={5} align="center"><Icon name="mdi:circle" size={8} color={color ?? "secondary"} /><Text style="caption" weight="medium" color={color ?? "secondary"} lineLimit={1}>{state}</Text></HStack> : null}
    </HStack>
  );
}

/** `extra_tiles`: `{ entity, name, icon }` or ids, after the card's own tiles. */
export function extraTiles(defs: Cfg[], es: HassEntity[], language: string): Tile[] {
  return defs.map((d, i) => {
    const e = es[i]!;
    const n = num(e.state);
    const u = String(e.attributes.unit_of_measurement ?? "");
    return { key: String(d.entity), entity: String(d.entity), icon: str(d.icon) ?? entityIcon(e), label: str(d.name) ?? str(e.attributes.friendly_name) ?? String(d.entity), value: !ok(e) ? "—" : n !== undefined ? `${fmtNum(n, language)}${u ? ` ${u}` : ""}` : String(e.state) };
  });
}

/** A fixed number of entities, so hooks keep their order whatever the config holds. */
export function useMany(ids: (string | undefined)[], n: number): HassEntity[] {
  return Array.from({ length: n }, (_, i) => ids[i]).map((id) => useEntity(id)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed length
}

/** `price_per_kwh`: a number or a tariff entity's state. */
export function priceOf(cfg: Cfg, priceE: HassEntity): number | undefined {
  return typeof cfg.price_per_kwh === "number" ? cfg.price_per_kwh : num(priceE.state);
}
