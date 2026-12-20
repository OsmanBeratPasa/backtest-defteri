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

**Sıradaki (2026-12-01):** Tur 24 (kutu metnine sol/orta/sağ hiza) bitti; Tur 23 (canlıda Long/Short), Tur 22 (çizimde Ctrl+Z / Ctrl+Y) ve Tur 21 (sabit aralık Market Profile çizim aracı) bitti; Tur 20 (Market Profile / TPO göstergesi) bitti; Osman'ın denemesi. Tur 17 (çizim sekmeleri) ve Tur 18 (yatay ışın, grafik özelleştirme), Tur 19 (kutuya orta çizgi) bitti ve yayında; Osman'ın denemesi.
**Önceki (2026-11-29):** Tur 16 (çoklu grafik, tek replay saati) + fib düzeltmesi bitti ve yayında; depo GitHub'da açık
kaynak. Sırada Osman'ın denemesi; adaylar "Tur 16 → Sonraki adaylar"da.
Tur 15 (kör başlangıç) bitti ve yayında. **Önceki (2026-11-26 öğle):** Tur 13 (Göstergeler wincalgo düzeninde + 8 klasik gösterge) ve Tur 14 (footprint yeni
görünüm) bitti ve yayında (41 takım, 3841 kontrol, 0 hata). Tur 9–12 de yayında (her tur eleştirmenden geçti). Sırada Osman'ın denemesi; sonra 5. maddedeki isteğe bağlı işler. Eski sıra kayıt için aşağıda. Uygulama yayında: https://backtest-defteri.backtest-defteri.workers.dev
(Cloudflare Workers statik dosyalar; güncellemek için `.\yayinla.ps1`). Çalışma biçimi: limit dar, tur başına tek özellik;
kodu Gemini işçisi (yalnız kendi takımını koşar), Claude plan + birleştirme + kısa denetim. Her turun sonunda yayınla.

1. **Tur 9 — Canlı mod.** Açılışta son dosya mumundan bu ana kadarki eksik mumlar Binance REST'ten (tarayıcıdan, anahtarsız);
   ardından `kline` WebSocket ile canlı akış. Canlı/Replay modu ayrımı (canlıda grafik şimdiye kilitli; replay mevcut
   davranış). Çizimler iki modda ortak. Önce Binance'in tarayıcıdan (CORS) erişime izin verdiği doğrulanır.
2. **Tur 10 — Veri taşıma.** Eski adresteki (file://) çizim, defter, günlük verisini yeni adrese yedek dışa/içe aktarmayla taşıma.
3. **Tur 11 — Footprint / delta / CVD.** Canlıda `aggTrade` akışı; geçmişte `data.binance.vision` aggTrades (replay'de de çalışır).
4. **Tur 12 — Likidasyon.** Gerçekleşen tasfiyeler (vadeli `forceOrder`, eksik örneklem) + açık pozisyon (OI) ile tahmini ısı haritası.
5. Sonra (Osman isterse): erişim kapısı (Cloudflare Access), emir defteri ısı haritası (canlı; geçmiş için toplayıcı/VPS ~4–5 €/ay),
   cihazlar arası eşitleme, alarm, fırça, yan yana grafik, rastgele başlangıç. ("Kararlar"daki iki emir kuralı 2026-11-26'da onaylandı.) (Tur 8'in iki küçük eksiği 2026-11-26'da kapandı: "bu paritedeki
   çizimleri sil" çizimin kendi kilidini korur; 1366×768'de risk sonuçları görünür.)

## Tur 51 — Tasarım 2: temalar, odak kipi, kısayollar, çalışma alanları (2026-12-20)

Osman: "daha fazla şey ekle tasarım konusunda, rea ile incele, detaylı araştırma yap". REA ile TradingView ve GoCharting'in girişsiz açık ekranları,
resmî belgelerden dokuz platform daha (cTrader, NinjaTrader, Sierra, MotiveWave, TrendSpider, FX Replay, Forex Tester, thinkorswim, ATAS) tarandı.
TradingView çizim araçlarını üyeliğe bağladığı için çizim ayarı ekranları görülemedi. Kod, simge, marka alınmadı.
- **Görünüm:** üst çubukta grafik türü menüsü (4 yeni tür: işaretçili, basamaklı, sütun, yüksek-düşük) ve favoriler; 16 hazır tema; dört renkten "Kendi temam";
  şablon dışa/içe aktarma; mum paletleri ve gövde opaklığı; arayüz yazı boyutu ve ailesi; imleç biçimleri; Asya/Londra/New York seans zemini (`js/seans-zemin.js`).
- **Yerleşim:** odak kipi (`js/odak.js`, Shift+F), yan yana / üst üste ve sürüklenen ana–yan oranı, imleç ve ölçek eşleme, favori zaman dilimleri,
  dar ekranda da erişilen aralık menüsü, panelin sağda ya da solda durması; yan grafikler ana grafiğin görünümünü izler.
- **Çizim:** boş yerde sağ tık menüsü (`js/sag-menu.js`); çizime sağ tık varsayılan olarak yine siler (tercihle menü), mıknatıs kapalı/zayıf/güçlü,
  favori araçlar, değiştirilebilir kısayollar (`js/kisayol.js`), renk seçicide kendi paletin, damlalık, RGB.
- **Düzen kaydı:** gösterge setleri, lejant yoğunluğu, çalışma alanları (`js/calisma-alani.js`), panoya kopyalanan ve üst bilgili ekran görüntüsü.
- **Denetim:** temiz bağlamlı bir denetçi 12 hata buldu, hepsi düzeltildi (forex seans saati, odakta görünmeyen pencere, Esc sırası, çalışma alanının eksik alanları, tuş başına gereksiz iş).
- **Doğrulama:** 78 takım, 5475 kontrol; 7 hata önceden de vardı (eski/eksik forex, altın, endeks, DXY verisi). Hız aynı (mum başına 6,5–7,0 ms). GBPUSD'de tıklanarak denendi. **Yayında** 2026-12-20 (Cloudflare `aac6d900`, Tur 50 ile birlikte); yayındaki 129 kod dosyası yereldekiyle birebir aynı.
- **Açık:** `aralik` takımında bir kez "1Y: replay sürer" kontrolü kaldı (replay kapalı görüldü); 15 ek koşuda ve son tam testte tekrarlanmadı, nedeni bulunamadı.

## Tur 50 — Görünüm özelleştirme, yeni yan panel, 29 çizim aracı (2026-12-20)

Osman: "tasarım özelleştirme yok, onu getir … yanda çıkan barları sevmiyorum … alabildiğin kadar çizim araçlarını, onları özelleştirmeyi".
İşçiler: Codex (görünüm, panel, çizim), Gemini (yeni araçlar); planlama, test, birleştirme Alfred. TradingView'in ayar penceresi
REA ile canlı gözlendi (Symbol, Status line, Scales and lines, Canvas); kod, simge, marka alınmadı.
- **Görünüm ayarları** (`js/grafik-ayar.js`, dişli ya da boş yere sağ tık): yedi grafik türü, gövde/kenar/fitil, ızgara, artı imleci, filigran, ölçek,
  bilgi satırı, tema, vurgu, yoğunluk, sekiz hazır tema, şablonlar. Değişiklik anında görünür, İptal geri alır. `mumSerisi` hep gerçek fiyat kaynağıdır;
  öbür türler üstüne konan ayrı görüntü serisidir. Depo: `ayar.gorunum`, `ayar.gorunumSablon`; eski `ayar.grafikRenk` okunur.
- **Yan panel:** sürekli duran sağ simge şeridi kalktı. Panel sekmeli (Emir, Risk, Oturum, Olaylar), üst düğme ya da Ctrl+B ile açılır, 240–480 px
  sürüklenir (`ayar.sagSekme`, `ayar.sagGenislik`); yeni kullanıcıda kapalı. Araç sütunu 44 px.
- **Çizim özelleştirme:** ortak ayar penceresi (`js/cizim/ayar-pencere.js`: Stil, Metin, Koordinatlar, Görünürlük), nesne listesi (`js/cizim/nesneler.js`),
  Ctrl+C / Ctrl+V / Ctrl+D, çizim sırası, Shift ile açı kilidi. Çizimde yeni isteğe bağlı alanlar: `ad`, `gizli`, `zdGorunur`.
- **29 yeni araç:** `dirgen.js`, `gann.js`, `fib-ek.js`, `sekil-ek.js`, `desen-ek.js`, `not-ek.js`. Tur 45'te bilerek alınmayanlar bu isteğin üzerine eklendi.
- **Denetim:** salt okunur ikinci bir Codex 10 bulgu çıkardı, 9'u düzeltildi; Ctrl+D (yalnız çizim seçiliyken çoğaltır) bilerek kaldı.
- **Doğrulama:** 72 takım, 5146 kontrol; 7 hata önceden de vardı (eski/eksik forex, altın, endeks, DXY verisi). Hız eskisi gibi (mum başına 7,2 ms); dilim geçişi 2–5 ms uzadı. Tarayıcıda tıklanarak denendi. Tur 51 ile birlikte yayında.
- **Önbellek dersi:** tarayıcı eski `grafik-ayar.js`'i kullanınca grafik boş kaldı (çekirdek, çekirdek olmayan dosyaya bağımlıydı). Model `js/gorunum-cekirdek.js`'e ayrıldı;
  ayar dosyası eksik ya da eski olsa da grafik çizilir (`dayaniklilik`). Güncellemeden sonra yerelde bir kez Ctrl+F5 gerekebilir.

## Tur 49 — Açık işlemde zaman dilimi değiştirme (2026-12-20)

Osman: "bundan sonra replayde işlem açtığım zaman zaman dilimi değiştirmek istiyorum".
- **Engel daraldı:** replay'de açık işlem ya da bekleyen emir varken dilim değişir; parite, başlangıç, Bitir ve sekme
  yine değişmez. Canlı moddaki kutuda dilim de değişmez (eskisi gibi).
- **An korunur** (`durum.ani`, `replayAni()`): 3m'de 10:06'dayken 15m'ye geçilince son kapanan mum 10:00'da biter, ama son
  fiyat ve işlem 10:06'da kalır; aradaki yarım mum çizilir (`durum.olusan`). İşlem yokken davranış eskisi gibi.
- **Her an bir kez değerlendirilir** (`bakildi`): yeni dilimin ilk mumunun bakılmış kısmı stop, hedef ya da dolum
  yazdırmaz; kalan parça 3m/5m/15m mumlarının kesişiminden bulunur (`js/hesap/ince-mum.js`).
- O tarihte verisi olmayan dilime işlem açıkken geçilmez (uyarı).
- **Ek:** dilim düğmesine fareyle basınca odak kalmaz; → sıradaki dilime geçmek yerine mum açar.
- **Doğrulama:** yeni takım `zd-islem` (24 kontrol). Tam koşu 67 takım, 4773 kontrol; 9 hata değişiklikten önce de vardı.
  Tarayıcıda GBPUSD'de tıklanarak denendi.
- **Yayında** 2026-12-20 (Cloudflare `d47e59dd`, kod commit'i `80a46ca`); yayındaki adreste 3m → 15m tıklanarak denendi.

## Tur 48 — Forex/altın/endekste 3m ve 5m (2026-12-19)

Osman: "tekrardan dener misin replayde 3m grafikleri". Dukascopy hâlâ 429 (bekletme) verdi; zorlanmadı.
- **Kaynak:** 3m/5m artık HistData'nın dakikalık dosyalarından kurulur (15m'nin eski dönemi gibi):
  `python veri_histdata.py <PARITE> --kisa` (EURUSD, GBPUSD, XAUUSD, NAS100, DXY). Önbellekteki kesintisiz Dukascopy
  günleri (hacimli) aynen alınır, öncesi HistData'dan (hacimsiz). 15m ve üstüne dokunmaz.
- **Kapsam:** 2024-12-19 – 2026-12-04 (EURUSD 4 Aralık 02:00'ye kadar, DXY 3 Aralık sonuna kadar). Sonrası için Dukascopy'nin açılması ya da
  HistData'nın Aralık dosyası gerekir (19 Aralık'ta yoktu).
- **Koruma:** `veri_forex.py --kisa` yarım inerse dolu 3m/5m dosyasının üstüne yazmaz.
- **Düzeltme:** Dukascopy hacmi iki basamağa yuvarlanınca altın/NAS100'de 0 oluyor, uygulama o mumu yer tutucu sayıp
  birleştirmede atlıyordu; işlem olan mumun hacmi artık en az 0,01.
- **Doğrulama:** 3m ve 5m → 1h, Dukascopy'nin 1h mumlarıyla saatlerin ~%99,97'sinde uyuyor, hiçbir ayda saat kayması yok.
  `zd-kisa`'ya eklendi (26 kontrol). Bilinen kırmızılar sürüyor: `dxy` (15m yok), `forex` ve `emtia-endeks` (veri 4 Aralık'ta).

## Tur 47 — 3m ve 5m zaman dilimleri (2026-12-17)

Osman: "replaye 5 dk ve 3 dk grafikler ekle sonra cloudfare ile yayınla".
- **Üst çubuk:** 3m ve 5m en başta (on iki dilim). `js/grafik.js` ZD; defter formu/süzgeci, günlük, likidasyon periyodu
  (3m/5m → 5m), canlı Binance aralıkları (`bnAraliklar`: Binance 3m/5m'yi doğrudan veriyor) genişledi.
- **Veri:** türetilmiş değil, kendi dosyası. Yalnız **son 2 yıl** (`veri_hazirla.py` `KISA_GUN = 730`; pencere her
  güncellemede kayar). Neden: bütün geçmiş BTC 3m'de ~1,6 milyon mum, ~34 MB olurdu; Cloudflare dosya başına 25 MiB'tan
  büyüğünü almıyor, açılış da ağırlaşırdı. Kripto: 3m 350 bin mum (5,3–6,8 MB), 5m 210 bin (3,3–4,2 MB).
  Forex/altın/endeks: `veri_forex.py <PARITE> --kisa` (ya da `veri_paralel.py … --kisa`) Dukascopy dakikalık günlerinden
  3m/5m yazar, 1h/4h/1D/15m'ye dokunmaz. 2026-12-17 gecesi Dukascopy ilk günde bile bekletti: forex 3m/5m dosyaları
  henüz yok; o paritede 3m/5m'ye basılınca doğru komutu söyleyen mesaj çıkar.
- **Eski tarihte geçiş:** replay 2 yıldan eski bir andayken 3m/5m'ye geçilirse mevcut kural işler (verinin başından 300
  mum sonrası, uyarıyla).
- **Düzeltme:** `#grafik-mesaj` grid kutusu her metin parçasını ayrı satıra yayıyordu (veri yok mesajı ekrana dağılıyordu);
  içerik tek `<div>`'e sarılıyor.
- **Testler:** yeni `zd-kisa` takımı (16 kontrol: gerçek veride 3m→15m ve 5m→15m Binance'in 15m mumlarıyla birebir aynı,
  2 yıllık pencere, replay'de geçiş ve gelecek gizli, eski anda uyarı, yan bölme ve canlı aralık); `replay`,
  `zd-turetilmis`, `binance` güncellendi. Tüm koşu: 66 takım 4741 kontrol, 9 kırmızı, hepsi önceden kalan: `arac-menu` ve
  `cizim` Barbarians araçları / gün adları commit'lerinde güncellenmedi; `dxy`, `forex`, `emtia-endeks` forex verisinin
  4 Aralık'ta kalması ve DXY 15m dosyasının olmaması. Gerçek tarayıcıda: 5m/3m açıldı, replay seçildi, Sonraki mum
  düğmesiyle 3'er dakika ilerledi, konsol temiz.
- Yayından önce kripto verisinin hepsi güncellendi (15m ve üstü 26 Kasım'da kalmıştı).
- **Yayında:** Cloudflare sürümü `82606e27` (2026-12-18 00:3x). Canlı adreste 3m açıldı (350 bin mum + canlı); 3m dosyası ilk açılışta ağdan birkaç saniyede iner.

## Tur 46 — Barbarians Key Levels göstergesi (2026-12-12)

Obsidian'daki `📈 800-Trade/Barbarians.md` notlarına göre **Barbarians Key Levels** (`BKL`, `js/gosterge/barbar-levels.js`) göstergesi replay ekranına eklendi:
- **Seviye grupları:** 4H (`4H O`, `P4H H/L/EQ` — 4h altı), Günlük (`DO`, `PDH/PDL/PD EQ` — 1D altı), Monday Range (`MDay H/L/EQ` ve isteğe bağlı `Ex1±` / `Ex2±` — 1D ve altı), Haftalık (`WO`, `PWH/PWL/PW EQ` — 1W altı), Aylık (`MO`, `PMH/PML/PM EQ`), Çeyreklik (`QO`, `PQH/PQL/PQ EQ`), Yıllık (`YO`, `PYH/PYL/PY EQ`).
- **FX Seansları (isteğe bağlı, 1h ve altı):** Asya (`19:00–00:00` NY), Londra (`03:00–08:00` NY), New York (`08:00–13:00` NY) kutuları (`nydenGrafik` ile).
- **Görünüm ve geleceği gizleme:** Sağ kenarda yakın etiketler birleştirilir (`PDH / DO` gibi), temel açılışlar ve `MDay H/L` fiyat ekseninde renkli rozetle gösterilir; tüm hesaplar yalnızca `0..durum.i` mumlarına bakar (`bklOnbellek` ile önbellekli).
- **Testler:** Yeni `barbar-levels` takımı (36 kontrol: dönem sınırları, kaba kuvvet karşılaştırması, dilim kuralları, Pazartesi ortası replay'de geleceği gizleme, menü/yenileme kalıcılığı) + `stil`, `hacim-profili`, `likidasyon` güncellendi. Tüm testler: 65 takım, 4703 kontrol, 64 takım yeşil (yalnız bilinen eksik `DXY_15m.js` nedeniyle `dxy` 11/13).
- **Yayında:** Cloudflare sürümü `8ae9c902` (`https://backtest-defteri.backtest-defteri.workers.dev`).

## Tur 45 — Kategorili araç sütunu, 21 yeni çizim aracı, yeni görünüm (2026-12-08)

Osman: "rea ile tradinhg wiew tara yeni toollar ve tasarımı değiştir". REA (`capture_browser_scenario`, oturumsuz başsız
Edge) ile TradingView `/chart/`'ın sol araç sütunu tarandı: yedi kategorinin menüsü (bölüm başlıkları, kısayollar)
erişilebilirlik ağacından okundu. **Kod, simge ve marka alınmadı**; yalnız hangi araçların olduğu ve düzen fikri. Tam
liste, seçilenler ve alınmayanlar vault'ta `Rakip Taraması - TradingView ve GoCharting.md` (Tur 45 bölümü).
- **Araç sütunu kategorilere bölündü** (`js/cizim/cubuk.js` `ARAC_KATEGORILERI`): İmleçler, Çizgi araçları, Fibonacci,
  Desenler, Ölçüm ve hacim, Şekiller, Notlar. Kategori düğmesi son seçilen aracı gösterir (`ayar.aracGrubu`), yanındaki
  ince ok bölüm başlıklı menüyü açar (popover + CSS anchor; ↑ ↓ Home End Enter Esc; dışarı tık kapatır). Long/Short,
  çizim modunda kal, gizle, kilitle, hepsini sil tek düğme. Araç tanımına `kategori`, `bolum` eklendi.
- **21 yeni araç:** dikey çizgi (`V`) ve artı çizgi (`C`) zamanı zaman ekseninde yazar (yeni `zamanEkseni(c)` →
  kütüphanenin `timeAxisViews`'i); bilgi çizgisi, trend açısı; regresyon trendi (kapanışlara en küçük kareler + ±2σ,
  replay'de yalnız açılmış mumlar); Fibonacci zaman bölgeleri; XABCD, ABCD, baş ve omuzlar, üçgen deseni, Elliott itki
  ve düzeltme (köşe köşe, oranlar kesik çizgide); fiyat aralığı, tarih aralığı; elips, üçgen; ok, yukarı/aşağı ok işareti;
  fiyat etiketi, bayrak. Ayrıca **Silgi** (tıklanan çizimi siler, seçili kalır) ve **Çizim modunda kal**
  (`ayar.cizimdeKal`; araçlar çizim bitince `cizimBitti(c)` çağırır, Long/Short hep imlece döner).
- **Görünüm:** paneller grafikle aynı siyaha yakın zeminde (`--m-panel` #0c0c0d), aralarında çizgi yerine 4 px aralık
  (`--m-ara`, ızgaranın boş satır/sütunları); araç sütunu 44 → 48 px, simgeler büyük (`--m-ikon`); tek vurgu altından
  maviye (#3d7cf5). Açık tema: aralık #e6e6e9, panel #ffffff. Defter ve Günlük aynı değişkenleri okur.
- **Düzeltme (yazarken):** baş ve omuzların dolgusu boyun çizgisinin altına taşıyordu; her tümsek kendi çokgeni oldu,
  kol boyun çizgisini kestiği yerde kesilir (`boyunKesisimi`).
- **Testler:** yeni `arac-menu` (209): menüler gerçek tıklamayla ve klavyeyle, 21 aracın menüden çizilip seçilip
  silinmesi, XABCD oranları ve regresyon doğrusu bağımsız hesapla, regresyonun geleceğe bakmaması (gelecekteki kapanış
  değişince sonuç aynı), zaman ekseni etiketi (kör modda da), fib zaman çizgileri, silgi, çizim modunda kal, Masa
  ölçüleri ve renkleri. `cizim`, `dayaniklilik`, `kanal`, `trend`, `hacim-araligi`, `tpo-araligi`, `firca`,
  `ozellestirme`, `replay`, `yan-grafik` yeni düzene göre. `ogeyeTikla` kapalı menüdeki aracı önce menünün okuna basarak
  tıklar. Test penceresi 1697×988 (grafik yine 1320×868). Toplam 64 takım, 4667 kontrol; tek kırmızı `dxy` (DXY 15m
  dosyası yok, Tur 44'ten beri bilinen).
- Uygulamada tıklanarak denendi: ABCD menüden dört tıkla (oranlar 0,525 ve 1,398), silgiyle silme, çizim modunda kalla
  art arda iki dikey çizgi ve eksendeki tarihleri; Defter ve Günlük yeni renklerle.
- Yayında: Cloudflare sürümü `1bc6117c` (2026-12-08, Osman'ın onayıyla). Canlı adreste sekiz yeni modül yüklü; Desenler
  menüsü tıklanarak açıldı, ABCD seçildi, eksik modül ve hata yok.

## Tur 44 — Rakip taraması, fiyat alarmı, aralık düğmeleri, oynatma telafisi (2026-12-07)

Osman: "replay projesine testler yaz, optimize et, kullanıma uygun şeyler ekle, diğer chart uygulamalarını REA ile tara".
REA (`capture_browser_scenario`, oturumsuz başsız Edge) ile TradingView `/chart/` ve GoCharting `/terminal` açıldı; araç
çubukları erişilebilirlik ağacından okundu (kanıt: TV `ev_4787581a…`, `ev_…p4ok0q` replay tıklaması; GoCharting
`ev_5f35b849…`). TV'de Bar Replay giriş istiyor ("Unlock Bar Replay" penceresi), replay içi izlenemedi. Bizde olmayan ve
backtest'e en çok yarayan iki şey seçildi; ayrıntı vault'ta `Rakip Taraması - TradingView ve GoCharting.md`.
- **Fiyat alarmı** (`js/alarm.js`): yatay çizgi / ışında zil; oynatırken değince durur, Olaylar'a tek satır, bir kez çalar.
  Boşlukla (gap) geçilen seviye önceki kapanışla yakalanır. Işın başladığı mumdan önce çalmaz. Canlıda da bildirir.
- **Zaman aralığı düğmeleri** (`js/aralik.js`): TV/GoCharting alt çubuğundaki gibi; süre + uygun dilim, şimdiye dayalı.
- **Oynatma telafisi** (`js/replay.js` OYNATMA_TELAFI = 250 ms): tek bir aralık kadar geride kalınca saat sıfırlanıyordu;
  8×'te (50 ms) çöp toplama ya da pencere kurulumu gibi tek bir takılma kalıcı kayıp oluyordu (ölçülen 62–69 ms/mum,
  `oynatma` takımı kırmızıydı). Artık 250 ms'ye kadar telafi (karede en çok bir mum), uzun beklemede yine sıfırlanır.
- **Ölçüm** `test/olcum/mum-profil.js`: "mum" dinleyicileri toplam ~0,37 ms/mum (gosterge 0,22, bilgi-satiri 0,09),
  ilerle JS 1,36 ms, kare ortanca 5,3 ms (15m, VWAP + RVWAP açık). Darboğaz JS değil; iyileştirme döngü kuralındaydı.
- **Testler:** yeni `alarm` (18), `aralik` (20); `stil`/`ozellestirme` yatay çizginin yeni stil alanı; `pozisyon`'daki
  "stop ekranın %8'i" kırmızısı test zamanlamasıydı (iptal edilen kutu ölçeği birkaç kare geniş tutuyor, ölçümden önce
  6 kare beklenir). Bilinen: `dxy` DXY 15m dosyası yok (Dukascopy); `canli` yeniden deneme süresi zaman ölçümüne duyarlı.
- Yayında: Cloudflare sürümü `d5c1a039` (2026-12-07, Osman'ın onayıyla).

## Tur 43 — GBPUSD, altın, NASDAQ 15m de HistData'dan (2026-12-07)

Osman: "gbpusd 15 dk da indir aynı şekilde", "altını filanda indir". `veri_histdata.py`'ye `NAS100` (HistData
`nsxusd`). GBPUSD 245.886, XAUUSD 233.511 mum 2016-12-01'den; NAS100 177.811 mum **2019-01-01'den**: 2016-2018'de
HistData NSXUSD ile Dukascopy USATECHIDXUSD arasında saat doğru ama 20 puana varan fiyat farkı var, 15m/1h çelişmesin
diye kesildi. 2019'dan beri dördü de Dukascopy 1h ile ~%100; 2023 Şubat sonu–Temmuz deliği hepsinde var. DXY'de 15m
yok, dokunulmadı. Testler forex, emtia-endeks, veri, zd-turetilmis, replay 248/0.

## Tur 42 — EURUSD 15m 10 yıl, HistData'dan hacimsiz (2026-12-07)

Dukascopy 429 veriyor (bekletme); EURUSD 15m yalnız 2026-06-26'dan beriydi. Osman: "eur usd 15 dk verileri indir,
hacim olmasa bile indir". Yeni `veri_histdata.py`: HistData.com M1 ZIP'leri (yıl başına 1 istek, bu yıl ay başına),
15m'ye toplar, mevcut `EURUSD_15m.js`'teki hacimli Dukascopy mumlarının öncesini doldurur (hacim 0). Sonuç: 245.882 mum,
2016-12-01 → 2026-12-04. Saat kuralı Dukascopy 1h ile karşılaştırılarak bulundu: 2019'dan beri UTC−5 + **Avrupa** yaz
saati, 2017-2018 NY yerel; 2019-2026 açılış/yüksek/düşük %100, 2017-2018 ~%97 tutuyor. **Kaynakta delik:**
2023-02-20 → 2023-07-31 her gün ~7 saat (seans içi dağınık) yok; o dönemde 15m boşluklu. Dukascopy açılınca o günler
tamamlanabilir. Hacimsiz dönemde VWAP tipik fiyata düşer, hacim göstergeleri boş. Testler: forex, veri,
zd-turetilmis, replay 210/0. `veri_forex.py EURUSD` 15m'yi yeniden yazarsa `python veri_histdata.py` tekrar.

## Tur 41 — Dukascopy'ye dönüş (2026-12-06)

Osman OANDA hesabı açmak istemedi ("hesapsız yol"). Altın için Binance PAXGUSDT önerildi; Osman: "paxg binanceten
alma doğru olmayabilir, güvenilir olandan devam". Tur 39'un hâline dönüldü: üçü de Dukascopy'den (`veri_forex.py`
`FOREX`'te), `veri_paralel.py` üçünü aynı anda indiriyor; `veri_oanda.py` ve `OANDA_PARITELERI` kalktı (git geçmişinde).
İndirme 2026-12-06 00:05'te arka planda yeniden başladı.

## Tur 40 — Altın, GBPUSD, NASDAQ verisi OANDA'dan (2026-12-05)

Dukascopy Tur 39'da üç paralel akışa 3 dakikada parite başına 1 dosya veriyordu (bekletme); 10 yıl 1h + 2 yıl 15m
günler sürecekti. Osman kaynak seçeneklerinden (Dukascopy, HistData: hacimsiz, Yahoo: 15m 60 gün, OANDA) "oanda ile
devam edelim" dedi. Yeni `veri_oanda.py`: v20 API, BID, istek başına 5000 mum, pariteler aynı anda (thread);
1h ve 15m OANDA'dan (ikisi de 10 yıl: 15m'deki 2 yıl sınırı Dukascopy bekletmesi yüzündendi), 4h ve 1D 1h'ten,
seans saati ve dosya biçimi `veri_forex.py`'den (`birlestir`, `seans_saati`, `yaz`). Anahtar `OANDA_ANAHTAR` ya da
git dışı `.oanda-anahtar`. `veri_forex.py` `FOREX`'ten üçü çıktı (iki kaynak aynı dosyaya yazmasın); `veri_paralel.py`
artık EURUSD/DXY için. Uygulamada `OANDA_PARITELERI` (eksik dosya mesajı doğru betiği söylesin). Bekleyen: Osman'ın
anahtarı; sonra indirme, `node test/kos.js emtia-endeks`, yayın.

## Tur 39 — Altın, GBPUSD, NASDAQ ve paralel indirme (2026-12-05)

Osman: "replaya altını da ekler misin, gbpusd nasdaq, ve bunları paralel çalıştır." DXY'nin (Tur 35) yolu:
`veri_forex.py` `FOREX`'e `GBPUSD` (5), `XAUUSD` (3, Dukascopy adı aynı), `NAS100` (Dukascopy `USATECHIDXUSD`, 3).
Uygulamada `VARSAYILAN_PARITELER` sırası BTC, ETH, SOL, EURUSD, GBPUSD, XAUUSD, NAS100, DXY; `PARITE_ONDALIK` GBPUSD 5,
XAUUSD 2, NAS100 2; `PARITE_LOT` GBPUSD 100.000, XAUUSD 100 ons (NAS100 endeks, lot yok). Üçü de `forexMi` → NY+7.
Yeni `veri_paralel.py`: her parite ayrı `veri_forex.py` süreci (aynı anda), çıktı `.onbellek/log/<PARITE>.log`;
süreç inmeyen dosyada çıkarsa 10 dk bekleyip yeniden başlatır (önbellekten devam). Yeni takım `emtia-endeks`
(veri yokken yalnız dosya kontrolleri kırmızı). Başlarken Dukascopy her isteğe 503 veriyordu (önceki indirmelerin
bekletmesi), Dukascopy adları ve ölçekleri bu yüzden veri inince takımın fiyat aralığı kontrolüyle doğrulanacak.

## Tur 38 — CVD denetimi: dönem kopukluğu ve 1W sıfırlaması (2026-12-04)

Osman: "CVD verileri doğru mu, hesaplama ayarlarını kontrol et." Veri ve hesap doğru çıktı: dosyalardaki hacim ve alıcı
hacmi (Binance **spot** klines, indeks 9 taker buy base) BTC/ETH/SOL × 4 dilimde örnek mumlarda API ile birebir; 15m
deltalarının gün toplamı 1D deltasına eşit; canlı mod da spot. İki çizim hatası bulundu ve düzeltildi:
- **Dönem kopukluğu ters yerdeydi.** Lightweight Charts'ta i → i+1 parçasının rengi BAŞLANGIÇ noktasının (i) rengidir
  (küçük bir tuval deneyiyle doğrulandı). Saydamlık yeni dönemin ilk noktasına konduğu için dönem başındaki dikey atlama
  çiziliyor, yeni dönemin ilk parçası gizleniyordu. Artık saydam olan önceki dönemin SON noktası; artımlı ilerlemede o
  nokta yerinde güncellenir. Aynı kök neden **VWAP**'ta (gün/hafta/ay sıfırlaması) ve **Supertrend**'de (yön dönüşü)
  de vardı, ikisi de düzeldi: Supertrend'de i noktası yalnız yon[i] ve yon[i+1] aynı yöndeyse görünür; önceki nokta
  `update(…, true)` (historicalUpdate) ile yeniden yazılır.
- **1W'de CVD görünmüyordu.** `cvdEtkinSifirlama` zincirlenmiyordu: 1W'de "Gün" → "Hafta"da kalıyor, her mum yeni dönem
  sayılıyordu (CVD = tek mum deltası, 486 noktadan 1'i görünür). Artık 1W'de Gün ve Hafta → Hiç; menü notu da doğru.
- Testler: `cvd` (zincir, saydamın yalnız dönem sonunda olması, gün sınırını geçen artımlı = baştan renkler dahil, 1W),
  `gosterge` (VWAP saydam noktası), `klasik` (Supertrend görünen parçaların iki ucu aynı yönde, dönüşü geçen artımlı =
  baştan). Eski kodda bu kontrollerden 12'si kırmızıydı.
- Bilinen fark: bu CVD TradingView'in CVD'siyle (alt dilim mumlarından tahmin) ve vadeli (fapi) CVD'yle birebir tutmaz.

## Tur 37 — Yalnız mevcut seansın çizgileri (2026-12-04)

Osman (ekran görüntüsüyle): "geçmiş seanslardaki açılış kapanışlar gözükmesin, sadece mevcut olanlar gözüksün; Quarterly
Theory'deki True Open'da da sen belirle, o da olsun." Ekranda geçmiş günlerin alınmamış killzone pivotları sağ kenara
kadar uzayıp yığılıyordu. Kararlar:
- **Killzone:** pivot yalnız her killzone'un en son açılmış seansında (`kzSonSeanslar` → anahtar başına `ja`; aralık
  nesnesinde `pivot`). Geçmiş günlerin kutusu kalır (zamanla sınırlı, sağa uzamıyor), çizgisi gelmez. `KZ_GERI_GUN` 2 → 4:
  forexte Pazartesi sabahı en son Londra seansı Cuma'nınki.
- **Quarterly:** True Open ve Q1 çizgileri yalnız sürmekte olan döngünün (`suren`). Sunumdaki örnekler gibi: o günün
  TDO'su Q2'de (00:00) belirir, döngü bitince (18:00) kalkar; Q1'de (Asya) TDO yoktur. Hesap (`qtHesap`) geçmiş döngüleri
  yine döndürür (fiyat testleri onlarla), yalnız çizim ve eksen etiketi `suren`e bakar. Çeyrek ayraçları (zaman) kaldı.
- Testler: `killzone` pivotun her killzone'un son seansında tek olduğunu ve geçmiş kutuların pivotsuz olduğunu,
  `quarterly` çizilenin yalnız süren döngü (tür başına bir) ve eksen etiketleriyle aynı olduğunu sınar.

## Tur 36 — Killzone ve Quarterly yeni görünüm (2026-12-04)

Osman: "kill zone quartl beğenmedim, tasarımları bok gibi; internete bak, mantıklı tasarla, önce 5 seçenek sun." Tam
boy soluk bantlar mumları kapatıyor, fiyat bilgisi taşımıyordu. TradingView'de en çok kullanılanlara bakıldı (TFO
"ICT Killzones + Pivots", EonMetrics, WillyAlgoTrader; Quarterly için "Q1-Q4", "True Opens", Oracle). 5 seçenek
çizildi, Osman **1. Kutu + pivot**'u seçti.
- **Killzone** (`js/gosterge/killzone.js`): bant yerine killzone'un yüksek–düşük kutusu (soluk dolgu, ince kenar), adı
  kutunun üstünde. "Pivotlar" (eski "Yüksek / düşük çizgileri", ayar anahtarı yine `seviye`): yüksek ve düşük kutunun
  sağından uzar, fiyatın ilk değdiği mumda biter; değmediyse grafiğin sağ kenarına kadar. Ekranın solunda kalan
  killzone'ların pivotu da gelsin diye hesap `KZ_GERI_GUN` (2) gün öncesinden başlar (pivot kapalıyken başlamaz).
  `kzAraliklar()` artık `yBit`/`dBit` (alındığı mum, yoksa −1) da döndürür; alınma yalnız `durum.i`'ye kadar aranır.
- **Quarterly** (`js/gosterge/quarterly.js`): renkli çeyrek bantları kalktı; her çeyreğin başında ince kesik ayraç
  (Q2'ninki daha belirgin), adı altta. True Open çizgisinin ucunda yalnız adı; sürmekte olan döngünün True Open'ı fiyat
  ekseninde renkli etiket (`priceAxisViews` → `qtEksenEtiketleri`). Hesap (`qtHesap`) değişmedi.
- Yeni takım `killzone` (7 kontrol: kutu ve pivot alınma anı kaba kuvvetle, geleceğe bakmama, geri sarma, pivot kapalı).

## Tur 35 — DXY (ABD dolar endeksi) (2026-12-04)

Osman: "dxy grafiğini de ekle." Kaynak Dukascopy `DOLLARIDXUSD` (denendi: 2024-01 saatlik dosyası 744 kayıt, 462'si hacimli,
fiyat × 1000, yani 3 basamak; `USDX` 404). EURUSD'nin (Tur 29-30) yolu: `veri_forex.py` `FOREX` artık
`parite → (Dukascopy adı, ölçek)`; `python veri_forex.py DXY` → `veri/DXY_*.js`, önbellek `.onbellek/dukascopy/DXY/`.
Betikte iki düzeltme: saatlik dosyası boş ay yalnız son iki ayda günlerden kurulur (eskiden her boş ay için gün gün
sorardı; verisi 10 yıldan geç başlayan DXY'de binlerce boş istek olurdu); dakika indirmesi saatlik verinin ilk gününden
geriye gitmez. Uygulamada: `VARSAYILAN_PARITELER`'e DXY, `PARITE_ONDALIK.DXY = 3`, yeni `PARITE_LOT` (yalnız EURUSD
100.000; risk panelinde lot yalnız orada). DXY Binance kümesinde değil, `forexMi` → NY+7 seans saati, canlı/footprint/
likidasyon kaynağı yok. Yeni takım `dxy` (veri yokken yalnız dosya kontrolleri kırmızı). Veri indirmesi EURUSD'ninkinden
sonra arka planda.

Aynı gün: forex 15m'si (30m/90m de) yalnız son 2 yıl (`DAKIKA_YIL = 2`). Dukascopy bekletmesiyle saatte ~25-30 gün
dosyası iniyordu; 10 yıl (~3100 gün) parite başına 4-5 gün sürecekti. Osman: "15m 2 yıl olsun". 1h/4h/1D 10 yıl kalır.

## Tur 34 — Quarterly Theory göstergesi (2026-12-04)

Osman: "bunun indikatörünü yazar mısın, replay'e de yap" (Winning Circle'ın Quarterly Theory sunumu, vault
`📈 800-Trade/Winning Circle/Teknik Analiz/Quarterly Theory.md`). Göstergeler → Seanslar ve zaman → **Quarterly Theory**
(`js/gosterge/quarterly.js`, killzone'un kalıbı: mum serisine bağlı alt katman, NY saati `nySaati`/`nydenGrafik`).
Sunumdaki tanımlar: döngü = 4 çeyrek, True Open = Q2'nin açılışı. Gün 18:00 NY'de açılır, bir günün açılışı bir önceki
akşam 18:00; bu yüzden TWO = Salı'nın açılışı = Pzt 18:00, TMO = 2. Pazartesinin açılışı (Pazar 18:00), TYO = Nisan'ın
ilk Pazartesisinin açılışı. Yıl çeyrekleri takvim (Oca/Nis/Tem/Eki 1'i, bir önceki akşam 18:00). Hafta döngüsünde Cuma
ve hafta sonu bantsız; TWO çizgisi Cuma 18:00'e kadar (sunum: Cuma Q4'ün uzantısı). Saf hesap `qtDongu(tur, ny)`.
Çizilecekler `qtHesap()`: bantlar (kesirli dizi indeksi; mum sınırına düşmeyen an mumun içinde oranıyla), True Open
çizgileri, Q1 ekstremleri; hepsi `durum.i + 1`'de kesilir (gelecek sızmaz), True Open fiyatı Q2 anı açılmış son mumun
kapanışından önceyse. Fiyat: grafiğin mumu tam Q2 anında açılıyorsa onun açılışı, değilse 15m verisinden (`qtInce`,
bellekte yoksa `veriYukle` ile istenir); o da yoksa çizgi çizilmez (yanlış fiyat yerine hiç). Dilim kuralı: çeyrek en az
iki mum (`qtDilimeUyar`); Otomatik bant 2h'e kadar Gün, 4h–6h Hafta, 12h–1D Ay, 1W Yıl. Ayar `ayar.quarterly`
(`bant`, `tso`…`tyo`, `q1`). Bilinen sınır: canlı modda 15m verisi bellekte değilse mum sınırına düşmeyen True Open
çizilmez; ekranda 600'den çok döngü varsa o katman çizilmez. Yeni takım `quarterly` (31 kontrol); gösterge listesini
sayan `hacim-profili`, `likidasyon`, `stil` takımlarına `quarterly` eklendi.

## Tur 33 — Sekme başına mod: canlı / replay (2026-12-04)

Osman: "backtest için ikinci grafik açtım; Ana canlı ama ikisi aynı hareket ediyor, Ana'yı canlıya alınca backtest de
canlıya geçiyor; ayır." (İkinci grafik = Tur 17'nin çizim sekmesi; iki soruyla netleşti.) Tur 17'de mumlar, zaman dilimi
ve replay sekmelerde ortaktı. Şimdi `js/sekme.js` her sekmenin modunu `ayar.sekmeModu["parite~id"]`'de tutar:
`{ replay, zd, saat, oturum }` (canlıda yalnız replay + zd). `sekmeGec`: çıkılan sekmenin modu kaydedilir
(`sekmeModuKaydet`), çizimler değişir, girilen sekmenin modu uygulanır (`sekmeModuUygula`): replay ise oturumu geri
yüklenir, `durum.replay = true`, `yukleVeKonumla(parite, zd, saat)`; canlı ise oturum ekrandan silinir (replay sekmesinin
oturumu kendi kaydında, `replayBitir` çağrılmaz) ve canlıya geçilir. Kaydı olmayan sekme grafiği devralır (yeni sekme ve
bu sürümden önceki sekmeler). Sekme kapatılınca modu silinir; etkin sekme kapanırsa komşunun modu uygulanır. Yenilemede
etkin sekmenin hâli eskisi gibi `backtest-replay-konum`'dan gelir. Bilinen sınır (Tur 17'den): sekmede açık işlem ya da
bekleyen emir varken sekme değişmez; Ana'da canlı Long/Short açıkken backtest sekmesine geçilemez. Yeni takım `sekme-mod`
(15 kontrol).

## Tur 31 — 90m zaman dilimi (2026-12-04)

Osman: "90 dk grafikleri ekle replaye." Üst çubukta 1h ile 2h arasında **90m** (on dilim). Dosya yok: 15m'den birleşir
(`ZD_KAYNAK["90m"] = "15m"`, Tur 27'nin yolu). Kova günün başına hizalı (86400 / 5400 = 16): kriptoda 00:00 UTC, forex'te
seans saatinde 00:00 = NY 17:00; ikisi de TradingView'in 90m mumlarıyla aynı yerde açılır. Binance'in 90m aralığı yok, o yüzden
canlı mod için `js/canli/binance.js`'e `bnTuretilmis` katmanı: `bnEksikMumlar(…, "90m")` 15m mumlarını sonZaman'dan sonraki
ilk kovanın başından ister ve birleştirir (süren kova açık mum); `bnAkis(…, "90m")` 15m akışına bağlanır, kovanın parçalarını
biriktirip 90m mumu gönderir; kovanın ortasında bağlanınca önceki parçalar REST'ten tamamlanmadan mum göndermez (yarım kova
yanlış açılış/yüksek/düşük verirdi), son 15m parça kapanınca 90m mum kapanır. Eskiler `bnEksikMumlarHam` / `bnAkisHam`.
Likidasyon OI periyodu 30m; hacim profili 90m'de de daha ince dosya dilimini seçebilir; Defter ve Günlük listelerine eklendi.
Bilinen sınır: yan bölmede 90m, ana dilim 1h iken oluşan 90m mumu 1h'lik parçalardan kurulur ve 1h, 90m'yi bölmediği için
kovanın ortasından başlayan 1h mumu sayılmaz (geleceği sızdırmaz, yalnız oluşan mum geç dolar). Testler: `zd-turetilmis`
(gerçek veride 15m → 90m → 1D, Binance'in 1D mumlarıyla birebir), `binance` 7c (REST ve akış), `forex` (NY 17:00 hizası).

## Tur 28 — Ekran görüntüsünde çizimler (2026-12-04)

Osman: "backtestte ekran görüntüsü alırken çizimlerim belli olmuyor." Neden: çizimler kütüphanenin üst (`top`)
katmanında çiziliyor; `takeScreenshot()` argümansız çağrılınca bu katmanı almıyor (imza
`takeScreenshot(addTopLayer = false, includeCrosshair = false)`, Tur 8'deki yorum yanlıştı). Düzeltme
`js/ekran-goruntusu.js`: `takeScreenshot(true)`; artı imleci yine dışarıda; çekim anında seçim ve üzerinde olma geçici
bırakılır (tutamaklar görüntüye girmez), sonra geri gelir. Test (`gizle-kilit`): mor yatay çizgi PNG'nin grafik alanında
görünüyor, üst katmansız çağrıda sıfır piksel (eski hatanın kanıtı), seçim geri geliyor. Bütün takımlar 55/55, 4231 kontrol.

## Tur 27 — Yeni zaman dilimleri: 30m, 2h, 6h, 12h, 1W (2026-12-03)

Osman: "replaya 30 m ve daha fazla time frameler ekle." Üst çubukta artık dokuz dilim: 15m 30m 1h 2h 4h 6h 12h 1D 1W.
Yeni veri indirilmedi: türetilmiş dilimler dosyası olan dilimden birleştirilir (`js/hesap/zd-birlestir.js`, saf; `ZD_KAYNAK`:
30m ← 15m, 2h ← 1h, 6h ← 1h, 12h ← 4h, 1W ← 1D). `veriYukle` sonucu `window.VERI`'ye koyar, gerisi dosyadan gelmiş gibi
çalışır. Birleştirme kuralı omOlusan'la aynı (hacimsiz yer tutucu mumlar OHLC'ye girmez). Gerçek veride 15m→1h, 1h→4h,
4h→1D birleştirmesi Binance'in kendi mumlarıyla açılış/yüksek/düşük/kapanış/hacim birebir aynı (test). Haftalık mum Pazartesi
00:00 UTC'de açılır: `zdKova` 4 gün kaydırır; aynı kayma olusan-mum, yan-grafik (oluşan mum, artı imleci) ve footprint kovasında.
Canlı mod: Binance aralıkları eklendi (30m, 2h, 6h, 12h, 1w). Likidasyon OI periyodu, VWAP varsayılan çapası (6h/12h: hafta,
1D/1W: ay), kör biçim ve üst çubuk tarihi (1D ve üstü yalnız gün) süreye göre. Defter ve Günlük'ün zaman dilimi listelerine de
eklendi. 1m/5m eklenmedi: ayrı veri indirmesi ister. Yeni takım `zd-turetilmis` (27 kontrol).

## Tur 26 — Trend tabanlı Fibonacci uzatması (2026-12-03)

Osman: "replay'e trend tabanlı fibonacci uzatması toolunu ekle." Araç `fib-uzatma` (`js/cizim/araclar/fib.js`, düzeltmenin
altında, kısayolu yok). Üç tık: A hareketin başı, B sonu, C geri çekilmenin bittiği yer; seviye d'nin fiyatı C + (B − A) × d.
Seviyeler C'den sağa, AB'nin mum genişliği kadar (en az 10 mum) uzanır. Varsayılan açık: 0 · 0,382 · 0,618 · 1 · 1,272 ·
1,618 · 2 · 2,618 (kapalı: 0,236 · 0,5 · 0,786 · 3,618 · 4,236). Çizim ve tutma düzeltmeyle ortak (`fibCiz`, `fibIsabet`;
uzatma yerleşime sanal iki noktalı bir çizim verir: `fuSanal`). Ayar penceresi ortak: `fibAyarAc(c, tur)`, türün farkları
`FIB_TURLERI`'nde (kendi varsayılanı `ayar.stil["fib-uzatma"]`, kendi şablonları ve hazırları, Ters çevir yok).
Genel kodda: köşe köşe türlere `enAz` / `enCok` (fare.js): `enCok` köşede kendiliğinden biter, `enAz`'dan azla Enter, sağ
tık ya da çift tık kaydetmez, kapalı şekil yalnız sınırsız türde. Yeni takım `fib-uzatma` (19 kontrol); `cizim` araç listesi.

## Tur 25 — Fırça (2026-12-01)

Osman: "replay'e fırça ekle, çizim için 2-3 seçenek olsun." Yeni dosya `js/cizim/araclar/firca.js`, üç araç: **Fırça** (B, ince
düz çizgi), **Vurgulayıcı** (kalın, yarı saydam kalem; renk + opaklık, kalınlık 6–24 px), **Ok fırçası** (ucunda ok başı).
Genel kodda yeni oluşturma türü `nokta: "serbest"` (js/cizim/fare.js "Serbest çizim"): basılı sürükle, bırakınca biter; tek
tık çizmez; tekerlek yakınlaştırır. Noktalar muma yapışmaz (`serbestNoktaBul`, js/cizim/cekirdek.js); bitince türün
`olusunca(c)`'si noktaları sadeleştirir (RDP, 0,6 px). Gövdeden taşınır, Ctrl+Z ile geri alınır. stil.js: kalınlık
alanına türün kendi seçenekleri (`secenekler`). Yeni takım `firca` (11 kontrol); `cizim` ve `dayaniklilik` araç listeleri.

## Tur 24 — Kutu metninin hizası (2026-12-01)

Osman: kutu metni hep solda kalıyor, kutu ekranın solundan taşınca görünmüyor. Çubuğa üç hiza düğmesi
(sol / orta / sağ) eklendi: yeni stil tipi `hiza` (js/cizim/stil.js), kutuda alan `metinHiza`; şablona ve
varsayılana girer. Metin kutunun **ekranda görünen** kısmına göre hizalanır, sol hizada da kutu ekranın
solundan taşarsa metin ekranın içinden başlar. Test: `test/takimlar/kutu-hiza.test.js`; stil ve
ozellestirme beklentileri güncellendi. Bütün takım: 52 takım, 0 hata.

## Tur 23 — Canlıda Long/Short (2026-12-01)

Osman'ın isteği: "Long/Short yalnız replay'de değil canlıda da kullanılsın, işlem kurgularken kullanacağım; replay'de
çalışan her şey canlıda da çalışsın." Karar (Osman seçti): canlıda kutu takip etsin, deftere yazmasın. `pozisyon.js`:
replay kapısı kalktı; canlıda giriş oluşmakta olan mumun son fiyatı (`canli: true`), değerlendirme `mum` olayında az önce
KAPANAN mumla (`j = durum.i - 1`), kapanış deftere ve oturuma yazılmaz, Olaylar'a "Canlı işlem kapandı". `sonMum`'da Emir
paneli yenilenir (anlık net). Emir paneli canlıda "bos" (ayrı açıklama metni). `olaylar.js`: canlıda olay zamanı şimdiki an.
Diğer replay-yalnız yerler tarandı: yalnız replay kontrolleri (geri/sonraki/oynat), kör başlangıç ve geleceği gizleme
kesimleri; bunlar doğası gereği replay'e ait. `pozisyon` takımında "replay kapalıyken açılmaz" yerine canlı akış testi;
`masa` takımında Emir durumu.

## Tur 22 — Çizimde geri al / ileri al (2026-12-01)

Osman'ın isteği: "yanlışlıkla kutuyu kaydırıyorum, Ctrl+Z ile eski yerine gelsin." `js/cizim/geri-al.js`: `cizimKaydet`
(cizim/cekirdek.js) her kayıttan sonra `cizimGecmisi.degisti()`'yi çağırır; bir sonraki görevde etkin listenin (parite ya da
sekme) görüntüsü son hâlle karşılaştırılır, farklıysa eski hâl geri alma yığınına (anahtar başına 100 adım). Ctrl+Z geri,
Ctrl+Y / Ctrl+Shift+Z ileri. Sürükleme bırakınca tek adım. Long/Short (grup "islem") görüntüye girmez, geri almadan
etkilenmez (defter, stop/hedef denetimi). Köşe köşe çizim sürerken Ctrl+Z eskisi gibi son köşeyi siler. Geçmiş sayfa
yenilenince sıfırlanır. Yeni takım `geri-al` (17 kontrol); `cizim` takımında yardım listesi güncellendi.

## Tur 21 — Sabit aralık Market Profile (2026-12-01)

Osman'ın isteği: Market Profile'ı hacim profili gibi kendisi ekleyebilsin. Yeni çizim aracı `js/cizim/araclar/tpo-araligi.js`
(tuş `U`, hacim profilinin altında): iki mum seç, aradaki süre periyotlara (30m/1h/4h) bölünür, A harfi seçilen ilk mumun
açılışı. Satır adımı aralığın kendi fiyat aralığından (aralık / satır, yuvarlak sayı). Kaynak dilim göstergenin `mpKaynak`
kuralıyla; ince veri aralığı kapsamıyorsa grafiğin mumları. Çizim nesnesi hacim-araligi ile aynı biçim (`n`, `sure`).
Göstergedeki satır çizimi ortak `mpSatirlariCiz`'e ayrıldı (gösterge ve araç aynı görsel dil). Ayar penceresi: periyot,
satır, değer alanı, Blok/Harf, IB (+renk), VAH/VAL rengi, sağa uzat, etiketler. Yeni takım `tpo-araligi` (22 kontrol:
bağımsız hesapla eşitlik, replay sızıntısı, ayar, yenileme, silme); `cizim` ve `dayaniklilik` araç listeleri güncellendi.

## Tur 20 — Market Profile / TPO (2026-12-01)

Osman'ın isteği: replay'e market profile aracı. Göstergeler → Hacim ve VWAP → **Market Profile (TPO)** (`js/hesap/market-profili.js`
saf hesap + `js/gosterge/market-profili.js`). Görünen her oturum (UTC gün / hafta) periyotlara (30m / 1h / 4h) bölünür, harf
başına TPO; POC, VAH/VAL (%70, CME kuralı, hacim profiliyle ortak), IB (ilk saat), açılış/kapanış çentikleri; Blok ya da Harf
görünümü; son oturumun POC/VAH/VAL'i eksende. Kaynak 15m (hpVeri), replay'de kesim replay saati, satır adımı önceki oturumdan.
Yeni takım `market-profili` (27 kontrol); `hacim-profili` ve `stil` takımlarının gösterge listesine eklendi.

## Tur 19 — Kutuya orta çizgi (2026-12-01)

Osman'ın isteği: kutulara %50 orta çizgisi. `js/cizim/araclar/kutu.js`: yeni anahtar `stil.orta` ("Orta çizgi (%50)");
açıkken iki fiyatın ortasında kesik çizgi, sağ ucunda "%50  fiyat" (kutu darsa yazı çıkmaz), fiyat ekseninde etiket
(`eksen`). Şablona ve varsayılana girer. Yeni takım `kutu-orta` (10 kontrol).

## Tur 18 — Yatay ışın ve grafik özelleştirme (2026-12-01)

Osman'ın isteği: yatay ışın aracı; grafiğe sağ tıkla arka planı ve görünüşü değiştirmek. Yapılan:
`js/cizim/araclar/yatay-isin.js` (tuş `J`, sıra yatay çizginin hemen altı) ve `js/grafik-ayar.js` (boş yere sağ tık →
pencere: arka plan, ızgara renk/gizle, mum renkleri, Varsayılana dön). Renkler `ayar.grafikRenk[tema]`'da;
`js/grafik.js renkler()` üstüne katar, böylece yan bölmeler ve hacim de aynı renkle boyanır. `fare.js`: isabet yoksa
sağ tık `bosSagTik` yayar. Yeni takım `grafik-ayar` (15 kontrol); `cizim` takımında araç listesi ve sağ tık güncellendi.

## Tur 17 — Çizim sekmeleri (2026-12-01)

Osman'ın isteği: "backtest yaparken güncel çizimlerimi siliyorum; aynı grafiği farklı sekmelerde açmalı, silmedikçe
kalmalı." Yapılan: `js/sekme.js` + `css/sekme.css`. İkinci satırın sağında sekme şeridi: Ana (eski çizimler aynen) +
"+" ile açılan sekmeler. Sekme başına ayrı çizim listesi (`depo["parite~id"]`), liste ve etkin sekme `ayar.sekmeler`'de
(yenilemede kalır). Çift tık ad, × / orta tık kapatır (çizimleri silinir, onaylı). Açık işlem / bekleyen emir varken
sekme değişmez (stop/hedef denetimi yalnız etkin sekmeye bakar). `cizim/cekirdek.js`: `cizimler()` anahtarı sekmeden
alır, sekme modülü patlarsa Ana'ya düşer; `cizimListesiYaz()`. `fare.js` ve `cubuk.js` artık `depo[durum.parite]`'ye
doğrudan yazmıyor. Yeni takım `sekme` (22 kontrol). Mumlar, zaman dilimi, replay, göstergeler sekmeler arasında ortak.

## Tur 16 — Çoklu grafik, tek replay saati (plan, 2026-11-29; onay bekliyor)

Kaynak: vault `🏰 300-Projects/backtest-defteri/Darvas Replay İnceleme.md`. Darvas'ta yan yana grafikler tek bir imleç
zamanıyla birlikte ilerliyor ama mumları **açılış** zamanına göre kestikleri için büyük dilimdeki mum geleceği gösteriyor.
Biz aynı fikri sızıntısız yaparız: büyük dilimin **oluşmakta olan** mumu küçük dilimin kapanmış mumlarından kurulur
(TradingView'in yaptığı gibi).

**Amaç:** 4h'te replay oynarken yanda 15m ve 1D aynı anda, aynı saatte ilerlesin; hiçbir bölmede `replaySaati()`'nden
sonraki fiyat görünmesin.

**Kapsam kararı (v1):** Ana grafik bugünkü gibi kalır: çizimler, göstergeler, Long/Short, Emir, kör mod, canlı mod
yalnız onda. Yan bölmeler **izleyicidir**: mum + hacim, kendi zaman dilimi seçicisi, parite anayı izler. Böylece
tek örnek (`grafik`, `mumSerisi`) varsayan onlarca dosyaya dokunulmaz; iş iki yeni dosya ve küçük bağlantılardır.
Çizimlerin yan bölmede görünmesi v1'de yok (aday, aşağıda).

### Parçalar

| # | Parça | Dosya | Kim |
| --- | --- | --- | --- |
| 16a | Saf hesap: oluşan mum | `js/hesap/olusan-mum.js` + `test/takimlar/olusan-mum.test.js` | Gemini işçisi |
| 16b | Yan bölmeler ve yerleşim | `js/yan-grafik.js`, `css/yan-grafik.css`, `replay.html`'de bir `<script>` ve `#grafik-alan` ızgarası | Gemini işçisi |
| 16c | Kör mod ve artı imleci eşzamanı | `js/kor.js`'e küçük dışa açılım, `js/yan-grafik.js` | Claude |
| 16d | Canlı modda yan bölme | `js/yan-grafik.js` (canlı API'si: `bnEksikMumlar`, `bnAkis`) | Gemini işçisi |
| 16e | Denetim, GELISTIRME.md, yayın | eleştirmen + `.\yayinla.ps1` | Claude |

**16a — `omYanGorunum(ana, anaZd, yan, yanZd, saat)`** (DOM ve grafik bilmez). Girdi: ana ve yan dilimin mum dizileri
(`[t, a, y, d, k, h, …]`), `ZD` süreleri, replay saati. Çıktı: `{ son, olusan, eksik }`.
- `son`: yan dizide kapanışı (`t + yanZd`) `saat`'ten önce ya da o anda olan son mumun indeksi (ikili arama).
- `olusan`: yan dilim anadan büyükse ve `saat` bir yan mumun içine düşüyorsa, o mumun açılışından `saat`'e kadar
  kapanmış **ana** mumlarından kurulan mum: açılış = ilk ana mumun açılışı, yüksek/düşük = en uç, kapanış = son ana
  mumun kapanışı, hacim (ve varsa alıcı hacmi) toplamı. Yan dilim anadan küçük ya da eşitse `null` (sınırlar çakışır).
- `eksik`: yan dizide `saat`'in hemen öncesine ait mum yoksa (dosya erken bitiyor, canlıda henüz gelmedi) `true`.
Testler: (1) **sızıntı yok:** `saat`'ten sonra kapanan bütün ana ve yan mumlar rastgele değiştirilince çıktı aynı
kalır; (2) **gerçek veriyle eşitlik:** BTC 15m→1h, 1h→4h, 4h→1D için 500 rastgele noktada, yan mum kapanışına denk
gelen anda kurulan mum dosyadaki mumla aynı (açılış/yüksek/düşük/kapanış birebir, hacim kayan nokta toleransıyla);
(3) dilim sınırında, ilk mumda, boş dizide, `saat` veri dışındayken davranış; (4) 1 milyon mumda 1 ms altı.

**16b — Yan bölmeler.** Üst araçlarda **Yerleşim** düğmesi: Tek (bugünkü), İkili (ana solda, bir yan bölme sağda),
Üçlü (ana solda büyük, sağda iki yan bölme üst üste). Seçim ve her bölmenin zaman dilimi `ayar`'da saklanır;
varsayılan Tek, yani güncelleme kimsenin ekranını değiştirmez. Her yan bölme: kendi Lightweight Charts örneği, mum +
hacim serisi, köşede zaman dilimi seçici (15m/1h/4h/1D, ana dilim seçilebilir ama anlamsız olduğu için soluk),
Masa renkleri ve tema olayı. Olaylar:
- `kurulum` (parite/zd değişti, replay başladı/bitti, **geri** — `geri()` zaten `kurulum` yayıyor): yan veriyi
  `veriYukle(parite, yanZd)` ile al, `omYanGorunum` ile son 3000 mumu + oluşan mumu `setData` ile ver.
- `mum` / `sonMum`: yalnız son mumu `series.update` ile yaz (oluşan mum değişti ya da yeni yan mum kapandı); tam
  `setData` yok, hız için. 8× oynatmada (20 mum/sn) `test/olcum/oynatma.js` ölçümü Tek düzene göre en çok %15 yavaşlar.
- Replay kapalıyken saat yine `replaySaati()`: ana dizinin son mumu, yani en yeni an.
- `eksik` ise bölmede "Bu zaman dilimi için bu tarihte veri yok" yazısı; ana grafiğin oynatmasını **durdurmaz**
  (Darvas durduruyor; bizde yan bölme izleyici olduğu için gerek yok).
- Dar ekranda (genişlik < 1100 px) yan bölmeler gizlenir, Yerleşim düğmesi soluk olur ve neden yazar.
- Bir yan bölme patlarsa yalnız o bölme boş kalır (`guvenli`), ana grafik sürer. Modül çekirdek değildir.
Testler: düzen kaydı ve geri yükleme, parite değişince bölmenin yenilenmesi, `geri()` sonrası bölmede gelecek mum
olmaması, ana grafik `durum.i`'nin bölmelerden etkilenmemesi, bölme patlatılınca ana oynatmanın sürmesi.

**16c — Kör mod ve imleç.** `js/kor.js`'e `korBicimleri()` eklenir (eksen ve imleç biçimleyicileri); yan bölmeler
kör seansta tarihleri aynı biçimde gizler. GELISTIRME.md'deki "başka modül bu iki biçimleyiciyi değiştirmez" kuralı
korunur: yan bölmeler bunları değiştirmez, yalnız kullanır. Artı imleci eşzamanı: anada fare hangi mumun üstündeyse yan
bölmelerde aynı saate dikey çizgi (`setCrosshairPosition`), tersi de. Test: kör seansta yan bölmenin ekseninde yıl/ay yok.

**16d — Canlı mod.** Yan dilim anadan büyükse oluşan mum anadaki canlı mumdan kurulur (ek ağ isteği yok). Küçükse yan
bölme kendi eksik mumlarını `bnEksikMumlar` ile bir kez çeker ve kendi `bnAkis` akışını açar; düzen Tek'e dönünce ya da
bölme kapanınca akış kapanır. Binance sınırı için aynı anda en çok 3 akış. Bu parça limit darsa sonraki tura kayabilir;
16a–16c kendi başına çalışır (canlıda küçük dilimli yan bölme "veri yok" der).

**16e — Kapanış.** `node test/kos.js` 0 hata, eleştirmen denetimi, GELISTIRME.md'ye dosyalar ve kurallar
("yan bölme izleyicidir, `durum`'a yazmaz"), yayın.

### Kararlar (Osman, 2026-11-29: "onaylıyom başla")

Plan olduğu gibi onaylandı: yerleşim Tek / İkili / Üçlü; yan bölmede çizim v1'de yok; 16d limit yeterse bu turda.

### 16 sözleşmesi (işçiler bunu okur)

**Ortak:** klasik `<script>`, ES modülü yok, `file://` ile çalışır. GELISTIRME.md'deki üç ilke ve ön ek kuralı geçerli.
Mum dizisi biçimi `[t, a, y, d, k, h, (alici)]`, `t` saniye cinsinden açılış zamanı (UTC). `ZD` = `{ "15m": 900, "1h": 3600,
"4h": 14400, "1D": 86400 }` (`js/grafik.js`). Bütün dilimler birbirini tam böler ve UTC'ye hizalıdır.

**16a, `js/hesap/olusan-mum.js`** (yalnız bu dosya ve `test/takimlar/olusan-mum.test.js`; ön ek `om`). Saf: DOM, `durum`,
`grafik` kullanmaz. Son satır `modulHazir("olusan-mum");` ama `typeof modulHazir === "function"` ise (Node'da `t.betik` ile de
yüklenebilsin).
- `omSonKapanan(dizi, zd, saat)` → kapanışı (`t + zd`) `saat`'e eşit ya da küçük son mumun indeksi, yoksa `-1`. İkili arama.
- `omOlusan(ana, anaZd, yanZd, saat)` → `yanZd > anaZd` ve `saat`, açılışı `b = floor((saat-1)/yanZd)*yanZd` olan yan mumun
  içine düşüyorsa (`b < saat <= b + yanZd`; kapanış anı dahil, `omYanGorunum` o mum dosyada varsa `olusan`'ı `null` yapar), `ana` dizisinde açılışı `>= b` ve kapanışı `<= saat` olan mumlardan kurulan
  `[b, a, y, d, k, h, alici?]`; hiç ana mum yoksa ya da koşul tutmuyorsa `null`. Alıcı hacmi yalnız bütün parçalarda varsa toplanır.
- `omYanGorunum(ana, anaZd, yan, yanZd, saat)` → `{ son, olusan, eksik }`. `son = omSonKapanan(yan, yanZd, saat)`;
  `olusan = omOlusan(...)` ama yan dizide o açılışta (`b`) kapanmış mum varsa `null`; `eksik`: `yan` boşsa, ya da `son === -1`,
  ya da yan dizinin `son` mumunun kapanışından `saat`'e kadar `yanZd`'den uzun boşluk varsa ve `olusan` da `null`sa `true`.
- Testler (`t.betik` ile Node içinde + gerçek veri `veri/BTCUSDT_*.js`, çözücü `veri.js`'teki `veriCoz`): sızıntı yok (saatten
  sonra kapanan mumlar rastgele bozulunca çıktı aynı), gerçek veriyle eşitlik (15m→1h, 1h→4h, 4h→1D; her biri 500 rastgele
  yan mum kapanışında `omOlusan(..., saat = kapanış)` dosyadaki mumla aynı: a/y/d/k birebir, hacim 1e-6 göreli tolerans),
  sınırlar (ilk mum, boş dizi, `saat` verinin dışında, `yanZd <= anaZd`), hız (1 milyon mumda `omSonKapanan` < 1 ms).

**16b, `js/yan-grafik.js` + `css/yan-grafik.css`** (bunlar, `replay.html`'e bir `<script data-modul="yan-grafik">` ve bir
`<link>` satırı, `#grafik-alan` içine yan bölme kabı, `test/takimlar/yan-grafik.test.js`; ön ek `yg`). Çekirdek modül değil.
`js/hesap/olusan-mum.js`'ten yalnız `omYanGorunum`'u kullanır; `replay.html`'de ondan sonra yüklenir.
- `#ust-araclar`'a **Yerleşim** düğmesi (`#yerlesim-dugme`), açılır menü: Tek, İkili, Üçlü. `ayar.yerlesim = { duzen:
  "tek"|"ikili"|"uclu", zd: ["1D", "15m"] }`, `ayarKaydet()`. Varsayılan `tek`: hiçbir şey değişmez.
- İkili: `#grafik` solda (~%62), bir yan bölme sağda. Üçlü: `#grafik` solda (~%62), sağda iki bölme üst üste. Bölmeler
  arasında ince ayraç (sürükleyerek boyutlandırma v1'de yok). Ana grafik `autoSize` olduğu için kendini uyarlar.
- Her yan bölme: kendi `LWC.createChart` örneği (ana grafikle aynı seçenekler: `localization`, `timeVisible`, Masa renkleri
  `renkler()`, `tema` olayında yeniden boyanır), mum + hacim serisi, sol üst köşede zaman dilimi seçici (15m/1h/4h/1D),
  `rightOffset` 5.
- Saat her zaman `replaySaati()` (replay kapalıyken `durum.i` son mum olduğu için en yeni an).
- `kurulum`: `veriYukle(durum.parite, zd)` (Promise; hata → bölmede "Veri dosyası yok"), `omYanGorunum(durum.mumlar,
  ZD[durum.zd], yan, ZD[zd], saat)`, `yan[max(0, son-2999) .. son]` + `olusan` → `setData`; görünüm sağa yaslanır.
- `mum` ve `sonMum`: aynı hesap; yalnız son bir iki noktayı `series.update` ile yaz (yeni yan mum kapandıysa önce onu, sonra
  oluşanı). Tam `setData` yalnız `kurulum`'da. Bir yarış olmasın diye her `kurulum`'da artan bir sayaçla eski `veriYukle`
  sonuçları yok sayılır.
- `eksik` ise bölmenin ortasında "Bu tarihte bu zaman diliminin verisi yok"; ana oynatma etkilenmez.
- Genişlik < 1100 px: yan bölmeler gizli, düğme soluk, ipucunda neden. Bölme hatası `guvenli("yan-grafik", ...)` ile yalıtılır.
- **Yasak:** `durum`'a, `grafik`'e, `mumSerisi`'ne, `ayar`'ın başka alanlarına yazmak; başka dosyanın iç işlevini çağırmak;
  `js/kor.js`'in biçimleyicilerini değiştirmek. Test, ana `durum.i`'nin ve oynatmanın bölmelerden etkilenmediğini, `geri()`
  sonrası bölmenin son noktasının `replaySaati()`'nden sonra kapanan fiyat içermediğini, düzen kaydının yenilemede
  geri geldiğini ve bir bölme patlatılınca ana oynatmanın sürdüğünü sınar.

**16c** (lider): `js/kor.js`'e `korBicimleri()`; yan bölmelerde kör tarih gizleme ve artı imleci eşzamanı.
**16d** (16b'nin işçisi, 16b bittikten sonra): canlı modda küçük dilimli yan bölme.

### Sonuç (2026-11-29)

Bitti. İşçiler: 16a, 16b, 16d ve denetim düzeltmeleri Gemini (`gemini-pro-orchestrator-neon`), 16c Claude, denetim Opus
eleştirmen (iki tur; ilkinde sızıntı yok, 2 orta + 8 küçük bulgu, hepsi düzeltildi). Sözleşmeden bilinçli sapmalar:
`omOlusan` kapanış anını da kapsar; aralıkta hacimli mum varsa OHLC yalnız hacimli mumlardan (Binance'in hacimsiz yer
tutucu mumları önceki kapanışın kopyası); canlı modda küçük dilimli bölmenin saati kendi son canlı mumudur (canlıda
gelecek yok). Aynı küçük dilimi seçen iki bölme tek Binance akışını paylaşır. Kalan küçük not: bir akış hata verip başka
bölme aynı anahtarla yenisini açarsa ilk bölme sonraki `kurulum`'a kadar canlı mum almaz (akış sızmaz).
Kör seansta "veri yok" dönemi ele verebilir mi diye bakıldı: bütün dilimler aynı tarihte başlıyor (BTC 2017-08-17,
SOL 2020-08-11) ve kör başlangıç en az 300 mum içeride, yani olmuyor.

Aynı turda (Osman'ın isteği): **Fibonacci** artık yalnız seviye çizgilerinden, trend çizgisinden, etiketlerinden ve uç
tutamaklarından tutulur; seviyelerin arası boştur, orada başka çizim yapılabilir (`js/cizim/araclar/fib.js`, isabet ve
çizim aynı `fibYerlesim`'i kullanır; Opus işçi). Kutu, hacim aralığı, kanal, ölçüm, kapalı polyline hâlâ içinden tutulur
(değiştirilmedi). **Açık kaynak hazırlığı:** MIT `LICENSE`, `vendor/LIGHTWEIGHT-CHARTS-LICENSE` ve `-NOTICE`, yardım
penceresinde atıf (`.atif`), README'de yatırım uyarısı, Veri ve Lisans bölümleri, `taslak/cikti/` git dışında.

### Sonraki adaylar (bu turda değil)

- Ana grafikte zaman dilimi değiştirince büyük dilimin oluşan mumunu da göstermek (bugün gizleniyor). 16a'nın hesabı
  hazır olacak ama `durum.i` dizi indeksi olduğu için ana grafikte "dizide olmayan son mum" ayrı bir iş.
- Kör seansta "başka rastgele yere atla": şu anki konumun ±max(20 mum, verinin %5'i) çevresi hariç (Darvas'taki kural).
- Kısayollar: `[` `]` hız (bugünkü `+` `-` de kalır), `T` başlangıcı yeniden seç.

## Tur 15 — Kör başlangıç (2026-11-26)

Osman: "kör başlangıçla başla" (Alfred'in önerisi: elle backtest'te sonradan bilgiyi kırmak). `js/kor.js`, `css/kor.css`:

- Üst araçlardaki göz düğmesi replay'i rastgele bir mumda başlatır: solunda en az 300 mum geçmiş, sağında en az 300
  açılacak mum. Açık işlem ya da bekleyen emir varken başlamaz (replay'in engelleri).
- Seans boyunca gizli: zaman ekseninin tarihleri (yalnız gün adı ve saat, ör. "Pzt 14:00"; seans saati önemli olduğu için
  saat kalır), imleç etiketi, alt şeritteki replay saati, konum çubuğu ve yıllar, Tarihe git, Oturum başlangıcı, işlem ve
  olay satırlarındaki zaman, seanstan önce var olan bütün çizimler. Seansta yapılan çizimler görünür.
- Göz düğmesi seansı bitirir (onay ister, replay sürer); Bitir ya da yeni başlangıç seçmek de bitirir. Bitince gerçek aralık
  ve işlem sayısı Olaylar'a ve bildirime yazılır. Sayfa yenilenince seans sürer.
- Kör seansta kapanan işlem defterde `kor: true`, notunda "kör seans".
- Gizlenmeyen (bilerek): fiyat ekseni (BTC'de fiyat seviyesi dönemi ele verebilir) ve geriye kaydırınca görünen geçmiş.
  Sonraki adım adayı: fiyatı ölçekleyerek gösterme.
- Testler: `kor.test.js` 38 kontrol; toplam 43 takım, 3887 kontrol. `canli` takımındaki "artan bekleme" kontrolü zamana
  bağlı, makine yüklüyken ara sıra düşüyor (değişiklikten bağımsız; değişiklik geri alınınca da aynı).

## Tur 14 — Footprint yeni görünüm (2026-11-26)

Osman: "footprint çalışmıyor" → kök neden: veri geliyordu (~1 dk, ~250 istek) ama varsayılan görünümde mum < 40 px
olduğu için çizilmiyordu ve uyarı Tur 13'te ayar paneline gizlenmişti. Düzeltme: açılınca son mumlara yakınlaşır,
durum grafikteki FP satırında. Ardından "sayılar sıkışıyor, eşiği yükselt, muadillere bak": TradingView, LuxAlgo ve
ATAS'ın belgeleri okundu (kod/görsel alınmadı), yaygın düzen uygulandı:

- Eşik 40 → 64 px; açılışta hedef mum ~120 px ve fiyat ekseni görünen mumlara oturtulur (VWAP gibi uzak çizgiler
  satırları ezmesin); footprint kapanınca eksen otomatiğe döner. Otomatik adım satır ~18 px olacak şekilde.
- Solda ince mum (gövde + fitil), sağda hücreler. Hücrede: Satış × Alış (satış çubuğu ortadan sola, alış sağa; mumun
  en büyük tarafına oranlı), Delta (zemin işaret ve büyüklükle) ya da Hacim (soldan hacim çubuğu); `ayar.footprintStil`.
- Sayılar sığmazsa hiç yazılmaz (kırpılmış sayı yok); binler/milyonlar kısa (12,3k, 1,3M).
- POC vurgu çerçevesi, değer alanı (%70) sağ kenarda çizgi, dengesizlik kenar işareti (art arda 3+ kalın),
  altta delta + toplam hacim kutusu.
- Testler: footprint takımı 84 kontrol; toplam 41 takım, 3841 kontrol, 0 hata.

## Tur 13 — Göstergeler wincalgo düzeninde (2026-11-26)

Osman: "göstergeler kısmını değiştir, wincalgodaki gibi olsun". Wincalgo'nun gösterge penceresi Osman'ın oturumuyla
yalnız bakılarak incelendi (hiçbir ayar değiştirilmedi; kod, ad, logo alınmadı). Uygulanan:

- **Göstergeler penceresi** (`#gosterge-menu`, ortada): başlık + "n açık" sayacı, arama (Türkçe ı/i eşit), solda
  Favoriler / Bütün göstergeler / Grafikteki ve sayılarıyla türler, sağda türlere ayrılmış liste. Satır: yıldız, renk,
  ad, kısa kod, dişli (grafikteyse), ekleme anahtarı; satıra tıklamak da ekler/kaldırır. Esc ve dışarı tık kapatır.
- **Grafikteki satırlar**: sol üstte seçili her gösterge için kod + özet ("VWAP Gün", "RSI 14"); ayrı bölmedekinin
  satırı kendi bölmesinin üstünde. Üstüne gelince göz (gizle/göster), dişli (ayar paneli), çöp (kaldır). Liste daraltılabilir.
- **Ayar paneli**: göstergenin ayarları sağ sütunda (Fibonacci gibi; grafik örtülmez), "Tamam" kapatır.
- **8 klasik gösterge** (`js/gosterge/klasik.js`, tek kalıp): SMA, EMA, Bollinger, Supertrend (ana grafikte);
  RSI, MACD, Stokastik RSI, ATR (ayrı bölmede, RSI 70/30 ve Stokastik 80/20 seviyeleri). Değerler bütün geçmişten
  yapılan kaba kuvvet hesapla aynı (üstel olanlarda en az 300 mumluk ısınma; fark < 1e-6 oran); replay'de artımlı =
  baştan; gelecek sızıntısı yok.
- Bulunan iki hata da kapandı: aramada "RSI" → "rsı" (Türkçe küçük harf), grafik satırlarının her fare bırakışında
  yeniden yazılıp tıkı yutması.
- Testler: yeni `klasik.test.js` (79 kontrol); eski takımlar yeni pencereye uyarlandı (`ogeyeTikla` öğe Göstergeler
  penceresinde ya da ayar bölümündeyse önce onu açar).

## Tur 9 ve 10 — Canlı mod, bütün verinin yedeği (2026-11-26)

Doğrulandı (2026-11-26): `api.binance.com`, `data-api.binance.vision` ve `fapi.binance.com` cevaplarında
`Access-Control-Allow-Origin: *` var; tarayıcı (file:// dahil) anahtarsız okuyabilir.

**9a sözleşmesi — `js/canli/binance.js` (önek `bn`, ağ ayrıntısı yalnız burada):**
- `bnAralik(zd)`: "15m"→"15m", "1h"→"1h", "4h"→"4h", "1D"→"1d".
- `async bnEksikMumlar(parite, zd, sonZaman, secenek?)` → `{ kapali: [[t,a,y,d,k,h], …], acik: [t,a,y,d,k,h] | null }`.
  `sonZaman` (saniye) elimizdeki son mumun açılışı; dönen kapalı mumlar `t > sonZaman`, artan sırada, boşluksuz kopyasız.
  Binance REST `klines`, istek başına en çok 1000; sayfalı; önce `data-api.binance.vision`, hata olursa `api.binance.com`.
  Henüz kapanmamış son mum `acik`. Sayılar `Number`. `secenek.fetch` verilirse onu kullanır (test için); 429/418'de bekleyip
  bir kez yeniden dener; başarısızlıkta `Error` fırlatır (mesajı Türkçe).
- `bnAkis(parite, zd, { mum(m, kapandi), durum(ad) }, secenek?)` → `{ kapat() }`. `kline` WebSocket
  (`wss://data-stream.binance.vision/ws/<sembol küçük>@kline_<aralık>`, olmazsa `wss://stream.binance.com:9443/ws/...`).
  Her mesajda `mum([t,a,y,d,k,h], kapandiMi)`. `durum("baglandi" | "koptu" | "kapandi")`. Kopunca artan beklemeyle
  (1, 2, 4 … en çok 30 sn) yeniden bağlanır; `kapat()` sonrası bağlanmaz. `secenek.WebSocket` verilirse onu kullanır.
- `modulHazir("binance")`.

**9b — bütünleştirme (replay.js, grafik.js, arayüz):** replay kapalıyken (normal görünüm) sayfa "canlı"dır: dosyadan
yüklenen mumların sonuna `bnEksikMumlar` eklenir, sonra `bnAkis` başlar; açık mum son mumu günceller, kapanan mum
yeni mum olarak eklenir (göstergeler `mum()` yolundan güncellenir), görünüm kullanıcı geri kaydırmadıysa sağa yaslı kalır.
Replay açıkken akış sürer ama mumlar yalnız dizinin sonuna eklenir; replay'in gösterdiği değişmez (gelecek gizli kalır).
Parite/zaman dilimi değişince akış kapatılıp yenisi açılır; yeniden bağlanınca boşluk `bnEksikMumlar` ile doldurulur.
Binance'e ulaşılamazsa sayfa dosya verisiyle eskisi gibi çalışır, Olaylar'a tek uyarı düşer. Üst çubukta durum rozeti
(Canlı · bağlı / bağlantı yok / Replay). Testler gerçek ağa çıkmaz (sahte fetch/WebSocket).

**10 — `js/yedek.js` (önek `yd`):** üç sayfada yüklenir (Defter `index.html`'de `modulHazir` yok: `typeof` ile korunur).
"Bütün verileri yedekle" bir JSON dosyası indirir: GELISTIRME "Tarayıcı deposundaki anahtarlar" tablosundaki bütün
localStorage anahtarları (ham metin olarak) + Günlük'ün IndexedDB `gunluk.resimler` resimleri (base64). "Yedeği geri
yükle" dosyayı seçtirir, özetini gösterir (kaç çizim, işlem, günlük kaydı, resim), onay ister, yazmadan önce mevcut
verinin otomatik yedeğini indirir, sonra yazar ve sayfayı yeniler. Düğmeler: replay'de `#ust-araclar`, Defter ve
Günlük'te `.m-gezinme` çubuğunun sonu. Biçim sürümlü (`{ tur: "backtest-defteri-yedek", surum: 1, tarih, depo, resimler }`).

| # | Aşama | Dosyalar (sahip) | Durum |
| --- | --- | --- | --- |
| 9a | Binance veri katmanı | `js/canli/binance.js`, `test/takimlar/binance.test.js` (Gemini) | ✅ 9a + 9e (418, Retry-After, zaman aşımı, kalp atışı) |
| 9b | Canlı mod bütünleştirme | `js/replay.js`, `js/grafik.js`, `js/arayuz.js`, `css/replay.css`, `test/takimlar/canli.test.js` (isci-usta) | ✅ 9b + 9c (sonMum) + 9d (eleştirmen: replay kapanmamış muma geçmez, dolum beklemesi, görünürlük, hafif güncelleme) |
| 10 | Bütün verinin yedeği | `js/yedek.js`, `css/yedek.css` (gerekirse), `test/takimlar/yedek.test.js` (Gemini) | ✅ 10 + 10b (IndexedDB önceki kopya, kota geri alma, bayrak kimliği, önek süzgeci) |
| 9c | Birleştirme, denetim, yayın | (Alfred) | ✅ eleştirmen 11 bulgu kapandı; 38 takım 3616 kontrol 0 hata; yayında (canlı akış başsız Chrome'da doğrulandı); veri dosyaları sürüm 2'ye yeniden üretildi; yayın artık son commit'ten |

## Tur 11 — Delta / CVD ve footprint (plan, 2026-11-26)

Ölçüldü (2026-11-26): `data.binance.vision` aggTrades zip'leri CORS başlığı vermiyor (tarayıcı indiremez; BTC günde ~18 MB).
REST `aggTrades` CORS açık, istek başı 1000 işlem ≈ BTC'de ~1 dk, ağırlık 4 (dakikada 6000 sınır). Klines satırının 10.
alanı (indeks 9) alıcı taraflı (taker buy) hacim: mum başına delta = 2·alıcı − hacim, geçmişte de bedava.

- **11a — Delta / CVD (geçmiş dahil):** `veri_hazirla.py` ve `veri.js` biçimi sürüm 2: her muma 6. değer olarak alıcı hacmi
  (sürüm 1 dosyalar aynen okunur; 6. değer yoksa gösterge "veri yok" der). `bnEksikMumlar`/`bnAkis` de 7. alanı (indeks 6)
  döndürür (WebSocket `k.V`). Gösterge `js/gosterge/cvd.js`: ayrı bölmede (LWC v5 pane) mum başına delta çubukları + CVD
  çizgisi; sıfırlama: oturum/gün/hiç. Replay'de gelecek gizli.
- **11b — Footprint (canlı + son birkaç saat):** `js/canli/footprint.js`: `aggTrade` WebSocket + REST `aggTrades` ile görünen
  son mumların doldurulması (en çok ~6 saat). Mum başına fiyat kovası (ayarlanabilir adım) × alış/satış hacmi; yeterince
  yakınlaşınca mumların yerine footprint hücreleri çizilir (bu, "mumların üstüne binmez" kuralının bilinçli istisnası:
  mod açıkken mumun kendisi footprint'tir). Replay'de yalnız elde biriken aralık.

## Tur 8 — Temel araçlar ve yeni görünüm (2026-11-25)

Osman'ın isteği: başka bir grafik sitesinin (inceleme: vault `🏰 300-Projects/backtest-defteri/Wincalgo İnceleme.md`)
**görünüm dilini** al; logosunu, adını, kodunu, CSS'ini ve verisini alma. Önce temel araçlar, ileri özellikler (ısı
haritaları) sonra. Kod ve CSS sıfırdan bizim; yalnız yerleşim fikri, yoğunluk ve renk dili benzer.

**Görünüm hedefi (G1):**
- Renk: nötr, neredeyse siyah zemin (grafik ~#131313, paneller ~#161616, kutu ~#1d1d1d, çizgi ~#262626), yazı açık gri
  (~#d1d1d1), ikincil yazı ~#7c7c7c, **tek vurgu altın/bej** (~#d6b56d; etkin düğme, seçili sekme). Mumlar
  yeşil/kırmızı (yükselen ~#26a69a, düşen ~#ef5350); hacim çubukları aynı renklerin soluk hâli. Kâr/zarar renkleri
  mumlarla aynı aileden. Açık tema da aynı dilde (beyaz zemin, koyu altın vurgu) güncellenir.
- Yoğunluk: üst çubuk ~38 px, ikinci satır ~30 px, sol araç sütunu ~40 px, simgeler 18 px, yazı 12 px, ince (1 px)
  ayırıcılar, köşe yarıçapı 3–4 px, gölge yok. Zaman dilimleri metin düğmesi, etkin olan altın.
- Sağda her zaman görünen ~40 px'lik **dikey simge şeridi**: Emir, Oturum, Olaylar. Simgeye tık sağ sütunu o bölüme
  kaydırarak açar; sütun açıkken aynı simge kapatır. Açık sütunun simgeleri altın. Sağ sütunun içeriği aynı kalır.
- Grafik neredeyse tam ekran; "hiçbir şey mumların üstüne binmez" kuralı geçerli. Logo yok; sol üstte yalnız sayfa adı.

**Araç sözleşmesi:** yeni çizim araçları `GELISTIRME.md` "Çizim aracı eklemek" ve "Adım adım: yeni çizim aracı"
bölümlerine birebir uyar: kendi dosyası, kendi önekli adları, `modulHazir("<ad>")`, kendi test takımı. `<script>`
satırlarını `replay.html`'e lider (Alfred) ekler, işçi eklemez. Üst çubuğa düğme ekleyen modüller düğmeyi
`#ust-araclar` kabına (G1 oluşturur, ikinci satırın sağ ucu ya da üst çubuğun sağı) `insertAdjacentHTML` ile ekler.

| # | Aşama | Dosyalar (sahip) | Bitti sayılması için | Durum |
| --- | --- | --- | --- | --- |
| G0 | Önce durum: bütün takımlar | — (Alfred) | `node test/kos.js` sonucu kaydedildi || ✅ `ee33c24` (27 takım, 2857 kontrol, 0 hata) |
| G1 | Yeni görünüm | `css/masa.css`, `css/replay.css`, `replay.html` (script listesi hariç), `js/arayuz.js`, `test/takimlar/masa.test.js` (isci-usta) | bütün takımlar yeşil, bakis.js koyu/açık bakıldı || ✅ `a63defd` |
| G2 | Trend çizgisi + ışın + uzatılmış çizgi | `js/cizim/araclar/trend.js`, `test/takimlar/trend.test.js` (Gemini) | takım yeşil || ✅ `51bdd90` |
| G3 | Paralel kanal | `js/cizim/araclar/kanal.js`, `test/takimlar/kanal.test.js` (Gemini) | takım yeşil || ✅ `1b2d68d` |
| G4 | Ölçüm aracı | `js/cizim/araclar/olcum.js`, `test/takimlar/olcum.test.js` (Gemini) | takım yeşil || ✅ `9405d01` |
| G5 | Metin aracı | `js/cizim/araclar/metin.js`, `test/takimlar/metin.test.js` (Gemini) | takım yeşil || ✅ `035aa52` |
| G6 | Risk hesaplayıcı | `js/hesap/risk.js`, `js/risk-panel.js`, `css/risk.css`, `test/takimlar/risk.test.js` (Gemini) | takım yeşil, sayılar elle hesaplanan örnekle aynı || ✅ `4a8b067` (risk bölümü G9b'de sağ sütuna taşındı) |
| G7 | Hacim hareketli ortalaması | `js/gosterge/hacim-ort.js`, `test/takimlar/hacim-ort.test.js` (Gemini) | takım yeşil || ✅ `8854e89` |
| G8 | Çizimleri gizle / kilitle + ekran görüntüsü | `js/cizim/cekirdek.js`, `js/cizim/katman.js`, `js/cizim/fare.js`, `js/cizim/cubuk.js`, `js/ekran-goruntusu.js`, `test/takimlar/gizle-kilit.test.js` (isci-orta) | takımlar yeşil, eski-depo yeşil || ✅ `1019368` |
| G9 | Birleştirme, script satırları, belgeler | `replay.html` script listesi, `GELISTIRME.md`, `README.md`, `ILERLEME.md` (Alfred) | `node test/kos.js` 0 hata, eleştirmen bulguları kapandı || ✅ `24b096a` `efee4ad` + eleştirmen bulguları (13) G9b'de kapandı; 34 takım, 3337 kontrol, 0 hata |

## Tur 7 — Masa (2026-11-15)

İş: replay ekranını onaylanan "Masa" taslağına (`taslak/masa.html`, `taslak/cikti/`) taşımak; taslağın sahte mantığı
yerine gerçek mantık. Defter ve Günlük zaten Masa dilindeydi; üst gezinme üç sayfada aynı yapıldı. Tailwind ve DaisyUI
replay'den tamamen kalktı (düz CSS). Davranış (emir/dolum/stop kuralları, kayıt biçimi, depo anahtarları, çizim
araçları, kısayollar, geleceğin gizlenmesi) değişmedi; istenen küçük düzeltmeler aşağıda.

**Kesinti olursa:** tabloda ✅ olmayan ilk aşamaya bakılır; `git status` temiz değilse o aşama yarımdır:
`node test/kos.js` geçiyorsa commit edilir, geçmiyorsa düzeltilir.

| # | Aşama | Bitti sayılması için | Durum |
| --- | --- | --- | --- |
| M0 | Önce ölçüm (hız, açılış, oynatma) | sayılar aşağıda | ✅ (`e16b5f7`'nin kopyasında) |
| M1 | Masa yerleşimi, düz CSS, bildirim hedefi, Emir/Oturum/Olaylar, alt şerit, sağ sütun, yuvalı ayar paneli, renkler, Türkçe sayılar, arşiv/bozuk defter/yeni alanlar, takımlar | `node test/kos.js` 0 hata | ✅ `8a1d3e9` |
| M2 | Görsel doğrulama: bakis.js ile koyu/açık, 1366×768, 1920×1080, 960; taslakla yan yana, en az üç tur bak-düzelt | farklar giderildi ya da gerekçeli | ✅ `1999ad4` (tur 1'in düzeltmeleri M1'de) |
| M3 | Sonra ölçüm, belgeler (README, GELISTIRME, ILERLEME), `taslak/readme-ekleri.md` silindi | 0 hata, kötüleşme yok | ✅ (bu aşamanın commit'i, M2'den sonraki) |

**Hız: önce (`e16b5f7`, `git archive` kopyası) / sonra.** Aynı makinede, aynı saatte art arda. İlk "önce" koşusu ağır yük
altındaydı (bir oyun açık, işlemci %100: 15m geçiş 98 ms, mum + kare 5,8 ms gibi); o koşu atıldı, aşağıdakiler
makine boştayken (işlemci ~%1) iki ya da üç tur. `hiz.js` Tur 7'den beri 1400×900 pencerede ölçer (takımlar 1680×980
açar; karenin süresi boyanan alanla büyüdüğü için önce/sonra aynı pencerede ölçülmeli). Aynı pencerede yeni düzende
grafik sağ sütun yüzünden daha dardır.

| Ölçüm (ms) | Önce | Sonra |
| --- | --- | --- |
| A ilk açılış (boş depo, 4h): ilk boyama, sıcak | 100–108 | 72–80 |
| A: DOMContentLoaded, sıcak | 113–122 | 77–83 |
| A: grafiğin ilk çizimi = etkileşime hazır, sıcak / soğuk | 177–178 / 370–409 | 125–133 / 251–381 |
| A: stil hesabı (tarayıcı sayacı, sıcak) | 23,6–24,2 | 5,3–5,4 |
| B kaldığı yer 15m replay, sıcak: ilk boyama / ilk çizim; stil hesabı | 88–92 / 206 ; 22 | 64–76 / 134–182 ; 4,6–5,8 |
| C 4h replay + hacim profili, sıcak: ilk çizim; stil hesabı | 144–157 ; 23,6–24,8 | 125–130 ; 5,4–6,4 |
| `hiz.js`: 15m'e geçiş, veri dosyası okunurken | 95–123 | 104–112 |
| `hiz.js`: 15m'e geçiş, veri bellekte (JS + kare) | 25,0–27,2 | 26,4–29,8 |
| `hiz.js`: replay'de mum başına JS / mum + çizildiği kare | 0,66–0,81 / 8,0–9,4 | 0,71–0,92 / 8,7–9,5 |
| `hiz.js`: bir mum geri (←): JS / + kare | 9,0–9,3 / 9,0–9,4 | 7,7–8,0 / 7,8–8,2 |
| `hiz.js`: 20 çizimle fare hareketi (dinleyici + kare) | 0,5 | 0,4–0,5 |
| `oynatma.js`: 0,5×–8× ortalama aralık; kare düşmesi; arka plan | hedefte; 0; 0 mum | hedefte (kayma ≤ 0,15 ms/mum); 0; 0 mum |

DaisyUI'nin 1,1 MB'lık CSS'i kalkınca stil hesabı ~%78 kısaldı, ilk çizim sıcak açılışta ~50 ms erken. Akış (mum, geri,
fare, oynatma) değişmedi (ölçümden ölçüme ±%15). Ölçerken bulunan iki küçük iş: `cizimStili` türün varsayılan stilini
tema başına bir kez çözer (fare gezerken her çizim için defalarca çağrılıyor), Emir'in "cizim" dinleyicisi yalnızca
seçili araç değişince yazar; ikinci satır ve şerit `contain: strict` (yazı değişimi sayfanın geri kalanını yeniden
yerleştirmesin).

**Testler:** `node test/kos.js` 27 takım, 2857 kontrol, 0 hata (`tw-statik` kalktı; yeni `masa` takımı 104
kontrol). Takımlar yeni DOM'a uyarlandı; denetimler aynı davranışı yeni yerinde sınar: işlem kartı → `#emir`, çizim
çubuğu → `#cizim-ayar` (ikinci satır), `#toast` → `[data-bildirim]` (Olaylar, şerit, Emir ipucu), hız seçicisi →
kaydırıcı. Fabrika renklerini ve sayı biçimini sabit yazan beklentiler yeni değerlere (Masa paleti, Türkçe sayı)
çevrildi; kullanıcının eski kayıtlı renkleri (eski-depo, fib "eski ayar") aynen beklenir.

**Görüntüler:** `node test/kos.js test/olcum/bakis.js` → `test/cikti/bakis-<ölçü>-<tema>-<sahne>.png` (taslağın
`taslak/cikti/masa-<ölçü>-<tema>-<durum>.png` görüntüleriyle aynı ölçü ve sahne). Üç tur bakıldı.
Tur 1'de düzeltilenler: kutu etiketi mumların üstünde okunmuyordu (zemin rengi arkalık); koyu temada vurgu zeminli
düğmelerde (Tamam, Git) beyaz yazı okunmuyordu (`--m-vurgu-yazi`); bileşenlerdeki BÜYÜK HARF başlıklar kalktı; hazır ve
açık emirde Emir'in açıklama metni 768 px'te Olaylar'ı sıkıştırıyordu (taslaktaki gibi yalnızca ipucu ve bekleyen
emirde); tuval yazıları Masa yazı tipinde. Tur 2: Fibonacci paneli 280 px sütuna sığmıyordu (değer kutusu ve boşluklar
daraldı, fiyat sütunu sığıyor); sütun kapalıyken şeritteki özet, mesaj çıkınca kayboluyordu. Tur 3: yeni sorun yok.

**Taslaktan bilinçli sapmalar:**
- Gezinme: taslakta üst çubuğun sağında "Defter / Günlük" vardı; üç sayfada aynı olsun diye (istek) solda
  `Defter · Replay · Günlük` sekmeleri (css/masa.css `.m-gezinme`). Günlük'ün "Backtest Defteri" yazısı aynı nedenle kalktı.
- Hazır (piyasa) emirde düğme taslaktaki "Emri iptal et" değil "Şimdi kapat (fiyat)": gerçek davranış bu (dolmadan
  kapatılan piyasa emri o kapanıştan deftere yazılır; E2c'den beri testli). İptal: Delete ya da satırdaki "İptal et".
- Fiyat ekseni köşesindeki "UTC" yazısı kaldı (taslakta yok): eksendeki saatlerin dilimi; mumların üstünde değil.
- Pozisyon kutusunun etiketleri taslaktaki düz yazı yerine mevcut hap etiketler (fiyat, yüzde, R), göstergeler (VWAP,
  RVWAP) gerçek sayfada açık.
- Ayar pencereleri: sağ sütunda, sütunun yerinde panel (yuvalı açılış; `pencere.js` aynı arayüz). Sütun açıkken grafik
  yeniden boyutlanmaz; deneme sayfasında pencere eskisi gibi yüzer. Gerekçe: grafiği örtmüyor, maliyeti küçük oldu
  (bileşen tek yerde değişti, Fibonacci ve hacim profili kodu dokunulmadı).
- İşlem kartının "tek satıra küçült" düğmesi kalktı; yerini sağ sütunu daraltmak ve şeritteki özet aldı
  (`ayar.kartKucuk` dokunulmadan duruyor).
- Fibonacci'nin fabrika seviye renkleri Masa paletine çevrildi (kırmızı/yeşil yalnızca kâr/zarar); kayıtlı stil ve
  şablonlar aynı.

**Bilinen sınırlar / açık kalanlar:**
- Olaylar listesi yalnızca bu sayfanın belleğinde (yenilemede boşalır); Oturum depoda kalıcı.
- Bozuk defterde bekleyen işlem de bellekte: sayfa yenilenirse kayıt kaybolur (kapanmış pozisyon çizimi bütün
  alanlarıyla depoda kalır). Hata metni sayfayı kapatmadan onarmayı söyler.
- Fibonacci panelindeki seviye kutuları değeri noktalı gösterir (girişte virgül de olur); etiketler Türkçe.
- Eski oturum kaydında `baslangic` yok: konum çubuğundaki oturum bölgesi ve "Başlangıç" yazısı yeni başlangıçtan sonra çıkar.
- 960 px'te üst çubukta yazılar gizlenir (yalnız simge); 900 px'in altı denenmedi.


## Tur 6 — hız (2026-11-15)

İş: replay ekranının açılış ve akış hızı (görünüm değişmez; görsel yeniden tasarım ayrı iş). Kural: önce ölç, sonra
değiştir, sonra yine ölç. Ölçümler penceresiz Edge'de, `test/olcum/` betikleriyle; "soğuk" = yeni tarayıcı sürecinde
sayfanın ilk açılışı, "sıcak" = aynı süreçte 6 yenilemenin ortancası; her biri 3 koşu (aralık yazılı).

**Not:** son ölçüm turunda bilgisayar ağır yük altındaydı (bir oyun açıktı, işlemci %99); o turun sayıları (2–10 kat
yavaş) atıldı. Aşağıdaki açılış sayıları yük yokken alındı: "önce" Tur 5'in son hâli, "sonra" Tailwind kalktıktan sonra
(veriCoz hızlandırması ve oynatma değişikliği bundan sonra geldi; ikisi açılışı yalnızca 15m dosyası okunurken etkiler).

| Ölçüm (ms) | Önce | Sonra |
| --- | --- | --- |
| A ilk açılış (boş depo, 4h): ilk boyama, soğuk / sıcak | 120–160 / 100–104 | 128–148 / 68–76 |
| A: DOMContentLoaded, soğuk / sıcak | 166–205 / 135–141 | 96–112 / 71–83 |
| A: grafiğin ilk çizimi = etkileşime hazır, soğuk / sıcak | 244–266 / 176–190 | 167–208 / 103–130 |
| A: stil hesabı (tarayıcı sayacı, sıcak) | 29–30 | 15–19 |
| A: Tailwind derleyicisi: betik (okuma + çalışma) / derleme | 58–74 / 50 derleme, 37–41 (sıcak 25–27) | yok |
| B kaldığı yer 15m replay: ilk boyama / DOMContentLoaded / ilk çizim (sıcak) | 96–116 / 135–147 / 231–260 | 64–72 / 65–72 / 149–156 |
| `hiz.js`: 15m'e geçiş, veri dosyası okunurken | 138 / 140 | 103 / 118 |
| `hiz.js`: 15m'e geçiş, veri bellekte (JS + kare) | 25,8 / 35,5 | 22,2 / 24,5 |
| `hiz.js`: replay'de mum başına JS / mum + çizildiği kare | 0,84–1,21 / 7,6–9,3 | 0,50–0,51 / 6,7–6,8 |
| `hiz.js`: 20 çizimle fare hareketi | 1,1–1,3 | 0,6–0,7 |
| `hiz.js`: bir mum geri (15m, ←): JS / + kare | — | 6,7–7,4 / 7,2–7,5 |
| veriCoz, 15m (318 600 mum), Node'da aynı dosya, yalnızca çözme | 21,2 | 12,6 |

(`hiz.js` iki koşu, önce Tur 5'in kopyasında, sonra burada, aynı saatte arka arkaya.)

Bulgular ve yapılanlar:

1. **Açılış, zaman nereye gidiyor** (`test/olcum/acilis.js`, yeni). Önce: `vendor/tailwind.js` (282 KB) `<head>`'de
   eşzamanlı yükleniyordu: ilk boyamadan önce 58–74 ms ayrıştırma + çalışma, sonra 50 eşzamansız derleme (ilk açılışta
   37–41 ms) ve her sınıf/DOM değişiminde (replay'de her mumda: işlem kartı, bildirim, durum yazısı) bir derleme daha.
   DaisyUI'nin 1,1 MB'lık CSS'i ~12 ms ayrıştırma ekliyor (boş bir sayfada 20 ms'ye karşı 8 ms); dokunulmadı (aşağıda).
   Kendi betiklerimiz toplam ~30 ms (en büyüğü `js/grafik.js` ~8–10 ms: grafik kütüphanesinin kurulumu). 4h veri
   dosyası ~21–35 ms (veriCoz 2–3 ms). Uzun görev (> 50 ms) yalnızca 15m dosyası okunurken var.
2. **Tailwind tarayıcıdan kalktı.** `css/tw-replay.css` (16 KB) hazır dosya; `replay.html` derleyicinin kendi
   `<style>`'ını eklediği yerde (daisyui.css'in hemen arkası) onu yükler: katman ve kural sırası aynı. Üretim:
   `node test/kos.js test/araclar/tw-uret.js` (aynı derleyici `test/sayfalar/tw-uret.html`'de; adaylar replay.html'in
   ve yüklediği bütün betiklerin yorumsuz sözcükleri, `test/araclar/tw-aday.js`). Canlı sayfanın ürettiğinin üst
   kümesi: fazladan kurallar (`.blur`, `.resize`, `.contents`…) sayfada o sınıfı taşıyan öğe olmadığı için hiçbir
   şeye uymaz. `tw-statik` takımı: derleyici yüklenmiyor, dosya güncel, ve sayfa 25 sahnede gezdirilip toplanan 272
   canlı sınıfın derleyicide ürettiği 189 kuralın hepsi hazır dosyada (bir kural silinince yakaladığı denendi).
   Görünüş: `gorunus.js` 28/28 ve `bakis.js` 36/36 görüntü bayt bayt aynı (Tur 5'in kopyasıyla). `vendor/tailwind.js`
   yerinde (index.html ve derleyici sayfası kullanıyor). `test/sayfalar/bilesen.html` zaten Tailwind kullanmıyordu.
3. **Veri yükleme.** Yalnızca seçili parite/zaman diliminin dosyası yüklenir; 15m dosyası (5,1 MB, 318 600 mum)
   yalnızca 15m seçiliyse ya da hacim profili açıksa gelir, profilde de ilk çizimden SONRA (C sahnesi: 4h ilk çizim
   112–123 ms, 15m arkadan). 15m dosyası ana iş parçacığını ~70–100 ms tek uzun görevle tutar: ~45 ms JS ayrıştırma
   (5 MB'lık dizgi), 21–32 ms veriCoz, 1,2 ms base64 (tarayıcının yerleşik `Uint8Array.fromBase64`'ü var). Biçim
   değişikliği gerekmedi ve yapılmadı (file:// altında ikili dosya okunamaz; base64 zaten ucuz). veriCoz hızlandı:
   dizi baştan tam boyda, beş varint döngüde açık yazılı; çözme %40 kısa, sonuç bit bit aynı (`veri` takımı: 12 dosya
   eski çözücüyle Object.is karşılaştırması, elle örnek, bozuk dosya). Tembel yükleme gerekmedi.
4. **Oynatma** (`test/olcum/oynatma.js`, yeni). Önce (setInterval 1000/400/120 ms): penceresiz Edge'de kayma
   birikmiyordu (mum başına −0,4…0 ms), en büyük sapma 1,6–4,4 ms, kare düşmesi 0; ölçüm için eklenen 50 ve 16 ms'lik
   aralıkta da 0. Asıl sorun arka planda: sekme arkadayken 5 sn'de 5 mum açıldı (tarayıcı zamanlayıcıyı saniyede bire
   kısıyor), yani replay ekranda görülmeden ve yanlış hızda ilerliyordu. Şimdi döngü requestAnimationFrame'de: sonraki
   mumun anı önceki hedefe aralık eklenerek bulunur (sapma birikmez), bir karede en çok bir mum açılır, geride
   kalınca birikmiş adımlar art arda açılmaz. Hızlar 0,5× 1× 2× 4× 8× (1× = 400 ms/mum), `+` / `−` bir kademe.
   Sonra: 0,5×–8× ortalama aralık hedefle aynı (kayma ≤ 0,24 ms/mum), kare düşmesi 0; en büyük sapma 4×'te 16, 8×'te
   39 ms (kare sınırı; bu koşu yük altında); arka planda 0 mum, öne dönünce ilk 0,5 sn'de 1 mum ve oynatma sürer.
5. **Bir mum geri** (`←`, `geri()`): son açılan mumu geri alır; grafikten o mum çıkar (`sonMumuGeriAl`, js/grafik.js),
   göstergeler "kurulum" olayıyla yeniden hesaplar. Açık işlem ya da bekleyen emir varken (hazır piyasa emri dahil)
   geri alınmaz, bildirim söyler (pozisyon aracının engeline bakar); oturum özetine dokunmaz; 20 mumluk geçmişin
   altına inmez. Düğme eklenmedi (yeniden tasarım ekleyecek). Bilinen yan etki: "kurulum" seçili çizimi bırakır.
6. Başka ölçümle kanıtlı darboğaz: DaisyUI CSS'i (~12 ms ayrıştırma + stil hesabının bir kısmı). Küçültülmüş bir
   kopya mümkün ama kazanç küçük, görünüş riski var ve dosya defterle ortak: yapılmadı.

Testler: yeni takımlar `tw-statik` 9, `veri` 18, `oynatma` 55 kontrol; `replay` takımında hız değeri güncellendi.
`test/kos.js`: `about:blank` sayfası ve `s.cdp` (ölçüm betikleri için). `node test/kos.js`: 27 takım, 2735 kontrol,
0 hata (bu klasördeki defter/günlük ajanlarının 5 takımı dahil; replay'inkiler 22 takım).
Görünüş, oynatma değişikliğinden sonra (Tur 5'in görüntüleriyle): 28 sahnenin 27'si farklı, ama fark yalnızca yüzen
replay çubuğunda (y 810–871: hız seçicisinin yazısı "Orta" → "1×", çubuk daralıp ortalandığı için kayıyor) ve yardım
penceresinde (yeni metin); replay kapalı sahne aynı. Bu bilinçli değişiklik; Tailwind adımı tek başına 28/28 aynıydı.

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
| E2a | Özelleştirme arayüzü: seçili çizim çubuğunda renk, kalınlık, çizgi tipi, dolgu; şablon kaydet/uygula/varsayılan yap. Kutu, yatay çizgi, çapalı VWAP | `js/cizim/stil.js`, `js/cizim/cubuk.js`, `css/stil.css`, `araclar/kutu.js`, `yatay.js`, `avwap.js` | kutunun rengi değişiyor, yenilemede duruyor, şablon başka kutuya uygulanıyor | ✅ `39206b1` `4546dfe` (`ozellestirme` 59 kontrol) |
| E2b | Polyline: takılma düzeltmesi, çizerken grafik kaydırılabilir, son köşeyi geri alma, TradingView davranışı | `js/cizim/fare.js`, `araclar/polyline.js` | takılma senaryoları testte; çizim hiçbir durumda grafiği kilitli bırakmıyor | ✅ `957efce` `16fd6cb` (`polyline` 76 kontrol) |
| E2c | Long/Short: serbest sürükleme, modern görünüm, işlem kartı | `araclar/pozisyon.js`, `css/pozisyon.css` | aşağıdaki karara göre; R hesabı testte kuruşu kuruşuna | ✅ `c024c87` (hesap) `9f0ded6` `60ea340` `75e71ea` `4b698f7` (`emir-hesap` 243, `pozisyon` 373, `eski-depo` 61 kontrol) |
| E2d | Hacim profili: görünen aralık göstergesi + sabit aralık çizim aracı; POC/VAH/VAL çizgileri ve eksen etiketleri | `js/gosterge/hacim-profili.js`, `araclar/hacim-araligi.js`, `css/hacim.css` | replay'de gelecek sızmıyor (test); değerler E1h ile aynı | ✅ `d848dd4` `3a39e46` (gösterge; `hacim-profili` 72 kontrol) · `4a25e2b` `43cde43` (sabit aralık aracı; `hacim-araligi` 139 kontrol) |
| E3 | Fibonacci: çizim başına stil, şablonlar, modern ayar penceresi | `araclar/fib.js`, `css/fib.css` | şablon kaydet/uygula/sil, varsayılan yap; eski ayar korunuyor | ✅ `9b38c38` `b72aa77` `fc04d52` (`fib` 116 kontrol) |
| E4 | Birleştirme: bütün takımlar, hız ölçümü ve iyileştirme, görünüm tutarlılığı, fiyat/hacim satırı (grafiğin sol üstü), yardım metni | hepsi (tek başına) | önce/sonra süreleri `ILERLEME.md`'de; 0 hata | ✅ `b5bc8ca` (bildirim fareyi geçirir) `25364bf` (`diziX`) `384538d` (bilgi satırı) `a975993` (görünüm) `2ec9dc2` (hız) `eab96a5` (yardım). Yeni takımlar: `birlestirme` 27, `bilgi-satiri` 31. Toplam 19 takım, 2210 kontrol, 0 hata |
| E5 | README, GELISTIRME, ILERLEME, vault notları | belgeler | | ✅ README `3a349e3`, GELISTIRME ve ILERLEME sonraki iki commit. Vault notları bu aşamada yazılmadı (vault'a Alfred yazar) |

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
  - **İki ayrıntı (Osman onayladı, 2026-11-26)** (kurallar `js/hesap/emir.js`'te böyle, testleri var):
    - (a) Mum boşlukla hem girişin hem stopun ötesinde açılırsa limit emir **kendi fiyatından** dolar, çıkış **açılıştan**
      olur: zarar 1R'den büyük çıkar (en kötü senaryo).
    - (b) Kırılım emri boşlukla **hedefin de ötesinden** dolarsa işlem aynı mumda dolum fiyatından kapanır (brüt 0R,
      net eksi maliyet; neden "hedef").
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
- E2a (özelleştirme): seçili çizim çubuğu ikon düğmeli; kontroller türün `stilAlanlari` listesinden (`js/cizim/stil.js`,
  `cubuk` olayı). Kutu: yedi hazır renk, metin (`stil.metin`, şablona girmez), sağa uzat. Şablonlar `ayar.sablon[tur]`,
  varsayılan `ayar.stil[tur]`. Çizgiler piksele oturtulur (`cizimKeskinX/Y`).
- E2b (polyline): köşe basınca değil kıpırdamadan bırakınca eklenir; çizerken grafik kaydırılır. Bitirme: çift tık,
  Enter, sağ tık, son köşeye tık; ilk köşeye tık kapatır. Backspace/Ctrl+Z geri alır. Sürükleme pencere odağı
  kaybında ve işaretçi iptalinde bırakılır (takılmanın nedeni buydu). Yeni kancalar: `ciftTik`, `tutamakSil`.
- E2c (Long/Short): hesap saf (`js/hesap/emir.js`), araç yalnızca çağırır. Yeni çizim alanları: `bekliyor`, `emir`,
  `ilkStop`, `emirFiyati`, `dolumT`. Mıknatıs 6 piksel; sürükleme 3 piksel oynamadan başlamaz. Eski biçimli açık
  pozisyon yeni kurallarla sürer (`ilkStop` yoksa o anki stop). Kart `css/pozisyon.css`; karta yalnızca değişen alan yazılır.
- E2d (hacim profili): gösterge `ayar.hacimProfili`, varsayılan kapalı. Hesap olabildiğince ince dilimden (4h grafikte
  15m); ince veri eşzamansız yüklenir, gelene kadar kaba dilimle hesaplanır. Geleceği gizleme tek yerde
  (`hpVeri.profil`). Sabit aralık aracında `sure` alanı; profil önbellekli (`haBellek`), fare gezerken hesap yok.
- E3 (Fibonacci): stil çizim başına; pencere `pencere.ac` ile, dört sekme, şablon ve hazır şablon menüleri. Eski
  `<dialog id="fib-ayar">` kalktı. Çapraz çizgi artık stilde (`trend`, `trendRenk`).
- E4 `diziX`: iddia gerçekti. Kütüphane `logicalToCoordinate`'te tam olmayan indekse 0 döndürüyor. 15m'de mum
  sınırına gelmeyen zamana konan kutu, polyline, Fibonacci, pozisyon kutusu ve tutamaklar 4h/1D'de x = 0'a (grafiğin
  sol kenarına) yığılıyordu; yatay çizgi (x'i yok) ve çapalı VWAP (tam indeks) etkilenmiyordu. `cizim` takımındaki
  "zaman dilimi değişince yerinde" kontrolü beklenen yeri de `diziX` ile hesapladığı için hatayı görmüyordu (ikisi de 0).
  Şimdi kesirli indeks iki komşu mumun ortası arasında ara değer. `xtenDizi` tam indeks döner (muma yapışma; bilerek).
- E4 bilgi satırı: `js/bilgi-satiri.js`. Değişim önceki mumun kapanışına göre. Sayılar eksenlerin biçimiyle (nokta
  ondalık). İşlem kartı ve çizim çubuğu satırın altına indi (`top-8`); fiyat ölçeğinin üst payı %8 → %11.
- E4 görünüm: `test/olcum/bakis.js` 36 görüntü (18 sahne × açık/koyu), `test/cikti/bakis-*.png`. Düzeltilenler: sabit
  aralık profilinin etiketleri mumların üstünde okunmuyordu (hale eklendi); geniş çizim çubuğu bilgi satırına değiyordu.
- **Bilinen sınırlar / açık kalanlar:**
  - Kesirli zaman, mumun ortasından sonraki mumun ortasına doğru yerleşir (mumun sol kenarından sağ kenarına değil):
    15m'de çizilen nokta 4h'te en çok yarım mum sağda görünebilir. Sabit aralık profili kendi yarım mum kaydırmasını yapar.
  - Kaba dilimde bir çizimi gövdesinden ya da köşesinden sürüklemek noktayı o dilimin mumuna yapıştırır (tıklama hep
    muma yapışır); ince dilimdeki tam yeri kaybolur.
  - Kısa pencerede (yükseklik ~750 pikselin altı) ve dar ekranda seçili çizim çubuğu, ekranın en üstüne gelen hedef
    etiketini örtebilir.
  - VWAP'ın eksen etiketi dönemin ilk mumunda siyah zeminli çıkar (o noktanın rengi saydam; Tur 1'den beri böyle).
  - Dar Fibonacci'de etiketler kutunun sağına taşar.
  - Bekleyen emir kuralları (a) ve (b) Osman tarafından onaylandı (2026-11-26, "Kararlar").
  - Vault notları (E5'in son kalemi) yazılmadı.
- Testler: 19 takım, 2210 kontrol, 0 hata (`node test/kos.js`, ~1,5 dakika).
