import { useRef } from "react";
import { ChildCard, HStack, Icon, Text, VStack, useConfig, useEntities, useLayout, useLocale, useNow, type HassEntity } from "@homatic/sdk";
import { evalVariables, isObj, newCtx, templateTree, type Ctx, type Obj } from "./template.ts";

const freeze = <T,>(v: T): T => {
  if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); for (const x of Object.values(v as object)) freeze(x); }
  return v;
};
const copy = (e: HassEntity) => freeze(structuredClone({ entity_id: e.entity_id, state: e.state, attributes: e.attributes, last_changed: e.last_changed, last_updated: e.last_updated }));

const unitOf = (s: { attributes?: Obj } | undefined) => (typeof s?.attributes?.unit_of_measurement === "string" ? s.attributes.unit_of_measurement : "");
/** hass helpers templates use: formatted states and attributes (numbers in the app's language). */
function hassOf(states: Record<string, unknown>, language: string) {
  const num = (v: unknown) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) ? new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(Number(v)) : String(v ?? ""));
  return freeze({
    states, language, locale: { language }, user: { name: "", is_admin: false },
    formatEntityState: (s: { state?: unknown; attributes?: Obj } | undefined, state?: unknown) => {
      const v = state ?? s?.state;
      const u = unitOf(s);
      return v === undefined ? "" : `${num(v)}${u ? (u === "%" ? "%" : ` ${u}`) : ""}`;
    },
    formatEntityAttributeValue: (s: { attributes?: Obj } | undefined, attr: string, value?: unknown) => num(value ?? s?.attributes?.[attr]),
    formatEntityAttributeName: (_s: unknown, attr: string) => String(attr ?? "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
    callWS: () => { throw new Error("hass.callWS is not available in the app"); },
    callService: () => { throw new Error("hass.callService is not available in templates"); },
  });
}

export default function ConfigTemplateCard() {
  const c = useConfig<Obj>();
  const all = useEntities();
  const { language } = useLocale();
  const layout = useLayout();
  const now = useNow(60_000);
  const staticRef = useRef<{ key: string; scope: Record<string, unknown> } | undefined>(undefined);
  const mode = isObj(c.card) ? "card" : isObj(c.row) ? "row" : isObj(c.element) ? "element" : undefined;
  if (!mode) {
    return <HStack spacing={8}><Icon name="mdi:code-braces" color="warning" /><Text color="secondary" lineLimit={3}>Set `card` (or `row`) to the card config to template.</Text></HStack>;
  }
  if (mode === "element") {
    return <HStack spacing={8}><Icon name="mdi:image-filter-center-focus" color="warning" /><Text color="secondary" lineLimit={3}>Picture-elements elements and badges (`element`) aren't supported in the app yet; use `card` or `row`.</Text></HStack>;
  }
  const states: Record<string, unknown> = {};
  for (const e of all) states[e.entity_id] = copy(e);
  freeze(states);
  const env = {
    hass: hassOf(states, language || "en"), states, user: freeze({ name: "", is_admin: false }), config: freeze(structuredClone(c)),
    window: freeze({ innerWidth: layout.viewportWidth, innerHeight: layout.viewportHeight }),
  };
  const budget = { steps: 400_000 };
  const ctx: Ctx = newCtx(env, budget, () => now);
  // Static variables: once per config (the original evaluates them when the card loads or its config changes).
  const key = JSON.stringify([c.staticVariables ?? null]);
  if (c.staticVariables !== undefined) {
    if (staticRef.current?.key !== key) {
      const sc: Ctx = { ...ctx, scope: {} };
      evalVariables(c.staticVariables, sc, "svars");
      staticRef.current = { key, scope: sc.scope };
    }
    Object.assign(ctx.scope, staticRef.current.scope);
  } else ctx.scope.svars = [];
  const statics = { ...ctx.scope };
  evalVariables(c.variables, ctx, "vars");
  // A regular variable wins over a static one with the same name.
  for (const [k, v] of Object.entries(statics)) if (!(k in ctx.scope)) ctx.scope[k] = v;
  const target = c[mode] as Obj;
  const { overrides } = templateTree(target, ctx);
  return (
    <VStack spacing={0} align="leading" fillWidth>
      <ChildCard configPath={mode} as={mode === "row" ? "row" : undefined} overrides={overrides} />
    </VStack>
  );
}
