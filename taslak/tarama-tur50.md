# Tur 50 · Grafik görünümü ve çizim ayarları

**Gözlendi — araç durumu.** REA MCP, `capture_browser_scenario` çağrısını “interactive approval is unavailable in exec mode” gerekçesiyle çalıştırmadan iptal etti. İstenen Chrome yapılandırması başlatılamadı. Hedef, [giriş yapılmamış grafik sayfası](https://www.tradingview.com/chart/) ve istenen görünüm koyu temada 1440 × 900 idi. Ekran görüntüsü, erişilebilirlik ağacı ve REA kanıt kimliği alınamadı.

**Gözlenemedi — canlı arayüz.** Aşağıdaki ürün envanteri resmî yardım belgelerine dayanır. Kontrol türleri, belge işlevden tür çıkarımına izin verdiğinde belirtilmiştir. Tüm satırlar için anonim oturumdaki başlangıç değerleri, etkinlik durumları, satır sırası ve listenin eksiksizliği **gözlenemedi**.

## 1. Grafik ayarları

**Gözlenemedi — yedi sekmenin canlı içeriği ve varsayılanları.** Resmî yardım kılavuzu grafik ayarlarına üst çubuktaki dişliden, fiyat ekseni üzerinden veya fiyat serisine çift tıklayarak ulaşılabildiğini anlatıyor. Alanlar grafik türüne ve sembole göre değişebiliyor. [Grafik ayarları kılavuzu](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/)

| Sekme | Belgelenen satırlar ve kontrol işlevleri | Anonim oturum varsayılanı |
| --- | --- | --- |
| Symbol | Önceki kapanışa göre renklendirme (aç/kapa). Mum gövdesi, kenarı ve fitili (renk, gövde için dolgu). Veri bölümünde seans, fiyat hassasiyeti ve saat dilimi (seçim), sürekli vadeli kontrat ve temettü düzeltmeleri (aç/kapa, sembole bağlı). Heikin Ashi için fiyat ekseninde gerçek fiyat gösterimi (aç/kapa). | Gözlenemedi |
| Status line | Sembol simgesi, sembol adı ve grafik değerleri gibi üst bilgi öğelerinin görünürlüğü (aç/kapa). | Gözlenemedi |
| Scales and lines | Para birimi ve ölçü birimi görünürlüğü, ölçek modu ve tarafı (seçim), fiyat/çubuk oranı kilidi (aç/kapa). Etiket çakışması, hızlı alarm fiyat düğmesi ve mum kapanış sayacı (gösterim kontrolleri). Sembol değerleri ve en yüksek/en düşük değer için etiket ve çizgi görünürlüğü, biçimi ve rengi. Haftanın günü, tarih ve saat biçimi, zaman aralığı değişince sol kenarı sabitleme (aç/kapa ve seçim). | Gözlenemedi |
| Canvas | Düz/geçişli zemin (seçim, renk). Izgara yatay/dikey/ikisi/kapalı (seçim, renk ve saydamlık). Gösterge varsa bölme ayıracı (renk, saydamlık). Artı imleci (renk, saydamlık, kalınlık, çizgi stili). Sembol ve periyot filigranı (renk, saydamlık). Eksen yazısı (renk, boyut) ve çizgisi (renk). Gezinme ve bölme düğmeleri (görünürlük). Üst, alt ve sağ boşluklar (değer). | Gözlenemedi |
| Trading | Al/sat düğmeleri ve anında emir girişi (aç/kapa). Gerçekleşme sesi ve bildirim kapsamı (seçim). Pozisyon, emir, gerçekleşme işareti, fiyat etiketi, uzatılmış fiyat çizgisi ve üzerine gelince pozisyonu ters çevirme düğmesi (aç/kapa). Pozisyon ve bağlı emir kâr/zararı (para/tik/yüzde seçimi), emir ve pozisyon etiketi hizası (sol/orta/sağ seçimi), ekran görüntüsünde emir/gerçekleşme/pozisyon gösterimi (aç/kapa). | Gözlenemedi |
| Alerts | Alarm çizgisi (renk), yalnız etkin alarmlar (aç/kapa), alarm sesi (seviye), bildirim balonunu 20 saniye sonra gizleme (aç/kapa). Ses kontrolünün biçimi gözlenemedi. | Gözlenemedi |
| Events | Topluluk fikirleri, temettü, hisse bölünmesi, bilanço, bilanço işaretinden yukarı çıkan çizgi, son haber ve haber bildirimi (gösterim/bildirim seçenekleri). Kurumsal olaylar sembole bağlı. | Gözlenemedi |

[Grafik ayarları](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/) · [Mum ayarları](https://www.tradingview.com/support/solutions/43000745269-introduction-to-candlestick-charts-and-patterns/) · [Heikin Ashi ayarları](https://www.tradingview.com/support/solutions/43000619436-understanding-heikin-ashi-charts/)

**Gözlenemedi — alt çubuk.** Yardım kılavuzu grafik ayarlarının şablon menüsünden kaydedilip yeniden uygulanabildiğini belirtiyor. Anonim oturumda şablon menüsünün içeriği, varsayılanı geri yükleme, yapılan değişikliğin anlık önizlemesi, Cancel ile geri alma ve Ok sonrası yeniden açılışta kalıcılık doğrulanamadı. [Şablon kılavuzu](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/#template)

## 2. Grafik türü menüsü

**Gözlenemedi — canlı menü, sıralama ve anonim erişim.** Belgelerde menü üst çubukta. Katalogda mum, içi boş mum, hacim mumu, Heikin Ashi, OHLC bar, yüksek-düşük, aralık barı, çizgi, işaretli çizgi, basamaklı çizgi, alan, HLC alanı, taban çizgisi, sütun, Renko, Line Break, Kagi, Nokta ve Şekil, hacim ayak izi, seans hacim profili ve TPO bulunuyor. Grafik türü değişince Symbol sekmesindeki ilgili kontroller değişiyor. Örneğin bar türünde açılışı gizleme ve ince bar, çizgi türünde fiyat kaynağı seçme seçenekleri tarif ediliyor. [Grafik türleri](https://www.tradingview.com/support/solutions/43000703407-chart-types-available-on-tradingview/) · [Bar ayarları](https://www.tradingview.com/support/solutions/43000672403-understanding-bar-charts/) · [Çizgi ayarları](https://www.tradingview.com/support/solutions/43000745271-learn-to-use-line-charts/)

## 3. Sağ şerit, paneller ve sol sütun

- **Gözlenemedi — sağ şeridin canlı sırası ve panel başlıkları.** Yardım kılavuzunda izleme listesi, sembol ayrıntıları ve haberler, alarmlar, nesne ağacı ve veri penceresi, tarayıcılar, Pine editörü, takvimler, haber akışı ve portföy gibi girişler var. Bunlar belgelenen işlev adlarıdır. [Grafik araç çubukları](https://www.tradingview.com/support/solutions/43000746464-getting-started-with-supercharts/)
- **Gözlenemedi — kapanma ve boyut.** Belgede izleme listesi simgesinin paneli açtığı yazıyor. Aynı simgeye ikinci tıklama, diğer simgeye geçiş, varsayılan açık panel, panelin grafiği daraltması veya üzerine binmesi, tutamaçla yeniden boyutlandırma, açık panel ve şerit genişlikleri doğrulanamadı. [İzleme listesi kılavuzu](https://www.tradingview.com/support/solutions/43000745825-mastering-the-tradingview-watchlists/)
- **Gözlenemedi — sol sütun ölçüleri.** Sütun ve düğme genişliği/yüksekliği, simge kutusu, boşluk ve ayraçlar ölçülemedi. Belgelerde çizgi, şekil, not, ölçüm ve çizim yönetimi grupları tarif ediliyor. [Grafik araç çubukları](https://www.tradingview.com/support/solutions/43000746464-getting-started-with-supercharts/)

## 4. Çizim seçimi ve ayarları

**Gözlenemedi — çizim senaryosu.** REA sayfa açmadan durdu. Kısayol veya araç düğmesi ve iki farklı canvas noktasıyla çizim denemesi çalıştırılamadı (0/3). Koordinatlı tıklamanın destek durumu doğrulanamadı.

**Gözlenemedi — yüzen çubuğun canlı düğme dizisi.** Yardım belgeleri çizim türüne bağlı olarak çizgi, dolgu ve metin rengi kontrollerini tarif ediyor. Toplu seçimde seçilen rengin bütün seçili çizimlere hemen uygulandığı belirtiliyor. Trend çizgisi ve dikdörtgen belgelerinde alarm düğmesi de var. Çubuğun görünme konumu, tüm düğmeler ve sırası doğrulanamadı. [Yüzen çubukta renk](https://www.tradingview.com/support/solutions/43000677803-how-to-change-the-color-of-multiple-tools-at-once/) · [Trend çizgisi](https://www.tradingview.com/support/solutions/43000518095-trendline-drawing-tool/) · [Dikdörtgen](https://www.tradingview.com/support/solutions/43000516984-rectangle-drawing-tool/)

**Gözlenemedi — canlı çizim ayar pencereleri ve varsayılanları.** Belge kapsamındaki alanlar aşağıda. Fibonacci bu raporda geri çekilme aracını ifade ediyor.

| Araç | Style | Text | Coordinates | Visibility |
| --- | --- | --- | --- | --- |
| Trend çizgisi | Renk, saydamlık, kalınlık, çizgi tipi. Her uç için uç biçimi. Orta nokta ve fiyat etiketi aç/kapa. Fiyat aralığı, yüzde, pip, mum sayısı, tarih/saat aralığı, mesafe ve açı için ayrı istatistik onayları. | Aç/kapa, metin alanı, renk, yazı boyutu, kalın/italik, hizalama. Grafik üstünde metin düzenleme de tarif ediliyor. | İki ucun fiyatı ve mum numarası düzenlenebilir. | Zaman aralıklarına göre göster/gizle. |
| Dikdörtgen | Kenarlık ve orta çizgi için renk, kalınlık, tip. Orta çizgi ve dolgu aç/kapa, dolgu rengi ve saydamlığı. Sola ve sağa uzatma. | Not, renk, boyut, yazı biçimi ve konum. Metin grafik üzerinde de düzenlenebilir. | İki köşe için fiyat ve mum numarası. | Zaman aralıklarına göre göster/gizle. |
| Fibonacci geri çekilme | Trend çizgisi aç/kapa, renk, saydamlık, kalınlık ve stil. Seviye çizgilerinde kalınlık, stil ve iki yöne uzatma. Her seviyede onay, oran, renk ve saydamlık. Ortak renk, arka plan dolgusu ve saydamlığı, yönü ters çevirme. Fiyat ve oran etiketleri, oran/yüzde gösterimi, etiket ve metin konumu, yazı boyutu. Logaritmik grafik için ayrı hesap seçeneği. | Belge seviye metnini Style altında ve grafik üstünde tarif ediyor. Ayrı Text sekmesi gözlenemedi. | İki dayanak noktası için fiyat ve mum numarası. | Zaman aralıklarına göre göster/gizle. |

[Trend çizgisi alanları](https://www.tradingview.com/support/solutions/43000518095-trendline-drawing-tool/) · [Dikdörtgen alanları](https://www.tradingview.com/support/solutions/43000516984-rectangle-drawing-tool/) · [Fibonacci alanları](https://www.tradingview.com/support/solutions/43000518158-fibonacci-retracement-drawing-tool/)

## 5. Renk seçici

**Gözlenemedi — palet, özel renk ve yerleşim.** Hazır renk dizilimi, özel renk girişi ve saklama, saydamlığın kaydırıcı veya sayı alanı oluşu, aralığı, kalınlık seçenekleri ve çizgi stili listesinin renk paneline göre konumu doğrulanamadı. Belgeler renk, saydamlık, kalınlık ve stilin trend çizgisi ile artı imleci için ayarlanabildiğini gösteriyor. Dikdörtgende dolgu rengi ve saydamlığı, kenarlık stili ile ayrı işlevler. [Trend çizgisi](https://www.tradingview.com/support/solutions/43000518095-trendline-drawing-tool/) · [Grafik yüzeyi](https://www.tradingview.com/support/solutions/43000748166-how-to-configure-your-supercharts/) · [Dikdörtgen](https://www.tradingview.com/support/solutions/43000516984-rectangle-drawing-tool/)

## Replay için öncelik sırası

**Gözlendi — yerel kaynak kodunda.** [Grafik ayarları](../js/grafik-ayar.js) zemin rengi, tek ızgara rengi ve ızgarayı gizleme, yükselen/düşen mum rengi sunuyor. Değişiklikler açık/koyu tema için ayrı ve anında kaydediliyor. Varsayılana dön düğmesi geçerli temayı sıfırlıyor. Tamam pencereyi kapatıyor. [Çizim stili](../js/cizim/stil.js) hızlı kontrollerde türe bağlı renk, dolgu/saydamlık, kalınlık, çizgi tipi, metin, hizalama ve şablonları zaten destekliyor. Aşağıdaki sıra, replay kullanımına göre ürün önerisidir.

1. **Mum ve ızgara okunabilirliği.** Yükselen/düşen mumun fitil ve kenar rengini ayrı düzenleme, öğe görünürlüğü, yatay/dikey ızgarayı ayrı yönetme ve ızgara saydamlığı.
2. **Artı imleci ve fiyat ekseni.** İmleç rengi, kalınlığı, çizgi tipi ve saydamlığı, eksen yazı boyutu/renkleri, son fiyat çizgisi ve etiketi, fiyat hassasiyeti, sağ ve dikey boşluklar.
3. **Uygulama ve geri alma.** Grafik görünümünde önizleme, İptal ile açılış durumuna dönüş, Tamam ile kalıcı kayıt ve adlandırılmış tema şablonları. Çizim şablonları örnek alınabilir.
4. **Çizim özellikleri.** Hızlı kontrolleri yeniden kullanarak trend, dikdörtgen ve Fibonacci için sayısal fiyat ve mum konumu düzenleme, zaman aralığı görünürlüğü, türe özgü etiket ve ölçüm kontrolleri.
5. **Durum satırı ve zaman ekseni.** OHLC ve değişim değerlerinin görünürlüğü, tarih/saat biçimi ve saat dilimi seçimi.
6. **Grafik türü seçimi.** Önce mum, OHLC bar ve kapanış çizgisi, sonra alan, içi boş mum ve Heikin Ashi. Replay yürütmesinde ham OHLC kullanılmaya devam etsin.
7. **İkincil görünüm seçenekleri.** Geçişli zemin, filigran, bölme ayıracı ve gezinme düğmesi görünürlüğü. İşlem tarafında replay pozisyonu, emir seviyesi, gerçekleşme ve kâr/zarar etiketlerinin görünürlüğü.
8. **Veri gerektiren katmanlar.** Alarm çizgileri, haber ve kurumsal olay ayarları ancak replay bunlara veri sağladığında önceliklendirilsin.
