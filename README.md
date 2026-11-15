# Backtest Defteri

Elle yapılan backtest işlemlerini strateji ve parite bazında kaydeden, R'yi ve maliyeti
kendisi hesaplayan küçük, çevrimdışı bir web uygulaması. İki sayfası var:

- **Defter** (`index.html`): işlemler, istatistik, parite karşılaştırması, birikimli R.
- **Replay** (`replay.html`): TradingView Bar Replay'in yerini tutan ekran. Geçmiş bir
  tarihten mum mum ilerlenir, çizim yapılır, Long/Short pozisyon kutusuyla işlem açılır;
  işlem stop ya da hedefe değince kapanır ve deftere kendiliğinden yazılır.

Plan ve gerekçeler: HeyyoOS vault'unda `🏰 300-Projects/backtest-defteri/Plan.md` ve
`Replay Plan.md`.

## Açmak

`index.html` dosyasına çift tıkla. Chrome ya da Edge'de açılır. Kurulum ve internet
gerekmez; görünüm kütüphaneleri `vendor/` klasöründe yerel olarak duruyor.

Hep **aynı tarayıcıyla** aç. Veriler o tarayıcının kendi deposunda tutulur; Chrome'da
girdiğin işlemleri Edge'de göremezsin.

## Kullanmak

1. Üstteki **+ Strateji** ile bir strateji ekle (ad, isteğe bağlı hipotez kartı no).
2. Soldaki formda işlemi gir. Fiyatlarda virgül de nokta da olur: `67250`, `67.250,5`,
   `0.0325`. R ve maliyet, formun ortasındaki kutuda anında hesaplanır.
3. Üstteki strateji seçici ve parite sekmeleri her şeyi süzer. Parite tablosunda bir
   satıra tıklamak da o pariteyi seçer; aynı sekmeye ikinci tıklama filtreyi kaldırır.

## Replay

Defterde sağ üstteki **Replay →** ya da doğrudan `replay.html`.

Görünüş TradingView'e benzer: grafik kenardan kenara, bölgeler arasında yalnızca ince
çizgiler; sayfa bilgisayarın açık/koyu temasını izler, grafik de onunla renk değiştirir.

- **Üst çubuk**, soldan sağa: parite (büyüteçli düğme), zaman dilimi (15m, 1h, 4h, 1D),
  **ƒx Göstergeler**, takvim düğmesi (**Tarihe git**), **Replay**. Sağda strateji seçici,
  **?** (kısa kullanım kılavuzu ve kısayol listesi) ve **Defter**.
- **Sol araç çubuğu**: imleç, çizim araçları, Long/Short; en altta çöp. Bir düğmenin üstüne
  gelince adı ve kısayol tuşu hemen görünür.
- **Yüzen replay çubuğu**: replay açıkken grafiğin altında, zaman ekseninin hemen üstünde:
  **Başlangıç seç**, Oynat/Durdur, Sonraki mum, hız (0,5× 1× 2× 4× 8×; 1× = mum başına 0,4 sn), replay saati,
  **oturum özeti** ve **Bitir**. Replay kapalıyken görünmez.
- Sağ alt köşedeki **UTC**: grafikteki bütün saatler UTC'dir (Türkiye saatinin 3 saat gerisi).

1. Üstten parite ve zaman dilimini seç. Replay kapalıyken grafik bütün veriyi gösterir;
   uzak bir tarihe takvim düğmesiyle gidilir: tarihi seç, **Git** (ya da `Enter`).
2. **Replay**'e (ya da `R`'ye) bas ve başlamak istediğin mumu grafikte tıkla. O mumun sağı
   gizlenir. Sürüklemek grafiği kaydırır, yalnızca kıpırdamadan tıklamak seçer; `Esc` vazgeçer.
   Replay açıkken üstteki Replay düğmesi mavi durur.
3. `→` (sağ ok) ya da çubuktaki Sonraki mum bir mum açar; `←` son açılan mumu geri alır (açık işlem
   ya da bekleyen emir varken alınmaz: dolum, stop ve hedef geriye sarılamaz; oturum özeti değişmez).
   `Boşluk` ya da Oynat düğmesi oynatır/durdurur; `+` / `−` hızı bir kademe değiştirir. Sekme arkadayken
   oynatma bekler, sekmeye dönünce kaldığı yerden sürer. **Başlangıç seç** (ya da üstteki Replay, ya da `R`) replay içinde geriye
   başka bir mum seçtirir (ileri gizli olduğu için yalnızca geri). **Bitir** bütün veriye döner;
   replay'den yalnızca bu düğmeyle çıkılır, üstteki Replay'e yanlışlıkla basmak replay'i kapatmaz.
4. İstersen üst çubuğun sağındaki seçiciden strateji seç. Seçmezsen işlem defterde
   "stratejisiz" durur.
5. Soldan **Long** ya da **Short**'u seç, grafikte **stopu koymak istediğin fiyata** tıkla.
   Kutu son mumun kapanışına yerleşir, hedef 2R'de başlar. Girişe dokunmazsan işlem sonraki
   mumda o fiyattan açılır. Ayrıntısı aşağıda, "Long / Short ve bekleyen emir" başlığında.
6. İşlem stop ya da hedefe değince kapanır ve deftere yazılır; sonuç (net ve brüt R) sağ
   altta birkaç saniye görünür. Karttaki **Şimdi kapat** son kapanıştan elle kapatır.
7. Açık işlem ve bekleyen emir **silinebilir**: bu iptal demektir, deftere yazılmaz. İşlem
   açıldıysa önce sorar. Açık işlem ya da bekleyen emir varken parite, zaman dilimi ve replay
   başlangıcı değişmez; aynı anda tek işlem olur.
8. **Oturum özeti** (yüzen çubukta, ör. `Oturum 3 işlem · %67 · +2,15R`): bu replay
   oturumunda kapanan işlem sayısı, kazanma oranı ve toplam net R. Oturum, başlangıç mumunu
   seçtiğin anda başlar; yeni bir başlangıç seçince ya da **Bitir**'e basınca sıfırlanır.
   Zaman dilimini değiştirmek ya da sayfayı yenilemek oturumu bitirmez. Net R defterdekiyle
   aynı hesap (maliyet düşülmüş); kazanç = net R'si sıfırdan büyük işlem. Açık işlem, kapanana
   kadar sayılmaz; iptal edilen işlem hiç sayılmaz.

**Bilgi satırı** (grafiğin sol üstü): farenin üstündeki mumun açılış (A), yüksek (Y), düşük (D),
kapanış (K) fiyatı, önceki kapanışa göre yüzde değişimi ve hacmi. Fare grafikte değilken son
açık mumu gösterir. Replay'de açılmamış mumlar burada da görünmez.

### Long / Short ve bekleyen emir

Pozisyon kutusu gerçek bir emir gibi çalışır. Üç çizgisi var: giriş, stop, hedef.

- **Hazır (piyasa emri):** kutu konduğunda giriş son kapanıştadır. Dokunmazsan sonraki mum
  açılınca işleme o fiyattan girilmiş olur.
- **Bekleyen emir:** giriş çizgisini başka bir fiyata sürüklersen emir bekler; sonraki mumlardan
  biri o fiyata değince dolar. Fiyatın gerisine konan emir **limit** emridir (long'da kapanışın
  altı, short'ta üstü). Fiyatın ötesine konan emir **kırılım** emridir (long'da kapanışın üstü).
  Girişi son kapanışın birkaç piksel yakınına bırakırsan kapanışa yapışır (**mıknatıs**): emir
  yine piyasa emridir.
- **Taşımak:** emir dolana kadar giriş, stop ve hedef serbestçe taşınır: çizgiden, uçtaki
  tutamaktan ya da renkli bölgenin içinden (yeşil alan hedefi, kırmızı alan stopu taşır). Giriş
  çizgisinin üstündeki etiketten tutunca üçü birlikte taşınır. Sağ kenar kutuyu genişletir. Sol üstteki **işlem
  kartındaki** Giriş / Stop / Hedef / R:R kutularına sayı da yazılır. Kart yalnızca işlem ya da
  emir varken görünür; sağ üstündeki `–` ile tek satıra küçülür.
- **Açık işlem:** emir dolunca giriş kilitlenir. Stop ve hedef taşınmaya devam eder: stopu
  girişe (başa baş) ya da kâra çekebilirsin (iz süren stop). **1R hep işlemin açıldığı andaki
  stoptan ölçülür** ve deftere o stop yazılır; stopu sonradan taşımak R'yi geriye dönük değiştirmez.
- **Dolum kuralları.** Elimizde mumun içindeki fiyat sırası yok; belirsiz her durumda **kötü
  senaryo** sayılır (sonucu olduğundan iyi göstermemek için):
  - Emir dolduğu mumda stopa da değdiyse işlem o mumda stopla kapanır.
  - Emrin dolduğu mumda hedefe değmesi sayılmaz; hedef kontrolü sonraki mumdan başlar.
  - Bir mum hem stopa hem hedefe değdiyse stop sayılır.
  - Mum boşlukla (önceki kapanıştan uzakta) açılırsa: kırılım emri açılıştan, yani daha kötü
    fiyattan dolar; limit emir kendi fiyatından dolar. Stopun ötesinde açılan mumda çıkış
    stoptan değil açılıştandır.
  - Mum boşlukla hem girişin hem stopun ötesinde açılırsa limit emir kendi fiyatından dolar,
    çıkış açılıştan olur: zarar 1R'den büyük çıkar.
  - Kırılım emri boşlukla hedefin de ötesinden dolarsa işlem aynı mumda dolum fiyatından
    kapanır (brüt 0R, net eksi maliyet).
- Deftere yazılan tarih, işleme girilen mumun tarihidir (bekleyen emirde dolum mumu).

### Kısayollar

Yazı kutusundayken (tarih, işlem notu, Stop/Hedef kutuları), bir seçici odaktayken ya da
bir ayar penceresi, renk seçici ya da açılır liste açıkken harfler kısayol olarak çalışmaz. `Ctrl`/`Alt` ile basılınca da
çalışmaz (tarayıcının `Ctrl+R`, `Ctrl+F` gibi kısayolları bozulmasın). Büyük/küçük harf fark etmez.

| Tuş | İş |
| --- | --- |
| `Y` | Yatay çizgi |
| `P` | Polyline |
| `K` | Dikdörtgen (kutu) |
| `F` | Fibonacci düzeltme |
| `A` | Çapalı VWAP |
| `H` | Hacim profili (sabit aralık) |
| `L` | Long pozisyon |
| `S` | Short pozisyon |
| `Esc` | İmlece dön / vazgeç (açık menüyü kapatır, yarım çizimi atar) |
| `R` | Replay: başlangıç seç (seçim sürüyorsa bırakır) |
| `→` | Sonraki mum |
| `←` | Bir mum geri (açık işlem ya da bekleyen emir yokken) |
| `Boşluk` | Oynat / durdur |
| `+`, `−` | Oynatma hızı bir kademe (0,5× 1× 2× 4× 8×) |
| `Enter` | Polyline'ı bitir |
| `Backspace`, `Ctrl+Z` | Polyline çizerken son köşeyi geri al |
| `Delete`, `Backspace` | Seçili çizimi sil (açık işlemde: iptal); fare bir polyline köşesinin üstündeyse o köşeyi sil |

Aynı liste sayfada **?** düğmesinin altında da durur; orası araç kaydından üretilir (`←`, `+`, `−` orada
henüz yok, yardım metninin Replay paragrafında yazılı).

### Çizim araçları

Yatay çizgi, polyline, dikdörtgen, Fibonacci, çapalı VWAP, hacim profili (sabit aralık). Çizimler
zamana ve fiyata bağlıdır, parite başına saklanır; zaman dilimi değişince aynı yerde durur
(15m'de çizilen kutu 4h'te de aynı zaman aralığını gösterir).

- **Seçmek / taşımak:** tıkla; içinden tutup sürükle. Fare üstüne gelince tutamaklar görünür.
- **Boyutlandırmak:** dikdörtgende köşe ya da kenardan (kenarın herhangi bir yerinden) sürükle.
- **Silmek:** çubuktaki çöp, `Delete`, ya da çizime **sağ tık**. Sol alttaki çöp o paritedeki
  bütün çizimleri siler (açık işlem hariç).
- **Çizim çubuğu:** bir çizim seçilince grafiğin üst ortasında çıkar. Renk, dolgu rengi ve
  opaklığı (saydamlığın tersi), kalınlık, çizgi tipi (düz, kesik, noktalı) buradan değişir;
  değişiklik anında uygulanır ve hatırlanır. Dikdörtgende ayrıca yedi **hazır renk**, kısa bir
  **metin** etiketi (çift tık da açar) ve **sağa uzat** (destek/direnç bölgesi) var.
- **Şablon:** çubuktaki şablon düğmesi o çizimin görünümünü bir adla kaydeder; kayıtlı şablon
  aynı türden başka bir çizime tek tıkla uygulanır ya da silinir. **Varsayılan yap** yeni
  çizimleri o görünümle başlatır, **Varsayılana dön** bunu geri alır.
- **Polyline:** her tıklama bir köşe koyar. Çizerken basılı sürüklemek ve fare tekerleği
  grafiği kaydırır ve yakınlaştırır; köşeler yerinde kalır. Çift tık, `Enter`, sağ tık ya da
  son köşeye yeniden tıklamak bitirir. İlk köşeye tıklamak şekli kapatır ve içini boyar (en az
  3 köşe). `Backspace` (ya da `Ctrl+Z`) son köşeyi geri alır, `Esc` çizimi atar. Bittikten
  sonra: köşeleri tek tek, çizgiden tutarak hepsini birden taşı; bir kenara **çift tık** oraya
  köşe ekler; çizim seçiliyken fare bir köşenin üstündeyken `Delete` o köşeyi siler.
- **Fibonacci:** çizime çift tık ya da çubuktaki dişli **ayar penceresini** açar. Dört sekme:
  Seviyeler (aç/kapa, değer, renk, ekle/sil), Stil (kalınlık, çizgi tipi, tek renk, dolgu, trend
  çizgisi), Etiketler (seviye, fiyat, yüzde, yer, yazı boyu), Seçenekler (sağa/sola uzat, ters çevir). Ayar **o çizime aittir**; her değişiklik anında uygulanır. Pencerenin altındaki
  **Şablon** kendi şablonlarını (kaydet, uygula, sil, varsayılan yap), **Hazır** hazır seviye
  takımlarını verir. Seçili Fibonacci yokken soldaki araç düğmesine çift tık, yeni çizimlerin
  başlayacağı varsayılanı açar.
- **Çapalı VWAP:** başlangıç mumuna tıkla. VWAP o mumdan itibaren birikir, sıfırlanmaz.
  Çapayı tutamaktan sağa-sola sürükleyerek taşı.
- **Hacim profili (sabit aralık, `H`):** iki mum seç (iki tık ya da sürükle-bırak). Aradaki
  mumların hacminin fiyatlara dağılımı aralığın içine yatay çubuklarla çizilir. Uçlardan
  sürükleyerek aralığı değiştir, içinden tutup taşı. Çift tık ya da dişli: satır sayısı, değer
  alanı yüzdesi, çubuk genişliği, alış/satış ayrımı, çizgileri sağa uzatma, etiketler.
  Replay'de aralığın ucu gelecekteyse profil replay saatinde kesilir ve mum açıldıkça büyür.

### Göstergeler

Üst çubuktaki **ƒx Göstergeler** menüsünden açılıp kapanır; ayarlar hatırlanır.

- **Hacim Profili (görünen aralık):** ekranda görünen mumlarda hacmin hangi fiyatlarda
  döndüğünü grafiğin sağında yatay çubuklarla gösterir. **POC**: hacmin en çok döndüğü fiyat
  (kırmızı düz çizgi). **VAH** ve **VAL**: hacmin çoğunu (varsayılan %70) taşıyan "değer
  alanının" üst ve alt sınırı (kesikli çizgiler). Ayarlar: satır sayısı, değer alanı, genişlik,
  alış/satış ayrımı. Kaydırınca ve replay'de yeni mum açılınca yeniden hesaplanır; açılmamış
  mumlar hesaba girmez. Hesap yaklaşıktır: her mumun hacmi düşük–yüksek aralığına eşit dağıtılır,
  doğruluk için mümkünse 15 dakikalık mumlar kullanılır. Varsayılan olarak kapalıdır.

- **VWAP:** dönem başından itibaren biriken hacim ağırlıklı ortalama fiyat. Dönemi Gün /
  Hafta (pazartesi) / Ay, UTC; her dönemin başında sıfırlanır.
- **Rolling VWAP (RVWAP, mor):** sıfırlanmaz; her mumda geriye doğru sabit bir zaman
  penceresinin VWAP'ıdır (TradingView'in yerleşik göstergesiyle aynı kural). Pencere
  **Otomatik**: 15m ve 1h'de 1 gün, 4h'de 3 gün, 1D'de ~30 gün; ya da elle 1 / 3 / 7 / 30 gün.
  Pencerede en az 10 mum tutulur.

### Veriyi güncellemek

Veri `veri/` klasöründe, Binance'in herkese açık geçmişinden. Güncellemek için PowerShell'i
aç, proje klasörüne gir ve betiği çalıştır:

```powershell
cd "$env:USERPROFILE\OneDrive\Desktop\projeler\backtest-defteri"
python veri_hazirla.py
```

Bütün zaman dilimleri paritenin Binance'teki ilk mumundan başlar: BTC ve ETH 17.08.2017,
SOL 11.08.2020. Daha eskisi Binance'te yok.

Betik dosya varsa yalnızca son mumdan sonrasını indirir; güncelleme ~20 saniye sürer.
Her şeyi baştan indirmek için `python veri_hazirla.py --sifirdan` (~15 dakika). Tek parite
ya da zaman dilimi: `python veri_hazirla.py BTCUSDT 15m`.

Beklenen çıktı her dosya için mum sayısı, tarih aralığı ve boşluk sayısı. Boşluk görmek
normal: Binance 2017–2023 arasında bakım ve işlem durdurmaları yaptı (ör. 24.03.2023
12:30–14:00 UTC), o sürelerde mum yok. BTC ve ETH 15m'de 33, SOL 15m'de 10 civarı.

Dosyalar sıkıştırılmış biçimde (`veri.js` çözer): bütün geçmiş 12 dosyada ~17 MB, 15m
dosyası tarayıcıda ~30 ms'de açılır.

## Hesap

- 1R = |giriş − stop|
- Brüt R = (çıkış − giriş) ÷ 1R, short'ta işaret ters
- Maliyet R = %1 × giriş ÷ 1R (gidiş-dönüş toplam; `app.js` başındaki `MALIYET` sabiti)
- Net R = brüt − maliyet. Kazanma oranı net R'ye göre sayılır: net sıfır olan işlem kazanç değildir.
- 30 işlemin altında "örneklem küçük" uyarısı çıkar.

## Yedeklemek

Sağ üstteki **Dışa aktar**, bütün veriyi tarihli bir JSON dosyası olarak indirir.
Haftada bir yapıp dosyayı OneDrive'da bir klasöre koymak yeterli. **İçe aktar**, o
dosyayı geri yükler ve mevcut verinin yerine koyar (önce sorar).

Tarayıcının "geçmişi / site verilerini temizle" komutu bu uygulamanın verisini de
siler. Yedek bu yüzden var.

## Testleri çalıştırmak

Kurulum gerekmez; Node (22 ve üstü) ve Edge ya da Chrome yeter. Proje klasöründe:

```powershell
node test/kos.js              # bütün takımlar (bir buçuk dakika kadar)
node test/kos.js pozisyon fib # yalnızca adı geçen takımlar
```

Koşucu sayfayı penceresiz bir tarayıcıda açar, fareyi ve klavyeyi gerçek kullanıcı gibi kullanır.
Sonda `Toplam: … takım, … kontrol, 0 hata` yazmalı. Takımlar `test/takimlar/` altında; hız ölçümü
ve ekran görüntüsü betikleri `test/olcum/` altında (elle çalıştırılır, çıktıları `test/cikti/`): `hiz.js`,
`acilis.js` (açılış süresi), `oynatma.js` (oynatma döngüsü), `gorunus.js` + `karsilastir.js` (bayt bayt görünüş).

Replay sayfası Tailwind'i tarayıcıda derlemez; sınıfların stili hazır dosyada (`css/tw-replay.css`).
`replay.html`'e ya da onun JS'ine yeni bir Tailwind sınıfı eklenince dosya yeniden üretilir:

```powershell
node test/kos.js test/araclar/tw-uret.js
```

Unutulursa `tw-statik` takımı "güncel değil" diye düşer.

## Dosyalar

Replay ekranı küçük dosyalara bölünmüştür: her çizim aracı ve her gösterge kendi dosyasında durur ve bir
parça hata verirse yalnızca o parça durur. Yapının ayrıntısı ve yeni parça ekleme kuralları `GELISTIRME.md`'de.

| Dosya | İşi |
| --- | --- |
| `index.html`, `app.js` | Defter sayfası |
| `replay.html` | Replay sayfasının iskeleti ve dosya listesi |
| `css/replay.css` | Replay'in görünümü (TradingView renkleri, açık/koyu tema) |
| `css/tw-replay.css` | Replay'in Tailwind sınıflarının hazır stili (üretilir: `test/araclar/tw-uret.js`) |
| `css/bilesen.css`, `css/stil.css`, `css/fib.css`, `css/pozisyon.css`, `css/hacim.css` | Parçaların kendi stilleri |
| `ortak.js` | İki sayfanın ortak kodu: depo, R ve maliyet hesabı |
| `veri.js` | Sıkıştırılmış veri dosyalarının çözücüsü |
| `js/cekirdek.js` | Hata yalıtımı, parçalar arası olay yolu, tarayıcı deposu, ayarlar, modül kaydı |
| `js/grafik.js` | Grafik, tema, grafiğe yalnızca görünen bölgenin verilmesi (pencere) |
| `js/replay.js` | Replay tuşu ve başlangıç seçimi, mum ilerletme ve geri alma, oynatma döngüsü ve hız, yüzen replay çubuğu, oturum özeti, üst çubuk, `R` `←` `+` `−` kısayolları |
| `js/arayuz.js` | İpuçları, kısayolların ne zaman çalışmayacağı, açılır menülerde Esc |
| `js/bilgi-satiri.js` | Grafiğin sol üstündeki bilgi satırı (mumun fiyatları, değişimi, hacmi) |
| `js/bilesen/` | Hazır arayüz parçaları: renk seçici, pencere, şablon menüsü, küçük kontroller |
| `js/hesap/` | Saf hesaplar (ekrana dokunmaz): `hacim-profili.js`, `emir.js` (Long/Short emrinin dolum ve kapanış kuralları) |
| `js/gosterge/cekirdek.js` | Gösterge kaydı ve Göstergeler menüsü |
| `js/gosterge/vwap.js`, `rvwap.js`, `hacim-profili.js` | Göstergeler: VWAP, Rolling VWAP, hacim profili (görünen aralık) |
| `js/cizim/cekirdek.js` | Çizimlerin saklanması ve doğrulanması, çizim türü kaydı, stil ve şablon modeli |
| `js/cizim/katman.js` | Çizimlerin grafiğe çizilmesi |
| `js/cizim/fare.js` | Fare ve klavyeyle çizme, seçme, sürükleme, silme |
| `js/cizim/cubuk.js` | Sol araç çubuğu, araç kısayolları, seçili çizimin çubuğu |
| `js/cizim/stil.js` | Çizim stilini düzenleme arayüzü, şablonlar |
| `js/cizim/araclar/` | Çizim araçları: `yatay.js`, `polyline.js`, `kutu.js`, `fib.js` (+ ayar penceresi), `avwap.js`, `pozisyon.js` (Long/Short = işlem, bekleyen emir, işlem kartı, deftere yazma), `hacim-araligi.js` (sabit aralık hacim profili) |
| `test/` | Testler (aşağıda "Testleri çalıştırmak") |
| `GELISTIRME.md`, `ILERLEME.md` | Yapı ve kurallar; yapılanların ve sıradakilerin kaydı |
| `veri_hazirla.py`, `veri/` | Binance'ten mum verisi (indirme, sıkıştırma, artımlı güncelleme) |
| `vendor/lightweight-charts.js` | TradingView Lightweight Charts 5.2 (Apache 2.0, yerel kopya) |
| `vendor/tailwind.js` | Tailwind CSS 4.3 tarayıcı sürümü (yerel kopya; replay sayfası yüklemez, `css/tw-replay.css` onunla üretilir) |
| `vendor/daisyui.css` | DaisyUI 5.7 bileşenleri (yerel kopya) |
