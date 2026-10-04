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
replay.html                 iskelet (üst çubuk, sol araç çubuğu kabı, grafik kabı) + <script> listesi + modül denetimi
css/replay.css              sayfanın stili (TradingView paleti, CSS değişkenleri)
css/<modül>.css             modülün kendi stili (bilesen, stil, fib, pozisyon, hacim)
vendor/                     Tailwind, DaisyUI, Lightweight Charts (yerel kopya)
ortak.js                    defterle ortak: depo, R hesabı, biçim, bildir()
veri.js                     veri dosyalarının çözücüsü
js/cekirdek.js              hata yalıtımı, olay yolu, tarayıcı deposu (kayit), ayar, modül kaydı
js/grafik.js                durum, grafik, tema, pencere (dizi indeksi ↔ grafik indeksi), mumları gösterme
js/replay.js                replay (başlat, bitir, oynat), veri yükleme, oturum özeti, konumu hatırlama, üst çubuk, baslat()
js/arayuz.js                kısayol kapısı (kisayolaKapali, bilesenAcik), açılır menülerde Esc, ipucu
js/bilesen/…                kontroller, renk seçici, pencere, şablon menüsü (arayüzü js/bilesen/OKU.md)
js/hesap/…                  saf hesap (DOM'a ve grafiğe dokunmaz): hacim profili, emir
js/gosterge/cekirdek.js     gösterge kaydı + Göstergeler menüsü + göstergelerin ortak hesabı (tipik)
js/gosterge/vwap.js  rvwap.js  hacim-profili.js
js/cizim/cekirdek.js        çizim deposu + doğrulama, tür kaydı, tür çağrılarının yalıtımı, koordinat çevirileri, stil ve şablon modeli
js/cizim/katman.js          çizimleri grafiğe çizen katman, tutamaklar, eksen etiketleri, ölçek; yenidenCiz()
js/cizim/fare.js            fare ve klavye: araç seçme, yeni çizim oluşturma (tek tık, iki nokta, köşe köşe), seçme, sürükleme, silme, toparlama
js/cizim/cubuk.js           sol araç çubuğu, araç kısayolları, yardımdaki kısayol listesi, seçili çizimin çubuğu
js/cizim/stil.js            stil düzenleme arayüzü, şablonlar
js/cizim/araclar/           yatay.js  polyline.js  kutu.js  fib.js  avwap.js  pozisyon.js  hacim-araligi.js
test/kos.js                 test koşucusu
test/takimlar/*.test.js     test takımları
test/olcum/                 hız ölçümü ve görünüş karşılaştırması (elle çalıştırılır)
```

Henüz yer tutucu olanlar (içlerinde yalnızca açıklama ve `modulHazir`; sayfaya bağlılar): `js/gosterge/hacim-profili.js`,
`js/cizim/stil.js`, `js/cizim/araclar/hacim-araligi.js`, `css/stil.css`, `css/fib.css`, `css/pozisyon.css`, `css/hacim.css`.
`js/hesap/emir.js` yazılı ama sayfaya henüz bağlı değil (pozisyon aracını yeniden yazan aşama bağlar).

Sıra: `ortak` → `veri` → `cekirdek` → `grafik` → `replay` → `arayuz` → `bilesen/*` (kontroller, renk-secici, pencere,
sablon-menu) → `hesap/*` → `gosterge/cekirdek` → göstergeler → `cizim/cekirdek` → `katman` → `fare` → `cubuk` → `stil`
→ araçlar. Sayfanın sonundaki küçük betik eksik modülleri denetler ve `baslat()` ile ilk veriyi yükler: bütün
dosyalar ilk `kurulum` olayından önce dinlemeye başlamış olur.

Her `<script>` etiketi `data-modul="ad"` taşır; sayfa onsuz çalışamıyorsa ayrıca `data-cekirdek` (bugün: `cekirdek`,
`grafik`, `replay`, `arayuz`). Her dosyanın son satırı `modulHazir("ad");` olur ve ad `data-modul` ile aynıdır
(`dayaniklilik` takımı denetler). Dosyası bulunamayan ya da yüklenirken patlayan modül hazır olamaz: çekirdek
modülse grafiğin yerinde açık bir mesaj çıkar ve sayfa başlatılmaz, değilse tek bir bildirim çıkar ve yalnızca o
özellik yoktur. `ortak.js` ve `veri.js` çekirdekten önce yüklendikleri (ve defter sayfasıyla ortak oldukları) için
`data-modul` taşımaz; sayfa sonundaki betik onları adlarından (`depoOku`, `veriCoz`) denetler.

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
| `kurulum` | Parite/zaman dilimi değişti, replay başladı ya da bitti: veri ve pencere baştan kuruldu | göstergeler, çizimler (ilkinde depo doğrulaması; seçim bırakılır), işlem kartı |
| `pencere` | Grafiğe verilen mum dilimi kaydı (kaydırma) | göstergeler |
| `mum` | Replay'de yeni bir mum açıldı | göstergeler, pozisyon (stop/hedef kontrolü) |
| `tema` | Açık/koyu tema değişti `(renkler)` | göstergeler (`tema(r)`) |
| `cizim` | Çizimlerde ya da seçimde bir şey değişti; `yenidenCiz()` her çağrıldığında (sürüklerken her fare hareketinde) | seçili çizim çubuğu (kendi karşılaştırmasını yapar; dinleyen ucuz olmalı) |
| `cubuk` | Seçili çizim çubuğu yeniden yazıldı `(c, kap)`; `kap` çubuğun içindeki `[data-cubuk-ek]` | stil arayüzü (kontrollerini `kap`'a koyar) |
| `turler` | Bir çizim türü kaydedildi `(ad)` | araç çubuğu, kısayol listesi, katman |
| `baslangicSecimi` | Replay başlangıç mumu seçimi başladı | fare (araç imlece döner) |
| `hata` | Bir parça hata verdi `(modul, hata)` | fare: yarım sürüklemeyi ve kapalı kalan kaydırmayı toparlar |

### Grafik ve replay

`js/grafik.js`: `durum` (parite, zd, mumlar, i, ofset, bitis, replay, secim), `ZD`, `grafik`, `mumSerisi`, `renkler()`,
`diziX(j)`, `xtenDizi(x)`, `gorunenDizi()`, `gorunumuKur(a, b)`, `kilitli(f)`, `temaUygula()`.
`js/replay.js`: `replaySaati()`, `veriYukle(parite, zd)`, `engeller`, `ilerle()`, `durdur()`, `oturumaEkle(islem)`,
`secimIptal()`, `metinYaz(el, metin)`, `baslat()`.
`js/arayuz.js`: `kisayolaKapali(e)`, `bilesenAcik()`.

**Kural (Tur 3'ten):** dizi indeksi ↔ grafik indeksi çevirisi yalnızca `js/grafik.js`'tedir.
Öbür dosyalar hep dizi indeksiyle (`durum.mumlar`'daki sıra) çalışır.

**Kural (geleceği gizleme):** replay açıkken `durum.i`'den sonraki mumların fiyatı ve hacmi
hiçbir hesaba girmez, grafiğe verilmez. Alt zaman dilimi verisi kullanan hesap (hacim profili)
yalnızca kapanışı `replaySaati()`'nden önce olan mumları alır. Her yeni özellik bunun testini yazar.

**Kural (kısayollar):** tek harfli kısayol `kisayolaKapali(e)`'ye bakar; ona bakmayan klavye dinleyicileri
(→, Boşluk, Delete, Esc…) `bilesenAcik()`'a bakar: açık bir açılır kutu ya da pencere (bileşenlerin
`data-kisayol-kapali` işareti) varken sayfanın hiçbir kısayolu çalışmaz.

### Çizim aracı eklemek (`cizim.turEkle`)

```js
cizim.turEkle("kutu", {
  ad: "Dikdörtgen",            // seçili çizim çubuğundaki ad
  aracAdi: "…",                // araç çubuğu ipucundaki ve yardımdaki ad; verilmezse ad ("Fibonacci düzeltme", "Long pozisyon")
  ikon: '<rect …/>',           // 20×20 viewBox içine SVG içeriği
  tus: "K",                    // tek harf kısayol (isteğe bağlı)
  sira: 30, grup: "cizim",     // araç çubuğundaki yer; grup: "cizim" (varsayılan) | "islem" (ayırıcının altı)
  ipucuEk: "…",                // ipucunun ikinci satırı (isteğe bağlı)
  nokta: 2,                    // 1: tek tık · 2: iki nokta (varsayılan) · "cok": köşe köşe (polyline)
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
  surukleSonrasi(c) {}, birakinca(c) {}, silmeOnayi(c) {}, silinince(c) {},
  ayarlar(c) {},               // araca özel ayar penceresi (Fibonacci): çizime çift tık, çubuktaki "Ayarlar"; araç düğmesine çift tıkta c yoktur
  dogrula(c) {},               // depodan okunan çizim geçerli mi (verilmezse: nokta sayısı yeterli; noktaların sonlu olduğuna hep bakılır)
});
```

Yalnızca `ciz` zorunludur. Kayıt `cizim.turler[ad]`'da durur (`kimlik: ad` eklenir); doğrudan yazılmaz.

Çizim nesnesi: `{ id, tur, n: [{ t, p }, …], stil?, kilitli?, … }`. `t` zaman (saniye), `p` fiyat.
Çizimler parite başına, zamana ve fiyata bağlı saklanır (`backtest-replay-cizimler`).

Oluşturma ve sürükleme akışı (`js/cizim/fare.js`): araç seçiliyken grafiğe basınca `baslat` varsa o çağrılır; yoksa
`nokta`'ya göre çizim oluşur (1: hemen eklenir; 2: `cizim.yapim = { c, basX, basY }`, sürükle-bırak ya da ikinci tık
bitirir; `"cok"`: `cizim.yapim = { c, cok: true }`, her tık bir köşe, çift tık/Enter/Esc/ilk köşeye tık bitirir).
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

Fibonacci: ortak ayar `ayar.stil.fib`'tedir (`fibAyar()`); eski `ayar.fib` açılışta oraya taşınır. Mevcut ayar penceresi
(`#fib-ayar`) bu ortak ayarı düzenler. Kendi `c.stil`'i olan bir Fibonacci kendi seviyeleriyle çizilir.

### Gösterge eklemek (`gosterge.ekle`)

```js
gosterge.ekle({
  kimlik: "vwap", ad: "VWAP", sira: 10, varsayilanAcik: true,
  kur() {},        // veri baştan kuruldu ya da gösterge açıldı/kapandı: hesapla, pencerenin dilimini grafiğe ver (kapalıysa boşalt)
  pencere() {},    // grafiğe verilen dilim kaydı (yalnızca açıkken çağrılır)
  mum() {},        // yeni mum açıldı (yalnızca açıkken çağrılır)
  menu(kap) {},    // Göstergeler menüsündeki kendi bölümünü kap'ın içine kurar
  menuYaz() {},    // kontrolleri ayardan yeniden yazar (zaman dilimi değişince)
  tema(r) {},      // tema değişti
});
```

Açık/kapalı durumu `ayar.gosterge[kimlik]`'te; `gosterge.acik(kimlik)` okur (kayıt yoksa `varsayilanAcik`),
`gosterge.acKapat(kimlik, acik)` yazar ve `kur()`'u çağırır. Gizli gösterge hesaplanmaz. Menüdeki açma/kapama
anahtarı ortak: gösterge bölümüne `gosterge.anahtar(kimlik, renk, ad)`'ın döndürdüğü HTML'i koyar, değişimi çekirdek
işler. Her göstergenin her çağrısı ayrı korunur; hata göstergenin `kimlik`'i adına bildirilir. Eski `ayar.vwap` /
`ayar.rvwap` açılışta `ayar.gosterge`'ye taşınır.

### Bileşenler (`js/bilesen/`)

Renk seçici, pencere (modern ayar penceresi), şablon menüsü, küçük kontroller. Arayüzleri
`js/bilesen/OKU.md` dosyasında. Sayfaya bağlılar; üst düzey adları (`pencere`, `acilirKutu`, `renkSecici`,
`sablonMenusu`, `renkDugmesi`, `kaydirici`, `bl…`, `BL_…`) başka dosyada yeniden tanımlanmaz.

## Sözleşmenin ilk taslağından sapmalar (Tur 5, E1)

- `secim` olayı yok; yerine `cizim` olayı var (her `yenidenCiz()`'de). Seçili çizim çubuğu neyin değiştiğine kendisi
  bakar: çubuk seçimle birlikte çizimin durumuna (açık/kapalı işlem, kilit) da bağlı.
- Eklenen olaylar: `turler`, `cubuk`, `baslangicSecimi`. Eklenen tür alanları: `aracAdi`, `grup`, `secilince`,
  `govdeSabit`, `tutamakImleci`. `cizgiUygula`'ya `ek` parametresi, yanına `cizimRgba` eklendi.
- `durum` ve `ZD` `js/grafik.js`'te (pencere onlarla çalışır); replay'in işlevleri `js/replay.js`'te.
- İlk veri `js/replay.js`'in sonunda değil, sayfa sonundaki betikte `baslat()` ile yüklenir.
- Geçersiz çizimler silinmez, ayrı anahtara taşınır ve geçerli olunca geri alınır (yukarıda).
- Fibonacci'nin çapraz çizgisinin rengi (`FIB_CAPRAZ_RENK`) stilde değil, dosyada sabit: stile yeni alan eklemek
  kullanıcının kayıtlı ortak ayarının biçimini değiştirirdi.

## Test

```
node test/kos.js              bütün takımlar
node test/kos.js cizim fib    yalnızca adı geçenler
```

Koşucu sayfayı penceresiz Edge'de açar; fare ve klavye gerçek kullanıcı girdisi gibi gönderilir.
Her takım boş bir tarayıcı deposuyla başlar. Saf hesap `t.betik(...)` ile tarayıcısız sınanır.
Kullanımı `test/kos.js`'in başında, örnek `test/takimlar/duman.test.js`.

Kurallar:
- Her özellik kendi takımını yazar (`test/takimlar/<ad>.test.js`).
- Bir aşama, **bütün** takımlar geçmeden bitmiş sayılmaz.
- Her takım `t.esit(s.hatalar, [], "sayfada hata yok")` ile biter (bilerek hata üreten `dayaniklilik` takımı hariç).
- Sayı üreten her hesap, elle ya da kaba kuvvetle hesaplanmış bir örnekle karşılaştırılır.
- `eski-depo` takımı önceki sürümlerin tarayıcı deposuyla sayfanın aynen açıldığını sınar; geçmeye devam etmelidir.

Görünüşü ya da hızı değiştirmemesi gereken bir işten önce ve sonra: `test/olcum/gorunus.js` + `karsilastir.js`
(27 sahnenin ekran görüntüsü, bayt bayt) ve `test/olcum/hiz.js`; kullanımları dosyaların başında.

## Tarayıcı deposundaki anahtarlar

Osman'ın tarayıcısında gerçek veri var; anahtar adları ve biçimleri değişmez, değişmesi gerekirse
eski kayıt açılışta yeni biçime çevrilir (`ayar.fib` → `ayar.stil.fib`, `ayar.vwap`/`ayar.rvwap` → `ayar.gosterge`).

| Anahtar | İçerik |
| --- | --- |
| `backtest-defteri-v1` | stratejiler ve işlemler (defterle ortak) |
| `backtest-replay-cizimler` | çizimler, parite başına |
| `backtest-replay-ayar` | `gosterge` (açık/kapalı), `capa`, `rvwapPencere`, `stil` (tür başına; `stil.fib` ortak Fibonacci ayarı), `sablon`, `stratejiId`, `kartKucuk` |
| `backtest-replay-konum` | parite, zaman dilimi, replay saati |
| `backtest-replay-oturum` | oturum özeti |
| `backtest-replay-cizimler-bozuk` | yalnızca gerekirse: depodan ayıklanan geçersiz çizimler (silinmesin diye) |

## Birlikte çalışma (aynı klasörde birden çok ajan)

- Her ajanın kendi dosyaları vardır (`ILERLEME.md`'deki sahiplik sütunu). Başkasının dosyasına dokunulmaz;
  gerekiyorsa değişiklik raporda istenir.
- Commit yalnızca kendi dosyalarıyla: `git add <dosyalar>` ve `git commit -m "…" -- <dosyalar>`.
  `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout -- .` kullanılmaz.
  `index.lock` hatasında birkaç saniye beklenip yeniden denenir.
- Her çalışan ara hâl commit edilir; limit işi yarıda keserse biten kısım kaybolmaz.
