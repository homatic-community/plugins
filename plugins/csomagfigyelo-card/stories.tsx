// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { env, parcels } from "./test/fixtures.ts";

const hu = { language: "hu", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { type: "custom:csomagfigyelo-card", ...config }, entities: entities as never, locale: hu, ...extra });

export default defineStories([
  s("Ma érkező, átvehető, úton", { title: "Csomagjaim" }, env()),
  s("Feladottakkal együtt", { sent: true }, env()),
  s("Csak egy postafiók, téma színek", { mailboxes: ["par@pelda.hu"], design: "tema" }, env()),
  { name: "Feladott csomagok kártya", config: { type: "custom:csomagfigyelo-feladott-card" }, entities: env() as never, locale: hu },
  s("Nincs csomag", {}, env([parcels()[4]!])),
  s("English", {}, env(), { locale: { language: "en", uses24h: true } }),
  s("Nincs integráció", {}, {}),
]);
