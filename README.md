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

1. Üstten parite ve zaman dilimini (15m, 1h, 4h, 1D) seç. Replay kapalıyken grafik bütün
   veriyi gösterir; uzak bir tarihe tarih kutusu ve **Git** ile gidilir.
2. **Replay**'e bas ve başlamak istediğin mumu grafikte tıkla. O mumun sağı gizlenir.
   Sürüklemek grafiği kaydırır, yalnızca kıpırdamadan tıklamak seçer; `Esc` vazgeçer.
3. `→` (sağ ok) bir mum açar, `Boşluk` oynatır/durdurur. **Başlangıç seç** replay içinde
   geriye başka bir mum seçtirir (ileri gizli olduğu için yalnızca geri). **Bitir** bütün
   veriye döner. Saatler **UTC** (Türkiye saatinin 3 saat gerisi).
4. İstersen sağ panelden strateji seç. Seçmezsen işlem defterde "stratejisiz" durur.
5. Soldan **Long** ya da **Short**'u seç, grafikte **stopu koymak istediğin fiyata** tıkla.
   Giriş son mumun kapanışı, hedef 2R. Başka yere tıklarsan kutu ekranın ~dörtte biri
   boyunda başlar. Hedef ve stop çizgisini tutup sürükle, sağ kenardan genişlet ya da sağ
   paneldeki Stop / Hedef / R:R kutularına yaz. Sonraki mum açılınca seviyeler kilitlenir.
6. İşlem stop ya da hedefe değince kapanır ve deftere yazılır. Aynı mum ikisine de değdiyse
   **stop** sayılır. **Şimdi kapat** son kapanıştan elle kapatır.
7. Açık işlem **silinebilir**: bu iptal demektir, deftere yazılmaz. Seviyeler kilitlendiyse
   önce sorar. Açık işlem varken parite, zaman dilimi ve replay başlangıcı değişmez.

### Çizim araçları

Yatay çizgi, dikdörtgen, Fibonacci, çapalı VWAP. Çizimler zamana bağlı ve parite başına
saklanır; zaman dilimi değişince aynı yerde durur.

- **Seçmek / taşımak:** tıkla; içinden tutup sürükle. Fare üstüne gelince tutamaklar görünür.
- **Boyutlandırmak:** dikdörtgende köşe ya da kenardan (kenarın herhangi bir yerinden) sürükle.
- **Silmek:** seçiliyken üstte çıkan çubuktaki **Sil**, `Delete`, ya da çizime **sağ tık**.
  Sol alttaki çöp o paritedeki bütün çizimleri siler (açık işlem hariç).
- **Fibonacci ayarları:** Fib'e ya da soldaki Fib aracına çift tık, veya çubuktaki
  **Ayarlar**. Seviyeleri aç/kapa, değer (0,618 ya da 0.618) ve rengini değiştir, seviye
  ekle/sil; fiyat, dolgu, sağa uzat, ters çevir. Bütün Fib'lere uygulanır, hatırlanır.
- **Çapalı VWAP:** başlangıç mumuna tıkla. VWAP o mumdan itibaren birikir, sıfırlanmaz.
  Çapayı tutamaktan sağa-sola sürükleyerek taşı.

Gösterge: VWAP, dönemi Gün / Hafta (pazartesi) / Ay, UTC.

### Veriyi güncellemek

Veri `veri/` klasöründe, Binance'in herkese açık geçmişinden. Güncellemek için PowerShell'i
aç, proje klasörüne gir ve betiği çalıştır:

```powershell
cd "$env:USERPROFILE\OneDrive\Desktop\projeler\backtest-defteri"
python veri_hazirla.py
```

Beklenen: 12 satır, her biri mum sayısı, tarih aralığı ve `boşluk: 0`. 15m, 1h ve 4h son
4 yıl (15m parite başına ~8 MB), 1D tüm geçmiş. 15m ve 1h'de `boşluk: 1` görmek normal:
24.03.2023 12:30–14:00 UTC arasında Binance spot işlemleri durdurmuştu, o sürede mum yok. İndirme 20–30 dakika sürebilir. Süre
betikteki `GUN_ICI_GUN` sayısıyla değişir.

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

| Dosya | İşi |
| --- | --- |
| `index.html`, `app.js` | Defter sayfası |
| `replay.html`, `replay.js` | Replay: grafik, Replay tuşu ve başlangıç seçimi, mum ilerletme, VWAP |
| `cizim.js` | Çizim araçları (yatay çizgi, dikdörtgen, Fibonacci + ayar penceresi, çapalı VWAP), silme |
| `pozisyon.js` | Long/Short pozisyon kutusu = işlem, deftere yazma |
| `ortak.js` | İki sayfanın ortak kodu: depo, R ve maliyet hesabı |
| `veri_hazirla.py`, `veri/` | Binance'ten mum verisi |
| `vendor/lightweight-charts.js` | TradingView Lightweight Charts 5.2 (Apache 2.0, yerel kopya) |
| `vendor/tailwind.js` | Tailwind CSS 4.3 tarayıcı sürümü (yerel kopya) |
| `vendor/daisyui.css` | DaisyUI 5.7 bileşenleri (yerel kopya) |
