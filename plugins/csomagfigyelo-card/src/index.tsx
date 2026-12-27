import type { ReactNode } from "react";
import { HStack, Icon, Pressable, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntity, useLayout, useLocale } from "@homatic/sdk";
import { strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
type Parcel = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const DONE = new Set(["kezbesitve", "atvette"]);
const COURIERS: Record<string, string> = { foxpost: "#d4202d", gls: "#061ab1", mpl: "#e30613", posta: "#e30613", dpd: "#dc0032", packeta: "#ba1b02", expressone: "#e2001a", express_one: "#e2001a", sameday: "#1b3e8e", dhl: "#d40511", ups: "#351c15", fedex: "#4d148c", alza: "#00a9e0", emag: "#005eb8" };
const STATUS_ICON: Record<string, string> = { ma_erkezik: "mdi:truck-delivery", atveheto: "mdi:locker", uton: "mdi:truck-fast-outline", bejelentve: "mdi:email-fast-outline", feladando: "mdi:package-variant-closed", feladva: "mdi:package-up", atvetelre_var: "mdi:locker-multiple", kezbesitve: "mdi:check-circle", atvette: "mdi:check-circle" };
const ORDER = ["ma_erkezik", "atveheto", "uton", "bejelentve"];
const SENT_ORDER = ["feladando", "atvetelre_var", "feladva", "uton", "atvette"];
const hm = (s: unknown) => { const m = /(\d{1,2}):(\d{2})/.exec(String(s ?? "")); return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; };

export default function CsomagfigyeloCard() {
  const cfg = useConfig<Cfg>();
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const out = String(cfg.type ?? "").includes("feladott");
  // The integration's sensors keep the parcel list in `csomagok` (entity ids from a Hungarian or English install).
  const own = useEntity(str(cfg.entity));
  const huAll = useEntity(out ? "sensor.csomagfigyelo_feladott_csomagok" : "sensor.csomagfigyelo_csomagok");
  const enAll = useEntity(out ? "sensor.csomagfigyelo_sent_parcels" : "sensor.csomagfigyelo_parcels");
  const huSent = useEntity(!out && cfg.sent === true ? "sensor.csomagfigyelo_feladott_csomagok" : undefined);
  const enSent = useEntity(!out && cfg.sent === true ? "sensor.csomagfigyelo_sent_parcels" : undefined);
  const pick = (...es: typeof own[]) => es.find((e) => Array.isArray(e.attributes.csomagok));
  const main = pick(own, huAll, enAll);
  const sentE = pick(huSent, enSent);
  const mailboxes = (Array.isArray(cfg.mailboxes) ? cfg.mailboxes : []).map(String);
  const max = Math.max(1, Math.min(50, Number(cfg.max) || 10));
  const colorful = cfg.design !== "tema";
  const title = str(cfg.title) ?? (out ? s.sentTitle : s.title);
  const filter = (list: unknown): Parcel[] => (Array.isArray(list) ? list : []).filter((p): p is Parcel => !!p && typeof p === "object")
    .filter((p) => !mailboxes.length || (Array.isArray(p.postafiokok) && p.postafiokok.some((m) => mailboxes.includes(String(m)))));
  const parcels = filter(main?.attributes.csomagok);
  const sent = filter(sentE?.attributes.csomagok);
  const active = parcels.filter((p) => !DONE.has(String(p.allapot)));

  if (!main) return <VStack spacing={6} align="leading" fillWidth><Text style="headline">{title}</Text><Text style="caption" color="secondary">{s.missing}</Text></VStack>;
  if (cfg.hide_empty === true && active.length === 0 && sent.filter((p) => !DONE.has(String(p.allapot))).length === 0) return null;

  const more = () => void run({ action: "more-info" }, main.entity_id).catch(() => {});
  const row = (p: Parcel, i: number) => {
    const st = String(p.allapot ?? "");
    const courier = String(p.futar ?? p.futar_kod ?? "");
    const c = colorful ? COURIERS[String(p.futar_kod ?? "").toLowerCase()] ?? "#64748b" : "accent";
    const late = p.kesik === true;
    const what = str(p.targy) ?? str(p.cimzett) ?? str(p.felado);
    const detail = [
      st === "ma_erkezik" && str(p.idoablak) ? `${late ? s.late : ""}${String(p.idoablak)}` : undefined,
      str(p.hely), str(p.cim),
      str(p.hatarido) ? s.until(String(p.hatarido)) : undefined,
      str(p.varhato) ? s.expected(String(p.varhato)) : undefined,
      Number(p.utanvet) > 0 ? s.cod(Number(p.utanvet)) : undefined,
    ].filter(Boolean).join(" · ");
    return (
      <Pressable key={`${String(p.id)}${i}`} fillWidth onPress={more} opacity={DONE.has(st) ? 0.5 : 1}>
        <HStack spacing={10} align="top" fillWidth>
          <Icon name={STATUS_ICON[st] ?? "mdi:package-variant"} size={20} color={c} padding={6} background={c} backgroundOpacity={0.14} cornerRadius={10} />
          <VStack spacing={2} align="leading" fillWidth>
            <HStack spacing={6} align="center" fillWidth>
              <Text style="subheadline" weight="semibold" lineLimit={1}>{what ? `${courier} · ${what}` : courier}</Text>
              <Spacer />
              <Text size={11} weight="medium" color={late ? "error" : st === "atveheto" || st === "ma_erkezik" ? "success" : "secondary"} lineLimit={1}>{String(p.allapot_szoveg ?? st)}</Text>
            </HStack>
            {detail ? <Text style="caption" color="secondary" lineLimit={2}>{detail}</Text> : null}
            <Text size={10} color="secondary" monospacedDigit lineLimit={1}>{String(p.id ?? "")}</Text>
          </VStack>
        </HStack>
      </Pressable>
    );
  };
  const sortBy = (order: string[]) => (a: Parcel, b: Parcel) => (order.indexOf(String(a.allapot)) + 1 || 99) - (order.indexOf(String(b.allapot)) + 1 || 99);

  // Today's time windows on an 8–20 h line.
  let timeline: ReactNode = null;
  const today = active.filter((p) => p.allapot === "ma_erkezik" && (hm(p.tol) !== undefined || hm(p.ig) !== undefined));
  if (!out && cfg.timeline !== false && today.length) {
    const W = width;
    const from = 8 * 60, to = 20 * 60;
    const x = (m: number) => Math.max(0, Math.min(W, ((m - from) / (to - from)) * W));
    timeline = (
      <VStack spacing={2} fillWidth>
        <ZStack align="leading" width={W} height={14 * today.length + 6} background="secondary" backgroundOpacity={0.08} cornerRadius={6}>
          {today.map((p, i) => {
            const a = hm(p.tol) ?? (hm(p.ig)! - 30), b = hm(p.ig) ?? a + 60;
            const c = colorful ? COURIERS[String(p.futar_kod ?? "").toLowerCase()] ?? "#64748b" : "accent";
            const w = Math.max(8, x(b) - x(a));
            return <VStack key={i} width={w} height={10} background={c} backgroundOpacity={0.85} cornerRadius={5} offsetX={x(a) + w / 2 - W / 2 + W / 2 - w / 2} offsetY={i * 14 + 3 - (14 * today.length + 6) / 2 + 5} />;
          })}
        </ZStack>
        <HStack fillWidth>{[8, 11, 14, 17, 20].map((h, i) => <VStack key={h} fillWidth align={i === 0 ? "leading" : i === 4 ? "trailing" : "center"}><Text size={9} color="secondary">{`${h}:00`}</Text></VStack>)}</HStack>
      </VStack>
    );
  }

  const list = (out ? parcels.sort(sortBy(SENT_ORDER)) : active.sort(sortBy(ORDER))).slice(0, max);
  const sentList = sent.sort(sortBy(SENT_ORDER)).slice(0, max);
  return (
    <VStack spacing={10} fillWidth>
      <HStack spacing={8} align="center" fillWidth>
        <Text style="headline" lineLimit={1}>{title}</Text>
        <Spacer />
        <Text style="caption" color="secondary">{s.count(out ? parcels.filter((p) => !DONE.has(String(p.allapot))).length : active.length)}</Text>
      </HStack>
      {timeline}
      {list.length ? <VStack spacing={10} fillWidth>{list.map(row)}</VStack> : <HStack spacing={8} fillWidth><Icon name="mdi:package-variant" size={20} color="secondary" /><Text color="secondary">{s.empty}</Text></HStack>}
      {sentList.length ? (
        <VStack spacing={10} fillWidth>
          <Text style="caption" weight="semibold" color="secondary">{s.sentTitle}</Text>
          {sentList.map(row)}
        </VStack>
      ) : null}
    </VStack>
  );
}
