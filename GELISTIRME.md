# Geliştirme rehberi — Replay ekranı

Bu dosya replay ekranının (`replay.html`) nasıl parçalandığını ve yeni bir parça eklerken
uyulacak kuralları anlatır. Kod değişince bu dosya da aynı commit'te güncellenir.

> **Durum:** Tur 5'te yazıldı. Aşağıdaki yapı E1 aşamasının hedefidir; E1 bitince bu dosya
> gerçekte kurulan hâle göre düzeltilir ve bu not kalkar. Çekirdek (`js/cekirdek.js`) ve test
> koşucusu (`test/kos.js`) şimdiden yazılı ve geçerlidir.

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
   kendi adlarına bir ön ek verir (`fibSeviyeleri`, `rvwapPencere`) ve başka bir dosyanın iç
   işlevini çağırmaz; yalnızca aşağıdaki **ortak arayüzü** kullanır.

## Dosyalar ve yükleme sırası

```
replay.html                 iskelet (üst çubuk, sol araç çubuğu kabı, grafik kabı) + <script> listesi
css/replay.css              sayfanın stili (TradingView paleti, CSS değişkenleri)
css/<modül>.css             modülün kendi stili (bilesen, stil, fib, pozisyon, hacim)
vendor/                     Tailwind, DaisyUI, Lightweight Charts (yerel kopya)
ortak.js                    defterle ortak: depo, R hesabı, biçim, bildir()
veri.js                     veri dosyalarının çözücüsü
js/cekirdek.js              hata yalıtımı, olay yolu, tarayıcı deposu (kayit), ayar, modül kaydı
js/grafik.js                grafik, tema, pencere (dizi indeksi ↔ grafik indeksi), mumları gösterme
js/replay.js                replay durumu, oynatma, oturum özeti, konumu hatırlama, üst çubuk
js/arayuz.js                ipucu, kısayol kapısı, açılır menülerde Esc
js/bilesen/…                renk seçici, pencere, şablon menüsü, küçük kontroller
js/hesap/…                  saf hesap (DOM'a ve grafiğe dokunmaz): hacim profili
js/gosterge/cekirdek.js     gösterge kaydı + Göstergeler menüsü
js/gosterge/vwap.js  rvwap.js  hacim-profili.js
js/cizim/cekirdek.js        çizim deposu + doğrulama, koordinat çevirileri, tür kaydı, stil modeli
js/cizim/katman.js          çizimleri grafiğe çizen katman, tutamaklar, eksen etiketleri, ölçek
js/cizim/fare.js            fare ve klavye: seçme, sürükleme, yeni çizim oluşturma, silme
js/cizim/cubuk.js           sol araç çubuğu, seçili çizimin çubuğu, kısayol listesi
js/cizim/stil.js            stil düzenleme arayüzü, şablonlar
js/cizim/araclar/           yatay.js  polyline.js  kutu.js  fib.js  avwap.js  pozisyon.js  hacim-araligi.js
test/kos.js                 test koşucusu
test/takimlar/*.test.js     test takımları
```

Sıra: `ortak` → `veri` → `cekirdek` → `grafik` → `replay` → `arayuz` → `bilesen/*` → `hesap/*`
→ `gosterge/cekirdek` → göstergeler → `cizim/cekirdek` → `katman` → `fare` → `cubuk` → `stil`
→ araçlar. Sayfanın sonundaki küçük betik eksik modülleri denetler ve ilk veriyi yükler.

Her `<script>` etiketi `data-modul="ad"` taşır; sayfa onsuz çalışamıyorsa ayrıca `data-cekirdek`.
Her dosyanın son satırı `modulHazir("ad");` olur. Dosyası bulunamayan ya da yüklenirken patlayan
modül hazır olamaz: çekirdek modülse ekranda açık bir mesaj çıkar, değilse yalnızca o özellik yoktur.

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
| `ayar`, `ayarKaydet()` | Bütün ayarların tek deposu (`backtest-replay-ayar`). |
| `modulHazir(ad)`, `eksikModuller()` | Modül kaydı. |

Olaylar:

| Olay | Ne zaman | Kim dinler |
| --- | --- | --- |
| `kurulum` | Parite/zaman dilimi değişti, replay başladı ya da bitti: veri ve pencere baştan kuruldu | göstergeler, çizimler, işlem kartı |
| `pencere` | Grafiğe verilen mum dilimi kaydı (kaydırma) | göstergeler |
| `mum` | Replay'de yeni bir mum açıldı | göstergeler, pozisyon (stop/hedef kontrolü) |
| `tema` | Açık/koyu tema değişti | grafik renklerini kullananlar |
| `secim` | Seçili çizim değişti | seçili çizim çubuğu |
| `hata` | Bir parça hata verdi `(modul, hata)` | fare: yarım sürüklemeyi ve kapalı kalan kaydırmayı toparlar |

### Grafik ve replay

Bunlar bugünkü adlarıyla kalır: `durum` (parite, zd, mumlar, i, ofset, bitis, replay, secim),
`grafik`, `mumSerisi`, `ZD`, `renkler()`, `diziX(j)`, `xtenDizi(x)`, `gorunenDizi()`,
`gorunumuKur(a, b)`, `replaySaati()`, `veriYukle(parite, zd)`, `engeller`, `kisayolaKapali(e)`.

**Kural (Tur 3'ten):** dizi indeksi ↔ grafik indeksi çevirisi yalnızca `js/grafik.js`'tedir.
Öbür dosyalar hep dizi indeksiyle (`durum.mumlar`'daki sıra) çalışır.

**Kural (geleceği gizleme):** replay açıkken `durum.i`'den sonraki mumların fiyatı ve hacmi
hiçbir hesaba girmez, grafiğe verilmez. Alt zaman dilimi verisi kullanan hesap (hacim profili)
yalnızca kapanışı `replaySaati()`'nden önce olan mumları alır. Her yeni özellik bunun testini yazar.

### Çizim aracı eklemek (`cizim.turEkle`)

```js
cizim.turEkle("kutu", {
  ad: "Dikdörtgen",            // araç çubuğu ipucu, seçili çizim çubuğu, yardım
  ikon: '<rect …/>',           // 20×20 viewBox içine SVG
  tus: "K",                    // tek harf kısayol (isteğe bağlı)
  sira: 30,                    // araç çubuğundaki yer; grup: "cizim" | "islem"
  ipucuEk: "…",                // ipucunun ikinci satırı (isteğe bağlı)
  nokta: 2,                    // 1: tek tık · 2: iki nokta · "cok": köşe köşe (polyline)
  baslat(n, x, y) {},          // verilirse çizimi araç kendisi başlatır (pozisyon)
  varsayilanStil: { renk: "#9c27b0", kalinlik: 1, cizgi: "duz", dolgu: "#9c27b0", dolguSaydamlik: 0.12 },
  stilAlanlari: [              // stil arayüzü bu listeden üretilir
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" }, { alan: "cizgi", tip: "cizgi" },
  ],
  ciz(ctx, c, boyut, secili, stil) {},   // stil = cizimStili(c)
  isabet(c, x, y) {},          // null | "govde" | { ti, pi }
  tutamaklar(c) {},            // [{ ti, pi, t, p }, …]
  eksen(c) {}, olcek(c) {},    // fiyat eksenindeki etiketler; otomatik ölçeğe katılacak fiyatlar
  surukleSonrasi(c) {}, birakinca(c) {}, silmeOnayi(c) {}, silinince(c) {},
  ayarlar(c) {},               // araca özel ayar penceresi (Fibonacci)
  dogrula(c) {},               // depodan okunan çizim geçerli mi (varsayılan: n dizisi sonlu {t, p}'lerden)
});
```

Çizim nesnesi: `{ id, tur, n: [{ t, p }, …], stil?, kilitli?, … }`. `t` zaman (saniye), `p` fiyat.
Çizimler parite başına, zamana ve fiyata bağlı saklanır (`backtest-replay-cizimler`).

Yalıtım: katman her çizimi ayrı ayrı korur. Çizilirken hata veren çizim o karede atlanır; art
arda hata verirse o oturumda çizilmez ve bir kez bildirilir. Depodan okunan geçersiz çizim
(bilinmeyen tür, bozuk nokta) yüklenirken ayıklanır, sayfa açılır.

### Stil ve şablon modeli (`js/cizim/cekirdek.js`)

```js
cizimStili(c)                    // { ...tur.varsayilanStil, ...ayar.stil?.[c.tur], ...c.stil }
stilYaz(c, degisiklik)           // c.stil'e işler, kaydeder, yeniden çizer
varsayilanStilYaz(tur, stil)     // "bundan sonraki çizimler böyle başlasın" → ayar.stil[tur]
varsayilanStilSifirla(tur)
sablonlar(tur)                   // [{ ad, stil }, …]   → ayar.sablon[tur]
sablonKaydet(tur, ad, stil)  ·  sablonSil(tur, ad)  ·  sablonUygula(c, ad)
cizgiUygula(ctx, stil)           // strokeStyle, lineWidth, kesik/noktalı çizgi
```

Stil alanlarının ortak adları: `renk`, `kalinlik` (piksel), `cizgi` (`"duz" | "kesik" | "nokta"`),
`dolgu` (renk), `dolguSaydamlik` (0–1). Araca özel alanlar serbesttir (Fibonacci: `seviyeler`,
`fiyat`, `uzat`, `ters`…). Renkler `#rrggbb` yazılır; saydamlık ayrı alandır.

### Gösterge eklemek (`gosterge.ekle`)

```js
gosterge.ekle({
  kimlik: "vwap", ad: "VWAP", sira: 10, varsayilanAcik: true,
  kur() {},        // veri baştan kuruldu: hesapla, pencerenin dilimini grafiğe ver
  pencere() {},    // grafiğe verilen dilim kaydı
  mum() {},        // yeni mum açıldı
  menu(kap) {},    // Göstergeler menüsündeki kendi bölümünü kap'ın içine kurar
  menuYaz() {},    // kontrolleri ayardan yeniden yazar (zaman dilimi değişince)
  tema(r) {},      // tema değişti
});
```

Açık/kapalı durumu `ayar.gosterge[kimlik]`'te; gizli gösterge hesaplanmaz.

### Bileşenler (`js/bilesen/`)

Renk seçici, pencere (modern ayar penceresi), şablon menüsü, küçük kontroller. Arayüzleri
`js/bilesen/OKU.md` dosyasında.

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
- Her takım `t.esit(s.hatalar, [], "sayfada hata yok")` ile biter (bilerek hata üreten dayanıklılık takımı hariç).
- Sayı üreten her hesap, elle ya da kaba kuvvetle hesaplanmış bir örnekle karşılaştırılır.

## Tarayıcı deposundaki anahtarlar

Osman'ın tarayıcısında gerçek veri var; anahtar adları ve biçimleri değişmez, değişmesi gerekirse
eski kayıt açılışta yeni biçime çevrilir (ör. `ayar.fib` → `ayar.stil.fib`).

| Anahtar | İçerik |
| --- | --- |
| `backtest-defteri-v1` | stratejiler ve işlemler (defterle ortak) |
| `backtest-replay-cizimler` | çizimler, parite başına |
| `backtest-replay-ayar` | göstergeler, stiller, şablonlar, strateji, kart |
| `backtest-replay-konum` | parite, zaman dilimi, replay saati |
| `backtest-replay-oturum` | oturum özeti |

## Birlikte çalışma (aynı klasörde birden çok ajan)

- Her ajanın kendi dosyaları vardır (`ILERLEME.md`'deki sahiplik sütunu). Başkasının dosyasına dokunulmaz;
  gerekiyorsa değişiklik raporda istenir.
- Commit yalnızca kendi dosyalarıyla: `git add <dosyalar>` ve `git commit -m "…" -- <dosyalar>`.
  `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout -- .` kullanılmaz.
  `index.lock` hatasında birkaç saniye beklenip yeniden denenir.
- Her çalışan ara hâl commit edilir; limit işi yarıda keserse biten kısım kaybolmaz.
