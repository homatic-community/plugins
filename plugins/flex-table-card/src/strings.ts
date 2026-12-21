// UI strings: English (the fallback) and Hungarian.
export interface Strings { noColumns: string; noColumnsHint: string; noData: string; search: string; denied: string; actionUnsupported: string; showing(n: number, m: number): string }
const en: Strings = { noColumns: "No columns configured", noColumnsHint: "Add `columns` with a `data` selector each.", noData: "No data", search: "Search", denied: "Nothing readable matches the entity filter", actionUnsupported: "`action` data sources aren't supported", showing: (n, m) => `${n} of ${m} rows` };
const hu: Strings = { noColumns: "Nincs oszlop beállítva", noColumnsHint: "Adj meg `columns` elemeket `data` kijelölővel.", noData: "Nincs adat", search: "Keresés", denied: "Egy olvasható entitás sem felel meg a szűrőnek", actionUnsupported: "Az `action` adatforrás nem támogatott", showing: (n, m) => `${n} / ${m} sor` };
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
