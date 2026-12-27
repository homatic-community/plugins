const P = "sensor.trading212_";
const gbp = (v: number, name?: string) => ({ state: String(v), attributes: { unit_of_measurement: "GBP", ...(name ? { friendly_name: name } : {}) } });
const pc = (v: number) => ({ state: String(v), attributes: { unit_of_measurement: "%" } });
export const account = () => ({
  [`${P}total_value`]: gbp(24863.12), [`${P}invested`]: gbp(21000), [`${P}unrealized_pnl`]: gbp(3863.12), [`${P}result_percent`]: pc(18.4),
  [`${P}daily_gain_loss`]: gbp(-142.5), [`${P}daily_gain_loss_percent`]: pc(-0.57), [`${P}cash_available`]: gbp(512.3), [`${P}total_dividends`]: gbp(284.9),
  [`${P}top_daily_mover`]: { state: "NVDA", attributes: { change_value: 54.2, change_pct: 3.12 } },
  [`${P}bottom_daily_mover`]: { state: "TSLA", attributes: { change_value: -88.1, change_pct: -4.05 } },
});
const pos = (slug: string, name: string, value: number, pnl: number, pnlPct: number, qty: number) => ({
  [`${P}${slug}_value`]: gbp(value, `${name} Value`), [`${P}${slug}_pnl`]: gbp(pnl), [`${P}${slug}_pnl_percent`]: pc(pnlPct),
  [`${P}${slug}_quantity`]: { state: String(qty), attributes: {} }, [`${P}${slug}_avg_price`]: gbp(value / qty / (1 + pnlPct / 100)), [`${P}${slug}_current_price`]: gbp(value / qty),
  [`${P}${slug}_daily_gain_loss`]: gbp(pnl / 20), [`${P}${slug}_daily_gain_loss_percent`]: pc(pnlPct / 20),
});
export const portfolio = () => ({
  ...account(),
  ...pos("nvda", "NVIDIA", 8200, 3100, 60.8, 70), ...pos("vusa", "Vanguard S&P 500", 7400, 900, 13.8, 85), ...pos("tsla", "Tesla", 2100, -650, -23.6, 9),
  ...pos("asts", "AST SpaceMobile", 900, 310, 52.5, 30), ...pos("ba", "Boeing", 1300, -40, -3, 7),
  [`${P}thematic_value`]: gbp(5200, "Thematic Value"), [`${P}thematic_invested`]: gbp(4500), [`${P}thematic_pnl_percent`]: pc(15.6), [`${P}thematic_progress`]: pc(52), [`${P}thematic_goal`]: gbp(10000),
  [`${P}thematic_value`]: { state: "5200", attributes: { unit_of_measurement: "GBP", friendly_name: "Thematic Value", tickers: ["NVDA", "ASTS"] } },
});
