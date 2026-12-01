# Backtest Defteri

**English** · [Türkçe](README.tr.md)

A small, offline web app for manual backtesting. Replay past price data candle by candle, place
Long/Short trades on the chart, and every closed trade is logged with its R and cost calculated for you.

> **Not investment advice.** A personal backtesting and learning tool. Past results do not guarantee future ones.

## Pages

- **Replay** (`replay.html`): bar replay from any past date, drawing tools (horizontal line, polyline, box,
  Fibonacci, anchored VWAP, volume profile), indicators (VWAP, Rolling VWAP, visible-range volume profile, Market Profile / TPO),
  pending orders with worst-case fill rules, multi-chart layout on one replay clock, live mode via Binance.
- **Ledger** (`index.html`): trades, filters, stats (net R, win rate, expectancy, profit factor, drawdown),
  strategy comparison, equity curve, CSV export, JSON backup.
- **Journal** (`gunluk.html`): log for real and demo trades with plan, emotions, mistakes, screenshots and
  weekly review.

## Quick start

1. Download price data (needs Python):
   ```powershell
   python veri_hazirla.py
   ```
2. Open `index.html` in Chrome or Edge. No install, no internet needed (the chart library is in `vendor/`).

Data is stored in the browser, so always use the same browser and download backups regularly.

## Tests

Node 22+ and Chrome or Edge:

```powershell
node test/kos.js
```

## Docs

The UI is in Turkish. Full guide (shortcuts, fill rules, every tool): [KILAVUZ.md](KILAVUZ.md).
Structure and rules: [GELISTIRME.md](GELISTIRME.md). Progress log: [ILERLEME.md](ILERLEME.md).

## License

MIT ([LICENSE](LICENSE)). Candle data comes from Binance's public endpoints and is not in the repo.
`vendor/lightweight-charts.js` is [TradingView](https://www.tradingview.com/) Lightweight Charts™, Apache 2.0
(`vendor/LIGHTWEIGHT-CHARTS-LICENSE`, `vendor/LIGHTWEIGHT-CHARTS-NOTICE`).
