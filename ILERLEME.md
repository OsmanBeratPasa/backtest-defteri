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

**Sıradaki:** Tur 5, aşağıdaki tabloda ilk ✅ olmayan satır. İleride: rastgele tarih.

## Tur 5 — özelleştirme, hacim profili, modüler ve dayanıklı yapı (2026-10-04)

Osman'ın istekleri: Fibonacci özelleştirme ve **şablon**; kutuda **renk seçenekleri**; polyline bazen
**takılı kalıyor**, TradingView'deki gibi olsun; Long/Short **istediğim gibi sürüklensin**, daha modern
görünsün; görünümler güzelleşsin; **hacim profili** (POC, VAH); proje hızlansın, **modüler** olsun, bir
yer patlarsa program çökmesin, geliştirmeye açık olsun; iş **limit biterse kaldığı yerden sürecek**
biçimde tasarlansın.

**Limit kesince nasıl devam edilir:** bu tabloda ✅ olmayan ilk aşamaya bakılır. `git status` temiz
değilse o aşama yarımdır: dosya sahipliğine göre kimin yarım bıraktığı bellidir; `node test/kos.js`
geçiyorsa commit edilir, geçmiyorsa aşamanın kendi dosyaları son commit'e döndürülür
(`git checkout -- <o aşamanın dosyaları>`) ve aşama yeniden başlatılır. Yapı ve kurallar `GELISTIRME.md`'de.
Testler artık projenin içinde (`test/`); önceki turların testleri geçici klasörde kaldığı için kayboldu.

| # | Aşama | Dosyalar (sahiplik) | Bitti sayılması için | Durum |
| --- | --- | --- | --- | --- |
| E0 | Test koşucusu, çekirdek (hata yalıtımı), sözleşme | `test/kos.js`, `js/cekirdek.js`, `GELISTIRME.md` | duman + çekirdek takımları geçiyor | ✅ |
| E1 | Temel: dosyalara bölme, tür ve gösterge kayıtları, hata yalıtımı her yerde, stil veri modeli, depo doğrulama. **Davranış aynı kalır.** | bütün mevcut dosyalar (tek başına) | önce bugünkü davranışı sabitleyen takımlar yazılır; bölmeden sonra hepsi geçer; bilerek patlatılan araç/gösterge sayfayı durdurmaz | ✅ `98c6522` `af682c0` (E1.0) · `5679588` `ed6d495` `5a547a0` (E1.1–E1.2: bölme ve kayıtlar) · `f19e4de` `5892a8a` (E1.3–E1.5: modül denetimi, bağlama, dayanıklılık ve stil takımları) + belgeler. 12 takım 1476 kontrol, görünüş 27/27 aynı; notlar aşağıda "Tur 5 notları" |
| E1h | Hacim profili hesabı (saf): satırlara dağıtma, POC, VAH, VAL | `js/hesap/hacim-profili.js` | kaba kuvvetle aynı sonuç; 50 bin mum < 20 ms | ✅ (140 kontrol; 50 bin mum 1,7 ms) |
| E1b | Bileşenler: renk seçici, modern pencere, şablon menüsü, küçük kontroller | `js/bilesen/*`, `css/bilesen.css`, `test/sayfalar/bilesen.html` | deneme sayfasında fare ve klavyeyle çalışıyor, açık/koyu tema | ✅ `f955de8` `5929d6f` (319 kontrol; arayüz `js/bilesen/OKU.md`) |
| E2a | Özelleştirme arayüzü: seçili çizim çubuğunda renk, kalınlık, çizgi tipi, dolgu; şablon kaydet/uygula/varsayılan yap. Kutu, yatay çizgi, çapalı VWAP | `js/cizim/stil.js`, `js/cizim/cubuk.js`, `css/stil.css`, `araclar/kutu.js`, `yatay.js`, `avwap.js` | kutunun rengi değişiyor, yenilemede duruyor, şablon başka kutuya uygulanıyor | |
| E2b | Polyline: takılma düzeltmesi, çizerken grafik kaydırılabilir, son köşeyi geri alma, TradingView davranışı | `js/cizim/fare.js`, `araclar/polyline.js` | takılma senaryoları testte; çizim hiçbir durumda grafiği kilitli bırakmıyor | |
| E2c | Long/Short: serbest sürükleme, modern görünüm, işlem kartı | `araclar/pozisyon.js`, `css/pozisyon.css` | aşağıdaki karara göre; R hesabı testte kuruşu kuruşuna | |
| E2d | Hacim profili: görünen aralık göstergesi + sabit aralık çizim aracı; POC/VAH/VAL çizgileri ve eksen etiketleri | `js/gosterge/hacim-profili.js`, `araclar/hacim-araligi.js`, `css/hacim.css` | replay'de gelecek sızmıyor (test); değerler E1h ile aynı | |
| E3 | Fibonacci: çizim başına stil, şablonlar, modern ayar penceresi | `araclar/fib.js`, `css/fib.css` | şablon kaydet/uygula/sil, varsayılan yap; eski ayar korunuyor | |
| E4 | Birleştirme: bütün takımlar, hız ölçümü ve iyileştirme, görünüm tutarlılığı, fiyat/hacim satırı (grafiğin sol üstü), yardım metni | hepsi (tek başına) | önce/sonra süreleri `ILERLEME.md`'de; 0 hata | ⏳ sürüyor. Biten: bildirim fareyi geçiriyor (`b5bc8ca`), `diziX` kesirli indeks düzeltmesi (`25364bf`), fiyat/hacim satırı (`384538d`), görünüm tutarlılığı (`a975993`), hız ölçümü (kötüleşme yok; sayılar "Tur 5 notları"nda). yardım metni yeniden yazıldı. E4 bitti; kalan: E5 (belgeler) |
| E5 | README, GELISTIRME, ILERLEME, vault notları | belgeler | | |

Sıra: E0 → (E1 ‖ E1h ‖ E1b) → (E2a ‖ E2b ‖ E2c ‖ E2d ‖ E3) → E4 → E5. `‖` = aynı anda, ayrı ajanlar,
dosya sahipliğiyle.

**Kararlar:**

- **Long/Short (Osman onayladı, 2026-10-04): giriş de taşınır = bekleyen emir.** E2c bu kurallarla yazılır:
  - Kutu son kapanışta açılır. Girişe dokunulmazsa bugünkü gibi o fiyattan işleme girilir. Giriş çizgisi
    başka fiyata sürüklenirse emir **bekler**: sonraki mumlardan biri o fiyata değince işlem açılır.
  - Dolana kadar giriş, stop ve hedef serbestçe taşınır; emir iptal edilebilir (deftere yazılmaz).
  - Belirsiz durumda kötü senaryo (mumun içinde fiyatın sırası bilinmez): dolduğu mumda stopa da değdiyse
    **stop**; dolduğu mumda hedefe değmesi **sayılmaz**; mum boşlukla girişin ötesinde açılırsa daha kötü
    fiyattan dolar (fiyatın ötesine konan kırılım emri açılıştan; fiyatın berisine konan emir kendi fiyatından).
  - Açıldıktan sonra giriş taşınmaz. Stop ve hedef taşınır (başa baş, iz süren stop); 1R işlemin **açıldığı
    andaki stoptan** ölçülür, deftere o stop yazılır: R geriye dönük değişmez.
  - Hedef ve stop çizgiden, tutamaktan ve bölgenin (yeşil/kırmızı alan) içinden sürüklenir.
  - Bekleyen emir de "açık işlem" sayılır: aynı anda tek tane; varken parite/zaman dilimi değişmez.
  - Deftere yazılan tarih dolum mumunun tarihidir.
- **Hacim profili:** mum verisinden yaklaşık hesap (her mumun hacmi düşük–yüksek aralığına eşit dağıtılır);
  daha doğru olsun diye mümkünse 15 dakikalık mumlardan. Değer alanı %70.
- **Fibonacci ayarı** artık çizim başına; eski ortak ayar yeni çizimlerin varsayılanı olur, mevcut
  çizimler aynı görünür.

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

### Tur 5 notları

- E1 (bölme, davranış aynı): kök `replay.js`, `gosterge.js`, `cizim.js`, `pozisyon.js` kalktı; yapı `GELISTIRME.md`'de
  (dosya listesi, tür ve gösterge kayıtları, olaylar, stil modeli, sözleşmeden sapmalar). Kod aynen taşındı; değişenler:
  `dinleyiciler` → `olay.dinle/yay`, `addEventListener` → `dinle`, zamanlayıcılar → `guvenli`, depolar → `kayit`.
- İlk veri artık sayfa sonundaki betikte `baslat()` ile yüklenir (önce eksik modül denetimi). Göstergeler ve çizimler
  ilk `kurulum`'dan önce dinlemeye başlamış olur.
- `ayar` çekirdekte boş başlar. Taşınan eski kayıtlar: `ayar.vwap`/`ayar.rvwap` → `ayar.gosterge`, `ayar.fib` →
  `ayar.stil.fib` (açılışta bellekte; ilk `ayarKaydet`'te depoya yazılır). `eski-depo` takımı aynen geçiyor.
- Katman her çizimi ayrı korur (`turCagir`, `cizimHatasi`): aynı işlevde art arda 3 hata → o oturumda kapalı
  (`cizimKapali`), depoya yazılmaz. `fare.js` `"hata"` olayında etkileşimi toparlar; yalnızca yarım iş varsa (sürükleme,
  oluşturma, seçili araç) dokunur. Yan etkisi: bir araç seçiliyken başka bir parça (ör. gösterge) hata verirse araç
  imlece döner.
- Depo doğrulaması ilk `kurulum`'da. Geçersiz çizimler `backtest-replay-cizimler-bozuk`'a taşınır ve geçerli olunca geri
  alınır; anahtar yalnızca gerekince oluşur (`eski-depo` "yalnızca beş anahtar" kontrolü geçerli).
- Seçili çizim çubuğunda `[data-cubuk-ek]` (display: contents, boşken yer tutmaz) ve `cubuk` olayı: E2a kontrollerini
  oraya koyar. Köşe köşe oluşturma `fare.js`'te genel `"cok"` türü olarak duruyor (E2b değiştirecek).
- Bileşenler ve hacim hesabı sayfaya bağlı ama henüz kullanılmıyor. `js/hesap/emir.js` (E2c-hesap) bağlı değil: E2c
  `replay.html`'e `hesap/` sırasına ekleyecek (`data-modul="emir-hesap"`).
- Ölçüm (bölmeden önce → sonra, `test/olcum/hiz.js`, ortanca; ölçümden ölçüme ±%15 oynuyor): 15m'e geçiş (veri bellekte)
  25,9 → 22,9 / 21,7 ms; replay'de mum başına JS 0,61 → 0,59 / 0,58 ms, mum + kare 7,3 → 6,6 ms; 20 çizimle fare
  hareketi 1,4 → 1,5 / 1,3 ms. Kötüleşme yok. Görünüş (`test/olcum/gorunus.js` + `karsilastir.js`): 27 sahnenin 27'si
  bayt bayt aynı (her alt adımdan sonra ve sonda).
- Testler: 12 takım, 1476 kontrol (yeni: `dayaniklilik` 59, `stil` 43; `emir-hesap` 243 E2c-hesap'ın).
- E4 hız ölçümü (Tur 5'in bütün özellikleri eklendikten sonra; `test/olcum/hiz.js`, iki koşu, ortanca; ölçümden ölçüme
  ±%15 oynuyor). E1 öncesi → şimdi: 15m'e geçiş (veri bellekte) 25,9 → 26,0 / 21,0 ms; replay'de mum başına JS
  0,61 → 0,76 / 0,54 ms, mum + çizildiği kare 7,3 → 7,1 / 7,2 ms; 20 çizimle fare hareketi 1,4 → 1,3 / 1,3 ms.
  Belirgin kötüleşme yok; iyileştirme gerekmedi. Hacim profili göstergesi açık ve ucu gelecekte bir sabit aralık profili
  varken 15m'de mum başına JS 0,63 ms (kapalıyken 0,61): profil mum başına bir kez, çizilirken hesaplanıyor.
  `test/olcum/polyline-hiz.js` (31 çizim + 50 köşeli polyline, kare başına 1 fare olayı): imleçte gezinme 1,37 ms,
  polyline çizerken 0,32 ms, köşe sürüklerken 0,26 ms; "cizim" olayı kare başına en çok 1.
