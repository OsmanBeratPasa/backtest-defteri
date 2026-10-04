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
  **Başlangıç seç**, Oynat/Durdur, Sonraki mum, hız (Yavaş/Orta/Hızlı), replay saati,
  **oturum özeti** ve **Bitir**. Replay kapalıyken görünmez.
- Sağ alt köşedeki **UTC**: grafikteki bütün saatler UTC'dir (Türkiye saatinin 3 saat gerisi).

1. Üstten parite ve zaman dilimini seç. Replay kapalıyken grafik bütün veriyi gösterir;
   uzak bir tarihe takvim düğmesiyle gidilir: tarihi seç, **Git** (ya da `Enter`).
2. **Replay**'e (ya da `R`'ye) bas ve başlamak istediğin mumu grafikte tıkla. O mumun sağı
   gizlenir. Sürüklemek grafiği kaydırır, yalnızca kıpırdamadan tıklamak seçer; `Esc` vazgeçer.
   Replay açıkken üstteki Replay düğmesi mavi durur.
3. `→` (sağ ok) ya da çubuktaki Sonraki mum bir mum açar; `Boşluk` ya da Oynat düğmesi
   oynatır/durdurur. **Başlangıç seç** (ya da üstteki Replay, ya da `R`) replay içinde geriye
   başka bir mum seçtirir (ileri gizli olduğu için yalnızca geri). **Bitir** bütün veriye döner;
   replay'den yalnızca bu düğmeyle çıkılır, üstteki Replay'e yanlışlıkla basmak replay'i kapatmaz.
4. İstersen üst çubuğun sağındaki seçiciden strateji seç. Seçmezsen işlem defterde
   "stratejisiz" durur.
5. Soldan **Long** ya da **Short**'u seç, grafikte **stopu koymak istediğin fiyata** tıkla.
   Giriş son mumun kapanışı, hedef 2R. Başka yere tıklarsan kutu ekranın ~dörtte biri
   boyunda başlar. Hedef ve stop çizgisini tutup sürükle, sağ kenardan genişlet ya da
   grafiğin sol üstünde çıkan **işlem kartındaki** Stop / Hedef / R:R kutularına yaz.
   Sonraki mum açılınca seviyeler kilitlenir. Kart yalnızca işlem açıkken görünür; sağ
   üstündeki `–` ile tek satıra küçülür.
6. İşlem stop ya da hedefe değince kapanır ve deftere yazılır; sonuç (net ve brüt R) sağ
   altta birkaç saniye görünür. Aynı mum ikisine de değdiyse **stop** sayılır. Karttaki
   **Şimdi kapat** son kapanıştan elle kapatır.
7. Açık işlem **silinebilir**: bu iptal demektir, deftere yazılmaz. Seviyeler kilitlendiyse
   önce sorar. Açık işlem varken parite, zaman dilimi ve replay başlangıcı değişmez.
8. **Oturum özeti** (yüzen çubukta, ör. `Oturum 3 işlem · %67 · +2,15R`): bu replay
   oturumunda kapanan işlem sayısı, kazanma oranı ve toplam net R. Oturum, başlangıç mumunu
   seçtiğin anda başlar; yeni bir başlangıç seçince ya da **Bitir**'e basınca sıfırlanır.
   Zaman dilimini değiştirmek ya da sayfayı yenilemek oturumu bitirmez. Net R defterdekiyle
   aynı hesap (maliyet düşülmüş); kazanç = net R'si sıfırdan büyük işlem. Açık işlem, kapanana
   kadar sayılmaz; iptal edilen işlem hiç sayılmaz.

### Kısayollar

Yazı kutusundayken (tarih, işlem notu, Stop/Hedef kutuları), bir seçici odaktayken ya da
Fibonacci ayar penceresi açıkken harfler kısayol olarak çalışmaz. `Ctrl`/`Alt` ile basılınca da
çalışmaz (tarayıcının `Ctrl+R`, `Ctrl+F` gibi kısayolları bozulmasın). Büyük/küçük harf fark etmez.

| Tuş | İş |
| --- | --- |
| `Y` | Yatay çizgi |
| `P` | Polyline |
| `K` | Dikdörtgen (kutu) |
| `F` | Fibonacci düzeltme |
| `A` | Çapalı VWAP |
| `L` | Long pozisyon |
| `S` | Short pozisyon |
| `Esc` | İmlece dön / vazgeç (açık menüyü kapatır, yarım polyline'ı bitirir) |
| `R` | Replay: başlangıç seç (seçim sürüyorsa bırakır) |
| `→` | Sonraki mum |
| `Boşluk` | Oynat / durdur |
| `Enter` | Polyline'ı bitir |
| `Delete`, `Backspace` | Seçili çizimi sil (açık işlemde: iptal) |

### Çizim araçları

Yatay çizgi, polyline, dikdörtgen, Fibonacci, çapalı VWAP. Çizimler zamana bağlı ve parite
başına saklanır; zaman dilimi değişince aynı yerde durur.

- **Polyline:** her tıklama bir köşe koyar. Çift tık ya da `Enter` bitirir. İlk köşeye
  tıklamak şekli kapatır ve içini boyar (en az 3 köşe). `Esc` en az 2 köşe varsa bitirir,
  yoksa vazgeçer. Sonra köşeleri tek tek, çizginin kendisinden tutarak da hepsini birden taşı.

- **Seçmek / taşımak:** tıkla; içinden tutup sürükle. Fare üstüne gelince tutamaklar görünür.
- **Boyutlandırmak:** dikdörtgende köşe ya da kenardan (kenarın herhangi bir yerinden) sürükle.
- **Silmek:** seçiliyken grafiğin üstünde çıkan küçük çubuktaki **Sil**, `Delete`, ya da çizime
  **sağ tık**. Sol alttaki çöp o paritedeki bütün çizimleri siler (açık işlem hariç).
- **Fibonacci ayarları:** Fib'e ya da soldaki Fib aracına çift tık, veya çubuktaki
  **Ayarlar**. Seviyeleri aç/kapa, değer (0,618 ya da 0.618) ve rengini değiştir, seviye
  ekle/sil; fiyat, dolgu, sağa uzat, ters çevir. Bütün Fib'lere uygulanır, hatırlanır.
- **Çapalı VWAP:** başlangıç mumuna tıkla. VWAP o mumdan itibaren birikir, sıfırlanmaz.
  Çapayı tutamaktan sağa-sola sürükleyerek taşı.

### Göstergeler

Üst çubuktaki **ƒx Göstergeler** menüsünden açılıp kapanır; ayarlar hatırlanır.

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

## Dosyalar

Replay ekranı küçük dosyalara bölünmüştür: her çizim aracı ve her gösterge kendi dosyasında durur ve bir
parça hata verirse yalnızca o parça durur. Yapının ayrıntısı ve yeni parça ekleme kuralları `GELISTIRME.md`'de.

| Dosya | İşi |
| --- | --- |
| `index.html`, `app.js` | Defter sayfası |
| `replay.html` | Replay sayfasının iskeleti ve dosya listesi |
| `css/replay.css` | Replay'in görünümü (TradingView renkleri, açık/koyu tema) |
| `css/bilesen.css`, `css/stil.css`, `css/fib.css`, `css/pozisyon.css`, `css/hacim.css` | Parçaların kendi stilleri |
| `ortak.js` | İki sayfanın ortak kodu: depo, R ve maliyet hesabı |
| `veri.js` | Sıkıştırılmış veri dosyalarının çözücüsü |
| `js/cekirdek.js` | Hata yalıtımı, parçalar arası olay yolu, tarayıcı deposu, ayarlar, modül kaydı |
| `js/grafik.js` | Grafik, tema, grafiğe yalnızca görünen bölgenin verilmesi (pencere) |
| `js/replay.js` | Replay tuşu ve başlangıç seçimi, mum ilerletme, yüzen replay çubuğu, oturum özeti, üst çubuk, `R` kısayolu |
| `js/arayuz.js` | İpuçları, kısayolların ne zaman çalışmayacağı, açılır menülerde Esc |
| `js/bilesen/` | Hazır arayüz parçaları: renk seçici, pencere, şablon menüsü, küçük kontroller |
| `js/hesap/` | Saf hesaplar: hacim profili, emir |
| `js/gosterge/cekirdek.js` | Gösterge kaydı ve Göstergeler menüsü |
| `js/gosterge/vwap.js`, `rvwap.js`, `hacim-profili.js` | Göstergeler: VWAP, Rolling VWAP, hacim profili |
| `js/cizim/cekirdek.js` | Çizimlerin saklanması ve doğrulanması, çizim türü kaydı, stil ve şablon modeli |
| `js/cizim/katman.js` | Çizimlerin grafiğe çizilmesi |
| `js/cizim/fare.js` | Fare ve klavyeyle çizme, seçme, sürükleme, silme |
| `js/cizim/cubuk.js` | Sol araç çubuğu, araç kısayolları, seçili çizimin çubuğu |
| `js/cizim/stil.js` | Çizim stilini düzenleme arayüzü, şablonlar |
| `js/cizim/araclar/` | Çizim araçları: `yatay.js`, `polyline.js`, `kutu.js`, `fib.js` (+ ayar penceresi), `avwap.js`, `pozisyon.js` (Long/Short = işlem, işlem kartı, deftere yazma), `hacim-araligi.js` |
| `test/` | Testler: `node test/kos.js` (kurulum gerektirmez; Node ve Edge yeter) |
| `GELISTIRME.md`, `ILERLEME.md` | Yapı ve kurallar; yapılanların ve sıradakilerin kaydı |
| `veri_hazirla.py`, `veri/` | Binance'ten mum verisi (indirme, sıkıştırma, artımlı güncelleme) |
| `vendor/lightweight-charts.js` | TradingView Lightweight Charts 5.2 (Apache 2.0, yerel kopya) |
| `vendor/tailwind.js` | Tailwind CSS 4.3 tarayıcı sürümü (yerel kopya) |
| `vendor/daisyui.css` | DaisyUI 5.7 bileşenleri (yerel kopya) |
