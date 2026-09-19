# Backtest Defteri

TradingView Bar Replay'de elle yapılan backtest işlemlerini strateji ve parite bazında
kaydeden, R'yi ve maliyeti kendisi hesaplayan küçük, çevrimdışı bir web uygulaması.

Plan ve gerekçeler: HeyyoOS vault'unda `🏰 300-Projects/backtest-defteri/Plan.md`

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
| `index.html` | Sayfa: form, tablolar, grafik |
| `app.js` | Veri, R hesabı, istatistik, grafik, yedekleme |
| `vendor/tailwind.js` | Tailwind CSS 4.3 tarayıcı sürümü (yerel kopya) |
| `vendor/daisyui.css` | DaisyUI 5.7 bileşenleri (yerel kopya) |
