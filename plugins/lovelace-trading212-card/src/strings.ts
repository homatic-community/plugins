export interface Strings {
  portfolio: string; allTime: string; today: string; invested: string; cash: string; dividends: string; total: string; pnl: string; ret: string;
  todayPnl: string; todayPct: string; top: string; bottom: string; positions: string; pies: string; quantity: string; avg: string; price: string;
  daily: string; goal: string; progress: string; reinvested: string; none: string; needPrefix: string; weighted: string;
}
const en: Strings = {
  portfolio: "Portfolio value", allTime: "all time", today: "Today", invested: "Invested", cash: "Cash", dividends: "Dividends", total: "Total value",
  pnl: "Unrealised P&L", ret: "Return", todayPnl: "Today's P&L", todayPct: "Today %", top: "Top mover", bottom: "Bottom mover", positions: "Positions", pies: "Pies",
  quantity: "Quantity", avg: "Avg price", price: "Price", daily: "Today", goal: "Goal", progress: "Progress", reinvested: "Reinvested",
  none: "No positions found", needPrefix: "Add prefix: sensor.trading212_ (or a positions list) to the card config to list positions and pies.",
  weighted: "Weighted by value, coloured by P&L",
};
const hu: Strings = {
  portfolio: "Portfólió értéke", allTime: "összesen", today: "Ma", invested: "Befektetett", cash: "Készpénz", dividends: "Osztalék", total: "Teljes érték",
  pnl: "Nem realizált eredmény", ret: "Hozam", todayPnl: "Mai eredmény", todayPct: "Mai %", top: "Legjobb", bottom: "Leggyengébb", positions: "Pozíciók", pies: "Pie-ok",
  quantity: "Mennyiség", avg: "Átlagár", price: "Árfolyam", daily: "Ma", goal: "Cél", progress: "Haladás", reinvested: "Újrabefektetve",
  none: "Nincs pozíció", needPrefix: "A pozíciók és pie-ok listázásához add meg a prefix: sensor.trading212_ (vagy positions) beállítást.",
  weighted: "Érték szerint súlyozva, eredmény szerint színezve",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
