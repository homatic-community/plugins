# Trading212 Card

> **Rewritten from scratch.** This plugin is a new implementation for the Homatic app, written from the original
> cards' documentation and configuration format. It contains no code from [lovelace-trading212-card](https://github.com/Smart-Home-Assistant-UK/lovelace-trading212-card) (MIT). Credits and the
> original licence: [LICENSE-ORIGINAL](LICENSE-ORIGINAL).

A native port of the six cards of [lovelace-trading212-card](https://github.com/Smart-Home-Assistant-UK/lovelace-trading212-card)
for the [trading212 integration](https://github.com/Smart-Home-Assistant-UK/homeassistant-trading212). Read-only.

| Card | Shows |
| --- | --- |
| `custom:investment-health-card` | Portfolio value, all-time P&L, a 7-day trend, today's change, top and bottom movers, invested / cash / dividends |
| `custom:investment-overview-card` | The account's figures as a grid, and the movers |
| `custom:investment-positions-card` | Positions by value with P&L; tap one for quantity, prices and today |
| `custom:investment-pies-card` | Pies with progress to their goal; tap for invested, cash, dividends |
| `custom:investment-portfolio-card` | Overview, positions and pies together |
| `custom:investment-allocation-card` | A treemap of positions (or pies) weighted by value, coloured by P&L |

```yaml
type: custom:investment-positions-card
prefix: sensor.trading212_     # needed to list positions and pies (see Permissions); must end with _
max_height: 400px
# portfolio card
show_overview: true
show_positions: true
show_pies: true
# allocation card
mode: positions                # or pies
pie: thematic                  # positions of one pie
treemap_height: 420
label: ticker                  # or name
# instead of discovery
positions:
  - { name: Tesla, value: sensor.trading212_tsla_value, pnl: sensor.trading212_tsla_pnl, pnl_percent: sensor.trading212_tsla_pnl_percent }
pies:
  - { name: Thematic, value: sensor.trading212_thematic_value, progress: sensor.trading212_thematic_progress }
```

## Permissions

- **The account sensors** `sensor.trading212_total_value`, `…_invested`, `…_unrealized_pnl`, `…_result_percent`,
  `…_daily_gain_loss(_percent)`, `…_cash_available`, `…_total_dividends`, `…_top_daily_mover`, `…_bottom_daily_mover`,
  so the health and overview cards work with no config.
- **Sensors starting with `prefix`**, to find positions and pies. The original discovers them with the default
  prefix; the app only grants a prefix the card config names, so write `prefix: sensor.trading212_` on the
  positions, pies, portfolio and allocation cards (or list them).
- **Entities from the card config**: `currency_sensor` and the ids in `positions` / `pies`.
- **History** of the total value, for the 7-day trend.
