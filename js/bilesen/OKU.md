# Bileşenler (`js/bilesen/`)

Renk seçici, pencere, şablon menüsü, açılır kutu ve küçük kontroller. Çizim araçlarının özelleştirme
arayüzü bunlarla kurulur. Bu dosya arayüzün tamamıdır; kullanmak için kaynak dosyaları okumak gerekmez.

Deneme sayfası: `test/sayfalar/bilesen.html` (çift tıkla açılır). Test: `node test/kos.js bilesen`.

## Yükleme

```html
<link rel="stylesheet" href="css/bilesen.css">
<script src="js/bilesen/kontroller.js" data-modul="kontroller"></script>
<script src="js/bilesen/renk-secici.js" data-modul="renk-secici"></script>
<script src="js/bilesen/pencere.js" data-modul="pencere"></script>
<script src="js/bilesen/sablon-menu.js" data-modul="sablon-menu"></script>
```

- Önce `ortak.js` ve `js/cekirdek.js` yüklenmiş olmalı. Dört dosyanın kendi arasındaki sırası önemli değil
  (birbirlerini yalnızca çağrı anında kullanırlar), ama dördü de yüklü olmalı.
- Sayfaya HTML eklemek gerekmez: her bileşen öğesini kendisi kurar ve `document.body`'ye ekler.
- Görünüş yalnızca `css/bilesen.css` ve sayfanın CSS değişkenlerinden gelir (`--zemin --panel --cizgi --yazi
  --yazi2 --vurgu --hover --golge`; hata rengi `--color-error`). Açık/koyu tema bu değişkenlerle kendiliğinden
  değişir. Sınıf adları `bl-` ile başlar; Tailwind/DaisyUI sınıfı kullanılmaz.
- Ortak kapsama düşen adlar: aşağıdaki işlevler ve nesneler, ayrıca `bl`/`BL_` ile başlayan yardımcılar.

## Ortak kurallar

- **Renk** hep `"#rrggbb"`. **Saydamlık** ayrı sayıdır, 0–1: **0 görünmez, 1 dolu** (canvas'ta alfa olarak
  doğrudan kullanılır; ör. `dolguSaydamlik: 0.12`). Arayüzde bu kaydırıcının adı "Opaklık"tır.
- Her kontrol **bir öğe döndürür**; değer değişince `degisince(yeniDeger)` çağrılır. Kullanıcı değiştirmeden
  çağrılmaz. Öğede `degerAl()` ve `degerYaz(deger)` vardır (`degerYaz` geri çağırmaz).
- Her kontrol `baslik` (ipucu ve `aria-label`) ve `sinif` (ek CSS sınıfı) seçeneklerini de alır. Sayfada
  `#ipucu` varsa ipucu `data-ipucu` ile, yoksa `title` ile gösterilir.
- Geri çağrılar korumalıdır: hata verirse `hataBildir`'e gider, bileşen çalışmaya devam eder.
- Aynı anda tek açılır kutu ve tek pencere açıktır. Açılır kutu dışına tıklayınca ve Esc ile kapanır, ekrandan
  taşmaz (altta yer yoksa üste açılır). Aynı düğmeyle ikinci kez `ac(...)` çağırmak kutuyu **kapatır** ve
  `false` döner (düğmeye ikinci tık kapatır); yeniden açtırmak için `yeniden: true` ver.

## Sayfanın uyması gereken (kısayollar ve Esc)

- Açık her açılır kutu (`.bl-acilir`) ve pencere (`.bl-perde`) **`data-kisayol-kapali`** özniteliğini taşır;
  kapanınca öğe sayfadan çıkar. Sayfanın kısayol kapısı şunu da saymalı:
  ```js
  function kisayolaKapali(e) { return … || !!document.querySelector("[data-kisayol-kapali]"); }
  ```
  Ok tuşu, Boşluk gibi `kisayolaKapali`'ya bakmayan dinleyiciler de aynı denetimi yapmalı.
- Bileşenler ayrıca kendi içlerindeki `keydown/keyup/keypress`, `pointerdown/mousedown/click/dblclick`,
  `contextmenu` ve `wheel` olaylarını kapsayıcıda durdurur: `document`'ta **kabarcık evresinde** dinleyenler
  bunları hiç görmez. **Yakalama evresinde** (`addEventListener(…, true)`) dinleyenler görür; onlar işarete bakmalı.
- Esc `window`'da yakalama evresinde işlenir ve durdurulur (`stopImmediatePropagation`): önce açılır kutu,
  sonraki Esc'te pencere kapanır; sayfanın öbür Esc dinleyicileri çalışmaz. `window`'a bileşenlerden **önce**
  yakalama evresinde eklenmiş bir Esc dinleyicisi varsa o da işarete bakmalı.
- Çubuğun içine konan kontroller (renk düğmesi, seçim listesi, düğmeler) odaktayken Boşluk/Enter'ı sayfaya
  geçirmez. Tek harfli tuşlar ise sayfanın öbür düğmelerinde olduğu gibi geçer.
- Katman sırası: pencere `--bl-z-pencere` (40), açılır kutu `--bl-z-acilir` (45): yüzen panellerin (10–20)
  üstünde, bildirimlerin (50) ve ipucunun (1000) altında. Gerekirse `:root`'ta değiştirilir.

## Renk seçici

```js
renkSecici.ac(capa, {
  renk: "#2962ff",
  saydamlik: 0.12,              // verilmezse kaydırıcı çıkmaz
  degisince(renk, saydamlik) {},// anında, sürüklerken de; saydamlik verilmediyse ikinci argüman undefined
  kapaninca(renk, saydamlik) {},// kutu kapanınca bir kez, son değerlerle
  hiza: "sol" | "sag" | "orta", yon: "alt" | "ust",   // isteğe bağlı
});                              // → açtıysa true, aynı çapada açıkken çağrıldıysa kapatır ve false
renkSecici.kapat();
renkSecici.acik;                 // boolean
renkSecici.sonRenkler();         // ["#rrggbb", …] en yenisi başta
```

`capa`: bir öğe ya da `{ x, y }` noktası. İçinde: palet (10 gri + 10 sütun × 7 ton = 80 renk), son
kullanılanlar (en çok 10; `ayar.sonRenkler`; kutu kapanırken renk değiştiyse son renk başa girer), hex kutusu
(yazarken altı hane tamamlanınca uygulanır; `#abc` Enter'da), `+` (tarayıcının renk seçicisi), opaklık
kaydırıcısı ve yüzde kutusu.

## Kontroller (`kontroller.js`)

```js
renkDugmesi({ renk, saydamlik?, degisince(renk, saydamlik), baslik })   // tıklayınca renk seçici; degerAl() → { renk, saydamlik }; degerYaz(renk, saydamlik?)
kalinlikSecici({ deger /* 1–4 */, degisince(sayi), secenekler = [1, 2, 3, 4] })
cizgiTipiSecici({ deger /* "duz" | "kesik" | "nokta" */, degisince(tip) })
secimListesi({ deger, secenekler: [{ deger, yazi, ornek? /* HTML/SVG */ }], degisince(deger), baslik })   // genel açılır liste
onayKutusu({ deger, yazi, degisince(boolean) })
sayiKutusu({ deger, adim = 1, min, max, degisince(sayi), genislik? /* px */ })    // el.girdi: içindeki <input>
kaydirici({ deger, min = 0, max = 100, adim = 1, degisince(sayi) })               // sürüklerken de çağırır
ikonDugme({ ikon /* <svg>…</svg> ya da 20×20 viewBox'ın içi */, baslik, tikla(e), aktif? })   // durum: el.classList.toggle("bl-aktif", …)
yaziDugme({ yazi, tikla(e), birincil?, ok? /* sağında ▾ */, ikon? })              // "Tamam", "Şablon ▾"
```

- `sayiKutusu`: virgül de nokta da olur (`sayiOku`). Yazarken her geçerli sayı anında uygulanır; geçersiz ya da
  min–max dışı yazıda kenar kızarır (`.bl-hatali`) ve değer düzenleme başlamadan önceki hâline döner; kutudan
  çıkınca yazı da döner. ↑ ↓ ve kenardaki oklar `adim` kadar değiştirir.
- Seçim listeleri: düğmedeyken ↑ ↓ değeri doğrudan değiştirir, Enter listeyi açar.
- `sinif: "bl-yalin"`: seçim listesini kenarsız yapar (yüzen çubukların içinde).

### Açılır kutu

```js
acilirKutu.ac(capa, icerikOgesi, { kapaninca() {}, hiza, yon, bosluk = 4, sinif, etiket, rol, odak /* açılınca odaklanacak öğe */, yeniden });
acilirKutu.kapat();
acilirKutu.acik;  acilirKutu.acikMi(capa);  acilirKutu.capa;
acilirKutu.konumla();     // içeriğin boyu değiştiyse yeniden yerleştirir
```

Sınır: açılır kutunun **içine** başka açılır kutu açan kontrol (renk düğmesi, seçim listesi) koyma; açınca
dıştaki kapanır. Böyle bir düzen gerekiyorsa `pencere` kullan (pencerenin içindeki kontroller serbesttir).

### Yardımcılar

`blOge(etiket, sinif, { öznitelik…, yazi, html }, cocuklar)` öğe kurar; `blRgba("#rrggbb", saydamlik)` →
`"rgba(…)"`; `blHex(metin)` → `"#rrggbb"` ya da `null`; `BL_IKON.{kapat, arti, cop, ok}` hazır ikonlar.

## Pencere

```js
const p = pencere.ac({
  baslik: "Fibonacci", genislik: 420,
  sekmeler: [{ ad: "Seviyeler", icerik: el1 }, { ad: "Stil", icerik: el2 }],   // ya da icerik: el
  sekme: "Stil",                 // isteğe bağlı: açılışta seçili sekme
  altSol: el, altSag: el,        // alt çubuk; öğe ya da öğe dizisi. İkisi de yoksa alt çubuk çıkmaz
  kapaninca() {},
});
p.kapat();  p.govde;  p.el;  p.sekmeSec(ad) /* → boolean */;  p.sekme;  p.acik;  p.baslikYaz(metin);
pencere.kapat();  pencere.acik;
```

Başlığından sürüklenir, ekran dışına çıkmaz; sürüklendiyse sonraki pencere de aynı yerde açılır (sayfa
yenilenene kadar). Arkası hafifçe kararır, sayfa görünür kalır. Esc, dışarı tık ve ✕ kapatır. Tab pencerenin
içinde döner. ≤ 480 px ekranda tam genişliğe yakın. Yeni pencere açmak öncekini kapatır.

İçerik için yerleşim sınıfları: `bl-satir` (yan yana, 34 px satır), `bl-etiket` (satırda sola yaslı ad, kalan
yeri alır), `bl-esnek` (boşluk), `bl-bolum` (küçük başlık), `bl-not` (soluk açıklama), `bl-ayrac` (çizgi),
`bl-girdi` (yazı kutusu görünüşü), `bl-gizli`.

## Şablon menüsü

```js
sablonMenusu.ac(capa, {
  sablonlar: () => [{ ad }],     // her çizimde yeniden çağrılır; düz ad dizisi de olur
  uygula(ad) {},                 // satıra tık; menü kapanır
  kaydet(ad) {},                 // "Şablon olarak kaydet…": aynı ad varsa (harf büyüklüğüne bakmadan) önce sorar,
                                 //   "Üstüne yaz" denince var olan şablonun adıyla çağrılır; menü açık kalır
  sil(ad) {},                    // satırın sağındaki çöp; satır içinde sorar; menü açık kalır
  varsayilanYap() {},            // menü kapanır
  varsayilanaDon() {},           // menü kapanır
  kapaninca() {}, hiza, yon,
});
sablonMenusu.kapat();  sablonMenusu.acik;
```

Veri tutmaz. Verilmeyen geri çağrının satırı menüde çıkmaz. Ad en çok 40 harf; boş ad kaydedilmez.
