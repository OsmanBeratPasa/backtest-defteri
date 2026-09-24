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
| A5 | Çizim altyapısı + yatay çizgi | ✅ |
| A6 | Dikdörtgen | ✅ |
| A7 | Fibonacci | ✅ |
| A8 | Long/Short pozisyon = işlem | ✅ |
| A9 | Deftere yazma + README + vault notu | ✅ |

**Sıradaki:** — (Tur 4 bitti; Osman'ın denemesi bekleniyor). İleride: rastgele tarih.

## Tur 3 — sağ panel kalkıyor, Rolling VWAP, polyline, daha uzun veri, hız (2026-09-23)

Osman'ın isteği: sağdaki panel olmasın; Rolling VWAP gelsin; polyline çizgisi gelsin; daha
optimize olsun ve daha geriye giden veri eklensin. İş alt ajanlara bölündü. Aynı dosyaya iki
ajan aynı anda dokunmasın diye her ajanın kendi dosyaları var; C5 hepsine dokunduğu için sonra.

| # | Aşama | Dosyalar | Durum |
| --- | --- | --- | --- |
| C1 | Veri: Binance'in bütün geçmişi (BTC/ETH 2017-08, SOL 2020-08), sıkıştırılmış format, artımlı güncelleme | `veri_hazirla.py`, `veri.js`, `veri/` | ✅ `12b0936` |
| C2 | Polyline çizim aracı | `cizim.js` | ✅ `abd448d` |
| C3 | Sağ panel kalkar: strateji ve Göstergeler üst çubuğa, açık işlem grafiğin üstünde kart, yardım `?` | `replay.html`, `replay.js`, `pozisyon.js`, `gosterge.js` | ✅ `122fb0c` |
| C4 | Rolling VWAP (TradingView kuralı, otomatik pencere) | `gosterge.js` | ✅ `122fb0c` |
| C5 | Hız: ölçüm, grafiğe yalnızca görünen bölge, gereksiz yeniden çizimlerin kalkması | hepsi | ✅ `f8227d8` `45ba016` `83cfe0f` |
| C6 | README, ILERLEME, vault notları | belgeler | ✅ |

C1, C2 ve C3+C4 aynı anda üç ajanla; C5 onlar birleşince tek ajanla.

## Tur 4 — TradingView tarzı yeni görünüm (2026-09-24)

Osman: "görünüşü sevmedim, daha modern bir site olsun, kullanışı artsın". Önizlemeyle üç yön
gösterildi, **TradingView tarzı** seçildi; ekler: **oturum özeti** ve **kısayol tuşları**.
C5 bittikten sonra başlar (aynı dosyalar).

| # | Aşama | Durum |
| --- | --- | --- |
| D1 | Yerleşim: grafik kenardan kenara, ince ikonlu üst çubuk, sol ince araç çubuğu, çerçeveler ve boşluklar kalkar | ✅ `9ff8e35` |
| D2 | Grafiğin altında yüzen replay çubuğu (başa dön / oynat / sonraki / hız / bitir) | ✅ `9556c8d` |
| D3 | Oturum özeti: bu replay oturumunda işlem sayısı, kazanma oranı, net R | ✅ `78ad72d` |
| D4 | Kısayol tuşları (araçlar ve oynatma) + araç ipuçlarında kısayol | ✅ `d271109` |
| D5 | Regresyon testleri, README, vault | ✅ `b04003e` |

## Tur 2 — Osman'ın ilk kullanım geri bildirimi (2026-09-19)

İstekler: Fib seviyeleri elle düzenlenebilsin; çizimler rahat silinsin (açık Long/Short dahil);
kutu rahat büyütülüp küçültülsün; Replay tuşu olsun, tarih grafikte tıklanarak seçilsin;
çapalı VWAP; Long/Short daha kullanışlı olsun, küçük başlamasın.

| # | Aşama | Durum |
| --- | --- | --- |
| B1 | Silme: seçili çizim çubuğu (çöp), sağ tık, odak düzeltmesi, açık işlem silinebilir (= iptal) | ✅ |
| B2 | Tutamak sistemi: kenardan boyutlandırma, 8 tutamaklı kutu, büyük tutamak, imleç şekilleri | ✅ |
| B3 | Long/Short: ekran boyutuna göre başlar, stop/hedef çizgisinden ve sağ kenardan sürükleme, panelde sayı girişi | ✅ |
| B4 | Fib ayar penceresi (seviye aç/kapa, değer, renk, ekle/sil, varsayılana dön) | ✅ |
| B5 | Replay tuşu: normalde tüm veri, tuşla grafikte başlangıç seçimi, çıkış | ✅ |
| B6 | Çapalı VWAP çizim aracı | ✅ |
| B7 | README + vault notları | ✅ |

Kararlar: açık işlemi silmek = iptal, deftere yazılmaz (kilitlenmişse onay sorulur). Fib
ayarı global (tüm Fib'ler). Replay kapalıyken bütün veri görünür; pozisyon yalnızca replay'de.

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
- A5–A7 tek seferde (`cizim.js`): yatay çizgi, dikdörtgen, Fibonacci. Çizimler ZAMAN+FİYAT
  ile saklanıyor, parite başına (`backtest-replay-cizimler`); zaman dilimi değişince aynı
  yerde duruyor (plandaki "zd başına ayrı"dan daha iyi, bilerek değişti). Tıklama en yakın
  muma yapışıyor (kütüphane tam sayı mantıksal indeks döndürüyor). Seç, tutamaktan/gövdeden
  sürükle, Delete, Esc, çöp = paritedeki kilitsiz çizimleri sil. `kilitli: true` çizim
  silinemez/sürüklenemez — A8'de kapanmış pozisyon kutuları için.
- A8 için kancalar hazır: `cizim.turler.long/short` (ciz/isabet/tutamaklar/eksen/
  surukleSonrasi/birakinca) ve `cizim.baslaticilar.long/short(nokta)`; kayıttan sonra
  `aracCubugu()` yeniden çağrılmalı ki Long/Short düğmeleri etkinleşsin.
- A8 (`pozisyon.js`): kutu son kapanışa yerleşir, stop 1×ATR14 / hedef 2R başlar, sonraki
  mumda kilitlenir; aynı mumda ikisi → stop; mum stopun ötesinde açılırsa dolum açılıştan.
  Açıkken parite/zd/tarih değişmez (`engeller`). Kapanınca depo TAZE okunup işlem eklenir.
  Testler: hedef mumu/fiyatı, aynı-mum-stop, kilit, engel, R (1e-9), short+elle hepsi geçti.
- Düzeltme (Osman'ın ilk kullanımı): 15m'ye eski bir tarihten geçince replay verinin
  ilk mumuna düşüp tek mumla boş görünüyordu → artık verinin başından 300 mum sonrasına
  (GECMIS_MUM) konuyor. Strateji iki sayfada da isteğe bağlı ("— Stratejisiz —"),
  defter filtresinde "Stratejisiz" seçeneği var.
- Veri 4 yıla çıktı (15m/1h/4h; Osman'ın isteği). `GUN_ICI_GUN` sabiti. 15m ~140 000 mum,
  6,7–7,9 MB. 15m ve 1h'de tek boşluk: 24.03.2023 12:30–14:00 UTC (Binance işlem durdurması,
  gerçek). `zamandanMantiksal` boşluğa dayanıklı hâle getirildi (oran 1'de kesiliyor).

### Tur 2 notları

- B1: silme tek fonksiyonda (`cizimSil`); tür `silmeOnayi(c)` / `silinince(c)` ekleyebilir.
  Grafiğe basınca odaktaki input/select `blur()` edilir — Delete'in bazen çalışmamasının sebebi buydu.
- B2: tutamak = `{ti, pi, t, p}`; ti ya da pi null → tek yönlü (kenar). `isabet` bir tutamak
  nesnesi de döndürebilir (kenarın her yerinden tutma). Tutamaklar seçmeden de tutulur, hover'da görünür.
- B3: kutu ekran oranıyla başlar (genişlik %20 görünen mum, stop %8 yükseklik), tıklanan
  fiyat stop tarafındaysa stop orası. Açık işlemin stop/hedefi `autoscaleInfo` ile ölçeğe dahil;
  sürüklerken sürükleme başındaki hâl kullanılır (yoksa ölçek tutamağı kovalıyordu).
- B4: `ayar.fib` (replay ayar deposunda); `FIB_VARSAYILAN` + `fibSeviyeleri()`.
- B5: `durum.replay` / `durum.secim`. Kapalıyken i = son mum. Seçim `replay.js`'te yakalama
  evresinde; cizim.js `durum.secim`'de susar. Eski konum kaydında `replay` yoksa açık sayılır.
  15m bütün veri (140 bin mum) yükleme+çizim ~0,4–0,5 sn (headless).
- B6: `avwapDegerleri(c)` artımlı birikim, `avwapBellek` (id → birikim); anahtar parite|zd|çapa.
- Testler: scratchpad'de CDP tabanlı headless Edge betikleri (t1–t7), hepsi geçti.

### Tur 3 notları

- C1: veri biçimi sürüm 1 (`veriCoz`, varint+zigzag+base64); `veri_hazirla.py` artımlı, `--sifirdan`.
  Biçim değişirse `BICIM_SURUMU` ile `veri.js` kontrolü birlikte artırılır.
- C2: `cizim.turler.polyline` (`cok: true`), çift tıkta ikinci basış konumla (≤5 px) elenir.
- C3/C4: panel yok; `islemKarti()`; göstergeler `gosterge.js`; `ayar` replay.js'te kalır.
- C5: grafiğe yalnızca pencere verilir (`durum.ofset/bitis`, pay max(3000, 3×görünen)).
  Dizi indeksi ↔ grafik mantıksal indeksi çevirisi TEK yerde (`dizidenMantiksal` vb.).
  Kural: görünümü pencere dışına götüren her istek `gorunumuKur`'dan geçer.
  Önce/sonra: 15m geçiş 1229 → 20 ms, Replay başlat 839 → 25 ms, mum başına 14 → 0,5 ms,
  bellek 408 → 37 MB. Testler: scratchpad `performans/` (12 takım, 459 kontrol).

### Tur 4 notları

- TradingView paleti CSS değişkenlerinde; DaisyUI tema değişkenleri de aynı renklerle eziliyor.
- Yüzen replay çubuğu `#replay-kontrol` (kimlik korundu); oturum özeti `#oturum`, depo anahtarı
  `backtest-replay-oturum`; oturum `replayBaslat` ve `replayBitir`'de sıfırlanır.
- Kısayollar `cizim.js`'teki `ARACLAR` tablosundan ([ad, ipucu, tuş, açıklama]); yardım listesi oradan üretilir.
  Y/P/K/F/A/L/S araçlar, R replay; yazı alanında, seçicide, Fib penceresinde ve Ctrl/Alt ile çalışmaz.
- Düzeltilen eski hata: imleç düğmesi baştan beri pasifti.
- Testler: scratchpad `tasarim/` (15 takım, 586 kontrol, `./hepsi.sh`, port 9361).

