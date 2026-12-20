# Geliştirme rehberi — Replay ekranı

Bu dosya replay ekranının (`replay.html`) nasıl parçalandığını ve yeni bir parça eklerken
uyulacak kuralları anlatır. Kod değişince bu dosya da aynı commit'te güncellenir.

## Üç ilke

1. **Bir parça patlarsa yalnızca o parça durur.** Bir çizim aracı, bir gösterge ya da bir
   düğmenin işlevi hata verirse sayfa çalışmaya devam eder: mumlar ilerler, açık işlemin
   stop/hedef kontrolü yapılır, öbür çizimler çizilir. Kullanıcı kısa bir bildirim görür.
2. **Bir özellik = bir dosya.** Her çizim aracı ve her gösterge kendi dosyasındadır ve kendini
   bir **kayda** ekler. Araç çubuğu, Göstergeler menüsü, kısayollar ve yardım listesi kayıttan
   üretilir. Yeni özellik eklemek: bir dosya yazmak ve `replay.html`'e bir `<script>` satırı eklemek.
3. **Derleme yok, kurulum yok.** Sayfa çift tıklanarak (`file://`) açılır. Bu yüzden ES modülü
   (`import`) kullanılmaz; dosyalar sırayla yüklenen klasik `<script>`'lerdir ve üst düzeydeki
   `const`/`function` adları sayfanın ortak kapsamına düşer. Ad çakışması olmasın diye her dosya
   kendi adlarına bir ön ek verir (`fibSeviyeleri`, `rvwapPencere`, `polylineKoseleri`, `bl…`,
   `hacim…`) ve başka bir dosyanın iç işlevini çağırmaz; yalnızca aşağıdaki **ortak arayüzü**
   kullanır. Klasik script'te aynı adı ikinci kez `const` ile tanımlamak o dosyanın tamamını düşürür.

## Dosyalar ve yükleme sırası

```
replay.html                 Masa iskeleti (üst çubuk, araç sütunu, ikinci satır, grafik, sağ sütun, alt şerit) + <script> listesi + modül denetimi
css/masa.css                üç sayfanın ortak renk/ölçü değişkenleri (--m-…) ve ortak gezinme çubuğu (.m-gezinme)
css/replay.css              sayfanın düzeni ve görünümü (düz CSS; bileşenlerin eski değişken adları --m-…'e bağlanır)
css/<modül>.css             modülün kendi stili (bilesen, stil, fib, pozisyon = Emir bölümü, hacim)
vendor/                     Lightweight Charts (yerel kopya). Tailwind ve DaisyUI Tur 7'de kalktı.
ortak.js                    sayfaların ortak kodu: depo, R hesabı, biçim, bildir() (replay'de hedefi js/olaylar.js)
js/defter/veri.js           defterle ortak depo okuyucusu (dfDepoOku: bozuk defteri ayırt eder); replay de yükler
veri.js                     veri dosyalarının çözücüsü
js/cekirdek.js              hata yalıtımı, olay yolu, tarayıcı deposu (kayit), ayar, modül kaydı
js/gorunum-cekirdek.js      görünüm doğrulaması, varsayılanlar, eski renk ayarları, önizleme ve Heikin Ashi hesabı (Tur 50; grafik.js bunlara dayanır)
js/grafik.js                durum, grafik, tema ve Masa renkleri (masaRengi, temaRengi), Türkçe fiyat biçimi, pencere
js/replay.js                replay (başlat, bitir, oynat, geri), veri yükleme, Oturum bölümü, alt şerit, sağ sütun, konum, üst çubuk, baslat()
js/arayuz.js                kısayol kapısı (kisayolaKapali, bilesenAcik), açılır menülerde Esc, ipucu
js/olaylar.js               Olaylar listesi, alt şeritteki kısa mesaj, bildirimHedefi (bildir() bu sayfada buraya gelir)
js/bilgi-satiri.js          ikinci satırdaki bilgi satırı (farenin üstündeki mumun fiyatları, değişimi, hacmi)
js/bilesen/…                kontroller, renk seçici, pencere, şablon menüsü (arayüzü js/bilesen/OKU.md)
js/hesap/hacim-profili.js   saf hesap (DOM'a ve grafiğe dokunmaz): hacmi fiyat satırlarına dağıtma, POC, VAH, VAL
js/hesap/emir.js            saf hesap: Long/Short emrinin mum mum değerlendirilmesi (dolum, stop, hedef, sınırlar)
js/hesap/risk.js            saf hesap (Tur 8): pozisyon / risk hesaplayıcı (riskHesapla, RISK_KOMISYON_VARSAYILAN)
js/gosterge/cekirdek.js     gösterge kaydı + Göstergeler penceresi + grafikteki gösterge satırları + ayar paneli + ortak hesap (tipik)
js/gosterge/klasik.js      klasik göstergeler tek kalıptan (Tur 13): SMA, EMA, Bollinger, Supertrend, RSI, MACD, Stokastik RSI, ATR
js/gosterge/vwap.js  rvwap.js  hacim-profili.js (görünen aralık profili + sabit aralık aracının da kullandığı hpVeri, hpSatirlariCiz)
                            hacim-ort.js (Tur 8: hacmin basit hareketli ortalaması, hacim ölçeğinde)  killzone.js  quarterly.js
                            barbar-levels.js (Tur 46: Barbarians Key Levels — açılışlar, önceki H/L/EQ, Monday Range, FX seansları)
js/cizim/cekirdek.js        çizim deposu + doğrulama, tür kaydı, tür çağrılarının yalıtımı, koordinat çevirileri, stil ve şablon modeli
js/cizim/katman.js          çizimleri grafiğe çizen katman, tutamaklar, eksen etiketleri, ölçek; yenidenCiz()
js/cizim/fare.js            fare ve klavye: araç seçme, yeni çizim oluşturma (tek tık, iki nokta, köşe köşe), seçme, sürükleme, silme, toparlama;
                            Tur 45: silgi, "Çizim modunda kal" (cizimBitti)
js/cizim/cubuk.js           sol araç sütunu (Tur 45: kategori düğmeleri ve açılır araç menüleri), araç kısayolları, yardımdaki kısayol
                            listesi, seçili çizimin ayarları (ikinci satır)
js/cizim/stil.js            stil düzenleme arayüzü (ikinci satırdaki kontroller), şablon menüsü
js/cizim/araclar/           yatay.js  polyline.js  kutu.js  fib.js (+ ayar paneli)  avwap.js
                            pozisyon.js (Long/Short, bekleyen emir, Emir bölümü, strateji seçici, deftere yazma)  hacim-araligi.js (+ ayar paneli)  tpo-araligi.js (Tur 21, sabit aralık TPO)
                            js/cizim/geri-al.js (Tur 22): Ctrl+Z / Ctrl+Y, cizimKaydet → cizimGecmisi.degisti()
                            Tur 8: trend.js (trend çizgisi T, ışın, uzatılmış çizgi)  kanal.js (paralel kanal)  olcum.js (ölçüm M)  metin.js (metin X)
                            Tur 26: fib.js'e trend tabanlı Fibonacci uzatması (tür fib-uzatma, 3 nokta: nokta "cok", enAz/enCok 3)
                            Tur 25: firca.js (Fırça B, Vurgulayıcı, Ok fırçası; nokta: "serbest", fare.js "Serbest çizim", serbestNoktaBul)
                            Tur 45 (TradingView taramasından): dikey.js (dikey çizgi V, artı çizgi C)  bilgi-cizgisi.js (bilgi
                            çizgisi, trend açısı)  regresyon.js (regresyon trendi)  fib-zaman.js (Fibonacci zaman bölgeleri)
                            desenler.js (XABCD, ABCD, baş ve omuzlar, üçgen deseni, Elliott itki ve düzeltme)  sekiller.js (elips,
                            üçgen)  oklar.js (ok, yukarı/aşağı ok işareti)  notlar.js (fiyat etiketi, bayrak); olcum.js'e fiyat
                            aralığı ve tarih aralığı
js/risk-panel.js            Tur 8: pozisyon / risk hesaplayıcının arayüzü: sağ sütunda #risk bölümü, şeritte Risk simgesi, #ust-araclar düğmesi (css/risk.css)
js/ekran-goruntusu.js       Tur 8: #ust-araclar'daki #ekran-goruntusu düğmesi; grafiği (çizimlerle) PNG indirir
js/kor.js                   Tur 15: kör başlangıç: #ust-araclar'daki #kor-dugme replay'i rastgele mumda başlatır, seans boyunca
                            tarihi gizler (css/kor.css, body.kor), eski çizimleri gizler, bitince gerçek aralığı Olaylar'a yazar
test/kos.js                 test koşucusu
test/takimlar/*.test.js     test takımları (Defter ve Günlük'ünkiler dahil)
test/olcum/                 elle çalıştırılır: hiz.js, polyline-hiz.js, acilis.js, oynatma.js (hız), gorunus.js + karsilastir.js
                            (bayt bayt görünüş), bakis.js (Masa sahneleri, açık/koyu, taslağın ölçülerinde)
taslak/masa.html, cikti/    onaylanan Masa taslağı ve görüntüleri (ölçü, yerleşim, metin için kaynak; cikti/ git dışında,
                            taslak/cek.js üretir)
js/hesap/market-profili.js  Tur 20: saf hesap: Market Profile (TPO): mpOturumBasi, mpPeriyotlar (kesim = geleceği gizleme),
                            mpProfil (satırlar, TPO, POC, VA, IB), mpOturumProfili (adım önceki oturumun aralığından)
js/gosterge/market-profili.js  Tur 20: TPO göstergesi (kimlik market-profili, önek mp): görünen oturumların profili, oturumun
                            kendi zaman aralığında, mumların arkasında; ince veriyi hpVeri ile ister. ayar.marketProfili
js/hesap/zd-birlestir.js    Tur 27: saf hesap: türetilmiş zaman dilimleri (zdBirlestir, zdKova, zdOfset). 30m, 90m, 2h, 6h, 12h, 1W dosyadan
                            değil, js/grafik.js ZD_KAYNAK'taki dilimden birleştirilir (veriYukle); haftalık kova Pazartesi 00:00 UTC.
                            Bir mumun kovası Math.floor(t / sure) ile değil zdKova(t, sure) ile bulunur (hafta 4 gün kaymalı).
                            90m (Tur 31) Binance'te de yok: js/canli/binance.js bnTuretilmis, REST ve akış 15m'den toplanır.
                            3m ve 5m (Tur 47) türetilmiş değil, kendi dosyası var (son 2 yıl; veri_hazirla.py KISA_GUN,
                            veri_forex.py --kisa). Hacim profili/TPO'da grafiğin kendi mumları kullanılır (15m'den ince).
js/hesap/ince-mum.js        Tur 49: saf hesap: iki an arasındaki fiyat ince dilimlerden (imParcalar, imBirlestir, imSonFiyat)
js/hesap/olusan-mum.js      Tur 16: saf hesap: yan bölmenin görünümü (omSonKapanan, omOlusan, omYanGorunum); büyük dilimin
                            oluşmakta olan mumu küçük dilimin kapanmış mumlarından, geleceği sızdırmadan kurulur
js/yan-grafik.js            Tur 16: çoklu grafik: #ust-araclar'daki Yerleşim (Tek/İkili/Üçlü), izleyici yan bölmeler (kendi LWC
                            örneği, mum + hacim, zaman dilimi seçici), replaySaati()'ne kesilir; kör biçim, artı imleci eşzamanı,
                            canlı modda küçük dilimli bölmenin kendi Binance akışı (en çok 3). css/yan-grafik.css
js/cizim/araclar/yatay-isin.js  Tur 18: yatay ışın (J): tek tık, tıklanan mumdan sağa uzanır; başlangıç tutamağı zaman + fiyat
js/grafik-ayar.js           Görünüm penceresi, dişli düğmesi ve şablon menüsü. Taslağı gorunumCekirdek.onizlemeYaz ile iletir.
js/alarm.js                 Tur 44: fiyat alarmı: yatay çizgi ve yatay ışının stilinde "alarm" (anahtar, kisisel: şablona girmez;
                            ALARM_STIL_ALANI'nı iki araç typeof ile ekler). "mum" olayında açılan mum (önceki kapanışla genişletilmiş
                            aralık: alarmDegdi) seviyeye değerse durdur() + Olaylar + şerit mesajı; alarm kapanır (bir kez). Zil:
                            alarmIsaretiCiz. alarm.js stil.js'ten sonra, araçlardan önce yüklenir. "alarm" olayı çalan kimlikleri yayar.
js/aralik.js                Tur 44: alt şeritte #aralik: 1G 5G 1A 3A 6A 1Y Tümü (ARALIKLAR: gün + zaman dilimi). Dilim farklıysa
                            #zd-secici'deki radyoya basar, "kurulum"dan bir kare sonra gorunumuKur ile [şimdi − süre, şimdi].
                            Grafikte basınca/tekerlekte vurgu kalkar. 1100 px'ten dar ekranda gizli.
js/sekme.js                 Tur 17: çizim sekmeleri: ikinci satırın sağında #sekmeler; aynı parite, sekme başına ayrı çizim listesi.
                            Ana = depo[parite] (eski kayıt), öbürleri depo["parite~id"]; liste ayar.sekmeler[parite]. Ortak arayüz:
                            cizimAnahtari(), sekmeAdi(). Çizim listesine erişen her kod cizimler() / cizimListesiYaz() kullanır,
                            cizim.depo[durum.parite]'ye doğrudan yazmaz. Açık işlem varken sekme değişmez. css/sekme.css
LICENSE, vendor/LIGHTWEIGHT-CHARTS-*   MIT (proje) ve Lightweight Charts'ın Apache 2.0 lisansı + NOTICE; atıf yardım penceresinde (.atif)
index.html, js/defter/, css/defter.css    Defter sayfası
gunluk.html, js/gunluk/, css/gunluk.css   Günlük sayfası (eski tek dosyalık app.js Tur 6'da silindi)
```

Sıra: `ortak` → `defter/veri` → `veri` → `cekirdek` → `grafik` → `replay` → `arayuz` → `olaylar` → `bilgi-satiri` → `bilesen/*` (kontroller, renk-secici, pencere,
sablon-menu) → `hesap/*` → `gosterge/cekirdek` → göstergeler → `cizim/cekirdek` → `katman` → `fare` → `cubuk` → `stil`
→ araçlar. Sayfanın sonundaki küçük betik eksik modülleri denetler ve `baslat()` ile ilk veriyi yükler: bütün
dosyalar ilk `kurulum` olayından önce dinlemeye başlamış olur.

Her `<script>` etiketi `data-modul="ad"` taşır; sayfa onsuz çalışamıyorsa ayrıca `data-cekirdek` (bugün: `cekirdek`,
`grafik`, `replay`, `arayuz`). Her dosyanın son satırı `modulHazir("ad");` olur ve ad `data-modul` ile aynıdır
(`dayaniklilik` takımı denetler). Dosyası bulunamayan ya da yüklenirken patlayan modül hazır olamaz: çekirdek
modülse grafiğin yerinde açık bir mesaj çıkar ve sayfa başlatılmaz, değilse tek bir bildirim çıkar ve yalnızca o
özellik yoktur. `ortak.js`, `js/defter/veri.js` ve `veri.js` çekirdekten önce yüklendikleri (ve defter sayfasıyla ortak
oldukları) için `data-modul` taşımaz; sayfa sonundaki betik onları adlarından (`depoOku`, `dfDepoOku`, `veriCoz`) denetler.

## Ortak arayüz

### Çekirdek (`js/cekirdek.js`)

| Ad | Ne yapar |
| --- | --- |
| `guvenli(modul, f, yedek)` | `f`'yi korur: hata verirse bildirilir, `yedek` döner. Söz (Promise) reddini de yakalar. |
| `dinle(öğe ya da seçici, olay, f, modul, seçenek)` | Fare/klavye dinleyicisi ekler; `f` korumalıdır. `addEventListener` doğrudan kullanılmaz. |
| `olay.dinle(ad, f, modul)` / `olay.yay(ad, …)` | Parçalar arası haberleşme. Patlayan dinleyici sıradakileri durdurmaz. |
| `hataBildir(modul, hata)` | Konsol + `hatalar` listesi (son 50) + modül başına 10 saniyede bir bildirim + `"hata"` olayı. |
| `kareBirlestir(modul, f)` | `f`'yi kare başına en çok bir kez çalıştıran işlev (yeniden çizim için). |
| `kayit.oku(anahtar, varsayılan)` / `kayit.yaz(anahtar, değer)` | Tarayıcı deposu; bozuk ya da dolu depoda hata vermez. |
| `ayar`, `ayarKaydet()` | Bütün ayarların tek deposu (`backtest-replay-ayar`). İlk açılışta boş nesnedir; varsayılanlar sahibinde durur (gösterge: `varsayilanAcik`, tür: `varsayilanStil`). |
| `modulHazir(ad)`, `eksikModuller()` | Modül kaydı. |

Zamanlayıcılar (`setTimeout`, `setInterval`), `requestAnimationFrame` ve kütüphaneye verilen geri çağırmalar
`guvenli(...)` ile sarılır.

Olaylar:

| Olay | Ne zaman | Kim dinler |
| --- | --- | --- |
| `kurulum` | Parite/zaman dilimi değişti, replay başladı ya da bitti: veri ve pencere baştan kuruldu | göstergeler, çizimler (ilkinde depo doğrulaması; seçim bırakılır), Emir bölümü, bilgi satırı |
| `pencere` | Grafiğe verilen mum dilimi kaydı (kaydırma) | göstergeler |
| `mum` | Replay'de yeni bir mum açıldı; canlı modda kapanan mumun ardından yeni mum başladı (aynı yol: `mumAc()`) | göstergeler, pozisyon (stop/hedef kontrolü), bilgi satırı, risk |
| `sonMum` | Canlı mod: açılmış son mum (`durum.i`) yerinde güncellendi (kapanmamış mum; dizi kopyalanmamış olabilir, kimliği aynı) | göstergeler (`sonMum()`, yoksa `kur()`), bilgi satırı, risk |
| `tema` | Açık/koyu tema değişti `(renkler)` | göstergeler (`tema(r)`) |
| `cizim` | Çizimlerde ya da seçimde bir şey değişti; `yenidenCiz()` her çağrıldığında (sürüklerken her fare hareketinde) | seçili çizimin ayarları (ikinci satır; kendi karşılaştırmasını yapar), Emir'in Long/Short düğmeleri (dinleyen ucuz olmalı) |
| `cubuk` | Seçili çizimin ayarları (ikinci satır, `#cizim-ayar`; adı eskisinden kaldı) yeniden yazıldı `(c, kap)`; `kap` içindeki `[data-cubuk-ek]` | stil arayüzü (kontrollerini `kap`'a koyar) |
| `turler` | Bir çizim türü kaydedildi `(ad)` | araç sütunu, kısayol listesi, katman, pozisyon (Long/Short soluk hâli) |
| `arac` | Seçili araç değişti `(ad)` (Tur 45; `aracSec`) | araç sütunu (kategori düğmesinin gösterdiği araç, menüdeki işaret, `ayar.aracGrubu`) |
| `baslangicSecimi` | Replay başlangıç mumu seçimi başladı | fare (araç imlece döner) |
| `kor` | Kör seans açıldı ya da kapandı `(acik)` (Tur 16) | yan bölmeler (biçimleyicileri yeniden verir) |
| `hata` | Bir parça hata verdi `(modul, hata)` | fare: yarım sürüklemeyi ve kapalı kalan kaydırmayı toparlar |

### Grafik ve replay

`js/grafik.js`: `durum` (parite, zd, mumlar, i, ofset, bitis, replay, secim, zamanlayici), `ZD` (dokuz dilim, sıra üst
çubuğunkidir), `ZD_KAYNAK` (türetilmiş dilim → dosyası olan kaynak dilim; Tur 27), `grafik`, `mumSerisi`,
`hacimSerisi`, `renkler()` (Masa renkleri, tema başına bir kez okunur: zemin, yazi (eksen), anaYazi, izgara, cizgi, vurgu,
kazanc, zarar, uyari, yukari/asagi (mumlar), hacimY/hacimA), `masaRengi(ad)` (`"cizim"` ya da `"var(--m-cizim)"` →
o anki temadaki `#rrggbb`), `temaRengi(v)` (`"var(--m-…)"` ise çözer, değilse aynen), `masaRgba(hex, a)`,
`zemineYazi(zemin)` (renkli zeminde okunur yazı rengi), `YAZI_TIPI`, `fiyatBicimle(p)` (Türkçe, 46.615,99; eksen ve
`mumSerisi.priceFormatter()` da bunu kullanır), `diziX(j)`, `xtenDizi(x)`, `gorunenDizi()`, `gorunumuKur(a, b)`,
`kilitli(f)`, `sonMumuGeriAl()`, `sonMumuYenile()` (canlı mod: son mumu grafikte yerinde günceller), `temaUygula()`.

`diziX(j)`: dizi indeksi → ekrandaki x (piksel). Tam indeks o mumun ortasıdır. Kesirli indeks iki komşu mumun ortası
arasında doğrusal bulunur (kütüphane kesirli indekste 0 döndürür; ara değeri `diziX` hesaplar). Böylece ince zaman
diliminde çizilen bir nokta kaba dilimde mumunun içinde, orantılı yerde durur. Sonlu olmayan indekste `null` döner.
`xtenDizi(x)`: x'in üstünde durduğu mumun **tam** indeksi (tıklamalar bu yüzden muma yapışır).
`js/replay.js`: `replaySaati()`, `veriYukle(parite, zd)`, `engeller`, `ilerle()`, `mumAc()` (sıradaki mumu açar: replay ve canlı mod ortak), `geri()`, `oynat()`, `durdur()`,
`HIZ_BIR_KAT` (1× = 400 ms/mum), `HIZ_KADEMELERI` ([0.5, 1, 2, 4, 8]; `#hiz` kaydırıcısının değeri bu dizinin sırası),
`hizAraligi()`, `hizKademe(±1)`, `oturumaEkle(islem)`, `oturumYaz()`, `replayDugmesi()`, `replayBaslat(j)`, `secimIptal()`,
`sagSutun(acik, kaydet)`, `sagSutunAcik()` (sağ panel açık mı; `js/arayuz.js` sekmeleri kullanır), `metinYaz(el, metin)`,
`baslat()`. `durum.zamanlayici` oynatma sürerken `{ kare, hedef }`, yoksa `null`.
`js/arayuz.js`: `kisayolaKapali(e)`, `bilesenAcik()`, `simgeSeritSec(bolum)` (sağ sütunu `#<bolum>`'e açar/kaydırır; seçili bölümse
sütunu kapatır), `simgeSeritYaz()` (şeridin basılı simgesini yeniden yazar; gizli `hidden` bölüm seçili kalmaz). Bir modül kendi bölümünü
sağ sütuna, simgesini `#simge-serit`'e `data-bolum="<id>"` ile ekleyebilir (örnek `js/risk-panel.js`); seçme ve kaydırma ortaktır.
`js/olaylar.js`: `olayEkle({ baslik, ayrinti?, tur?: "olay"|"uyari"|"hata", isaret?: "arti"|"eksi", uzun?, dugme?: { yazi, tikla } })`,
`seritMesaji(metin, tur, sure, anahtar)`, `seritMesajiKaldir(anahtar)`, `bildirimHedefi(mesaj, tur)`.
`js/kor.js` (Tur 15): `korAcik()` (kör seans sürüyor mu; pozisyon defter kaydına `kor: true` koyar), `korGizli(c)` (seanstan önceki
çizim; `cizimGizliMi` buna da bakar), `korBaslat()`, `korBitir()`, `korAralik()`. Zaman ekseninin `tickMarkFormatter`'ı ve
`localization.timeFormatter` kalıcı olarak burada: kör değilken kütüphanenin kendi biçimi (eksen `null` döndürür, imleç
"dd.MM.yyyy   HH:mm" üretir). Başka modül bu iki biçimleyiciyi değiştirmez.
`js/kor.js` (Tur 16): `korBicimleri(zd)` → `{ eksen, imlec }`: başka bir grafiğin (yan bölme) kör biçimleyicileri; `zd` o grafiğin
zaman dilimi ya da onu döndüren işlev. Kör açılıp kapanınca `kor` olayı `(acik)` yayılır; dinleyen grafik biçimleyicileri yeniden verir.
`js/hesap/olusan-mum.js` (Tur 16): `omSonKapanan(dizi, zd, saat)`, `omOlusan(ana, anaZd, yanZd, saat)`, `omYanGorunum(ana, anaZd, yan,
yanZd, saat)` → `{ son, olusan, eksik }`. Saf; Node'da da yüklenir.
`js/yan-grafik.js` (Tur 16): `ygDurum` (düzen, zd, bolmeler, akislar), `ygImlecYay(kaynak, param, seri)`. **Kural:** yan bölme
izleyicidir; `durum`'a, `ayar`'ın `yerlesim` dışındaki alanlarına ve ana serilere yazmaz. Ana grafiğe yalnız artı imlecini koyar
(`setCrosshairPosition`). Bir bölmenin hatası `guvenli` ile o bölmede kalır, ana oynatma sürer.
`js/cizim/araclar/pozisyon.js`: `emirPaneli()`, `emirIpucu(metin)`, `stratejileriDoldur()`, `pozBekleyenler`.

**Kural (Tur 3'ten):** dizi indeksi ↔ grafik indeksi çevirisi yalnızca `js/grafik.js`'tedir.
Öbür dosyalar hep dizi indeksiyle (`durum.mumlar`'daki sıra) çalışır.

**Kural (geleceği gizleme):** replay açıkken `durum.i`'den sonraki mumların fiyatı ve hacmi
hiçbir hesaba girmez, grafiğe verilmez. Alt zaman dilimi verisi kullanan hesap (hacim profili)
yalnızca kapanışı `replaySaati()`'nden önce olan mumları alır. Her yeni özellik bunun testini yazar.

**Kural (kısayollar):** tek harfli kısayol `kisayolaKapali(e)`'ye bakar; ona bakmayan klavye dinleyicileri
(→, Boşluk, Delete, Esc…) `bilesenAcik()`'a bakar: açık bir açılır kutu ya da pencere (bileşenlerin
`data-kisayol-kapali` işareti) varken sayfanın hiçbir kısayolu çalışmaz.

### Canlı mod (Tur 9)

Veri katmanı `js/canli/binance.js`'tedir (önek `bn`, sözleşme `ILERLEME.md` "Tur 9 ve 10"; ağ ayrıntısı yalnız orada).
Bütünleştirme `js/replay.js` "Canlı mod" bölümünde; yalnız `bnEksikMumlar` ve `bnAkis` kullanılır, `typeof` ile korunur
(binance.js yoksa ya da patladıysa sayfa dosya verisiyle çalışır).

- Replay kapalıyken sayfa canlıdır: `yukleVeKonumla` dosya mumlarını yükler, sonra `canliBaslat(parite, zd)` eksikleri ister
  ve akışı açar. Mumlar `canli.diziler`'de (`"PARITE_ZD"` başına) durur: **`window.VERI`'deki dizi hiç değişmez**. Yeni
  mum eklenince ya da sondan önceki bir mum değişince yeni dizi atanır (dizinin kimliğiyle önbellek tutan modüller değişimi
  görür); **yalnız son mum değişince** (akışın her mesajı) canlı dizinin son elemanı yerinde değişir, dizi kopyalanmaz ve
  kimliği aynı kalır. Kimlikle önbellek tutan bir modül bu yüzden dizinin son mumunu kesinleşmiş saymamalı (Rolling VWAP
  son mumu birikime katmaz, `birikim.bak(i)` ile bakar). Aynı parite/zaman dilimi yeniden yüklenince bu dizi kullanılır;
  gelen mumlar zamanına göre katıldığı için hiçbir mum iki kez eklenmez. Mum 6 alanlı ya da 7. alan (alıcı hacmi) sonluysa
  7 alanlı saklanır.
- Eksikler hep **bir mum geriden** istenir (`sonZaman` = sondan ikinci mumun açılışı): dosyanın son mumu kapanmadan
  yazılmış olabilir; kesin değeri gelir ve yerine geçer.
- Akıştan aynı zamanlı mum: son mum yerinde güncellenir (`sonMumuYenile`, `sonMum` olayı: göstergelerin `sonMum()`'u,
  tanımlamayanın `kur()`'u). VWAP ve RVWAP'ın ucuz yolu var: 15m'de 318 bin mumda mesaj başına ~12,4 ms → ~0,2 ms (ölçüm
  2026-11-26, iki gösterge açık).
  Yeni zamanlı mum: önceki kapanmış sayılır, yeni mum `mumAc()` ile açılır (`mum` olayı; göstergelerin `mum()`'u yeni mum
  içindir, aynı mumu iki kez eklemesin diye yerinde güncellemede çağrılmaz). 50'den çok mum birden gelirse ya da sondan önceki
  bir mum değişirse veri baştan kurulur (`kurulum`). Görünüm kullanıcı geri kaydırmadıysa sağa yaslı kalır.
- Replay açıkken akış sürer ama `durum.mumlar`'ın yalnız `durum.i`'den sonrası yenilenir: açılmış mumlar, `durum.i`,
  grafik ve emir değerlendirmesi değişmez (geleceği gizleme kuralı). Bitir'de veri canlı diziye döner.
- **Replay hiçbir zaman kapanmamış muma ilerlemez.** `canli.acik` (`"PARITE_ZD"` → dizinin sonundaki açık mumun zamanı),
  `canliSonAcik()`, `sonAcilabilir()` (replay'in açabileceği son indeks). → tuşu son kapanmış mumda bilgi verir; oynatma
  durmaz, **bekler**: mum kapanıp yenisi gelince kendiliğinden açar. `replayBaslat` ve replay saatiyle konumlama da açık
  mumu sayısına katmaz.
- Kesin değer korunur: `canli.kesin` kesin (kapanmış) değeri gelmiş en yeni mumun zamanı; sonradan gelen açık kayıt (ör.
  yeniden bağlanınca geç dönen REST cevabı) o mumu ve dizinin sonundan eski bir mumu değiştirmez.
- Parite/zaman dilimi değişince eski akış kapanır (`canli.kusak`: geç gelen cevap atılır). Her `"baglandi"`da, akış bir
  mumu atlayınca, sekme görünür olunca (`visibilitychange`) ve ağ geri gelince (`online`) boşluk `bnEksikMumlar` ile
  doldurulur (`canliTazele()`). Ulaşılamazsa Olaylar'a sayfa boyunca **tek** uyarı.
- Dolum başarısızsa artan bekleme: 2, 4, 8 … en çok 60 sn (Retry-After daha uzunsa o); bekleme sürerken REST'e hiç
  gidilmez (akış mesajı ve bağlanma istek açmaz), süre bitince zamanlayıcı o anki akışın boşluğunu ister. Bekleme sayfa
  boyunca ortaktır (parite değişse de). `online` beklemeyi sıfırlar. 418 (IP yasağı; hatanın `durum`'u, `bekleSn`'i
  binance.js'ten): en az 5 dk ya da Retry-After, `online` kısaltmaz, Olaylar'a sayfa boyunca bir kez.
- Üst çubukta `#canli-rozet` (`data-durum`: `canli` · `eksik` ("Eksik veri": akış bağlı ama boşluk henüz dolmadı ya da
  dolum başarısız) · `baglaniyor` · `yok` · `replay`), renkleri `css/replay.css`'te yalnız Masa değişkenlerinden
  (`eksik` ve `baglaniyor` için ayrı kural yok: nötr görünür).
- Test kapısı: `window.canliTest = { kapali: true }` canlı modu kapatır; `{ eksikMumlar, akis }` verilirse `bn` işlevleri
  yerine onlar kullanılır (aşağıda "Test"). `canliTest.beklemeMs` dolum beklemesinin bir "saniyesini" ms olarak verir
  (varsayılan 1000; test hızlı koşsun diye).

### Footprint (Tur 11b, `js/canli/footprint.js`)

Gösterge (kimlik `footprint`, varsayılan kapalı, önek `fp`/`FP_`); ağ ayrıntısı kendi dosyasında (`binance.js`'e dokunmaz).
Ayar `ayar.footprintAdim` (`"oto"` | 1 | 5 | 10 | 25 | 50 | 100).

- Veri: açılınca REST `aggTrades` **şimdiden geriye**: önce parametresiz istek (en yeni 1000 işlem), sonra `fromId` ile
  hep daha eski 1000'lik dilimler; alt sınır görünen ilk mum, en çok son 6 saat, **o zaman dilimindeki ilk tam mumun
  açılışına yukarı hizalı**. En çok 400 istek; sınır dolarsa eksik kalan en eski kısımdır (en yeni saatler hep dolu),
  durum "400 istek sınırı doldu · eski mumlar kısmi". Pencerede hiç mum açılışı yoksa (1D) geçmiş çekilmez, yalnız akış
  biriktirir. İstekler arası ≥ 60 ms; önce `data-api.binance.vision`, 5xx/ağ hatasında `api.binance.com`. Her istek
  `AbortController` ile 15 sn'de kesilir (başlık **ve** gövde). 429: Retry-After (en çok 120 sn) kadar bekleyip bir kez
  yeniden dener; 418 hiç yeniden denemez, yedek uca da geçmez. 418/429 ile biten doldurmadan sonra REST'e sayfa boyunca
  gidilmez (`fpDurum.restYasakMs`; 418'de en az 5 dk ya da Retry-After, 429'da Retry-After ya da 60 sn); yeniden bağlanma
  da bu sürede istek atmaz. Doldurma sürerken gelen sayfalar karede bir çizilir.
- **Tekilleştirme** (`fpEkle`, model başına): eklenen aggTrade kimlikleri (`a`) sıralı, birleşik aralıklarda tutulur
  (`model.araliklar`: `{ lo, hi, Tlo, Thi }`); bir kez girmiş kimlik WS, REST, kapat-aç, zaman dilimi/parite dönüşü ya da
  replay'den sonra ikinci kez eklenmez. Geriye doldurma modelde olan aralıkları atlar (yeniden açınca aynı saatler
  yeniden indirilmez).
- Akış: 60 sn mesaj gelmezse (kalp atışı) kapatıp yeniden bağlanır; artan bekleme 1, 2, 4 … en çok 30 sn; açılmadan
  kopan uçtan yedek uca geçer. Her yeniden bağlanmada geriye doldurma yeniden çalışır (bilinen aralıklar atlanır). WS
  (yeniden) açılınca ilk mesajda REST'in son kimliğiyle akışın ilk kimliği arasındaki boşluk `fromId` ile ileri
  doldurulur (`fpBoslukDoldur`; o sırada doldurma sürüyorsa o bitince). `kapat()` zamanlayıcıları ve soketi kapatır,
  sonra bağlanmaz.
- Model `"PARITE_ZD"` başına, mum başına fiyat kovası × { alış, satış } (`m === true` satış agresörü); en çok 500 mum
  (en eskisi atılır). Kovalar paritenin taban adımında tutulur; çizimde seçilen adım taban adımın katına yuvarlanır.
  `fpMum` sonucu (mum, adım, mumun sürümü) anahtarıyla önbellektedir; işlem eklenince yalnız o mumun sürümü artar
  (40 mum × 400 kova, kare başına bir işlem: 17,5 → 0,5 ms/kare; 40 × 2000 kova: 87 → 2,2 ms; ölçüm 2026-11-26, Node).
- Kısmi mum (`fpKismiMi`): mumun açılışından önceki bir işlemden kapanışından sonraki bir işleme (ya da canlı beslenen
  en yeni aralıkla açık muma) uzanan kesintisiz kimlik aralığı yoksa mum kısmidir; çizimde deltanın altında "kısmi"
  etiketi. Menüde `#fp-kismi-not`: 4h'te yalnız son 6 saatte açılan mumlar tam, 1D'de yalnız akıştan biriken işlemler.
- Dengesizlik **çaprazdır**: kova i'nin alışı bir alt kovanın satışıyla (alış[i] ≥ 3 × satış[i − 1]), satışı bir üst
  kovanın alışıyla (satış[i] ≥ 3 × alış[i + 1]) karşılaştırılır; komşu yoksa 0. Baskın taraf en az mumdaki kova
  hacimlerinin medyanının yarısı olmalı. Bir kova iki yönde birden dengesiz olabilir (`dengesizlik: "ikisi"`); çizimde
  her taraf kendi yarısını boyar (satış solda, alış sağda).
- Çizim: yalnız mum genişliği ≥ 40 px iken, mumun yerinde hücreler (satış × alış, dengesizlik, POC çerçevesi,
  altta delta); küçükse hiçbir şey çizmez, menüde "Yakınlaştır (mum ≥ 40 px)". Renkler yalnız `renkler()`'den (Masa
  değişkenleri). Replay'de veri çekilmez, aynı parite/zaman diliminin akışı sürer; yalnız `durum.i`'ye kadar ve replay
  saatinden önce kapanmış mumlar çizilir (gelecek gizli). Bitir'de yeniden doldurulmaz.
- Gösterge sayfanın yüklemesini beklemez: `kur()` ağı yalnız başlatır (beklemez); hata yalnız göstergeyi durdurur.
- Test kapısı: `window.canliTest.footprint = { fetch, WebSocket, simdi? }` verilirse gerçek ağ yerine o kullanılır;
  `canliTest.kapali` tek başına footprint'i de ağsız bırakır. Takım (`footprint.test.js`) sayfayı `about:blank`'te açtığı
  için yenilemeyi `s.yenile()` ile değil `s.git(s.adres("replay.html"))` ile yapar (`s.yenile()` ilk adrese döner).

### Çizim aracı eklemek (`cizim.turEkle`)

```js
cizim.turEkle("kutu", {
  ad: "Dikdörtgen",            // seçili çizim çubuğundaki ad
  aracAdi: "…",                // araç çubuğu ipucundaki ve yardımdaki ad; verilmezse ad ("Fibonacci düzeltme", "Long pozisyon")
  ikon: '<rect …/>',           // 20×20 viewBox içine SVG içeriği
  tus: "K",                    // tek harf kısayol (isteğe bağlı)
  sira: 30, grup: "cizim",     // menüdeki sıra (bölüm içinde); grup: "cizim" (varsayılan) | "islem" (Long/Short: ayraçtan sonra)
  kategori: "sekiller",        // Tur 45: araç sütunundaki kategori (cubuk.js ARAC_KATEGORILERI); yoksa sütunda tek başına düğme
  bolum: "Şekiller",           // Tur 45: kategorinin menüsündeki bölüm başlığı (sırası kategorinin bolumler listesinde)
  ipucuEk: "…",                // ipucunun ikinci satırı (isteğe bağlı)
  nokta: 2,                    // 1: tek tık · 2: iki nokta (varsayılan) · "cok": köşe köşe (polyline)
  enAz: 3, enCok: 3,           // yalnız "cok": en az köşe (bitirmek için; varsayılan 2), en çok köşe (orada kendiliğinden biter)
  baslat(n, x, y) {},          // verilirse çizimi araç kendisi başlatır (pozisyon); nokta'ya bakılmaz
  secilince() {},              // araç çubuğundan ya da kısayolla seçilince (Long/Short'un ipucu bildirimi)
  varsayilanStil: { renk: "#9c27b0", kalinlik: 1, cizgi: "duz", dolgu: "#9c27b0", dolguSaydamlik: 0.12 },
  stilAlanlari: [              // stil arayüzü bu listeden üretilir
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  ciz(ctx, c, boyut, secili, stil) {},   // stil = cizimStili(c)
  isabet(c, x, y) {},          // null | "govde" | { ti, pi }
  tutamaklar(c) {},            // [{ ti, pi, t, p }, …]
  tutamakImleci: "pointer",    // tutamağın üstündeki imleç (yoksa köşegen/kenar oku)
  govdeSabit: true,            // gövdeden sürüklenmez, yalnızca seçilir (pozisyon)
  eksen(c) {}, olcek(c) {},    // fiyat eksenindeki etiketler ({ p, renk } ya da dizisi); otomatik ölçeğe katılacak fiyatlar
  zamanEkseni(c) {},           // Tur 45: zaman eksenindeki etiketler ({ t, renk } ya da dizisi; dikey ve artı çizgi)
  surukleSonrasi(c) {}, birakinca(c) {}, silmeOnayi(c) {}, silinince(c) {},
  ayarlar(c) {},               // araca özel ayar penceresi (Fibonacci, hacim profili): çizime çift tık, çubuktaki dişli; araç düğmesine çift tıkta c yoktur
  ayarCubukta: false,          // ayarlar(c) olsa da çubukta dişli çıkmaz (kutu: çift tık metni düzenler)
  ciftTik(c, x, y, tutamak) {},   // çizime çift tık; true dönerse çizim değişti sayılır, ayarlar(c) açılmaz (polyline: kenara köşe ekler)
  tutamakSil(c, tutamak) {},   // seçiliyken fare bir tutamağın üstündeyken Delete; true dönerse yalnızca o köşe silindi (polyline)
  cubuk(c) {},                 // seçili çizim çubuğunu yönlendirir: { ad?, ek?, silYazi?, silIpucu?, anahtar? } (pozisyon: "bekleyen limit emir", "İptal et")
  hazirStiller: [{ ad, stil }],   // çubukta tek tıkla uygulanan hazır seçenekler (kutunun yedi renk çifti)
  dogrula(c) {},               // depodan okunan çizim geçerli mi (verilmezse: nokta sayısı yeterli; noktaların sonlu olduğuna hep bakılır)
});
```

Yalnızca `ciz` zorunludur. Kayıt `cizim.turler[ad]`'da durur (`kimlik: ad` eklenir); doğrudan yazılmaz.

Çizim nesnesi: `{ id, tur, n: [{ t, p }, …], stil?, kilitli?, … }`. `t` zaman (saniye), `p` fiyat.
Çizimler parite başına, zamana ve fiyata bağlı saklanır (`backtest-replay-cizimler`). Araç kendi alanlarını
ekleyebilir; eski kayıtlarda bu alanlar yoktur, kod yokluğunu da karşılar:

- **Polyline:** `kapali` (son köşe ilkine bağlı, içi boyalı).
- **Hacim profili (`hacim-araligi`):** `n[0].t`, `n[1].t` seçilen iki mumun açılışı; `sure` sağdaki mumun süresi
  (saniye). Aralık = [soldaki mumun açılışı, sağdaki mumun açılışı + `sure`]. `sure` saklandığı için zaman dilimi
  değişince aralık aynı kalır. Yeni çizimde ilk `cizim` olayında yazılır.
- **Fibonacci uzatması (`fib-uzatma`, Tur 26):** `n[0]` A (hareketin başı), `n[1]` B (sonu), `n[2]` C (geri çekilme);
  seviye d = C + (B − A) × d (`fuFiyati`). Stil alanları düzeltmeyle aynı (`ters` yok sayılır). Ayar penceresi
  `fibAyarAc(c, "fib-uzatma")`, türün farkları `FIB_TURLERI`'nde.
- **Pozisyon (`long`, `short`):** `n[0]` giriş (sol kenar), `n[1]` hedef, `n[2]` stop (ikisi sağ kenar). `durum`
  (`"acik"` | `"kapali"`; bekleyen emir de `"acik"`tır), `bekliyor` (emir henüz dolmadı), `kilit` (işlem açıldı; giriş
  taşınmaz), `emir` (`"piyasa"` | `"limit"` | `"kirilim"`), `ilkStop` (işlemin açıldığı andaki stop: 1R buradan; eski
  kayıtta yoksa o anki stop), `emirFiyati` (boşlukla başka fiyattan dolduysa emrin fiyatı), `dolumT` (dolum mumu),
  `girisMumu` (deftere yazılan tarih), `bakildi` (replay: fiyatların değerlendirildiği son an; Tur 49), kapanınca `cikis`, `cikisT`, `neden`, `islemId`, `ayniMumda`; ayrıca `zd`,
  `stratejiId`, `not`. Kuralların kendisi `js/hesap/emir.js`'in başında yazılıdır; pozisyon aracı yalnızca çağırır
  (`emirOlustur`, `emirSinirla`, `emirDegerlendir`, `emirElleKapat`, `emirKaydi`).
- **Paralel kanal (`kanal`, Tur 8):** `n[0]`, `n[1]` taban çizgisinin uçları; `kayma` paralel çizginin fiyat farkı
  (eski kayıtta yoksa görünen aralığın ~%10'u). Paralel tutamağın sürükleme başındaki kayma `kanal.js`'in kendi
  Map'inde durur; sürükleme hatayla yarıda kalırsa ("hata" olayı) geri alınır.
- **Metin (`metin`, Tur 8):** `metin` (çok satırlı yazı); çift tık düzenler (kilitliyken düzenlemez).
- **Trend / ışın / uzatılmış (`trend`, `isin`, `uzatilmis`), ölçüm (`olcum`) (Tur 8):** yalnızca iki nokta.
  Ölçümün mum sayısı zaman farkından değil dizi indeksi farkından (`zamandanDizi`; veri boşluğu sayılmaz); replay'de
  açılmış son mumdan sonrası süreyle sayılır, gelecekteki mumların zaman damgalarına bakılmaz.
- **Tur 45 araçları:** yeni alan yok, yalnızca noktalar. Tek nokta: dikey ve artı çizgi (dikeyde `p` kayıtta durur ama
  kullanılmaz), yukarı/aşağı ok işareti, fiyat etiketi, bayrak. İki nokta: bilgi çizgisi, trend açısı, ok, fiyat
  aralığı, tarih aralığı, elips, regresyon, Fibonacci zaman. Köşe köşe (`nokta: "cok"`, `enAz = enCok`, son köşede
  kendiliğinden biter): üçgen 3, XABCD 5, ABCD 4, baş ve omuzlar 7, üçgen deseni 4, Elliott itki 6, düzeltme 4.
  Ok işaretinin isteğe bağlı yazısı stildedir (`stil.metin`). **Regresyon trendi** noktaların fiyatını kullanmaz:
  aralıktaki kapanışlara en küçük kareler doğrusu ve ±2 standart sapma (`regresyonHesapla`; replay'de yalnız
  `durum.i`'ye kadarki mumlar, sonuç çizim başına bellekte). **Fibonacci zaman bölgeleri** yalnız zaman konumudur
  (0, 1, 2, 3, 5, 8 … birim; gelecekte de çizilir, veri okumaz). Bilgi çizgisi ve fiyat/tarih aralığı sayılarını
  ölçümün hesabından (`olcumHesapla`) alır.

Koordinat çevirileri (`js/cizim/cekirdek.js`): `zamandanDizi(t)` zaman → kesirli dizi indeksi (bütün diziye bakar;
veri boşluğunda oran 1'de kesilir), `dizidenZamana(j)` tersi, `xHesapla(t)`, `yHesapla(p)`, `noktaBul(x, y)`. Mum
sayısı, "N mum sağa" gibi her şey zaman farkıyla değil bunlarla hesaplanır.

**Gizle / kilitle (Tur 8, G8).** Genel durum `ayar.cizimGizli` ve `ayar.cizimKilitli` (alan yoksa kapalı; kapatınca
silinir), yalnızca `"cizim"` grubunu etkiler; `"islem"` grubu (Long/Short) hep görünür ve çalışır. `js/cizim/cekirdek.js`:
`cizimlerGizli()`, `cizimlerKilitli()` (genel durum), `cizimGizliMi(c)`, `cizimKilitliMi(c)` (çizimin kendi `kilitli`
alanı ya da genel kilit), `cizimGrubuMu(c)`, `cizimGizle(bool)`, `cizimKilitle(bool)`. Düğmeler sol araç sütununda
`#cizim-gizle` (Ctrl+Alt+H) ve `#cizim-kilit`. Gizli çizim çizilmez ve tıklanmaz; kilitli çizim seçilir ama taşınmaz,
boyutlanmaz, silinmez (Delete, sağ tık, çubuktaki Sil), çift tıkla düzenlenmez; yeni çizim yapılabilir. **Kural:** yeni
araç yazan "kilitli mi" sorusunu `c.kilitli` ile değil `cizimKilitliMi(c)` ile sorar (genel kilit de sayılsın).
Pozisyonun kendi `kilitli` alanı (kapanmış işlem) taşımayı engeller, silmeyi değil.

**Araç sütunu (Tur 45, TradingView taramasından; kod alınmadı).** `js/cizim/cubuk.js` `ARAC_KATEGORILERI`: İmleçler,
Çizgi araçları, Fibonacci, Desenler, Ölçüm ve hacim, Şekiller, Notlar (her birinin `bolumler` sırası; listede olmayan
bölüm sona eklenir). Sütunda her kategori tek düğmedir ve kategoride en son seçilen aracı gösterir
(`ayar.aracGrubu[kategori]`, yoksa menünün ilki); düğmeye basmak o aracı seçer. Sağındaki ince ok (`.arac-ac`,
`popovertarget`) kategorinin menüsünü (`#arac-menu-<kategori>`, `role="menu"`) açar: tarayıcının popover'ı, CSS anchor
ile düğmenin sağına bağlı (yer yoksa `@position-try` ile yukarı kayar); aynı anda tek menü açık, dışarı tık ve Esc
kapatır, ↑/↓/Home/End satırlarda gezer, Enter seçer. Satırlar `menuitemradio` (`aria-checked` seçili araçta), kısayol
sağda yazar, uzun açıklama (`ipucuEk`) menünün sağında ipucu olur. Kategorisi olmayan araç sütunda tek başına düğmedir
(Long/Short). Yeni kategori `ARAC_KATEGORILERI`'ne eklenir; `cizim` takımı sütunun ve menülerin tam içeriğini sınar.
İmleç ve silgi kayıtlı tür değildir (`js/cizim/fare.js` `OZEL_ARACLAR`; çizim oluşturmazlar). **Silgi** tıklanan
çizimi ortak silme yoluyla siler (`cizimSil`: kilit uyarısı ve silme onayı aynı), araç seçili kalır; basıp sürüklemek
grafiği kaydırır, Esc imlece döner. **Çizim modunda kal** (`#cizimde-kal`, `ayar.cizimdeKal`; yalnızca açıkken `true`):
bir çizim bitince araç seçili kalır, Long/Short hep imlece döner. Araç kodu çizimi bitirince `aracSec("imlec")` değil
`cizimBitti(c)` çağırır. Seçili araç değişince `"arac"` olayı yayılır.

Oluşturma ve sürükleme akışı (`js/cizim/fare.js`): araç seçiliyken grafiğe basınca `baslat` varsa o çağrılır; yoksa
`nokta`'ya göre çizim oluşur (1: hemen eklenir; 2: `cizim.yapim = { c, basX, basY }`, sürükle-bırak ya da ikinci tık
bitirir; `"cok"`: `cizim.yapim = { c, cok: true }`, kıpırdamadan bırakılan her tık bir köşe, basılı sürükleme ve tekerlek
grafiği kaydırır; çift tık/Enter/sağ tık/son köşeye tık bitirir, ilk köşeye tık kapatır, Backspace ve Ctrl+Z son köşeyi
geri alır, Esc atar). Fare hareketi kare başına bir kez işlenir.
İmleçteyken `isabetBul(x, y)` tutulan çizimi ve yeri bulur; sürükleme `cizim.surukle = { c, tutamak, bas, kopya, isaretci }`
ile yürür: her adımda `surukleSonrasi(c)`, bırakınca `birakinca(c)` çağrılır ve çizim kaydedilir.

Yalıtım: her türün her çağrısı ayrı korunur (`turCagir(c, "isabet", yedek, x, y)`; katmanda `ciz`). Hata veren çizim o
çağrıda atlanır; aynı işlevde art arda 3 kez hata verirse o oturumda kapatılır (`cizimKapali`; çizilmez, tıklanmaz) ve
bir kez bildirilir. Bu yalnızca bellektedir: çizim depoda işaretsiz durur, yenilemede yeniden denenir. Herhangi bir
hatadan sonra fare etkileşimi toparlanır (yarım sürükleme/oluşturma bırakılır, araç imlece döner, grafik kaydırması
açılır): grafik hiçbir hatadan sonra kilitli kalmaz.

Depo doğrulaması: ilk `kurulum`'da (bütün araç dosyaları yüklendikten sonra) geçersiz çizimler (bilinmeyen tür, sonlu
olmayan `t`/`p`, eksik nokta) ayıklanır. Ayıklananlar silinmez, `backtest-replay-cizimler-bozuk` anahtarına (parite
başına; JSON'ı bozuk ham kayıt `_ham` altında) taşınır. Sonraki açılışta geçerli hâle gelenler (ör. dosyası o gün
yüklenemeyen aracın çizimleri) kendiliğinden geri alınır.

### Stil ve şablon modeli (`js/cizim/cekirdek.js`)

```js
cizimStili(c)                    // { ...tur.varsayilanStil, ...ayar.stil?.[c.tur], ...c.stil }
stilYaz(c, degisiklik)           // c.stil'e işler, kaydeder, yeniden çizer
varsayilanStilYaz(tur, stil)     // "bundan sonraki çizimler böyle başlasın" → ayar.stil[tur]
varsayilanStilSifirla(tur)
sablonlar(tur)                   // [{ ad, stil }, …]   → ayar.sablon[tur]
sablonKaydet(tur, ad, stil)  ·  sablonSil(tur, ad)  ·  sablonUygula(c, ad)
cizgiUygula(ctx, stil, ek = 0)   // strokeStyle, lineWidth (+ek: seçiliyken kalınlaştırma), kesik/noktalı çizgi
cizimRgba(hex, saydamlik)        // "#rrggbb" + 0–1 → "rgba(…)" (dolgu için)
```

Stil alanlarının ortak adları: `renk`, `kalinlik` (piksel), `cizgi` (`"duz" | "kesik" | "nokta"`),
`dolgu` (renk), `dolguSaydamlik` (0–1). Araca özel alanlar serbesttir (Fibonacci: `seviyeler`,
`fiyat`, `dolgu`, `uzat`, `ters`; pozisyon: `kar`, `zarar`, `giris`). Renkler `#rrggbb` yazılır; saydamlık ayrı alandır.

`ayar.stil[tur]` kendi stili (`c.stil`) olmayan mevcut çizimlere de uygulanır. Şablon adı büyük/küçük harfe
bakmadan (Türkçe kurallarıyla) tektir; aynı adla kaydetmek üstüne yazar. Şablon ve stil hep kopyalanır.

Stil arayüzü (`js/cizim/stil.js`) `cubuk` olayını dinler ve türün `stilAlanlari` listesinden kontrolleri kurar. Alan
tipleri: `renk`, `dolgu` (renk + opaklık; opaklık `saydamlik` adlı alana), `kalinlik`, `cizgi`, `anahtar` (aç/kapa ikon
düğmesi; `ikon` verilir), `metin` (kısa yazı; `yerTutucu`). `kisisel: true` alan o çizime özeldir: şablona ve
varsayılana girmez. `stilAlanlari` olmayan tür (Fibonacci, pozisyon) çubuğa kontrol koymaz; kendi arayüzünü kurar.

Fibonacci: stil **çizim başınadır** (`c.stil`). Kullanıcının varsayılanı `ayar.stil.fib`'tedir (`fibAyar()`); eski
`ayar.fib` açılışta oraya taşınır ve kendi stili olmayan eski çizimler onu izler (aynı görünür). Ayar penceresi
`js/cizim/araclar/fib.js`'te, `pencere.ac(...)` bileşeniyle kurulur: dört sekme (Seviyeler, Stil, Etiketler,
Seçenekler), altta Şablon menüsü (`sablonMenusu`) ve Hazır şablonlar. Çizim verilirse onun stilini, verilmezse
varsayılanı düzenler; her değişiklik anında yazılır, "Tamam" yalnızca kapatır. Eski `<dialog id="fib-ayar">` kalktı.

### Gösterge eklemek (`gosterge.ekle`)

```js
gosterge.ekle({
  kimlik: "vwap", ad: "Hacim Ağırlıklı Ortalama Fiyat", kod: "VWAP", tur: "hacim", sira: 10, varsayilanAcik: true,
  ozet() {},       // grafikteki satırda kodun yanındaki kısa özet ("Gün", "20")
  bolmeSerisi() {},// ayrı bölmede çiziliyorsa o bölmedeki bir seri: satır o bölmenin üstüne konur
  kur() {},        // veri baştan kuruldu ya da gösterge açıldı/kapandı: hesapla, pencerenin dilimini grafiğe ver (kapalıysa boşalt)
  pencere() {},    // grafiğe verilen dilim kaydı (yalnızca açıkken çağrılır)
  mum() {},        // yeni mum açıldı (yalnızca açıkken çağrılır)
  sonMum() {},     // canlı mod: son mum yerinde değişti (yalnızca açıkken); yoksa yerine kur() çağrılır (pahalı)
  menu(kap) {},    // ayar bölümünü kap'ın içine kurar (sağ sütundaki ayar panelinde gösterilir)
  menuYaz() {},    // kontrolleri ayardan yeniden yazar (zaman dilimi değişince)
  tema(r) {},      // tema değişti
});
```

Seçim `ayar.gosterge[kimlik]`'te (`gosterge.secili`; kayıt yoksa `varsayilanAcik`), gözle gizleme
`ayar.gostergeGizli[kimlik]`'te; `gosterge.acik(kimlik)` = seçili ve gizli değil. Göstergeler yalnız `acik`'a bakar;
`gosterge.acKapat(kimlik, acik)` ve `gosterge.gizle(kimlik, gizli)` yazar ve `kur()`'u çağırır. Kapalı ya da gizli
gösterge hesaplanmaz. **Göstergeler penceresi** (Tur 13, wincalgo düzeni): arama, Favoriler (`ayar.gostergeFavori`) /
Bütün göstergeler / Grafikteki, türler (`GOSTERGE_TURLERI`) ve türlere ayrılmış liste; satırda yıldız, ad, kod, dişli
ve ekleme anahtarı (`#<kimlik>-ac`). **Grafikteki satırlar** (`#gosterge-lejant`): seçili her gösterge için kod +
özet; üstüne gelince gizle, ayarlar, kaldır. **Ayar paneli**: göstergenin `menu(kap)` bölümü gizli bir saklama yerinde
(`#gosterge-ayarlar`) kurulur, `gosterge.ayarAc(kimlik)` onu sağ sütundaki panelde gösterir (denetimler hep sayfada).
`gosterge.anahtar(kimlik, renk, ad)` artık yalnız ad satırını verir ve rengi kaydeder (pencere ve grafikteki satır
kullanır). Klasik göstergeler `klasikGosterge({...})` kalıbıyla yazılır (`js/gosterge/klasik.js`): parametreler,
çizgiler, isteğe bağlı ayrı bölme ve seviye çizgileri; hesap `KG_HESAP[kimlik]`'te saf işlevdir. Her göstergenin her çağrısı ayrı korunur; hata göstergenin `kimlik`'i adına bildirilir. Eski `ayar.vwap` /
`ayar.rvwap` açılışta `ayar.gosterge`'ye taşınır.

Hacim profili göstergesi (`js/gosterge/hacim-profili.js`) iki ortak parça da verir; sabit aralık aracı bunları kullanır:
`hpVeri.profil(t0, t1, secenek)` (bir zaman aralığının profili: kaynak dilimi seçer, **geleceği gizler**; kural tek
yerdedir) ve `hpSatirlariCiz(ctx, profil, o)`. Göstergenin ayarı `ayar.hacimProfili`'nde (`satir`, `degerAlani`,
`genislik`, `ayrim`).

Market Profile (`js/gosterge/market-profili.js`, Tur 20, kimlik `market-profili`, önek `mp`, varsayılan kapalı): görünen her
oturumun (UTC gün / pazartesi hafta) TPO profili. Hesap saf `js/hesap/market-profili.js`'te; POC ve VA `hacimPocSatiri` /
`hacimDegerAlani` ile (TPO sayısı hacim yerine). Kaynak: süresi periyodu geçmeyen en kaba dilim (30m → 15m); grafiğin dilimi
ondan inceyse grafiğin mumları, değilse `hpVeri.iste` ile istenir; ince veri oturumu kapsamıyorsa o oturum grafiğin mumlarıyla.
Replay'de `kesim = replaySaati()`: kapanışı ondan sonra olan mum girmez. Satır adımı önceki oturumun aralığı / satır hedefi
(yuvarlak sayı), böylece oturum sürerken satırlar oynamaz ve gelecek sızmaz. Ekranda 40'tan çok oturum varsa hesaplanmaz.
Ayar `ayar.marketProfili` (`oturum`, `periyot` sn, `satir`, `degerAlani` %, `gorunum` "blok"|"harf", `ib`). Durum
`mpGosterge` (oturumlar, zd, bekliyor, hesapSayisi), son karede çizilen `mpCizim`. Test: `test/takimlar/market-profili.test.js`.

Hacim ortalaması (`js/gosterge/hacim-ort.js`, Tur 8, kimlik `hacim-ort`, varsayılan kapalı): son N mumun hacminin basit
ortalaması, hacim çubuklarının ölçeğinde, `--m-gosterge-4` renginde. Uzunluk `ayar.hacimOrtUzunluk` (1–500, yoksa 20).
Replay'de yalnızca `0 … durum.i`'ye bakar.

Delta / CVD (`js/gosterge/cvd.js`, kimlik `cvd`, önek `cvd`, varsayılan kapalı): mum başına delta (`2·alıcı − hacim`,
alıcı = 7. alan) histogramı ve birikimli delta (CVD) çizgisi, ayrı alt bölmede. Yalnız 7 alanlı (sürüm 2) veride çizer;
6 alanlıda bölme açılmaz, menüde "Bu veride alıcı hacmi yok" yazar. Replay'de yalnız `0 … durum.i`'ye bakar.
- Ayarlar: `ayar.gosterge.cvd` (açık/kapalı) ve `ayar.cvdSifirlama` (`"gun"` | `"hafta"` | `"hic"`, yoksa `"gun"`; UTC,
  hafta pazartesi başlar). Dönem değişen mumun çizgi noktası saydamdır (dönemler arası dikey sıçrama çizilmez).
- **1D kuralı:** mum süresi sıfırlama döneminden büyük ya da eşitse her mum yeni dönem olur ve bütün çizgi saydam kalırdı.
  `cvdEtkinSifirlama()` bu yüzden bir üst döneme geçer: 1D'de "gün" → "hafta" (hafta ≥ mum süresi olmayan bir zaman dili
  eklenirse "hafta" → "hiç"). `ayar.cvdSifirlama` değişmez (15m'ye dönünce seçim aynen geçerli); menüde kısa not görünür
  ("1D'de günlük sıfırlama anlamsız; haftalık kullanılıyor"). Saf `cvdHesapla` seçileni aynen uygular, kural yalnız
  `cvdEtkinSifirlama`'dadır.
- **Canlı mod:** `sonMum()` var (`cvdSonMum`). `cvdSon` son mumun `{ zaman, cvd, delta, yeniDonem }`'ini tutar; önceki
  birikim `cvd − delta`'dır, yalnız son mumun delta'sı ve CVD'si yeniden hesaplanıp grafikteki son nokta yerinde
  güncellenir (318 bin mumlu "hiç" kipinde baştan dolaşılmaz). Ön durum yoksa ya da son mumda alıcı hacmi yoksa `cvdKur()`'a
  düşer. Sonuç `cvdKur`'unkiyle aynıdır (kayan nokta sırası dışında; test 6 basamağa yuvarlar).
- Test: `test/takimlar/cvd.test.js` (saf hesap, kaba kuvvet karşılaştırması, sonMum = baştan hesap, 1D'de görünür nokta).

### Likidasyon (Tur 12, `js/canli/likidasyon.js`, önek `lk` / `lkh`)

İki gösterge, ikisi de varsayılan kapalı, Göstergeler menüsünde ayrı bölüm (sira 70, 71). Yalnız vadeli pariteler
(`LK_VADELI`: BTCUSDT, ETHUSDT, SOLUSDT). Modelin ve ağ kurallarının tamamı dosyanın başında yazılı.

- **`likidasyon` (gerçekleşen tasfiyeler, gerçek ama eksik örneklem):** açıkken `wss://fstream.binance.com/market/ws/<sembol>@forceOrder` (eski `/ws` yolu 2026-11-26'da bağlanıp sessiz kaldı)
  (kalp atışı 60 sn, artan bekleme 1–30 sn). S=SELL long tasfiyesi (`--m-zarar`), BUY short (`--m-kazanc`); zamanına ve `ap`
  fiyatına saydam daire, alanı `ap·z` ile orantılı (yarıçap 3–24 px). Depo `backtest-likidasyon-olaylar`
  (`{ PARITE: [[t, fiyat, miktar, ±1], …] }`, son 7 gün, en çok 5000). Yalnız sayfa açıkken toplanır; Binance sembol başına
  saniyede en çok bir olay gönderir. Replay'de yalnız replay saatinden önceki olaylar çizilir.
- **`likidasyon-harita` (tahmin, gerçek veri değil):** `openInterestHist` + `takerlongshortRatio` + `/fapi/v1/klines`, aynı
  periyotta (`LK_PERIYOT`: 15m→30m, 1h→1h, 4h→2h, 1D→6h), en çok son 30 gün. ΔOI>0 periyodun ortalama fiyatında yeni pozisyon,
  kaldıraç kademelerine (10x 0,35 · 25x 0,30 · 50x 0,20 · 100x 0,15) göre long/short tasfiye düzeyleri; ΔOI<0 en yakın
  düzeylerden düşülür; fiyatın sonraki periyotlarda ulaştığı düzey silinir. Matris: fiyat kovası (görünen aralığın ~1/80'i)
  × periyot. Çizim mumların arkasında (primitive, zOrder `"bottom"`), `--m-vurgu` tonunda opaklıkla. Replay'de model yalnız
  kapanışı replay saatini geçmeyen periyotlarla kurulur; 30 günden eski replay saatinde istek atılmaz, mesaj çıkar.
- Saf işlevler: `lkTasfiyeFiyati`, `lkModelKur`, `lkMatris`, `lkHaritaKur(oi, fiyat, oranlar, secenek)`, `lkOlayEkle`,
  `lkOlayBudama`, `lkOlayCoz`, `lkYaricap`. Ağ: açılışta ≤ ~10 istek, 5 dakikada bir son sayfalar; 429/418 kuralları
  binance.js'teki gibi; ağ hataları Olaylar'a sayfa boyunca tek uyarı. Test kapısı `window.canliTest.likidasyon =
  { fetch, WebSocket, simdi }` (örnek `test/takimlar/likidasyon.test.js`); `canliTest.kapali` iken ağa çıkılmaz.

### Pozisyon / risk hesaplayıcı (Tur 8)

Saf hesap `js/hesap/risk.js` `riskHesapla({ bakiye, riskYuzde, giris, stop, hedef?, kaldirac?, komisyonYuzde? })` →
`{ yon, riskTutari, fiyatMesafesi, mesafeYuzde, miktar, pozisyonDegeri, gerekenTeminat, komisyonTutari, hedefKazanc, rr,
maliyetR, netRR, uyari }` ya da `{ hata }`. Formüller dosyanın başında. Miktar, stopta kapanan işlemin bütün zararı
(fiyat + giriş komisyonu + **stop fiyatından** çıkış komisyonu) risk tutarına eşit olacak şekilde. R, Defter'le
(`ortak.js` `hesapla`) aynı tanımdır: 1R = yalnızca fiyat mesafesi; `rr` brüt, `maliyetR` = 2 × komisyon × giriş ÷ 1R,
`netRR` = `rr` − `maliyetR`. Varsayılan tek yön komisyon `RISK_KOMISYON_VARSAYILAN` = `MALIYET / 2` (şu an 0): bu değerde
`netRR` Defter'in net R'siyle birebir aynıdır (100 / 99 / 103 → 3R, maliyet 1R, net 2R). `uyari`: kaldıraçsız pozisyon
değeri ya da kaldıraçla gereken teminat bakiyeyi aşınca (sonuç yine hesaplanır). Arayüz `js/risk-panel.js`: sağ
sütunda `#risk` bölümü (pencere değil: replay sürerken açık kalır, kısayollar ve grafiğe tık çalışır), şeritte Risk
simgesi, `#ust-araclar`'da aç/kapa düğmesi. Giriş, elle değiştirilmedikçe son fiyatı (`durum.i`'nin kapanışı) izler.
Ayar `ayar.risk`.

### Tasarım 2 (Tur 51)

Yeni isteğe bağlı ayar alanları (yokken eski davranış): `grafikTurFavori`, `gorunum.ortak.{govdeOpaklik, arayuzBoyut, arayuzAile, imlec, seansBicim, seanslar}`,
`yerlesim.{yon, anaOran, imlecEsle, olcekEsle}`, `panelYan`, `zdFavori`, `aralikMevcutZd`, `cizimSagTik`, `miknatis`, `aracFavori`, `kisayol`, `paletim`,
`gostergeSetleri`, `gostergeLejantModu`, `calismaAlani`, `ekranGoruntusu`.
**Kural (seans saatleri):** forex, emtia ve endeks verisinin mum zamanı UTC değil New York + 7'dir; gerçek saatle karşılaştıran kod `pariteSaatFarki` ile çevirir.
**Kural (odak kipi):** sağ panel gizlidir; panelde açılan her şey odakta görünür bir yere açılmalıdır, görünmez pencere kısayolları kilitler.
**Test notları:** ikinci sayfa açan takım ilk sayfaya dönmeden `Page.bringToFront` çağırır (arka sekmede kare çizilmez, takım asılı kalır); `ogeyeTikla` kaydırmaz,
kaydırmalı pencerede önce `scrollIntoView` gerekir. `canli` takımının bekleme süresi kontrolü yüklü bilgisayarda sapabilir; tek başına koşulur.

### Görünüm ve sağ panel (Tur 50)

**Görünüm ayarları** (`js/grafik-ayar.js`, `css/grafik-ayar.css`): `ayar.gorunum = { tema?, ortak, dark, light }`, şablonlar `ayar.gorunumSablon`.
Değişiklik anında önizlenir, İptal açılıştaki hâle döner, Tamam yazar. **Kural:** `mumSerisi` tek fiyat ve koordinat kaynağıdır; hiçbir
grafik türünde silinmez ya da yeniden kurulmaz (başka dosyalar ona katman takar). Mum dışı türlerde saydamlaşır, görüntü ayrı seridedir.
**Sağ panel** (`js/arayuz.js`): tek kart, sekmeler Emir / Risk / Oturum / Olaylar, aynı anda biri görünür (`ayar.sagSekme`); genişlik 240–480 px
(`ayar.sagGenislik`); açma `#sag-dugme` ve Ctrl+B. `simgeSeritSec` / `simgeSeritYaz` adları korunur ve sekmelere bağlıdır.
**Çizim ayar penceresi** (`js/cizim/ayar-pencere.js`) sekmelerini türün `stilAlanlari`'ndan kurar; **nesne listesi** `js/cizim/nesneler.js`.
Çizimin isteğe bağlı alanları: `ad`, `gizli`, `zdGorunur` (görüneceği zaman dilimleri; yoksa hepsi).

### Masa düzeni (Tur 7)

Taslak: `taslak/masa.html` ve `taslak/cikti/` (ölçü, yerleşim, metin ve durumlar için kaynak). `#masa` dört satır
(üst çubuk `--m-ust-h` 38 px, ikinci satır `--m-satir-h` 30 px, grafik, alt şerit `--m-serit-h`) ve dört sütundur
(araçlar `--m-arac-g` 44 px, grafik, sağ panel `--m-sag-g`; Tur 50'de sürekli duran simge şeridi kalktı). Tur 45'ten beri (TradingView
taramasından) paneller ve grafik aynı siyaha yakın zemindedir (`--m-panel` = `--m-zemin`) ve aralarında çizgi değil 4 px
aralık vardır (`--m-ara-g`: ızgaranın boş satır ve sütunları, içlerinde `.masa`'nın zemini `--m-ara` görünür; sağ
sütunla simge şeridi arası 1 px). Ölçüler değişirse test penceresi de değişir (aşağıda "Test"). Kurallar:

- **Hiçbir şey mumların üstüne binmez.** Yeni bir parça grafiğin içine (`#grafik-alan`) konmaz; yeri üst çubuk, ikinci
  satır, sağ sütun ya da alt şerittir. Açılır menüler (Göstergeler, Tarihe git, yardım, renk seçici, araç menüleri)
  geçicidir. `masa`
  takımı grafiğin içindeki noktalarda en üstteki öğenin grafik olduğunu ve panellerin grafikle kesişmediğini sınar.
- **Bildirim:** `bildir(mesaj, tur)` bu sayfada `bildirimHedefi`'ne gider: `warning`/`error` Olaylar listesine ve kısa
  süre şeride; `info`/`success` yalnızca şeride. Olay niteliğindekiler (emir hazır, emir doldu, işlem kapandı, emir
  iptal) doğrudan `olayEkle` ile; yönlendirme ipuçları ("Long: grafikte stopu tıkla…") `emirIpucu` ile Emir bölümünün
  durum metnine (sağ sütun kapalıysa şeride de). Defter ve Günlük'te `bildir` eskisi gibi `#toast`'a yazar.
- **Sağ sütun** `sagSutun(acik, kaydet)`; tercih `ayar.sagSutun`; tercih yoksa 1000 px'ten dar ekranda kapalı. Grafik
  kütüphanenin `autoSize`'ıyla kendini boyutlar; çizimler katmanın içinde olduğu için yeniden boyutlanmayla birlikte
  doğru yere çizilir (`masa` takımı tuvaldeki pikseli sınar).
- **Ayar pencereleri** (`pencere.ac`): sayfada `[data-pencere-yuva]` varsa (replay: `#sag-panel`) pencere yüzmez, sağ
  sütunun yerinde panel olarak açılır (perde yok, sürüklenmez; Esc, dışarı tık, ✕ ve odak tuzağı aynı). Sütun açıksa
  grafik yeniden boyutlanmaz; kapalıysa panel için açılır.
- **Üst araçlar (Tur 8):** üst çubuktaki `#ust-araclar` kabı; modüller kendi `d kare` düğmelerini `insertAdjacentHTML`
  ile ekler (`#risk-dugme`, `#ekran-goruntusu`). Ekran görüntüsü kütüphanenin `takeScreenshot()`'ıyla çizimler dahil
  PNG indirir (`replay-<parite>-<zd>-<yyyy-aa-gg-ss-dd>.png`).
- **Renkler** yalnızca `css/masa.css` değişkenleri. Tek vurgu `--m-vurgu` (Tur 45'ten beri mavi; önce altındı), araç
  sütunundaki simgeler `--m-ikon`. Kırmızı/yeşil (`--m-zarar`/`--m-kazanc`) yalnızca kâr/zarar,
  stop/hedef, Long/Short. Mumlar `--m-mum-yukari`/`--m-mum-asagi`; göstergeler `--m-gosterge-1/2/3/4` (4: hacim
  ortalaması); uyarı satırları `--m-uyari`; çizimlerin
  varsayılanı `--m-cizim` (yatay çizgi `--m-uyari`). Çizim türünün `varsayilanStil`'inde renk `"var(--m-…)"` yazılır;
  `cizimStili` o anki temada `#rrggbb`'ye çevirir. Kullanıcının kaydettiği renkler (`c.stil`, `ayar.stil`, şablonlar)
  hep `#rrggbb`'dir ve değişmez.
- **Metin:** cümle düzeni, büyük harf etiket yok; sayılar `tabular-nums`, Türkçe biçim (fiyat 46.615,99; yüzde
  −%0,78; Fibonacci seviyesi 0,618). Sayı **girişi** `sayiOku`'yla (virgül de nokta da) değişmedi.

### Bilgi satırı (`js/bilgi-satiri.js`)

İkinci satırdaki `#bilgi-satiri`. Kütüphanenin artı imleci olayını (`grafik.subscribeCrosshairMove`)
dinler; farenin x'inden `xtenDizi` ile mumu bulur, indeksi `durum.i`'de keser (açılmamış mum gösterilmez). Mum
değişmediyse hiçbir şey yapmaz; değiştiyse yalnızca metni değişen alanı yazar. `kurulum` ve `mum` olaylarında da
yazar. Bir çizim seçilince satırı `#cizim-ayar` kaplar (`#satir.secili`); bilgi satırı o sırada gizlidir.

### Bileşenler (`js/bilesen/`)

Renk seçici, pencere (modern ayar penceresi), şablon menüsü, küçük kontroller. Arayüzleri
`js/bilesen/OKU.md` dosyasında. Sayfaya bağlılar; üst düzey adları (`pencere`, `acilirKutu`, `renkSecici`,
`sablonMenusu`, `renkDugmesi`, `kaydirici`, `bl…`, `BL_…`) başka dosyada yeniden tanımlanmaz.

## Adım adım: yeni çizim aracı

Örnek: yatay çizgi (`js/cizim/araclar/yatay.js`, 36 satır; aracın tamamı budur, burada kısaltıldı).

1. `js/cizim/araclar/<ad>.js` dosyasını aç. Üst düzey adlara aracın ön ekini ver (çakışmasın).
2. Aracı kaydet. Yalnızca `ciz` zorunlu; tıklanabilsin diye `isabet` de gerekir:

   ```js
   cizim.turEkle("yatay", {
     ad: "Yatay çizgi", ikon: '<path d="M2 10h16" stroke="currentColor" stroke-width="1.6"/>', tus: "Y",
     kategori: "cizgiler", bolum: "Çizgiler", sira: 14,     // hangi menüde, hangi bölümde, kaçıncı
     nokta: 1,                                              // tek tıkla konur
     varsayilanStil: { renk: "#2962ff", kalinlik: 1, cizgi: "duz" },
     stilAlanlari: [{ alan: "renk", tip: "renk", ad: "Çizgi" }, { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" }],
     ciz(ctx, c, boyut, secili, stil) {
       const y = yHesapla(c.n[0].p);                        // fiyat → piksel; ekranda değilse null
       if (y == null) return;
       cizgiUygula(ctx, stil, secili ? 1 : 0);
       const yy = cizimKeskinY(y, ctx.lineWidth);           // piksele oturt
       ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(boyut.width, yy); ctx.stroke();
     },
     isabet(c, x, y) { const yy = yHesapla(c.n[0].p); return yy != null && Math.abs(y - yy) <= YAKINLIK ? "govde" : null; },
     eksen: (c) => ({ p: c.n[0].p, renk: cizimStili(c).renk }),   // fiyat eksenindeki etiket
   });
   modulHazir("yatay");
   ```

3. `replay.html`'de araçların sonuna satırı ekle: `<script src="js/cizim/araclar/<ad>.js" data-modul="<ad>"></script>`.
   Kategorinin menüsündeki satır, kısayol, yardımdaki kısayol satırı ve seçili çizim çubuğu kayıttan kendiliğinden
   gelir. Çizim bitince `aracSec("imlec")` değil `cizimBitti(c)` çağır ("Çizim modunda kal" açıksa araç seçili kalsın).
4. Zamanı piksele `xHesapla(t)`, fiyatı `yHesapla(p)` çevirir. Dizi indeksiyle çalış; grafik indeksine çevirme.
5. Mum verisi okuyorsan (çapalı VWAP, hacim profili gibi) replay'de `durum.i`'den sonrasına bakma; testini yaz.
6. Takımını yaz (`test/takimlar/<ad>.test.js`): fareyle oluşturma, taşıma, silme, yenilemede kalıcılık, zaman dilimi
   değişince yer. Araç listesini sayan kontrolleri güncelle: `cizim` (sütun ve menülerin tam içeriği), `dayaniklilik`
   (kayıtlı araçlar), `arac-menu` (yeni araçların menüden gerçek tıklamayla çizilmesi).

İki noktalı araç için `nokta: 2` (örnek: `kutu.js`), köşe köşe için `nokta: "cok"` (`polyline.js`), kendi ayar
penceresi için `ayarlar(c)` (`hacim-araligi.js`'teki `haAyarAc`: `pencere.ac` + `js/bilesen/` kontrolleri).

## Adım adım: yeni gösterge

Örnek: VWAP (`js/gosterge/vwap.js`).

1. `js/gosterge/<ad>.js` dosyasını aç. Çizgi için kütüphaneye bir seri ekle:
   `const vwapSerisi = grafik.addSeries(LWC.LineSeries, { color: "#2962ff", lineWidth: 2, title: "VWAP" });`
2. Göstergeyi kaydet:

   ```js
   gosterge.ekle({
     kimlik: "vwap", ad: "VWAP", sira: 10, varsayilanAcik: true,
     kur: vwapKur,          // veri baştan kuruldu ya da açıldı/kapandı: hesapla, seriye pencerenin dilimini ver (kapalıysa setData([]))
     pencere: vwapDilimi,   // grafiğe verilen dilim kaydı: durum.ofset … durum.bitis arasını yeniden ver
     mum: vwapIlerle,       // replay'de yeni mum: yalnızca durum.i'deki mumu ekle (baştan hesaplama)
     menu(kap) {            // Göstergeler menüsündeki bölüm
       kap.innerHTML = gosterge.anahtar("vwap", "#2962ff", "VWAP");   // ortak aç/kapa anahtarı
     },
   });
   modulHazir("vwap");
   ```

3. `replay.html`'de göstergelerin sonuna satırı ekle: `<script src="js/gosterge/<ad>.js" data-modul="<ad>"></script>`.
4. Seriye yalnızca pencereyi ver (`durum.mumlar[durum.ofset … durum.bitis]`), bütün diziyi değil: hız buna bağlı.
   `durum.bitis` hiçbir zaman `durum.i`'yi geçmez; hesap da `durum.i`'den sonrasına bakmamalı.
5. Ayarını `ayar.<ad>` altında tut, `ayarKaydet()` ile yaz. Açık/kapalı durumu çekirdek tutar (`gosterge.acik(kimlik)`).
6. Seri yerine tuvale çizen gösterge için örnek `hacim-profili.js` (kütüphanenin "primitive" katmanı).
7. Takımını yaz: değerler bağımsız bir hesapla aynı, artımlı hesap = baştan hesap, replay'de sızıntı yok (gelecekteki
   mumları değiştirince sonuç değişmiyor), yenilemede ayar kalıyor.

## Sözleşmenin ilk taslağından sapmalar (Tur 5, E1)

- `secim` olayı yok; yerine `cizim` olayı var (her `yenidenCiz()`'de). Seçili çizim çubuğu neyin değiştiğine kendisi
  bakar: çubuk seçimle birlikte çizimin durumuna (açık/kapalı işlem, kilit) da bağlı.
- Eklenen olaylar: `turler`, `cubuk`, `baslangicSecimi`. Eklenen tür alanları: `aracAdi`, `grup`, `secilince`,
  `govdeSabit`, `tutamakImleci`; sonraki aşamalarda `ciftTik`, `tutamakSil` (E2b), `hazirStiller`, `ayarCubukta` (E2a),
  `cubuk(c)` (E2c). `cizgiUygula`'ya `ek` parametresi, yanına `cizimRgba` eklendi.
- `durum` ve `ZD` `js/grafik.js`'te (pencere onlarla çalışır); replay'in işlevleri `js/replay.js`'te.
- İlk veri `js/replay.js`'in sonunda değil, sayfa sonundaki betikte `baslat()` ile yüklenir.
- Geçersiz çizimler silinmez, ayrı anahtara taşınır ve geçerli olunca geri alınır (yukarıda).
- Fibonacci'nin çapraz (trend) çizgisi E1'de dosyada sabitti; E3'ten beri stilde (`trend`, `trendRenk`). Eski kayıtta
  bu alanlar yoksa fabrika ayarı kullanılır.

## Test

```
node test/kos.js              bütün takımlar
node test/kos.js cizim fib    yalnızca adı geçenler
```

Koşucu sayfayı penceresiz Edge'de açar; fare ve klavye gerçek kullanıcı girdisi gibi gönderilir. Replay takımları sayfayı
1697×988 açar (`_yardimci.js` `PENCERE`; Tur 45'te 48 px araç sütunu ve 4 px aralar için büyüdü): grafiğin alanı
(`#grafik`) önceki turlardaki gibi 1320×868 kalır, piksel konumlarıyla kurulan sahneler değişmez (`masa` takımı sınar).
`s.ogeyeTikla(seçici)` öğe kapalı bir araç menüsündeyse önce menünün okuna gerçek tıklamayla basar, sonra öğeye
(kullanıcı da böyle yapar; Göstergeler penceresinde de aynı). Kategorinin düğmesinde duran araç menü açılmadan tıklanır.
`arac-menu` takımı menüleri, klavyeyi, yeni araçları gerçek tıklamayla, zaman ekseni etiketlerini, silgiyi ve çizim
modunda kalı sınar. `bildirimler(s)` Defter/Günlük'te `#toast`'u, replay'de `[data-bildirim]`
taşıyan öğeleri (Olaylar, şerit mesajı, Emir'in yönlendirme ipucu) okur.
Her takım boş bir tarayıcı deposuyla başlar. Saf hesap `t.betik(...)` ile tarayıcısız sınanır.
Kullanımı `test/kos.js`'in başında, örnek `test/takimlar/duman.test.js`.

Kurallar:
- Her özellik kendi takımını yazar (`test/takimlar/<ad>.test.js`).
- Bir aşama, **bütün** takımlar geçmeden bitmiş sayılmaz.
- Her takım `t.esit(s.hatalar, [], "sayfada hata yok")` ile biter (bilerek hata üreten `dayaniklilik` takımı hariç).
- Sayı üreten her hesap, elle ya da kaba kuvvetle hesaplanmış bir örnekle karşılaştırılır.
- `eski-depo` takımı önceki sürümlerin tarayıcı deposuyla sayfanın aynen açıldığını sınar; geçmeye devam etmelidir.
- **Testler gerçek ağa çıkmaz** (Tur 9). `test/kos.js` her sayfaya, betiklerinden önce canlı modu kapatan
  (`window.canliTest = { kapali: true }`) ve dış adreslere `fetch`/`WebSocket`'i engelleyen betiği koyar; bütün takımlar
  çevrimdışı ve belirlenimci koşar. Canlı modu sınayan takım sayfayı `about:blank`'te açar, kendi betiğini
  `s.cdp("Page.addScriptToEvaluateOnNewDocument", { source })` ile ekler (kos.js'inkinden sonra çalışır), `window.canliTest`'i
  sahte kaynakla değiştirir ve `s.git(s.adres("replay.html"))` der (örnek `canli.test.js`). `binance.js` kendi takımında
  `secenek.fetch` / `secenek.WebSocket` ile sahtelenir.

Görünüşü ya da hızı değiştirmemesi gereken bir işten önce ve sonra: `test/olcum/gorunus.js` + `karsilastir.js`
(28 sahnenin ekran görüntüsü, bayt bayt) ve `test/olcum/hiz.js` (1400×900 pencerede; önce/sonra hep aynı pencerede
ölçülür), `acilis.js`, `oynatma.js`, `polyline-hiz.js`; kullanımları dosyaların başında. Önce ölçümü için eski commit
`git archive <commit> | tar -x -C <klasör>` ile ayrı klasöre açılır, `veri/` oraya bağlanır (junction), iki klasör art
arda ölçülür.
Görünüşü değiştiren bir işten sonra `test/olcum/bakis.js` (Masa sahneleri, 1366×768 / 1920×1080 / 960, açık ve koyu)
çalıştırılır ve görüntülere taslağın görüntüleriyle (`taslak/cikti/`) yan yana bakılır. Penceresiz tarayıcı bilgisayarın temasını izler; takım tema bekliyorsa başta `s.tema(false)` der.

## Tarayıcı deposundaki anahtarlar

Osman'ın tarayıcısında gerçek veri var; anahtar adları ve biçimleri değişmez, değişmesi gerekirse
eski kayıt açılışta yeni biçime çevrilir (`ayar.fib` → `ayar.stil.fib`, `ayar.vwap`/`ayar.rvwap` → `ayar.gosterge`).

| Anahtar | İçerik |
| --- | --- |
| `backtest-defteri-v1` | stratejiler ve işlemler (defterle ortak). İşlemde isteğe bağlı `neden` ("stop" \| "hedef" \| "elle"), `girisT` (giriş mumunun açılışı), `cikisT` (çıkış mumunun kapanışı), saniye; replay Tur 7'den beri yazar. Stratejide isteğe bağlı `kural`, `arsiv` (arşivdeki strateji replay'in seçicisinde görünmez). Replay bu kaydı `dfDepoOku` ile okur: JSON bozuksa **yazmaz**, kapanan işlem bellekte bekler |
| `backtest-replay-cizimler` | çizimler, parite başına |
| `backtest-replay-ayar` | `gosterge` (açık/kapalı), `capa`, `rvwapPencere`, `hacimProfili`, `stil` (tür başına varsayılan; `stil.fib` Fibonacci varsayılanı), `sablon` (tür başına), `stratejiId`, `sagSutun` (Tur 7), `kartKucuk` (Tur 7'den beri kullanılmıyor, dokunulmaz); Tur 8: `risk` (`{ bakiye, riskYuzde, kaldirac, komisyonYuzde, acik }`), `hacimOrtUzunluk`, `cvdSifirlama` (`"gun"` \| `"hafta"` \| `"hic"`; Delta / CVD sıfırlama dönemi), `marketProfili` (Tur 20: `{ oturum, periyot, satir, degerAlani, gorunum, ib }`), `footprintAdim` (`"oto"` \| 1 \| 5 \| 10 \| 25 \| 50 \| 100; Footprint fiyat adımı), `cizimGizli`, `cizimKilitli` (son ikisi yalnızca açıkken `true`; yoksa kapalı); Tur 45: `aracGrubu` (`{ kategori: araç }`, kategori düğmesinin gösterdiği son araç), `cizimdeKal` (yalnızca açıkken `true`); Tur 46: `barbarLevels` (`{ d4h, gun, pazartesi, pazartesiExt, hafta, ay, ceyrek, yil, oncekiHL, eq, seans }`) |
| `backtest-replay-konum` | parite, zaman dilimi, replay saati |
| `backtest-replay-oturum` | oturum: `{ islemler: [{ id, yon, giris, stop, hedef, cikis, t?, neden? }], baslangic? }` (`t`, `neden`, `baslangic` Tur 7'de eklendi) |
| `backtest-replay-kor` | Tur 15: kör seans `{ aktif, basT, sonT, sayi, gizli: [çizim kimlikleri] }`; kapalıyken `{ aktif: false }`. Kör seansta kapanan işlem defterde `kor: true` taşır ve notunda "kör seans" yazar |
| `backtest-replay-cizimler-bozuk` | yalnızca gerekirse: depodan ayıklanan geçersiz çizimler (silinmesin diye) |
| `backtest-likidasyon-olaylar` | Tur 12: gerçekleşen tasfiyeler, parite başına `[[t, fiyat, miktar, y], …]` (y: 1 long, −1 short), son 7 gün, en çok 5000 |
| `backtest-defter-ayar` | Defter sayfasının kendi ayarı: `{ sekme, siralama, sonYedek }` |
| `gunluk.veri`, `gunluk.ayar`, `gunluk.bozuk` | Günlük sayfası; resimler IndexedDB `gunluk.resimler` |

## Birlikte çalışma (aynı klasörde birden çok ajan)

- Her ajanın kendi dosyaları vardır (`ILERLEME.md`'deki sahiplik sütunu). Başkasının dosyasına dokunulmaz;
  gerekiyorsa değişiklik raporda istenir.
- Commit yalnızca kendi dosyalarıyla: `git add <dosyalar>` ve `git commit -m "…" -- <dosyalar>`.
  `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout -- .` kullanılmaz.
  `index.lock` hatasında birkaç saniye beklenip yeniden denenir.
- Her çalışan ara hâl commit edilir; limit işi yarıda keserse biten kısım kaybolmaz.
