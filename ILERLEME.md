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
| A2 | ortak.js ayrımı | ✅ |
| A3 | Replay grafiği | ✅ |
| A4 | VWAP | ✅ |
| A5 | Çizim altyapısı + yatay çizgi | ⏳ |
| A6 | Dikdörtgen | ⏳ |
| A7 | Fibonacci | ⏳ |
| A8 | Long/Short pozisyon = işlem | ⏳ |
| A9 | Deftere yazma + README + vault notu | ⏳ |

**Sıradaki:** A5

## Notlar

- A1: veri `data-api.binance.vision`'dan. 12 dosya, boşluk 0, toplam ~11 MB. Format:
  `window.VERI["BTCUSDT_4h"] = [[zaman_sn, açılış, yüksek, düşük, kapanış, hacim], …]`.
  `veri/` git dışında; yeniden üretmek için `python veri_hazirla.py`.
- A3: saatler UTC. Zaman dilimi değişince "replay saati" (son açık mumun kapanışı) korunur,
  yeni dilimde yalnızca o andan önce kapanmış mumlar açılır (sızıntı testi geçti).
  Mantıksal indeks = dizi indeksi (veri hep 0'dan setData ediliyor) — çizimler buna dayanacak.
  Yeni mumda `yay("mum")`, grafik yeniden kurulunca `yay("kurulum")` çağrılıyor;
  A4–A8 kendilerini `dinleyiciler.mum/kurulum` dizilerine ekleyecek.
  Test: headless Edge, `--user-data-dir` scratchpad'e verilerek (gerçek profile dokunmadan).
- A4: VWAP tipik fiyat (y+d+k)/3, dönem Gün/Hafta(pazartesi)/Ay UTC; 1D varsayılanı Ay.
  Çapa seçimi zaman dilimi başına `backtest-replay-ayar` anahtarında. Dönem başındaki
  nokta saydam renkli → dönemler arası çizgi kopuk. Artımlı hesap = baştan hesap (test).
