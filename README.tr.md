# Backtest Defteri

[English](README.md) · **Türkçe**

Elle backtest için küçük, çevrimdışı bir web uygulaması. Geçmiş fiyat verisinde mum mum ilerlersin,
grafikte Long/Short işlem açarsın; kapanan her işlem R'si ve maliyeti hesaplanmış olarak deftere yazılır.

> **Yatırım tavsiyesi değildir.** Kişisel backtest ve öğrenme aracıdır. Geçmiş sonuçlar geleceği garanti etmez.

## Sayfalar

- **Replay** (`replay.html`): istediğin tarihten bar replay, çizim araçları (yatay çizgi, polyline, kutu,
  Fibonacci, çapalı VWAP, hacim profili), göstergeler (VWAP, Rolling VWAP, görünen aralık hacim profili, Market Profile / TPO),
  kötü senaryo kurallarıyla dolan bekleyen emirler, tek replay saatinde çoklu grafik, Binance ile canlı mod.
- **Defter** (`index.html`): işlemler, süzgeç, istatistik (net R, kazanma oranı, beklenti, profit factor,
  düşüş), strateji karşılaştırma, sermaye eğrisi, CSV ve JSON yedek.
- **Günlük** (`gunluk.html`): gerçek ve demo işlemlerin günlüğü; plan, duygu, hata, ekran görüntüsü,
  haftalık değerlendirme.

## Hızlı başlangıç

1. Fiyat verisini indir (Python gerekir):
   ```powershell
   python veri_hazirla.py
   ```
2. `index.html`'i Chrome ya da Edge'de aç. Kurulum ve internet gerekmez (grafik kütüphanesi `vendor/`'da).

Veri tarayıcıda durur: hep aynı tarayıcıyı kullan, düzenli yedek indir.

## Testler

Node 22+ ve Chrome ya da Edge:

```powershell
node test/kos.js
```

## Belgeler

Ayrıntılı kılavuz (kısayollar, dolum kuralları, her araç): [KILAVUZ.md](KILAVUZ.md).
Yapı ve kurallar: [GELISTIRME.md](GELISTIRME.md). Tur kaydı: [ILERLEME.md](ILERLEME.md).

## Lisans

MIT ([LICENSE](LICENSE)). Mum verisi Binance'in herkese açık uçlarından gelir, depoda yoktur.
`vendor/lightweight-charts.js`, [TradingView](https://www.tradingview.com/) Lightweight Charts™, Apache 2.0
(`vendor/LIGHTWEIGHT-CHARTS-LICENSE`, `vendor/LIGHTWEIGHT-CHARTS-NOTICE`).
