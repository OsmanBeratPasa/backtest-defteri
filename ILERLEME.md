# İlerleme — Replay Ekranı

Plan: HeyyoOS vault `🏰 300-Projects/backtest-defteri/Replay Plan.md`

**Devam etmek için:** Alfred bu dosyayı ve `git status` / `git log --oneline` çıktısını
okur, "Sıradaki" satırındaki aşamadan devam eder. `git status` temiz değilse yarım
kalan aşama oradadır: ya tamamlanır ya `git checkout -- .` ile son sağlam hâle dönülür.

## Durum

| # | Aşama | Durum |
| --- | --- | --- |
| A0 | Git + ILERLEME.md | ✅ |
| A1 | Veri betiği | ✅ |
| A2 | ortak.js ayrımı | ⏳ |
| A3 | Replay grafiği | ⏳ |
| A4 | VWAP | ⏳ |
| A5 | Çizim altyapısı + yatay çizgi | ⏳ |
| A6 | Dikdörtgen | ⏳ |
| A7 | Fibonacci | ⏳ |
| A8 | Long/Short pozisyon = işlem | ⏳ |
| A9 | Deftere yazma + README + vault notu | ⏳ |

**Sıradaki:** A2

## Notlar

- A1: veri `data-api.binance.vision`'dan. 12 dosya, boşluk 0, toplam ~11 MB. Format:
  `window.VERI["BTCUSDT_4h"] = [[zaman_sn, açılış, yüksek, düşük, kapanış, hacim], …]`.
  `veri/` git dışında; yeniden üretmek için `python veri_hazirla.py`.
