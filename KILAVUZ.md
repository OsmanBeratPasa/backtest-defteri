# Backtest Defteri: Ayrıntılı Kılavuz

Elle yapılan backtest işlemlerini strateji ve parite bazında kaydeden, R'yi ve maliyeti
kendisi hesaplayan küçük, çevrimdışı bir web uygulaması. Üç sayfası var (üstteki gezinme çubuğu
üçünde aynı):

- **Defter** (`index.html`): işlemler, süzgeç, istatistik, stratejiler, çözümleme, yedek.
- **Replay** (`replay.html`): TradingView Bar Replay'in yerini tutan ekran. Geçmiş bir
  tarihten mum mum ilerlenir, çizim yapılır, Long/Short pozisyon kutusuyla işlem açılır;
  işlem stop ya da hedefe değince kapanır ve deftere kendiliğinden yazılır.
- **Günlük** (`gunluk.html`): gerçek ve demo işlemlerin günlüğü.

Üç sayfa aynı tasarım dilini ("Masa", `css/masa.css`) kullanır: koyu tema asıl, açık tema da tam; sayfa
bilgisayarın temasını izler; hiçbir panel içeriğin ya da grafiğin üstüne binmez.

> **Yatırım tavsiyesi değildir.** Bu proje kişisel backtest ve eğitim aracıdır. Gösterilen sonuçlar geçmiş
> veriye dayanır, gelecekteki sonucu garanti etmez; gerçek parayla işlem kararları kullanıcının sorumluluğundadır.

Yapı ve kurallar `GELISTIRME.md`'de, turların kaydı `ILERLEME.md`'de.

## Açmak

`index.html` dosyasına çift tıkla. Chrome ya da Edge'de açılır. Kurulum ve internet
gerekmez; grafik kütüphanesi `vendor/` klasöründe yerel olarak duruyor.

Hep **aynı tarayıcıyla** aç. Veriler o tarayıcının kendi deposunda tutulur; Chrome'da
girdiğin işlemleri Edge'de göremezsin.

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

## Replay

`replay.html` (ya da üstteki **Replay**). Görünüş "Masa" tasarımı: koyu tema asıl, açık tema da tam; sayfa bilgisayarın
temasını izler. Paneller grafikle aynı koyu zeminde, aralarında ince bir boşluk var; vurgu rengi mavi (Tur 45). Kural:
**hiçbir şey mumların üstüne binmez**. Her parçanın sabit bir yeri var:

- **Üst çubuk**, soldan sağa: sayfalar arası gezinme (**Defter · Replay · Günlük**, üç sayfada aynı), parite, zaman
  dilimi (3m, 5m, 15m, 30m, 1h, 90m, 2h, 4h, 6h, 12h, 1D, 1W), **Göstergeler**, **Tarihe git**, **Replay**. Sağda **?** (kısa kullanım kılavuzu ve kısayol
  listesi) ve sağ sütunu açıp kapatan düğme.
- **Sol araç sütunu**: araç kategorileri (İmleçler, Çizgi araçları, Fibonacci, Desenler, Ölçüm ve hacim, Şekiller,
  Notlar), Long/Short, çizim modunda kal, gizle, kilitle; en altta çöp. Bir düğmenin üstüne gelince adı ve kısayol tuşu
  hemen görünür. İşlem varken Long/Short soluk durur (tıklanınca nedeni söylenir). Kategoriler aşağıda "Çizim araçları"nda.
- **İkinci satır** (grafiğin hemen üstünde, hep açık): farenin altındaki mumun açılış, yüksek, düşük, kapanış fiyatı,
  önceki kapanışa göre değişimi ve hacmi; fare grafikte değilken son açık mum. Bir çizim seçilince aynı satırda o
  çizimin ayarları çıkar (renk, dolgu, kalınlık, çizgi tipi, şablon, sil, seçimi bırak).
- **Sağ sütun**: **Emir** (Long/Short, strateji, giriş/stop/hedef/R:R, 1R, planlanan, maliyet, net, not, **Şimdi kapat**),
  **Oturum** (bu replay oturumunun net R'si, işlem sayısı, kazanma oranı, listesi), **Olaylar** (emir doldu,
  işlem kapandı, emir iptal, uyarılar; en yenisi üstte). Sütun daraltılır; tercih hatırlanır, tercih yoksa 1000
  pikselden dar ekranda kapalı başlar. Kapalıyken açık işlem ya da emir alt şeritte kısa özet olarak görünür.
  Fibonacci ve hacim profili ayarları da burada, sütunun yerinde panel olarak açılır.
- **Alt şerit** (boydan boya): **Başlangıç seç**, bir mum geri, oynat/durdur, sonraki mum, hız (0,5×–8×; 1× = mum başına
  0,4 sn), replay saati (UTC), verinin neresinde olduğunu gösteren çubuk (vurgulu kısım bu oturum), **Bitir**. Kısa
  mesajlar (uyarı, ipucu) birkaç saniye çubuğun yerinde tek satır görünür. Replay kapalıyken oynatma düğmeleri pasif,
  **Başlangıç seç** öne çıkar.
- Grafiğin sağ alt köşesindeki **UTC**: bütün saatler UTC'dir (Türkiye saatinin 3 saat gerisi). Fiyatlar eksen dahil
  Türkçe biçimde (46.615,99).

1. Üstten parite ve zaman dilimini seç. Replay kapalıyken grafik bütün veriyi gösterir; uzak bir tarihe **Tarihe git**
   ile gidilir: tarihi seç, **Git** (ya da `Enter`).
2. **Replay**'e (ya da `R`'ye, ya da şeritteki **Başlangıç seç**'e) bas ve başlamak istediğin mumu grafikte tıkla. O
   mumun sağı gizlenir. Sürüklemek grafiği kaydırır, yalnızca kıpırdamadan tıklamak seçer; `Esc` vazgeçer.
3. `→` ya da şeritteki sonraki mum bir mum açar; `←` ya da bir mum geri son açılan mumu geri alır (açık işlem ya da
   bekleyen emir varken alınmaz: dolum, stop ve hedef geriye sarılamaz; oturum değişmez). `Boşluk` ya da oynat düğmesi
   oynatır/durdurur; hız kaydırıcısı ya da `+` / `−` hızı değiştirir. Sekme arkadayken oynatma bekler, dönünce sürer.
   **Bitir** bütün veriye döner; replay'den yalnızca bu düğmeyle çıkılır.
4. Emir bölümündeki seçiciden strateji seç (isteğe bağlı; seçmezsen işlem defterde "stratejisiz" durur). Arşivlenmiş
   stratejiler listede yoktur.
5. Emir bölümünden ya da soldan **Long** ya da **Short**'u seç, grafikte **stopu koymak istediğin fiyata** tıkla. Kutu
   son mumun kapanışına yerleşir, hedef 2R'de başlar. Girişe dokunmazsan işlem sonraki mumda o fiyattan açılır.
6. İşlem stop ya da hedefe değince kapanır ve deftere yazılır (kapanış nedeni, giriş ve çıkış zamanıyla); sonuç
   Olaylar'da ve Oturum'da görünür. **Şimdi kapat** son kapanıştan elle kapatır.
7. Açık işlem ve bekleyen emir **silinebilir**: bu iptal demektir, deftere yazılmaz. İşlem açıldıysa önce sorar. Açık
   işlem ya da bekleyen emir varken parite ve replay başlangıcı değişmez; aynı anda tek işlem olur. **Zaman dilimi değişir**:
   işlem ve replay anı yerinde kalır, büyük dilimde o ana kadar oluşmuş yarım mum görünür, girişten önceki fiyatlar stop
   ya da hedef yazdırmaz. O tarihte verisi olmayan dilime geçilmez.
8. **Oturum**: replay oturumu başlangıç mumunu seçtiğin anda başlar; yeni bir başlangıç seçince ya da **Bitir**'e
   basınca sıfırlanır. Zaman dilimini değiştirmek ya da sayfayı yenilemek oturumu bitirmez. Net R defterdekiyle aynı
   hesap (maliyet düşülmüş); kazanç = net R'si sıfırdan büyük işlem. Açık işlem kapanana kadar sayılmaz.
9. Defter deposu okunamıyorsa (bozuk kayıt) replay üstüne **yazmaz**: kapanan işlem bu sayfada bekler, Olaylar'da
   bir hata ve **Yeniden dene** çıkar. Sayfayı kapatmadan Defter'i aç, yedekten onar; onarılınca bekleyen işlem
   kendiliğinden (ya da düğmeyle) yazılır.

**Yerleşim (Tur 16).** Üst araçlardaki Yerleşim düğmesi: Tek, İkili (sağda bir yan bölme), Üçlü (sağda iki). Yan
bölmeler izleyicidir: kendi zaman dilimi (15m … 1W), mum ve hacim; parite ana grafiği izler ve hepsi aynı replay
saatinde ilerler. Büyük dilimin oluşmakta olan mumu o ana kadar kapanmış küçük dilim mumlarından kurulur, böylece hiçbir
bölmede gelecek görünmez. Artı imleci bölmeler arasında eşzamanlı, kör seansta bölmelerde de tarih gizli. Canlı modda
küçük dilimli bölme kendi Binance akışını açar. Çizimler, göstergeler ve işlemler yalnız ana grafikte.

**Canlı mod.** Replay kapalıyken grafik canlıdır: açılışta dosyadaki son mumdan bu ana kadarki eksik mumlar Binance'ten
(tarayıcıdan, anahtarsız) eklenir, sonra mumlar canlı akışla gelir; son mum fiyat değiştikçe güncellenir, kapanınca yenisi
başlar. Geri kaydırmadıysan grafik sağa yaslı kalır. Üst çubuktaki rozet durumu söyler: **Canlı** (bağlı), **Bağlanıyor**,
**Bağlantı yok** (grafik dosyadaki veriyle çalışır; Olaylar'da bir kez uyarı çıkar, bağlantı gelince eksikler eklenir),
**Replay** (replay açıkken akış sürer ama yeni mumlar gizli kalır; **Bitir**'den sonra görünür). Canlı mumlar yalnız o
sayfa açıkken bellekte durur; kalıcı veri için `veri_hazirla.py` yine çalıştırılır.

### Long / Short ve bekleyen emir

**Canlıda Long/Short (Tur 23).** Replay kapalıyken (canlı grafik) de kutu açılır: işlem kurgulamak için. Kutu
şimdiki fiyata yerleşir; giriş, stop, hedef replay'deki gibi sürüklenir, R ve maliyet görünür. Emir ve stop/hedef
**kapanan mumlarla** izlenir (emri verdiğin mumun kalanına bakılmaz; oluşmakta olan mum, kapanınca sayılır). Kapanınca
Olaylar'a "Canlı işlem kapandı" yazılır ama **deftere ve replay oturumuna yazılmaz**: backtest istatistiklerine karışmaz.
Açık kutu varken parite, zaman dilimi ve replay değiştirilemez.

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
  çizgisinin üstündeki etiketten tutunca üçü birlikte taşınır. Sağ kenar kutuyu genişletir. Sağ sütundaki
  **Emir** bölümünün Giriş / Stop / Hedef / R:R kutularına sayı da yazılır (virgül de nokta da olur). Emir
  dolmadan bölüm "hedefte net"i, dolunca "anlık net"i gösterir.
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
| `T` | Trend çizgisi |
| `Y` | Yatay çizgi |
| `J` | Yatay ışın |
| `V` | Dikey çizgi |
| `C` | Artı çizgi (yatay + dikey) |
| `K` | Dikdörtgen (kutu) |
| `P` | Polyline |
| `F` | Fibonacci düzeltme |
| `A` | Çapalı VWAP |
| `H` | Hacim profili (sabit aralık) |
| `U` | Market profile (sabit aralık) |
| `M` | Ölçüm |
| `X` | Metin |
| `B` | Fırça |
| `L` | Long pozisyon |
| `S` | Short pozisyon |
| `Ctrl+Z` / `Ctrl+Y` | Çizimde geri al / ileri al (taşıma, silme, ekleme, stil; Long/Short hariç) |
| `Esc` | İmlece dön / vazgeç (açık menüyü kapatır, yarım çizimi atar) |
| `R` | Replay: başlangıç seç (seçim sürüyorsa bırakır) |
| `→` | Sonraki mum |
| `←` | Bir mum geri (açık işlem ya da bekleyen emir yokken) |
| `Boşluk` | Oynat / durdur |
| `+`, `−` | Oynatma hızı bir kademe (0,5× 1× 2× 4× 8×) |
| `Enter` | Polyline'ı bitir |
| `Backspace`, `Ctrl+Z` | Polyline çizerken son köşeyi geri al |
| `Delete`, `Backspace` | Seçili çizimi sil (açık işlemde: iptal); fare bir polyline köşesinin üstündeyse o köşeyi sil |

Aynı liste sayfada **?** düğmesinin altında da durur; araçların satırları araç kaydından üretilir.

### Çizim araçları

Çizimler zamana ve fiyata bağlıdır, parite başına saklanır; zaman dilimi değişince aynı yerde durur
(15m'de çizilen kutu 4h'te de aynı zaman aralığını gösterir).

**Araç sütunu (Tur 45).** Araçlar kategorilere toplanır; her kategori sütunda tek düğmedir ve o kategoride **en son
seçtiğin aracı** gösterir (sayfa yenilense de hatırlanır). Düğmeye basmak o aracı seçer. Düğmenin sağındaki ince ok
(fare üstüne gelince belirir) kategorinin **menüsünü** açar: bölüm başlıklı liste, her satırda simge, ad ve kısayol.
Menüde `↑` `↓` gezer, `Enter` seçer, `Esc` ya da dışarı tık kapatır. Uzun açıklaması olan aracın ipucu menünün sağında çıkar.

| Kategori | Araçlar |
| --- | --- |
| İmleçler | İmleç, Silgi |
| Çizgi araçları | Çizgiler: trend çizgisi, ışın, bilgi çizgisi, uzatılmış çizgi, trend açısı, yatay çizgi, yatay ışın, dikey çizgi, artı çizgi · Kanallar: paralel kanal, regresyon trendi |
| Fibonacci | Fibonacci düzeltme, trend tabanlı uzatma, Fibonacci zaman bölgeleri |
| Desenler | Grafik desenleri: XABCD, ABCD, baş ve omuzlar, üçgen deseni · Elliott dalgaları: itki (12345), düzeltme (ABC) |
| Ölçüm ve hacim | Ölçüm: ölçüm, fiyat aralığı, tarih aralığı · Hacim: çapalı VWAP, hacim profili, market profile |
| Şekiller | Şekiller: dikdörtgen, elips, üçgen, polyline · Fırçalar: fırça, vurgulayıcı · Oklar: ok fırçası, ok, yukarı ok, aşağı ok |
| Notlar | Metin, fiyat etiketi, bayrak |

- **Silgi:** İmleçler menüsünden seç; tıkladığın çizim silinir, silgi seçili kalır (art arda silersin). Basıp
  sürüklemek grafiği kaydırır, bir şey silmez. Kilitli çizimi silmez. `Esc` imlece döner.
- **Çizim modunda kal:** sütundaki kilitli kalem düğmesi. Açıkken bir çizim bitince araç seçili kalır, aynı araçla
  hemen yenisini çizersin (üç yatay çizgi için üç tık). Long/Short yine imlece döner. Açık/kapalı hatırlanır.
- **Dikey çizgi (`V`), artı çizgi (`C`):** tek tık. Dikey çizgi tıkladığın mumun zamanında boydan boya uzanır,
  tarih ve saati zaman ekseninde yazar; sürükleyince yalnız zamanı değişir. Artı çizgi aynı noktada yatay ve dikey
  iki çizgidir: fiyatı fiyat ekseninde, zamanı zaman ekseninde.
- **Bilgi çizgisi, trend açısı:** iki nokta. Bilgi çizgisinin ucunda küçük bir kutu: fiyat farkı ve yüzdesi, mum
  sayısı ve süre, açı. Trend açısı eğimi derece olarak yazar (açı ekrandaki eğimdir, yakınlaştırınca değişir).
- **Regresyon trendi:** bir zaman aralığı seç (iki tık ya da sürükle-bırak). Aradaki mumların kapanışlarından en
  uygun doğru (kesik orta çizgi) ve iki yanında ±2 standart sapma bandı çizilir. Noktaların fiyatı önemli değil,
  yalnız zamanları. Replay'de yalnız açılmış mumlar hesaba girer; aralık geleceğe uzanıyorsa bant replay saatinde biter
  ve mum açıldıkça uzar.
- **Fibonacci zaman bölgeleri:** iki tık: ilk nokta 0, ikinci 1. Aradaki mum sayısı birimdir; dikey çizgiler 0, 1, 2,
  3, 5, 8, 13, 21 … birimde durur, altlarında numarası yazar. Çizgiler gelecekte de görünür (yalnız zamandır, veri okumaz).
- **Desenler (XABCD, ABCD, baş ve omuzlar, üçgen deseni, Elliott):** köşe köşe tıkla; köşe sayısı dolunca
  kendiliğinden biter (XABCD 5, ABCD 4, baş ve omuzlar 7, üçgen 4, Elliott itki 6, düzeltme 4). Köşeler harf ya da
  numarayla etiketlenir; XABCD ve ABCD'de oranlar (ör. AB/XA 0,618) kesik çizgilerin üstünde yazar. Baş ve omuzlarda
  boyun çizgisi iki boyun noktasından geçer; üçgen deseninde kenarlar kesiştiği tepeye kadar uzar. Her köşe kendi
  tutamağından, bütün desen gövdesinden taşınır.
- **Fiyat aralığı, tarih aralığı:** ölçümün iki yarısı. Fiyat aralığı iki fiyat arasındaki farkı ve yüzdeyi, tarih
  aralığı iki zaman arasındaki mum sayısını ve süreyi gösterir.
- **Elips, üçgen:** elips iki köşeyle (kutu gibi), üçgen üç tıkla çizilir. Stilleri dikdörtgeninki gibi.
- **Oklar:** ok iki noktalıdır (ucu ikinci noktada). Yukarı ve aşağı ok tek tıkla konan al/sat işaretidir; çubuktaki
  metin düğmesiyle (ya da çift tıkla) yanına kısa bir yazı eklenir.
- **Fiyat etiketi, bayrak:** tek tık. Fiyat etiketi o noktanın fiyatını yazar (taşıyınca fiyat da değişir); bayrak
  bir mumu ya da olayı işaretler.

- **Yatay ışın (`J`):** tıkladığın mumdan başlayıp sağa uzanan yatay çizgi. Başlangıç noktasını tutamaktan
  sürükleyerek taşırsın; fiyatı eksende yazar.
- **Grafiği özelleştirmek:** grafiğin boş bir yerine **sağ tık** "Grafik ayarları"nı açar: arka plan rengi, ızgara
  rengi ya da ızgarayı gizleme, yükselen ve düşen mum rengi. Anında uygulanır ve hatırlanır; açık ve koyu tema için
  ayrı saklanır. **Varsayılana dön** eski renklere döndürür. (Bir çizimin üstüne sağ tık eskisi gibi o çizimi siler.)
- **Sekmeler (backtest için):** ikinci satırın sağ ucunda. **Ana** güncel çizimlerindir; **+** aynı grafiği boş
  bir çizim listesiyle yeni sekmede açar ("Backtest 1"). Her sekmenin çizimleri ayrıdır ve sekme kapatılana kadar
  kalır; bir sekmede "hepsini sil" öbürlerine dokunmaz. Çift tık adını değiştirir, **×** ya da orta tık kapatır
  (içindeki çizimler silinir, onay sorulur). Sekmeler parite başınadır. Açık işlem ya da bekleyen emir varken sekme
  değiştirilmez: önce kapat.
  **Her sekme kendi modunu tutar** (Tur 33): canlı mı replay mi, replay'in kaldığı yer, zaman dilimi ve oturum özeti
  (R, işlem, kazanma). Örnek: Ana canlıda 1h, "Backtest 1" 2025'te 4h replay; sekme değişince grafik o sekmenin
  hâline geçer, öbürü olduğu yerde bekler. Yeni açılan sekme o anki hâli devralır.
- **Seçmek / taşımak:** tıkla; içinden tutup sürükle. Fare üstüne gelince tutamaklar görünür.
- **Boyutlandırmak:** dikdörtgende köşe ya da kenardan (kenarın herhangi bir yerinden) sürükle.
- **Silmek:** ikinci satırdaki çöp, `Delete`, çizime **sağ tık** ya da **Silgi**. Sol alttaki çöp o paritedeki
  bütün çizimleri siler (açık işlem hariç).
- **Çizim ayarları:** bir çizim seçilince grafiğin üstündeki ikinci satırda çıkar (✕ ya da `Esc` seçimi bırakır). Renk, dolgu rengi ve
  opaklığı (saydamlığın tersi), kalınlık, çizgi tipi (düz, kesik, noktalı) buradan değişir;
  değişiklik anında uygulanır ve hatırlanır. Dikdörtgende ayrıca yedi **hazır renk**, kısa bir
  **metin** etiketi (çift tık da açar), **sağa uzat** (destek/direnç bölgesi) ve **orta çizgi** var. Orta çizgi
  kutunun %50 seviyesini kesik çizgiyle gösterir, sağ ucunda "%50" ile fiyatı yazar ve fiyat ekseninde etiketler;
  **Varsayılan yap** dersen yeni kutular orta çizgiyle başlar. Metnin yanındaki üç **hiza** düğmesi
  etiketi kutunun üstünde sola, ortaya ya da sağa koyar; kutu ekranın solundan taşsa da etiket
  ekranın içinde kalır. Hizayı da **Varsayılan yap** ile yeni kutulara geçirebilirsin.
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
- **Trend tabanlı Fibonacci uzatması:** üç tık: hareketin başı (A), sonu (B), geri çekilmenin
  bittiği yer (C). Üçüncü tıkta biter. Seviyeler C'den başlar: 1 "AB kadar bir hareket daha",
  1,618 onun 1,618 katı. Hedef bakmak için. Noktaları tutamaktan taşı; ayar penceresi Fibonacci'yle
  aynı (çift tık), yalnız Ters çevir yok. İki noktadayken Enter, sağ tık ya da Esc çizimi atar.
- **Çapalı VWAP:** başlangıç mumuna tıkla. VWAP o mumdan itibaren birikir, sıfırlanmaz.
  Çapayı tutamaktan sağa-sola sürükleyerek taşı.
- **Hacim profili (sabit aralık, `H`):** iki mum seç (iki tık ya da sürükle-bırak). Aradaki
  mumların hacminin fiyatlara dağılımı aralığın içine yatay çubuklarla çizilir. Uçlardan
  sürükleyerek aralığı değiştir, içinden tutup taşı. Çift tık ya da dişli: satır sayısı, değer
  alanı yüzdesi, çubuk genişliği, alış/satış ayrımı, çizgileri sağa uzatma, etiketler.
  Replay'de aralığın ucu gelecekteyse profil replay saatinde kesilir ve mum açıldıkça büyür.
- **Market profile (sabit aralık, `U`):** hacim profilinin TPO eşi. İki mum seç; aradaki süre
  periyotlara (30m / 1h / 4h) bölünür, fiyatın her periyotta değdiği satıra bir kutu (ya da harf)
  konur. POC, VAH/VAL, ilk saatin aralığı (IB), açılış/kapanış çentikleri. Çift tık ya da dişli:
  periyot, satır sayısı, değer alanı, Blok/Harf görünümü, IB, çizgileri sağa uzatma, etiketler.
  Replay'de aralığın ucu gelecekteyse profil replay saatinde kesilir, mum açıldıkça büyür.

### Göstergeler

Üst çubuktaki **Göstergeler** menüsünden açılıp kapanır; ayarlar hatırlanır. Renkler iki temada da okunur.

- **Hacim Profili (görünen aralık):** ekranda görünen mumlarda hacmin hangi fiyatlarda
  döndüğünü grafiğin sağında yatay çubuklarla gösterir. **POC**: hacmin en çok döndüğü fiyat
  (kehribar düz çizgi). **VAH** ve **VAL**: hacmin çoğunu (varsayılan %70) taşıyan "değer
  alanının" üst ve alt sınırı (kesikli çizgiler). Ayarlar: satır sayısı, değer alanı, genişlik,
  alış/satış ayrımı. Kaydırınca ve replay'de yeni mum açılınca yeniden hesaplanır; açılmamış
  mumlar hesaba girmez. Hesap yaklaşıktır: her mumun hacmi düşük–yüksek aralığına eşit dağıtılır,
  doğruluk için mümkünse 15 dakikalık mumlar kullanılır. Varsayılan olarak kapalıdır.

- **Market Profile (TPO):** hacme değil zamana bakar. Ekrandaki her oturum (UTC gün ya da
  pazartesi başlayan hafta) eşit periyotlara (30 dk / 1 sa / 4 sa) bölünür; her periyot bir harftir
  (A, B, C…). Fiyatın o periyotta değdiği her satıra bir kutu (ya da harf) konur, profil oturumun
  başından sağa uzanır. **POC**: fiyatın en çok periyot kaldığı seviye (kehribar). **VAH / VAL**:
  periyotların %70'inin alanı (kesikli). Sol kenardaki dikey çubuk **IB**: oturumun ilk saatinin
  aralığı; soldaki çentik açılış, sağdaki son kapanış. Ekranın en sağındaki oturumun POC / VAH /
  VAL'i fiyat ekseninde "TPO" etiketiyle. Ayarlar: oturum, periyot, satır (önceki oturumun aralığı
  yaklaşık bu kadar satıra bölünür, oturum sürerken satırlar oynamaz), değer alanı, görünüm (Blok /
  Harf; harfler yakınlaşınca okunur), IB. Replay'de açılmamış mumlar hesaba girmez. Ekranda 40'tan
  çok oturum varsa çizilmez (yakınlaştır ya da haftalık seç). Varsayılan olarak kapalıdır.

- **VWAP:** dönem başından itibaren biriken hacim ağırlıklı ortalama fiyat. Dönemi Gün /
  Hafta (pazartesi) / Ay, grafiğin saatinde (kripto UTC, forex NY+7: gün NY 17:00'de başlar); her dönemin başında sıfırlanır.
- **ICT Killzone'ları (KZ):** New York saatiyle Asya 20:00–00:00, Londra 02:00–05:00, New York 07:00–10:00, Londra
  kapanış 10:00–12:00 (varsayılan kapalı). Her biri ayrı açılır; grafikte killzone'un en yüksek ile en düşük fiyatı
  arasında soluk kutu, adı üstünde. **Pivotlar** açıksa kutunun yüksek ve düşüğü sağa uzar, fiyat o seviyeye ilk
  değdiğinde (likidite alındı) biter; değmediyse grafiğin sağ kenarına kadar sürer. Pivot yalnız her killzone'un en son
  seansında çizilir; geçmiş günlerin kutusu kalır, çizgisi gelmez. Yaz saati hesaba katılır: kriptoda (UTC) Londra
  yazın 06:00, kışın 07:00 UTC'de başlar; forexte (NY+7) hep 09:00. Yalnız 1h ve altında çizilir; replay'de
  açılmamış mumlara uzanmaz. Varsayılan olarak kapalıdır.

- **Quarterly Theory (QT):** zamanı dörtlü döngülere böler (Q1–Q4), saatler New York saati. Döngüler: 90 dk seans
  (6 saatlik seans = 4 × 90 dk), Gün (18:00 → 18:00; Q1 Asya 18–00, Q2 Londra 00–06, Q3 NY AM 06–12, Q4 NY PM 12–18),
  Hafta (Pzt–Prş, Cuma dışarıda), Ay (1.–4. hafta), Yıl (Oca–Mar … Eki–Ara). **Bantlar:** seçilen döngünün çeyrekleri
  ince kesik dikey ayraçla ayrılır (Q2'ninki daha belirgin: True Open anı), altta adı; Otomatik dilime göre
  seçer (2h'e kadar Gün, 4h–6h Hafta, 12h–1D Ay, 1W Yıl) ya da Kapalı. **True Open çizgileri** (döngünün Q2 açılış
  fiyatı; üstü premium, altı discount; yalnız sürmekte olan döngünün çizgisi, adı ve fiyatı fiyat ekseninde: o günün TDO'su
  00:00'da belirir, gün 18:00'de bitince kalkar): TSO (19:30 · 01:30 · 07:30 · 13:30), TDO (00:00), TWO (Salı
  açılışı = Pzt 18:00), TMO (ayın 2. Pazartesisi), TYO (Nisan'ın ilk Pazartesisi); varsayılan TDO + TWO. İsteğe bağlı
  Q1 yüksek / düşük (Q2–Q4 boyunca kesik çizgi). Bir döngü, çeyreği en az iki mum tutan dilimde çizilir (TSO 15m/30m,
  TDO 2h'e kadar, TWO 12h'e kadar, TMO 1D'ye kadar). Grafiğin mumu Q2 anında açılmıyorsa (kriptoda 4h'te NY 18:00
  gibi) fiyat 15m verisinden alınır. Replay'de açılmamış mumlara uzanmaz. Varsayılan olarak kapalıdır.
- **Rolling VWAP (RVWAP, lila):** sıfırlanmaz; her mumda geriye doğru sabit bir zaman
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

**3m ve 5m (Tur 47)** yalnız **son 2 yılı** tutar (bütün geçmiş BTC 3m'de ~34 MB olurdu; Cloudflare dosya başına
25 MiB'tan büyüğünü almaz). Pencere her güncellemede kayar. Replay 2 yıldan eski bir tarihteyken 3m/5m'ye geçilirse
replay verinin başından 300 mum sonrasına alınır ve bunu söyleyen bir uyarı çıkar. İndirmek ya da güncellemek:
`python veri_hazirla.py 3m 5m`. Forex/altın/endekste parite başına `python veri_histdata.py EURUSD --kisa`
(GBPUSD, XAUUSD, NAS100, DXY de olur; 1h/4h/1D/15m dosyalarına dokunmaz). Eski dönem HistData'dan gelir ve hacimsizdir;
önbellekteki Dukascopy günleri hacimlidir. Dukascopy'nin yeni günlerini indirmek için önce
`python veri_paralel.py EURUSD XAUUSD NAS100 GBPUSD DXY --kisa`, sonra yine `veri_histdata.py … --kisa`.

Betik dosya varsa yalnızca son mumdan sonrasını indirir; güncelleme ~20 saniye sürer.
Her şeyi baştan indirmek için `python veri_hazirla.py --sifirdan` (~15 dakika). Tek parite
ya da zaman dilimi: `python veri_hazirla.py BTCUSDT 15m`. 30m, 90m, 2h, 6h, 12h ve 1W için dosya yoktur:
sayfa onları 15m, 1h, 4h ve 1D dosyalarından birleştirir (haftalık mum Pazartesi 00:00 UTC'de açılır, Binance'teki gibi;
90m günün başından, kriptoda 00:00 UTC, forex'te NY 17:00, günde 16 mum). Canlı modda Binance o dilimi doğrudan verir;
90m Binance'te olmadığı için canlıda da 15m akışından birleştirilir.

**Altın (XAUUSD), GBPUSD, NASDAQ (NAS100), Tur 39:** EURUSD/DXY'nin yolundan, Dukascopy'den. Üçünü aynı anda indirmek
için `python veri_paralel.py` (her parite ayrı süreç; Dukascopy bekletirse 10 dk bekleyip kaldığı yerden devam eder,
ilerleme `.onbellek/log/<PARITE>.log`). Tek tek: `python veri_forex.py XAUUSD`. Dukascopy yavaş verdiği için ilk
indirme uzun sürer (önce 1h/4h/1D yazılır, sonra 15m). NAS100, Dukascopy'nin Nasdaq 100 CFD'si (`USATECHIDXUSD`);
vadeli NQ ile aynı seviyede gezer ama birebir aynı fiyat değildir. Fiyat XAUUSD ve NAS100'de 2, GBPUSD'de 5 basamak;
risk panelinde lot GBPUSD'de 100.000 birim, altında 100 ons, NAS100'de yok.

**DXY (ABD dolar endeksi, Tur 35):** EURUSD'nin yolundan: `python veri_forex.py DXY` Dukascopy'nin DOLLARIDXUSD
verisini indirir (veri, kaynağın başladığı tarihten). Fiyat 3 basamak, saatler NY+7, canlı/footprint/likidasyon yok;
risk panelinde miktar birim olarak, lot yazılmaz. Dukascopy'nin DXY'si bir CFD'dir: ICE'nin vadeli DXY'siyle aynı
seviyede gezer ama birebir aynı fiyat değildir.

**EURUSD (forex):** Binance'te yok; `python veri_forex.py` Dukascopy'nin (İsviçre bankası) ücretsiz geçmişinden
1h/4h/1D için son 10 yılı (aylık saatlik dosyalardan ~120 istek), 15m (ve ondan türeyen 30m/90m) için son 2 yılı
(dakikalık günlerden ~620 istek) indirir (Dukascopy
hızlı isteğe IP'yi bir süre beklettiği için tek akış ve yavaş; yarıda kalırsa yeniden çalıştırınca devam eder, ham
dosyalar `.onbellek/` altında). Fiyat BID, 5 basamak; risk panelinde miktar EUR ve lot (100.000). Saatler **NY+7**
(New York + 7, "seans saati"): New York 17:00 kapanışı 00:00 olur, böylece günlük mum TradingView'deki gibi NY
17:00'de kapanır, Pazar mumu olmaz, 4h mumları NY 17-21-01-05-09-13'te açılır (MT4 brokerlarının GMT+2/+3 saati).
Grafikte saat adı "NY+7" yazar; replay açıkken kripto ile EURUSD arasında geçince replay saati aynı gerçek ana
çevrilir. Canlı mod, footprint, likidasyon ve CVD EURUSD'de yok (rozet "Geçmiş veri").

Beklenen çıktı her dosya için mum sayısı, tarih aralığı ve boşluk sayısı. Boşluk görmek
normal: Binance 2017–2023 arasında bakım ve işlem durdurmaları yaptı (ör. 24.03.2023
12:30–14:00 UTC), o sürelerde mum yok. BTC ve ETH 15m'de 33, SOL 15m'de 10 civarı.

Dosyalar sıkıştırılmış biçimde (`veri.js` çözer): bütün geçmiş 12 dosyada ~17 MB, 15m
dosyası tarayıcıda ~30 ms'de açılır.

## Hesap

- 1R = |giriş − stop|
- Brüt R = (çıkış − giriş) ÷ 1R, short'ta işaret ters
- Maliyet R = MALIYET × giriş (şu an 0: net R = brüt R, stop = −1R) ÷ 1R (gidiş-dönüş toplam; `ortak.js` başındaki `MALIYET` sabiti)
- Net R = brüt − maliyet. Kazanma oranı net R'ye göre sayılır: net sıfır olan işlem kazanç değildir.
- 30 işlemin altında "örneklem küçük" uyarısı çıkar.

## Yedeklemek

Defter'in ve Günlük'ün kendi yedekleri var (yukarıda "Yedek"). Haftada bir indirip dosyayı OneDrive'da bir klasöre
koymak yeterli. Tarayıcının "geçmişi / site verilerini temizle" komutu bu uygulamanın verisini de siler; yedek bu
yüzden var.

## Testleri çalıştırmak

Kurulum gerekmez; Node (22 ve üstü) ve Edge ya da Chrome yeter. Proje klasöründe:

```powershell
node test/kos.js              # bütün takımlar (birkaç dakika)
node test/kos.js pozisyon fib # yalnızca adı geçen takımlar
```

Koşucu sayfayı penceresiz bir tarayıcıda açar, fareyi ve klavyeyi gerçek kullanıcı gibi kullanır.
Sonda `Toplam: … takım, … kontrol, 0 hata` yazmalı. Takımlar `test/takimlar/` altında; hız ölçümü
ve ekran görüntüsü betikleri `test/olcum/` altında (elle çalıştırılır, çıktıları `test/cikti/`): `hiz.js`,
`acilis.js` (açılış süresi), `oynatma.js` (oynatma döngüsü), `gorunus.js` + `karsilastir.js` (bayt bayt görünüş),
`bakis.js` (Masa sahneleri, açık ve koyu tema; taslak `taslak/cikti/` görüntüleriyle yan yana bakmak için).

Replay sayfası Tailwind ve DaisyUI kullanmaz (Tur 7'de kalktı): bütün stil düz CSS'tir (`css/`).

## Dosyalar

Replay ekranı küçük dosyalara bölünmüştür: her çizim aracı ve her gösterge kendi dosyasında durur ve bir
parça hata verirse yalnızca o parça durur. Yapının ayrıntısı ve yeni parça ekleme kuralları `GELISTIRME.md`'de.

| Dosya | İşi |
| --- | --- |
| `index.html`, `js/defter/`, `css/defter.css` | Defter sayfası |
| `gunluk.html`, `js/gunluk/`, `css/gunluk.css` | Günlük sayfası |
| `replay.html` | Replay sayfasının iskeleti (Masa düzeni) ve dosya listesi |
| `css/masa.css` | Üç sayfanın ortak renk ve ölçü değişkenleri, ortak gezinme çubuğu |
| `css/replay.css` | Replay'in düzeni ve görünümü (üst çubuk, araç sütunu, ikinci satır, sağ sütun, alt şerit, menüler) |
| `css/bilesen.css`, `css/stil.css`, `css/fib.css`, `css/pozisyon.css`, `css/hacim.css` | Parçaların kendi stilleri (`pozisyon.css`: Emir bölümü) |
| `ortak.js` | Sayfaların ortak kodu: depo, R ve maliyet hesabı, biçim, bildirim |
| `veri.js` | Sıkıştırılmış veri dosyalarının çözücüsü |
| `js/cekirdek.js` | Hata yalıtımı, parçalar arası olay yolu, tarayıcı deposu, ayarlar, modül kaydı |
| `js/grafik.js` | Grafik, tema, grafiğe yalnızca görünen bölgenin verilmesi (pencere) |
| `js/replay.js` | Replay tuşu ve başlangıç seçimi, mum ilerletme ve geri alma, oynatma döngüsü ve hız, alt şerit, Oturum bölümü, sağ sütunu aç/kapa, üst çubuk, `R` `←` `+` `−` kısayolları |
| `js/arayuz.js` | İpuçları, kısayolların ne zaman çalışmayacağı, açılır menülerde Esc |
| `js/olaylar.js` | Olaylar listesi, alt şeritteki kısa mesaj; bu sayfada `bildir()`'in hedefi |
| `js/bilgi-satiri.js` | İkinci satırdaki bilgi satırı (mumun fiyatları, değişimi, hacmi) |
| `js/bilesen/` | Hazır arayüz parçaları: renk seçici, pencere, şablon menüsü, küçük kontroller |
| `js/hesap/` | Saf hesaplar (ekrana dokunmaz): `hacim-profili.js`, `emir.js` (Long/Short emrinin dolum ve kapanış kuralları) |
| `js/gosterge/cekirdek.js` | Gösterge kaydı ve Göstergeler menüsü |
| `js/gosterge/vwap.js`, `rvwap.js`, `hacim-profili.js`, `market-profili.js` | Göstergeler: VWAP, Rolling VWAP, hacim profili (görünen aralık), Market Profile (TPO) |
| `js/cizim/cekirdek.js` | Çizimlerin saklanması ve doğrulanması, çizim türü kaydı, stil ve şablon modeli |
| `js/cizim/katman.js` | Çizimlerin grafiğe çizilmesi |
| `js/cizim/fare.js` | Fare ve klavyeyle çizme, seçme, sürükleme, silme |
| `js/cizim/cubuk.js` | Sol araç sütunu (kategoriler ve araç menüleri), araç kısayolları, seçili çizimin ayarları (ikinci satır) |
| `js/cizim/stil.js` | Çizim stilini düzenleme arayüzü, şablonlar |
| `js/cizim/araclar/` | Çizim araçları: `yatay.js`, `polyline.js`, `kutu.js`, `fib.js` (+ ayar penceresi), `avwap.js`, `pozisyon.js` (Long/Short = işlem, bekleyen emir, Emir bölümü, strateji seçici, deftere yazma), `hacim-araligi.js` (sabit aralık hacim profili) |
| `test/` | Testler (aşağıda "Testleri çalıştırmak") |
| `GELISTIRME.md`, `ILERLEME.md` | Yapı ve kurallar; yapılanların ve sıradakilerin kaydı |
| `veri_hazirla.py`, `veri/` | Binance'ten mum verisi (indirme, sıkıştırma, artımlı güncelleme) |
| `veri_forex.py` | Dukascopy'den forex (EURUSD) mum verisi, NY+7 seans saatinde |
| `js/gosterge/killzone.js` | ICT killzone'ları (New York saatiyle kutu + pivot) |
| `js/gosterge/quarterly.js` | Quarterly Theory: çeyrek ayraçları ve True Open çizgileri (New York saati) |
| `vendor/lightweight-charts.js` | TradingView Lightweight Charts™ 5.2 (Apache 2.0, yerel kopya; `vendor/LIGHTWEIGHT-CHARTS-LICENSE`, `-NOTICE`) |
| `taslak/masa.html` | Onaylanan Masa taslağı (Tur 6–7; gerçek sayfanın ölçüsü) |

## Veri

Mum verisi depoda yok (`veri/` git dışında). Binance'in herkese açık uçlarından `python veri_hazirla.py` ile
indirilir (yukarıda "Replay"). Canlı mod da tarayıcıdan doğrudan Binance'in herkese açık REST ve WebSocket uçlarına
bağlanır; anahtar gerekmez. Verinin kullanımı Binance'in kullanım şartlarına tabidir.

## Lisans

Kod MIT lisanslı (`LICENSE`). `vendor/lightweight-charts.js` TradingView, Inc.'in TradingView Lightweight Charts™
kütüphanesidir, Apache 2.0 ile dağıtılır (`vendor/LIGHTWEIGHT-CHARTS-LICENSE`, `vendor/LIGHTWEIGHT-CHARTS-NOTICE`);
lisansın istediği atıf Replay sayfasının yardım (`?`) penceresinde, [tradingview.com](https://www.tradingview.com/)
bağlantısıyla yer alır.
