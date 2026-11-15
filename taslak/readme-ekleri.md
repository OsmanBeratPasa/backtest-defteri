# README'ye işlenecek bölümler (geçici dosya; işlendikten sonra silinir)

## Defter

`index.html`. Replay'de kapanan işlemler buraya kendiliğinden yazılır; elle de işlem girilebilir (**Yeni işlem**).

- **Süzgeç (sol):** strateji (Stratejisiz dahil, arşivdekiler ayrı), parite, zaman dilimi, yön, sonuç
  (kazanç = net R > 0; başa baş = brüt R ±0,1 içinde), kapanış nedeni (stop, hedef, elle), tarih aralığı.
  Her değerin yanındaki sayı, onu seçersen kaç işlem kalacağıdır. **Temizle** hepsini kaldırır.
- **Özet şeridi:** net R, işlem sayısı, kazanma oranı, ortalama kazanç / kayıp, beklenti (işlem başına R),
  profit factor, en büyük düşüş, en uzun kayıp serisi. Süzgece göre anında değişir; 30 işlemin altında "az örnek".
- **İşlemler:** başlığa tıkla, sırala. Satıra tıkla ya da `Enter`: sağda ayrıntı (bütün alanlar, not, strateji,
  düzenle, sil). Tablo odaktayken `↑ ↓` gezer, `Boşluk` işaretler, `Shift` ile aralık, `Ctrl+A` görünenlerin
  hepsi; işaretlilere toplu strateji atanır ya da silinir. **CSV indir** süzülmüş işlemleri Excel'e verir.
- **Stratejiler:** yan yana karşılaştırma ve küçük sermaye eğrisi. Satıra tıkla: ad, kart, açıklama, kurallar;
  arşivle, sil (bağlı işlemi olan strateji silinmez, arşivlenir).
- **Çözümleme:** sermaye eğrisi (düşüşler gölgeli, tıklayınca o işlem açılır), R dağılımı, yöne göre, parite ×
  zaman dilimi (tıklamak süzer), haftanın günü, giriş saati (UTC), süreye karşı R.
- Silme gibi geri alınamaz işler panelin içinde ikinci bir düğmeyle onaylanır.

### Yedek
Veri bu tarayıcının deposunda durur. **Dışa aktar** bütün defteri tarihli bir JSON dosyasına indirir; son yedekten
7 gün geçince üstte hatırlatma çıkar. **İçe aktar** önce özet gösterir: **Birleştir** (kimliği defterde olan
işlemler atlanır, adı aynı strateji yeniden eklenmez) ya da **Değiştir** (defter dosyadakiyle değişir).
Depoda okunamayan kayıt varsa sayılır ve bildirilir, silinmez; defter tamamen okunamıyorsa sayfa salt okunur açılır.

## Günlük

`gunluk.html` (ya da üstteki **Günlük**): gerçek ve demo işlemlerinin günlüğü. Backtest defterinden ayrıdır:
backtest geçmiş veride denemedir, günlük gerçek zamanda alınan kararların kaydıdır.

1. **Yedek ve ayarlar**'dan hesap bakiyeni gir (demo, funded, gerçek ayrı). Risk yüzdesi bununla hesaplanır.
2. **Yeni işlem**: giriş zamanı, parite (son kullanılanlar tek tıkla), yön, giriş, ilk stop, hedef. Miktar, risk
   tutarı ve risk yüzdesinden birini yaz, öbürleri hesaplanır. Strateji listesi Defter'dekiyle aynıdır.
   Plan (neden giriyorum, geçersizlik nerede), giriş kalitesi (1–5) ve duygu durumu işlem anında yazılır.
   Çıkışı boş bırakırsan işlem açık kalır. `Ctrl+Enter` kaydeder.
3. Çıkınca işlemde **Kapat**: çıkış fiyatı, maliyet (komisyon, tutar olarak), plana uydum mu, hata etiketleri
   (kendi etiketini ekleyebilirsin) ve ders.
4. **Ekran görüntüsü**: form açıkken `Ctrl+V` panodaki resmi seçili yuvaya (giriş anı / çıkış anı) ekler; ya da
   **Dosya seç**. Küçük resme tıklayınca ana alanda büyür (`←` `→`, `Esc`).
5. **Gün notu**: sağ paneldeki kutuya yaz, yazdıkça kaydedilir. İşlem almadığın gün de bir kayıttır.

Görünümler: **Akış** (gün gün, en yeni üstte; her satırda R cetveli: kırmızı bant stop, yeşil bant hedef, dikey
çizgi sonuç), **Takvim** (her günde net R ve işlem sayısı; sağdaki sütun haftanın toplamı), **Özet** (hafta / ay /
tümü: net R, kazanma oranı, beklenti, ortalama kazanç/kayıp, en uzun kayıp serisi, plana uyum, R cinsinden sermaye
eğrisi, hataların ve duyguların R'ye etkisi, stratejiye göre döküm; hafta görünümünde **Bu haftayı değerlendir**).
Üstteki süzgeç (hesap, strateji, parite, yön, tarih) her görünüme uygulanır.

Hesap: 1R = |giriş − ilk stop|. Net R = brüt R − maliyet ÷ risk tutarı (risk tutarı = miktar × 1R; miktar yoksa
maliyet R'ye çevrilemez). Kazanç: net R > 0. Bir işlem açıldığı güne yazılır; açık işlem istatistiğe girmez.

Yedek: kayıtlar yalnızca bu tarayıcıda (`gunluk.` ile başlayan anahtarlar, resimler IndexedDB'de). **Yedek ve
ayarlar → Yedeği indir** resimler dahil tek bir JSON verir; **İşlemleri CSV olarak indir** Excel için. İçe
aktarırken önce özet gösterilir: **Birleştir** (aynı işlemde son düzenlenen kalır) ya da **Değiştir** (her şey
yedektekiyle değişir, ayrıca onay ister). Son yedekten 7 gün geçince sayfanın üstünde hatırlatma çıkar.

Testler: `node test/kos.js gunluk-hesap gunluk-depo gunluk-sayfa`; görünüm denetimi
`node test/kos.js test/takimlar/gunluk-bakis.js` (görüntüler `test/cikti/gunluk-*.png`).

## GELISTIRME.md'ye eklenecekler

- Tarayıcıdaki anahtarlar: `gunluk.veri`, `gunluk.ayar`, `gunluk.bozuk`, IndexedDB `gunluk.resimler`;
  Defter'in yeni anahtarı `backtest-defter-ayar` ({ sekme, siralama, sonYedek }).
- Defter kaydına isteğe bağlı alanlar: işlemde `neden`, `girisT`, `cikisT`; stratejide `kural`, `arsiv`.
- Dosya listesi: `css/masa.css`, `css/defter.css`, `css/gunluk.css`, `css/tw-replay.css`, `js/defter/`, `js/gunluk/`,
  `test/araclar/`; `app.js` silindi.
- Replay ortak arayüzü: `geri()`, `sonMumuGeriAl()`, `hizKademe()`, `hizAraligi()`, `HIZ_BIR_KAT`;
  `durum.zamanlayici` artık `{ kare, hedef }` ya da `null`.
- "vendor/: Tailwind" satırı artık hiçbir sayfa için geçerli değil (test deneme sayfaları hariç).
